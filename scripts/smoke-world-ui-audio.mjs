import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const port = 6410, base = 'http://127.0.0.1:' + port;
const server = spawn(process.execPath, ['scripts/dev.js'], { env: { ...process.env, PORT: String(port) }, stdio: 'inherit' });
let browser;
try {
  for (let i = 0; i < 150; i++) {
    try { if ((await fetch(base)).ok) break; } catch {}
    await new Promise(r => setTimeout(r, 100));
  }
  browser = await chromium.launch({ headless: true, channel: 'chrome' });
  for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
    const page = await browser.newPage({ viewport, isMobile: viewport.width < 500, hasTouch: viewport.width < 500 });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(base + '/dev');
    await page.waitForFunction(() => document.querySelector('#scene')?.width > 0);
    await page.locator('#scene').click({ position: { x: 100, y: 100 } });
    await page.waitForFunction(async () => (await import('/src/audio/engine.js')).audio.getState().unlocked);
    await page.keyboard.press('Digit2');
    await page.waitForFunction(async () => (await import('/src/audio/engine.js')).audio.getState().cacheBytes > 0);
    await page.keyboard.press('Tab');
    await page.waitForFunction(() => document.querySelector('#backpack-panel').open);
    await page.keyboard.press('Tab');
    await page.waitForFunction(() => !document.querySelector('#backpack-panel').open);
    await page.keyboard.press('Digit3');
    await page.keyboard.press('Digit4');
    if (viewport.width < 500) {
      await page.locator('#backpack').tap();
      await page.waitForFunction(() => document.querySelector('#backpack-panel').open);
      await page.keyboard.press('Escape');
    }
    const report = await page.evaluate(async (decodeAll) => {
      const { default: pack } = await import('/src/audio/packs/world-ui.js');
      const { audio, createAudioEngine } = await import('/src/audio/engine.js');
      const ctx = new AudioContext({ sampleRate: 48000 });
      const results = [];
      if (decodeAll) for (const [id, definition] of Object.entries(pack)) {
        for (const file of definition.files) {
          const response = await fetch('/assets/audio/' + file);
          if (!response.ok) throw new Error(file + ': ' + response.status);
          const buffer = await ctx.decodeAudioData(await response.arrayBuffer());
          const expected = definition.bus === 'ambience' || id === 'sfx.world.rune.awaken' ? 2 : 1;
          if (buffer.numberOfChannels !== expected) throw new Error(file + ': channel count');
          let peak = 0, energy = 0;
          for (let ch = 0; ch < buffer.numberOfChannels; ch++) {
            const data = buffer.getChannelData(ch);
            for (const sample of data) { peak = Math.max(peak, Math.abs(sample)); energy += sample * sample; }
            if (definition.loopEnd && Math.abs(data[0] - data.at(-1)) > .035) throw new Error(file + ': loop seam');
          }
          if (peak > .9 || peak < .015 || !Number.isFinite(energy)) throw new Error(file + ': peak ' + peak);
          if (definition.loopEnd && Math.abs(buffer.duration - definition.loopEnd) > .035) throw new Error(file + ': loop duration');
          results.push({ file, peak, channels: expected, duration: buffer.duration });
        }
      }
      await ctx.close();
      audio.setSettings({ muted: true });
      if (await audio.play('sfx.ui.confirm')) throw new Error('Muted cue played');
      audio.setSettings({ muted: false });
      const engine = createAudioEngine();
      await engine.unlock();
      engine.setListener({ x: 0, y: 0, underwater: false });
      if (await engine.play('sfx.raft.repair', { position: { x: 9999, y: 0 } })) throw Error('distant cue played');
      if (!await engine.play('sfx.raft.repair', { position: { x: 0, y: 0 }, emitter: 'raft' })) throw Error('nearby cue missing');
      if (await engine.play('sfx.raft.repair', { position: { x: 0, y: 0 }, emitter: 'raft' })) throw Error('duplicate cue played');
      engine.setLoop('test-creaks', 'sfx.raft.creaks', { fade: .05 });
      await new Promise(r => setTimeout(r, 350));
      if (!engine.getState().layers[0]?.playing) throw Error('raft loop missing');
      engine.setLoop('test-creaks', null, { fade: .05 });
      await new Promise(r => setTimeout(r, 200));
      if (engine.getState().layers[0]?.playing) throw Error('raft loop failed to stop');
      engine.dispose();
      return { assets: results.length, cues: Object.keys(pack).length, peak: Math.max(0, ...results.map(r => r.peak)), loopSamples: results.filter(r => r.channels === 2) };
    }, viewport.width > 500);
    assert.deepEqual(errors, []);
    console.log(viewport, report);
    await page.goto(base + '/start/');
    await page.locator('#game-options').click();
    await page.waitForFunction(async () => (await import('/src/audio/engine.js')).audio.getState().unlocked);
    await page.waitForFunction(async () => (await import('/src/audio/engine.js')).audio.getState().cacheBytes > 0);
    assert.deepEqual(errors, []);
    await page.close();
  }
} finally {
  await browser?.close();
  server.kill();
}
