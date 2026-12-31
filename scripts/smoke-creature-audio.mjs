import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { chromium } from 'playwright';
import pack from '../src/audio/packs/creatures.js';

const port = 6391;
const base = 'http://127.0.0.1:' + port;
const server = spawn(process.execPath, ['scripts/dev.js'], { env: { ...process.env, PORT: String(port) }, stdio: 'inherit' });
const files = [...new Set(Object.values(pack).flatMap(cue => cue.files))];
let browser;
try {
  for (let i = 0; i < 120; ++i) {
    try { if ((await fetch(base)).ok) break; } catch {}
    await new Promise(resolve => setTimeout(resolve, 250));
  }
  browser = await chromium.launch({ headless: true, channel: 'chrome' });
  for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
    const page = await browser.newPage({ viewport });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.route('**/src/game.js', async route => {
      const response = await route.fetch();
      const body = await response.text();
      await route.fulfill({ response, body: body + '\n;globalThis.__creatureTest={get game(){return game;}};' });
    });
    await page.goto(base + '/dev');
    await page.waitForFunction(() => document.querySelector('#scene')?.width > 0);
    await page.locator('#scene').click({ position: { x: 100, y: 100 } });
    await page.waitForFunction(async () => (await import('/src/audio/engine.js')).audio.getState().unlocked);
    const elapsed = await page.evaluate(() => globalThis.__creatureTest.game.elapsed);
    await page.waitForFunction(before => globalThis.__creatureTest.game.elapsed > before, elapsed);
    // The normal damage path queues an effect, and the game simulation consumes it on its next tick.
    const hitRequest = page.waitForRequest(request => /\/creatures\/blood-bat\/hit-\d+\.ogg/.test(request.url()));
    await page.evaluate(async () => {
      const { spawnEnemyNear } = await import('/src/gameplay/enemy-spawner.js');
      const { damageMob } = await import('/src/gameplay/mobs.js');
      const game = globalThis.__creatureTest.game;
      const { mob, error } = spawnEnemyNear(game.world, game.player, 'blood-bat');
      if (!mob) throw Error(error);
      globalThis.__creatureTest.mob = mob;
      damageMob(game.world, mob, 1, 0, 0, game.effects, { attacker: game.player });
    });
    await hitRequest;
    const deathRequest = page.waitForRequest(request => /\/creatures\/blood-bat\/death-\d+\.ogg/.test(request.url()));
    await page.evaluate(async () => {
      const { damageMob } = await import('/src/gameplay/mobs.js');
      const { game, mob } = globalThis.__creatureTest;
      damageMob(game.world, mob, mob.health, 0, 0, game.effects, { attacker: game.player });
    });
    await deathRequest;
    const metadata = await page.evaluate(async files => {
      const context = new AudioContext({ sampleRate: 48000 });
      let peak = 0, minDuration = Infinity, maxDuration = 0, minRms = Infinity;
      for (let i = 0; i < files.length; i += 12) {
        const batch = await Promise.all(files.slice(i, i + 12).map(async file => {
          const response = await fetch('/assets/audio/' + file);
          if (!response.ok) throw Error('Missing audio: ' + file);
          const buffer = await context.decodeAudioData(await response.arrayBuffer());
          if (buffer.numberOfChannels !== 1 || buffer.sampleRate !== 48000) throw Error('Invalid format: ' + file);
          const data = buffer.getChannelData(0);
          let amplitude = 0, power = 0;
          for (const sample of data) { amplitude = Math.max(amplitude, Math.abs(sample)); power += sample * sample; }
          if (amplitude > .891 || amplitude < .08) throw Error('Invalid decoded peak ' + amplitude + ': ' + file);
          return { amplitude, duration: buffer.duration, rms: Math.sqrt(power / data.length) };
        }));
        for (const result of batch) {
          peak = Math.max(peak, result.amplitude); minDuration = Math.min(minDuration, result.duration);
          maxDuration = Math.max(maxDuration, result.duration); minRms = Math.min(minRms, result.rms);
        }
      }
      await context.close();
      return { count: files.length, peak, minDuration, maxDuration, minRms };
    }, viewport.width === 1440 ? files : files.filter(file => /\/(kraken|gatekeeper|pirate-captain|mermaid)\//.test(file)));
    const results = await page.evaluate(async () => {
      const { createAudioEngine } = await import('/src/audio/engine.js');
      const { default: registry } = await import('/src/audio/packs/creatures.js');
      const engine = createAudioEngine({ registry });
      await engine.unlock();
      engine.setSettings({ muted: false });
      engine.setListener({ x: 0, y: 0, underwater: true });
      const cue = 'sfx.creature.shark.hit';
      const far = await engine.play(cue, { position: { x: 10000, y: 0 }, emitter: 'far' });
      const near = await engine.play(cue, { position: { x: 10, y: 0 }, emitter: 'near' });
      const duplicate = await engine.play(cue, { position: { x: 10, y: 0 }, emitter: 'near' });
      const voices = engine.getState().voices;
      engine.setSettings({ muted: true });
      const muted = await engine.play('sfx.boss.kraken.enrage');
      engine.setSettings({ muted: false });
      engine.setHidden(true);
      const hidden = await engine.play('sfx.boss.gatekeeper.slam');
      engine.dispose();
      return { far, near, duplicate, voices, muted, hidden };
    });
    assert.equal(results.far, false); assert.equal(results.near, true); assert.equal(results.duplicate, false);
    assert.ok(results.voices > 0); assert.equal(results.muted, false); assert.equal(results.hidden, false);
    assert.deepEqual(errors, []);
    console.log('PASS', viewport.width, viewport.height, { ...metadata, defaultMix: results });
    await page.close();
  }
} finally {
  await browser?.close();
  server.kill();
}
