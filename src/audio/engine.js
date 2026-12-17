import { catalog, resolveCue } from './catalog.js';

const clamp = (n, min = 0, max = 1) => Math.max(min, Math.min(max, n));
const defaults = { master: .8, music: .65, ambience: .65, sfx: .85, ui: .75, muted: false };
const buses = ['music', 'ambience', 'sfx', 'ui'];
const asset = (file) => new URL('../../assets/audio/' + file, import.meta.url).href;
const MAX_VOICES = 32;
const MAX_CACHE = 64 * 1024 * 1024;

export function createAudioEngine({ registry = catalog, random = Math.random, contextFactory = () => {
  const Context = globalThis.AudioContext || globalThis.webkitAudioContext;
  return Context ? new Context() : null;
}, storage, fetcher = globalThis.fetch?.bind(globalThis) } = {}) {
  let settings = { ...defaults };
  try {
    storage ??= globalThis.localStorage;
    const saved = JSON.parse(storage?.getItem('aquaria.audio.v1') ?? '{}');
    for (const k of ['master', ...buses]) if (Number.isFinite(saved[k])) settings[k] = clamp(saved[k]);
    if (typeof saved.muted === 'boolean') settings.muted = saved.muted;
  } catch {}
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
    ramp(master.gain, hidden || settings.muted ? 0 : settings.master);
    for (const bus of buses) ramp(mix[bus].gain, settings[bus]);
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
        for (const bus of buses) {
          mix[bus] = ctx.createGain(); mix[bus].gain.value = settings[bus]; mix[bus].connect(master);
        }
        applyMix();
      }
      if (ctx.state !== 'running') await ctx.resume();
      if (ctx.state !== 'running') return false;
      for (const [name, layer] of layers) if (!layer.ready && !layer.loading && (layer.retryAt ?? 0) <= Date.now()) void reconcile(name, layer);
      return true;
    } catch { return false; }
  }
  async function load(file) {
    if (cache.has(file)) { const b = cache.get(file); cache.delete(file); cache.set(file, b); return b; }
    if (pending.has(file)) return pending.get(file);
    if (!fetcher || (failures.get(file) ?? 0) > Date.now()) return null;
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
  function choose(cue) {
    const files = cue.files ?? [];
    return files[Math.floor(random() * files.length)];
  }
  function cleanup(v) {
    voices.delete(v);
    for (const n of v.nodes) try { n.disconnect(); } catch {}
  }
  function stop(v, fade = .12) {
    if (!v || v.stopping) return;
    v.stopping = true;
    ramp(v.gain.gain, 0, fade);
    try { v.source.stop(ctx.currentTime + Math.max(.02, fade) + .01); } catch { cleanup(v); }
  }
  function spatial(v) {
    const p = v.position;
    const distance = p ? Math.hypot(p.x - listener.x, p.y - listener.y) : 0;
    const radius = Math.max(1, v.radius);
    const attenuation = p ? Math.pow(clamp(1 - distance / radius), 1.5) : 1;
    ramp(v.spatialGain.gain, attenuation, .05);
    if (v.pan) ramp(v.pan.pan, p ? clamp((p.x - listener.x) / (radius * .55), -1, 1) : 0, .05);
    if (v.filter) ramp(v.filter.frequency, listener.underwater ? 1250 : 20000, .18);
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
    const pan = ctx.createStereoPanner?.(), filter = bus === 'sfx' || bus === 'ambience' ? ctx.createBiquadFilter() : null;
    source.buffer = buffer; source.loop = !!opts.loop;
    if (source.loop && Number.isFinite(cue.loopStart)) source.loopStart = cue.loopStart;
    if (source.loop && Number.isFinite(cue.loopEnd) && cue.loopEnd > source.loopStart && cue.loopEnd <= buffer.duration) source.loopEnd = cue.loopEnd;
    source.playbackRate.value = clamp((opts.pitch ?? 1) * (1 + (random() * 2 - 1) * (opts.loop ? 0 : cue.pitchVariance ?? .035)), .5, 2);
    gain.gain.value = 0; spatialGain.gain.value = 1;
    source.connect(gain); gain.connect(spatialGain);
    let tail = spatialGain;
    if (pan) { tail.connect(pan); tail = pan; }
    if (filter) { filter.type = 'lowpass'; filter.frequency.value = listener.underwater ? 1250 : 20000; tail.connect(filter); tail = filter; }
    tail.connect(mix[bus]);
    const v = { source, gain, spatialGain, pan, filter, nodes: [source, gain, spatialGain, ...(pan ? [pan] : []), ...(filter ? [filter] : [])],
      loop: !!opts.loop, priority: cue.priority ?? 0, position: opts.position, radius: cue.radius ?? 360 };
    voices.add(v); source.onended = () => cleanup(v); spatial(v);
    ramp(gain.gain, clamp((cue.gain ?? 1) * (opts.gain ?? 1), 0, 2), opts.fade ?? .015);
    source.start(); return v;
  }
  async function play(id, opts = {}) {
    const key = resolveCue(id, registry), cue = registry[key];
    if (!cue || !ctx || ctx.state !== 'running' || hidden || disposed || settings.muted) return false;
    if (opts.position && Math.hypot(opts.position.x - listener.x, opts.position.y - listener.y) >= (cue.radius ?? 360)) return false;
    const now = ctx.currentTime, cooldownKey = opts.emitter ? key + ':' + opts.emitter : key;
    if (now - (lastPlayed.get(cooldownKey) ?? -Infinity) < (cue.cooldown ?? .07)) return false;
    if (lastPlayed.size >= 1024) lastPlayed.clear();
    lastPlayed.set(cooldownKey, now);
    const file = choose(cue); if (!file) return false;
    const buffer = await load(file);
    if (disposed || settings.muted || ctx.currentTime - now > .5) return false;
    return !!start(buffer, cue, opts);
  }
  async function reconcile(name, layer) {
    if (!ctx || ctx.state !== 'running' || disposed) return;
    const key = resolveCue(layer.id, registry), cue = registry[key];
    if (!cue) { stop(layer.voice, layer.fade); layer.voice = null; layer.ready = true; return; }
    const file = choose(cue); if (!file) { layer.ready = true; return; }
    layer.loading = true;
    const buffer = await load(file);
    layer.loading = false;
    if (layers.get(name) !== layer || disposed) return;
    if (!buffer) { stop(layer.voice, layer.fade); layer.voice = null; layer.retryAt = Date.now() + 30000; return; }
    const next = start(buffer, cue, { loop: true, fade: layer.fade, gain: layer.gain });
    if (!next) { layer.retryAt = Date.now() + 500; return; }
    stop(layer.voice, layer.fade); layer.voice = next; layer.ready = true;
  }
  function setLoop(name, id, { fade = 1.5, gain = 1 } = {}) {
    if (disposed) return;
    const previous = layers.get(name);
    if (previous && previous.id === id) {
      if (previous.gain !== gain && previous.voice && !previous.voice.stopping) {
        const cue = registry[resolveCue(id, registry)];
        ramp(previous.voice.gain.gain, clamp((cue?.gain ?? 1) * gain, 0, 2), .35);
      }
      previous.gain = gain; if (!previous.ready && !previous.loading && (previous.retryAt ?? 0) <= Date.now()) void reconcile(name, previous); return;
    }
    const layer = { id, voice: previous?.voice, fade, gain, loading: false, ready: false };
    layers.set(name, layer); void reconcile(name, layer);
  }
  function setListener(next) {
    listener = { ...listener, ...next };
    for (const v of voices) if (v.position || v.filter) spatial(v);
  }
  function setSettings(next) {
    for (const k of ['master', ...buses]) if (Number.isFinite(next[k])) settings[k] = clamp(next[k]);
    if (typeof next.muted === 'boolean') settings.muted = next.muted;
    try { storage?.setItem('aquaria.audio.v1', JSON.stringify(settings)); } catch {}
    applyMix(); return { ...settings };
  }
  function setHidden(value) { hidden = !!value; applyMix(); }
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
    for (const v of voices) stop(v, .03);
    layers.clear(); cache.clear(); pending.clear(); failures.clear();
    if (ctx) void ctx.close().catch(() => {});
  }
  return { unlock, play, setLoop, setListener, setHidden, setSettings, getSettings: () => ({ ...settings }), getState: () => ({ unlocked: ctx?.state === 'running', voices: voices.size, cacheBytes, layers: [...layers].map(([name, l]) => ({name, id:l.id, playing:!!l.voice && !l.voice.stopping})) }), synth, dispose };
}
export const audio = createAudioEngine();
export const playSound = (id, options) => { void audio.play(id, options); };
