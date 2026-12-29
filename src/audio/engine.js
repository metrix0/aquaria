import { createTabOutput } from './tab-output.js';
import { catalog, resolveCue } from './catalog.js';

const clamp = (n, min = 0, max = 1) => Math.max(min, Math.min(max, n));
const defaults = { master: .8, music: 1, ambience: 1, sfx: 1, ui: 1, muted: false };
const legacyLevels = { music: .65, ambience: .65, sfx: .85, ui: .75 };
// A full slider plays the authored mix. Leave headroom for simultaneous cues.
const trim = { music: .65, ambience: .60, sfx: .72, ui: .70 };
const buses = ['music', 'ambience', 'sfx', 'ui'];
const asset = (file) => new URL('../../assets/audio/' + file, import.meta.url).href;
const MAX_VOICES = 32;
const MAX_CACHE = 24 * 1024 * 1024;
const MAX_PENDING_SFX = 4;
const PRIORITY_SLOTS = 2;

export function createAudioEngine({ registry = catalog, random = Math.random, contextFactory = () => {
  const Context = globalThis.AudioContext || globalThis.webkitAudioContext;
  return Context ? new Context() : null;
}, storage, sharedOutput = false, fetcher = globalThis.fetch?.bind(globalThis),
  mediaFactory = typeof globalThis.Audio === 'function' ? () => new Audio() : null } = {}) {
  let settings = { ...defaults };
  try {
    storage ??= globalThis.localStorage;
    const saved = JSON.parse(storage?.getItem('aquaria.audio.v1') ?? '{}');
    for (const k of ['master', ...buses]) {
      if (saved.mixVersion !== 2 && saved[k] === legacyLevels[k]) continue;
      if (Number.isFinite(saved[k])) settings[k] = clamp(saved[k]);
    }
    if (typeof saved.muted === 'boolean') settings.muted = saved.muted;
  } catch {}
  let tabOutput, audible = !sharedOutput;
  let ctx, master, output, hidden = false, disposed = false;
  const mix = {}, cache = new Map(), pending = new Map(), failures = new Map(), voices = new Set();
  const layers = new Map(), lastPlayed = new Map();
  let listener = { x: 0, y: 0, underwater: false }, cacheBytes = 0;
  const ramp = (param, value, seconds = .08) => {
    const t = ctx.currentTime;
    if (param.cancelAndHoldAtTime) param.cancelAndHoldAtTime(t);
    else { const v = param.value; param.cancelScheduledValues(t); param.setValueAtTime(v, t); }
    param.linearRampToValueAtTime(value, t + Math.max(.01, seconds));
  };
  function applyMix() {
    if (!ctx) return;
    // Keep the continuous score and ambience audible in background tabs.
    ramp(master.gain, settings.muted || !audible ? 0 : settings.master, audible ? .08 : .012);
    for (const bus of buses) ramp(mix[bus].gain, settings[bus] * trim[bus]);
  }
  async function unlock() {
    if (disposed) return false;
    try {
      if (!ctx) {
        ctx = contextFactory();
        if (!ctx) return false;
        master = ctx.createGain();
        output = ctx.createDynamicsCompressor();
        output.threshold.value = -3; output.knee.value = 6; output.ratio.value = 12;
        master.gain.value = 0; master.connect(output); output.connect(ctx.destination);
        // Soften continuous spray and rain without dulling music or warnings.
        const air = ctx.createBiquadFilter();
        air.type = 'highshelf';
        air.frequency.value = 3300;
        air.gain.value = -6;
        air.connect(master);
        for (const bus of buses) {
          mix[bus] = ctx.createGain();
          mix[bus].gain.value = settings[bus] * trim[bus];
          mix[bus].connect(bus === 'ambience' ? air : master);
        }
        applyMix();
      }
      if (ctx.state !== 'running') await ctx.resume();
      if (ctx.state !== 'running') return false;
      if (sharedOutput) {
        tabOutput ??= createTabOutput(enabled => {
          if (audible === enabled) return;
          audible = enabled;
          applyMix();
        });
        tabOutput.claim(!hidden);
      }
      for (const [name, layer] of layers) if (!layer.ready && !layer.loading && (layer.retryAt ?? 0) <= Date.now()) void reconcile(name, layer);
      return true;
    } catch { return false; }
  }
  async function load(file, priority = 0) {
    if (cache.has(file)) { const b = cache.get(file); cache.delete(file); cache.set(file, b); return b; }
    if (pending.has(file)) return pending.get(file);
    // Uncached footsteps and impacts must leave room for oxygen and life-state cues.
    const limit = MAX_PENDING_SFX + (priority >= 4 ? PRIORITY_SLOTS : 0);
    if (!fetcher || pending.size >= limit || (failures.get(file) ?? 0) > Date.now()) return null;
    const task = (async () => {
      try {
        const response = await fetcher(asset(file));
        if (!response.ok) throw Error('Audio unavailable');
        const buffer = await ctx.decodeAudioData(await response.arrayBuffer());
        if (disposed) return null;
        const bytes = buffer.length * buffer.numberOfChannels * 4;
        while (cacheBytes + bytes > MAX_CACHE && cache.size) {
          const [key, old] = cache.entries().next().value;
          cache.delete(key); cacheBytes -= old.length * old.numberOfChannels * 4;
        }
        if (bytes <= MAX_CACHE) { cache.set(file, buffer); cacheBytes += bytes; }
        return buffer;
      } catch { failures.set(file, Date.now() + 30000); return null; }
      finally { pending.delete(file); }
    })();
    pending.set(file, task); return task;
  }
  // Deal every take once before reshuffling. Keep consecutive strides or
  // pickaxe hits distinct even when the next set starts.
  const variations = new WeakMap();
  function choose(cue) {
    const files = cue.files ?? [];
    if (files.length < 2) return files[0];
    const state = variations.get(cue) ?? { remaining: [] };
    if (!state.remaining.length) {
      const pool = files.filter(file => file !== state.last);
      const first = pool.splice(Math.floor(random() * pool.length), 1)[0];
      if (state.last) pool.push(state.last);
      state.remaining = pool;
      state.last = first;
      variations.set(cue, state);
    } else {
      const index = Math.floor(random() * state.remaining.length);
      state.last = state.remaining.splice(index, 1)[0];
    }
    return state.last;
  }
  function cleanup(v) {
    if (!v || v.cleaned) return;
    v.cleaned = true;
    voices.delete(v);
    clearTimeout(v.stopTimer);
    if (v.media) {
      v.media.pause();
      v.media.removeAttribute('src');
      v.media.load();
    }
    for (const n of v.nodes) try { n.disconnect(); } catch {}
    v.finishStop?.();
  }
  function stop(v, fade = .12) {
    if (!v || v.cleaned) return;
    if (v.stopping) return v.stopDone;
    v.stopping = true;
    v.stopDone = new Promise(resolve => { v.finishStop = resolve; });
    ramp(v.gain.gain, 0, fade);
    if (v.media) {
      v.stopTimer = setTimeout(() => cleanup(v), Math.max(20, fade * 1000 + 10));
    } else {
      try { v.source.stop(ctx.currentTime + Math.max(.02, fade) + .01); } catch { cleanup(v); }
    }
    return v.stopDone;
  }
  function spatial(v) {
    const p = v.position;
    const distance = p ? Math.hypot(p.x - listener.x, p.y - listener.y) : 0;
    const radius = Math.max(1, v.radius);
    const attenuation = p ? Math.pow(clamp(1 - distance / radius), 1.5) : 1;
    if (v.spatialGain && Math.abs((v.attenuation ?? -1) - attenuation) > .01) {
      if (v.attenuation === undefined) v.spatialGain.gain.value = attenuation;
      else ramp(v.spatialGain.gain, attenuation, .05);
      v.attenuation = attenuation;
    }
    const pan = p ? clamp((p.x - listener.x) / (radius * .55), -1, 1) : 0;
    if (v.pan && Math.abs((v.panTarget ?? -2) - pan) > .015) {
      if (v.panTarget === undefined) v.pan.pan.value = pan;
      else ramp(v.pan.pan, pan, .05);
      v.panTarget = pan;
    }
    // Only positional effects need an underwater tint, and the transition
    // should not swallow the player's own foley, instruments, or UI.
    const frequency = listener.underwater ? 4800 : 20000;
    if (v.filter && v.filterTarget !== frequency) {
      v.filterTarget = frequency;
      ramp(v.filter.frequency, frequency, .3);
    }
  }
  function start(buffer, cue, opts = {}) {
    if (!buffer || disposed || ctx.state !== 'running' || hidden && !opts.loop) return null;
    if (voices.size >= MAX_VOICES) {
      const victim = [...voices].find(v => !v.loop && !v.stopping && v.priority <= (cue.priority ?? 0));
      if (!victim || voices.size >= MAX_VOICES + 4) return null;
      stop(victim, .025);
    }
    const source = ctx.createBufferSource(), gain = ctx.createGain(), spatialGain = ctx.createGain();
    const bus = mix[cue.bus] ? cue.bus : 'sfx';
    const pan = ctx.createStereoPanner?.(), filter = bus === 'sfx' && opts.position ? ctx.createBiquadFilter() : null;
    source.buffer = buffer; source.loop = !!opts.loop;
    if (source.loop && Number.isFinite(cue.loopStart)) source.loopStart = cue.loopStart;
    if (source.loop && Number.isFinite(cue.loopEnd) && cue.loopEnd > source.loopStart && cue.loopEnd <= buffer.duration) source.loopEnd = cue.loopEnd;
    source.playbackRate.value = clamp((opts.pitch ?? 1) * (1 + (random() * 2 - 1) * (opts.loop ? 0 : cue.pitchVariance ?? .035)), .5, 2);
    gain.gain.value = 0; spatialGain.gain.value = 1;
    source.connect(gain); gain.connect(spatialGain);
    let tail = spatialGain;
    if (pan) { tail.connect(pan); tail = pan; }
    if (filter) { filter.type = 'lowpass'; filter.frequency.value = listener.underwater ? 4800 : 20000; tail.connect(filter); tail = filter; }
    tail.connect(mix[bus]);
    const v = { source, gain, spatialGain, pan, filter, nodes: [source, gain, spatialGain, ...(pan ? [pan] : []), ...(filter ? [filter] : [])],
      bus, cue, loop: !!opts.loop, priority: cue.priority ?? 0, position: opts.position, radius: cue.radius ?? 360 };
    voices.add(v); source.onended = () => cleanup(v); spatial(v);
    ramp(gain.gain, clamp((cue.gain ?? 1) * (opts.gain ?? 1), 0, 2), opts.fade ?? .015);
    source.start(); return v;
  }
  async function play(id, opts = {}) {
    const key = resolveCue(id, registry), cue = registry[key];
    if (!cue || cue.bus === 'music' || !ctx || ctx.state !== 'running' || hidden || disposed || settings.muted || settings.master <= 0 || settings[cue.bus] <= 0) return false;
    if (opts.position && Math.hypot(opts.position.x - listener.x, opts.position.y - listener.y) >= (cue.radius ?? 360)) return false;
    const now = ctx.currentTime, cooldownKey = opts.emitter ? key + ':' + opts.emitter : key;
    if (now - (lastPlayed.get(cooldownKey) ?? -Infinity) < (cue.cooldown ?? .07)) return false;
    const file = choose(cue); if (!file) return false;
    if (lastPlayed.size >= 1024) lastPlayed.clear();
    lastPlayed.set(cooldownKey, now);
    const buffer = await load(file, cue.priority);
    // A newer event can overtake an uncached take. Don't play the old one late.
    if (lastPlayed.get(cooldownKey) !== now) return false;
    if (!disposed && !settings.muted && ctx.currentTime - now <= .5 && start(buffer, cue, opts)) return true;
    lastPlayed.delete(cooldownKey);
    return false;
  }
  // Long score/ambience loops are streamed, never inflated into 20-40 MB
  // PCM buffers on the game thread. The same Web Audio mixer still owns gain.
  async function openStream(file, cue, layer) {
    if (!mediaFactory || !ctx.createMediaElementSource) return null;
    const media = mediaFactory();
    media.preload = 'auto';
    media.loop = true;
    media.src = asset(file);
    let v;
    try {
      const source = ctx.createMediaElementSource(media);
      const gain = ctx.createGain();
      gain.gain.value = 0;
      source.connect(gain);
      gain.connect(mix[cue.bus]);
      v = { media, source, gain, nodes: [source, gain], bus: cue.bus, cue, loop: true, priority: 5 };
      layer.pendingStream = v;
      let timeout;
      try {
        await Promise.race([media.play(), new Promise((_, reject) => {
          timeout = setTimeout(() => reject(new Error('Audio stream did not start')), 6000);
        })]);
      } finally { clearTimeout(timeout); }
      return v;
    } catch {
      if (v) cleanup(v);
      else { media.pause(); media.removeAttribute('src'); media.load(); }
      return null;
    }
  }
  async function reconcile(name, layer) {
    if (!ctx || ctx.state !== 'running' || disposed) return;
    const key = resolveCue(layer.id, registry), cue = registry[key];
    if (!cue) { stop(layer.voice, layer.fade); layer.voice = null; layer.ready = true; return; }
    const file = choose(cue); if (!file) { layer.ready = true; return; }
    layer.loading = true;
    const streamed = (cue.bus === 'music' || cue.bus === 'ambience') &&
      cue.loopStart == null && cue.loopEnd == null && mediaFactory && ctx.createMediaElementSource;
    let next = streamed ? await openStream(file, cue, layer) : null;
    const buffer = streamed ? null : await load(file);
    if (layers.get(name) !== layer || disposed) { cleanup(next); return; }
    if (!next && !buffer) { layer.loading = false; layer.retryAt = Date.now() + 3000; return; }
    // Fade the outgoing score all the way out before bringing the next in.
    // Keep the previous score playing while the replacement stream loads.
    if (cue.bus === 'music') {
      let old = [...voices].filter(v => v.bus === 'music');
      const switching = old.length > 0;
      while (old.length) {
        await Promise.all(old.map(v => stop(v, layer.fade)));
        if (layers.get(name) !== layer || disposed) { cleanup(next); return; }
        old = [...voices].filter(v => v.bus === 'music');
      }
      // The prepared stream ran silently during the fade. Start its music at
      // the beginning so the first phrase is still heard.
      if (switching && next?.media) next.media.currentTime = 0;
    }
    if (next) {
      layer.pendingStream = null;
      voices.add(next);
      ramp(next.gain.gain, clamp((cue.gain ?? 1) * layer.gain, 0, 2), layer.fade);
    } else {
      next = start(buffer, cue, { loop: true, fade: layer.fade, gain: layer.gain });
    }
    layer.loading = false;
    if (!next) { layer.retryAt = Date.now() + 500; return; }
    stop(layer.voice, layer.fade);
    next.id = layer.id;
    if (cue.bus === 'music') next.fadeInUntil = ctx.currentTime + layer.fade;
    layer.voice = next;
    layer.ready = true;
  }
  function setLoop(name, id, { fade = 1.5, gain = 1 } = {}) {
    if (disposed) return;
    const previous = layers.get(name);
    if (previous && previous.id === id) {
      // A browser can pause or drop a media element without ending its loop.
      // A matching cue ID alone does not mean the requested score is audible.
      const media = previous.voice?.media;
      if (previous.ready && id && media && (media.error || media.ended || media.paused)) {
        previous.ready = false;
        cleanup(previous.voice);
        previous.voice = null;
      }
      if (previous.gain !== gain && previous.voice && previous.voice.id === id) setLoopGain(previous.voice, gain);
      previous.gain = gain; if (!previous.ready && !previous.loading && (previous.retryAt ?? 0) <= Date.now()) void reconcile(name, previous); return;
    }
    if (previous?.pendingStream) cleanup(previous.pendingStream);
    const layer = { id, voice: previous?.voice, fade, gain, loading: false, ready: false };
    layers.set(name, layer);
    // If the target changed back before its replacement finished loading,
    // keep the original recording running without fading it out and restarting.
    const voice = layer.voice;
    if (voice && voice.id === id && !voice.stopping && !voice.cleaned && !voice.media?.paused && !voice.media?.ended && !voice.media?.error) {
      layer.ready = true;
      setLoopGain(voice, gain);
    } else {
      void reconcile(name, layer);
    }
  }
  function setLoopGain(voice, gain) {
    if (voice.stopping || voice.cleaned) return;
    const fade = Math.max(.35, (voice.fadeInUntil ?? 0) - ctx.currentTime);
    ramp(voice.gain.gain, clamp((voice.cue?.gain ?? 1) * gain, 0, 2), fade);
  }
  function setListener(next) {
    const moved = Math.abs((next.x ?? listener.x) - listener.x) > .5 || Math.abs((next.y ?? listener.y) - listener.y) > .5;
    const changed = next.underwater !== undefined && next.underwater !== listener.underwater;
    listener = { ...listener, ...next };
    if (moved || changed) for (const v of voices) if (!v.stopping && (v.position || v.filter)) spatial(v);
  }
  function setSettings(next) {
    for (const k of ['master', ...buses]) if (Number.isFinite(next[k])) settings[k] = clamp(next[k]);
    if (typeof next.muted === 'boolean') settings.muted = next.muted;
    try { storage?.setItem('aquaria.audio.v1', JSON.stringify({ ...settings, mixVersion: 2 })); } catch {}
    applyMix(); return { ...settings };
  }
  function setHidden(value) { hidden = !!value; }
  // Legacy procedural sounds use the same mixer, never create another context.
  function synth(frequencies, { duration = 1, howl = false, gain: level = .2 } = {}) {
    if (!ctx || ctx.state !== 'running' || hidden || settings.muted || disposed || voices.size >= MAX_VOICES) return;
    const t = ctx.currentTime, gain = ctx.createGain(), pan = ctx.createStereoPanner?.();
    gain.gain.setValueAtTime(.001,t); gain.gain.exponentialRampToValueAtTime(level,t+.09);
    gain.gain.exponentialRampToValueAtTime(.001,t+duration);
    if(pan) { pan.pan.value = howl ? .9 : 0; gain.connect(pan); pan.connect(mix.sfx); }
    else gain.connect(mix.sfx);
    const nodes = [gain, ...(pan ? [pan] : [])], oscillators = [];
    frequencies.forEach((f,i) => {
      const osc = ctx.createOscillator(), part = ctx.createGain();
      osc.type = howl ? 'triangle' : 'sine'; osc.frequency.setValueAtTime(f,t);
      if(howl) { osc.frequency.exponentialRampToValueAtTime(f*1.55,t+.8); osc.frequency.exponentialRampToValueAtTime(f*.65,t+duration); }
      part.gain.value = 1/(i+1)/frequencies.length; osc.connect(part); part.connect(gain);
      nodes.push(osc,part); oscillators.push(osc); osc.start(t); osc.stop(t+duration);
    });
    const v = { source: { stop: when => oscillators.forEach(o => o.stop(when)) }, gain, nodes, priority: 1, loop: false };
    voices.add(v);
    oscillators.at(-1).onended = () => cleanup(v);
  }
  function dispose() {
    disposed = true;
    tabOutput?.dispose();
    for (const layer of layers.values()) cleanup(layer.pendingStream);
    for (const v of voices) { if (v.media) cleanup(v); else stop(v, .03); }
    layers.clear(); cache.clear(); pending.clear(); failures.clear();
    if (ctx) void ctx.close().catch(() => {});
  }
  return { unlock, play, setLoop, setListener, setHidden, setSettings, getSettings: () => ({ ...settings }), getState: () => ({ unlocked: ctx?.state === 'running', voices: voices.size, musicVoices: [...voices].filter(v => v.bus === 'music' && !v.cleaned).length, streamingVoices: [...voices].filter(v => v.media && !v.cleaned).length, cacheBytes, layers: [...layers].map(([name, l]) => ({name, id:l.id, playing:!!l.voice && l.voice.id === l.id && !l.voice.stopping && !l.voice.cleaned})) }), synth, dispose };
}
export const audio = createAudioEngine({ sharedOutput: typeof window !== 'undefined' });
export const playSound = (id, options) => { void audio.play(id, options); };
