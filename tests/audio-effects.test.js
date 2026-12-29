import test from 'node:test';
import assert from 'node:assert/strict';
import { createAudioEngine } from '../src/audio/engine.js';
import { stepCreatureAudio } from '../src/gameplay/enemies/creature-audio.js';
import { createWorldAudio } from '../src/gameplay/world-audio.js';

function fixture(cues = {}) {
  const sources = [], gains = [], pans = [];
  function parameter(value) {
    return { value, cancelAndHoldAtTime() {}, linearRampToValueAtTime(to) { this.target = to; } };
  }
  const node = { connect() {}, disconnect() {} };
  const ctx = {
    currentTime: 0, state: 'running',
    createGain() { const gain = parameter(1); gains.push(gain); return { ...node, gain }; },
    createStereoPanner() { const pan = parameter(0); pans.push(pan); return { ...node, pan }; },
    createBiquadFilter: () => ({ ...node, frequency: parameter(0), gain: parameter(0) }),
    createDynamicsCompressor: () => ({ ...node, threshold: {}, knee: {}, ratio: {} }),
    createBufferSource: () => ({ ...node, playbackRate: {}, start() { sources.push(this.buffer.file); } }),
    decodeAudioData: async file => ({ file, length: 1, numberOfChannels: 1 }),
  };
  const engine = createAudioEngine({
    contextFactory: () => ctx,
    registry: { step: { bus: 'sfx', radius: 100, files: ['a', 'b', 'c'] }, ...cues },
    fetcher: async file => ({ ok: true, arrayBuffer: async () => file.split('/').at(-1) }),
    random: () => 0,
  });
  return { engine, ctx, gains, pans, sources };
}

test('a distant transient starts at the correct level and pan, then follows the listener smoothly', async () => {
  const { engine, gains, pans } = fixture();
  await engine.unlock();
  assert.ok(await engine.play('step', { position: { x: 75, y: 0 } }));
  assert.equal(gains.at(-1).value, .125);
  assert.equal(pans[0].value, 1);
  engine.setListener({ x: 75, y: 0 });
  assert.equal(gains.at(-1).target, 1);
  assert.equal(pans[0].target, 0);
});

test('a run of steps cycles through every take without immediate repeats, even at the cycle boundary', async () => {
  const { engine, ctx, sources } = fixture();
  await engine.unlock();
  for (let i = 0; i < 9; i++) {
    ctx.currentTime += .2;
    assert.ok(await engine.play('step'));
  }
  for (let i = 0; i < 9; i += 3) assert.equal(new Set(sources.slice(i, i + 3)).size, 3);
  assert.ok(sources.every((file, i) => file !== sources[i - 1]));
});

test('cold effect bursts reserve capacity for warnings and do not silence a retry', async () => {
  const cue = (file, priority) => ({ bus: 'sfx', files: [file], priority, cooldown: 1 });
  const { engine, sources } = fixture({
    ...Object.fromEntries([1, 2, 3, 4, 5].map(n => [n, cue('hit' + n, 1)])),
    oxygen: cue('heartbeat', 4), death: cue('death', 5), extra: cue('extra', 4),
  });
  await engine.unlock();
  const burst = ['1', '2', '3', '4', '5', 'oxygen', 'death', 'extra'];
  assert.deepEqual(await Promise.all(burst.map(id => engine.play(id))),
    [true, true, true, true, false, true, true, false]);
  assert.ok(sources.includes('heartbeat') && sources.includes('death'));
  assert.equal(await engine.play('5'), true);
  assert.equal(await engine.play('death'), false);
});

test('a slow first decode cannot echo after the next stride', async () => {
  const { engine, ctx, sources } = fixture();
  await engine.unlock();
  let release;
  const wait = new Promise(resolve => { release = resolve; });
  const decode = ctx.decodeAudioData;
  ctx.decodeAudioData = async file => {
    if (file === 'a') await wait;
    return decode(file);
  };
  const first = engine.play('step');
  ctx.currentTime += .2;
  assert.ok(await engine.play('step'));
  release();
  assert.equal(await first, false);
  assert.deepEqual(sources, ['b']);
});

test('a waking mimic opens once across simulation and world updates', () => {
  const mimic = { kind: 'mimic', id: 3, x: 45, y: 40, health: 10, awakened: false };
  const game = { world: { mobs: [mimic] }, player: { x: 0, y: 40, height: 20 } };
  const heard = [];
  const play = id => heard.push(id);
  const world = createWorldAudio({ setLoop() {} }, play);
  for (const awake of [false, true, true]) {
    mimic.awakened = awake;
    stepCreatureAudio(game, .016, true, play);
    world(game, true);
  }
  assert.deepEqual(heard, ['sfx.world.mimic.open']);
});

test('watching ship and creature state together gives one sound per pirate event', () => {
  const ship = { id: 's', x: 45, y: 50, fuse: 0, recoil: 0 };
  const captain = { kind: 'pirate-captain', pirateShipId: 's', atHelm: true, health: 50, x: 55, y: 50 };
  const pirates = { ship, blasts: [] };
  const game = { world: { mobs: [captain], pirates }, player: { x: 0, y: 40, height: 20 } };
  const heard = [];
  const play = id => heard.push(id);
  const world = createWorldAudio({ setLoop() {} }, play);
  const tick = () => { stepCreatureAudio(game, .016, true, play); world(game, true); };
  tick();
  ship.fuse = 1; tick();
  ship.fuse = 0; ship.recoil = .35; tick();
  pirates.blasts.push({ kind: 'splash', x: 25, y: 50, age: .02 }); tick(); tick();
  pirates.blasts.push({ kind: 'fire', x: 28, y: 50, age: .02 }); tick();
  ship.sinking = .1; tick();
  assert.deepEqual(heard, ['sfx.boss.pirate-captain.fuse', 'sfx.boss.pirate-captain.cannon',
    'sfx.boss.pirate-captain.cannon-splash', 'sfx.boss.pirate-captain.cannon-impact', 'sfx.boss.pirate-captain.sink']);
});
