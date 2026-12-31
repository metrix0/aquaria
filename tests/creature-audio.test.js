import test from 'node:test';
import assert from 'node:assert/strict';
import pack from '../src/audio/packs/creatures.js';
import { bossIds } from '../src/audio/director.js';
import { stepCreatureAudio, queueCreatureDamage, receiveCreatureHealth, receiveCreatureDefeat } from '../src/gameplay/enemies/creature-audio.js';

const mob = (kind, state = {}) => ({ id: kind, kind, x: 40, y: 50, health: 100, phase: 1, ...state });
function fixture(mobs) {
  const game = { world: { mobs }, player: { x: 0, y: 40, height: 20 } };
  const sounds = [];
  const tick = (playing = true) => stepCreatureAudio(game, .016, playing, (id, options) => sounds.push({ id, ...options }));
  tick();
  return { game, sounds, tick };
}
const ids = sounds => sounds.map(sound => sound.id);

test('every director boss has an introduction and common attacks have three variations', () => {
  for (const id of bossIds) assert.ok(pack['sfx.boss.' + id + '.intro'], id);
  for (const [id, cue] of Object.entries(pack)) {
    assert.equal(cue.bus, 'sfx', id);
    assert.ok(cue.radius > 0 && cue.priority > 0, id);
    if (id.endsWith('.attack') || id.endsWith('.hit')) assert.equal(cue.files.length, 3, id);
  }
});

test('Kraken attacks, devour phases and implosion play once for each state edge', () => {
  const kraken = mob('kraken', { attackMode: 'idle', windup: 0 });
  const { tick, sounds } = fixture([kraken]);
  kraken.attackMode = 'tackle'; kraken.windup = .52; tick(); tick();
  kraken.windup = 0; tick(); tick();
  kraken.strikeImpact = true; tick(); tick();
  kraken.attackMode = 'ink-burst'; kraken.windup = .48; tick();
  kraken.attackMode = 'idle'; kraken.windup = 0; tick();
  kraken.devour = { phase: 'lash' }; tick();
  kraken.devour.phase = 'wrap'; tick();
  kraken.devour.phase = 'pull'; tick();
  kraken.devour = null; tick(); tick();
  kraken.enraged = true; tick(); tick();
  kraken.health = 0; kraken.deathImploded = true; tick(); tick();
  assert.deepEqual(ids(sounds), [
    'sfx.creature.kraken.telegraph', 'sfx.creature.kraken.attack', 'sfx.boss.kraken.tackle',
    'sfx.creature.kraken.telegraph', 'sfx.boss.kraken.ink-burst',
    'sfx.boss.kraken.devour-lash', 'sfx.boss.kraken.grab', 'sfx.boss.kraken.devour-pull',
    'sfx.boss.kraken.release', 'sfx.boss.kraken.enrage', 'sfx.boss.kraken.implosion',
  ]);
  assert.ok(sounds.every(sound => sound.emitter === 'kraken' && sound.position.x === 40));
});

test('Kraken lash and grip have distinct cues and a miss ends silently', () => {
  for (const connects of [true, false]) {
    const tip = { x: 15, y: 48, ox: 470, oy: 40 };
    const kraken = mob('kraken', { x: 480, attackMode: 'grab', tentacleTarget: tip });
    const { tick, sounds } = fixture([kraken]);
    kraken.windup = .52; tick();
    kraken.windup = 0; tick(); tick();
    kraken.grabbing = connects; tick(); tick();
    kraken.grabbing = false; kraken.attackTimer = 2.2; tick(); tick();
    assert.deepEqual(ids(sounds), [
      'sfx.creature.kraken.telegraph', 'sfx.creature.kraken.attack',
      ...(connects ? ['sfx.boss.kraken.grab', 'sfx.boss.kraken.release'] : []),
    ]);
    for (const sound of sounds.slice(2)) assert.deepEqual(sound.position, { x: 15, y: 48 });
  }
});

test('Gatekeeper windup, actual strike, bypass grab and enrage use positional cues', () => {
  const gate = mob('gatekeeper', { gatePhase: 'idle', awakened: true });
  const { game, tick, sounds } = fixture([gate]);
  gate.gatePhase = 'windup'; gate.gateKind = 'slam'; tick();
  gate.gatePhase = 'impact'; tick(); tick();
  gate.gatePhase = 'windup'; gate.gateKind = 'crush'; tick();
  gate.gatePhase = 'impact'; tick(); tick();
  gate.gatePhase = 'awakening'; gate.gateEnraged = true; tick();
  game.world.gatekeeperGrab = { x: 20, y: 50, time: 0 }; tick(); tick();
  assert.deepEqual(ids(sounds), ['sfx.creature.gatekeeper.telegraph', 'sfx.boss.gatekeeper.slam',
    'sfx.creature.gatekeeper.telegraph', 'sfx.boss.gatekeeper.fist',
    'sfx.boss.gatekeeper.enrage', 'sfx.boss.gatekeeper.grab']);
  assert.equal(sounds.at(-1).position.x, 20);
});

test('confirmed death survives removal, ignores poison chip and stays in its world', () => {
  const shark = mob('shark');
  const { game, tick, sounds } = fixture([shark]);
  shark.health = 95; queueCreatureDamage(game.world, shark, 100, true); tick();
  shark.health = 80; queueCreatureDamage(game.world, shark, 95, false); tick();
  shark.health = 0; queueCreatureDamage(game.world, shark, 80, false);
  game.world.mobs.length = 0; tick(); tick();
  assert.deepEqual(ids(sounds), ['sfx.creature.shark.hit', 'sfx.creature.shark.death']);
  const other = { mobs: [] };
  queueCreatureDamage(other, shark, 80, false); tick();
  game.world = other; tick();
  assert.equal(sounds.length, 2);
});

test('guest confirmed damage is independent from prediction and an ack cannot repeat death', () => {
  const fish = mob('fish', { enemyType: { name: 'Lanternfish' } });
  const { game, tick, sounds } = fixture([fish]);
  game.world.combatReplica = true;
  receiveCreatureHealth(game.world, { ...fish });
  fish.health = 90; tick();
  assert.equal(sounds.length, 0);
  receiveCreatureHealth(game.world, { ...fish }); tick();
  receiveCreatureDefeat(game.world, fish.id, { x: 42, y: 50 }); tick();
  receiveCreatureHealth(game.world, { ...fish, health: 0 }); tick();
  assert.deepEqual(ids(sounds), ['sfx.creature.lanternfish.hit', 'sfx.creature.lanternfish.death']);
});

test('pause and distance suppress stale attacks', () => {
  const bat = mob('blood-bat', { attackTimer: 0 });
  const { game, tick, sounds } = fixture([bat]);
  bat.attackTimer = 1.15; tick(false); tick(); tick();
  assert.equal(sounds.length, 0);
  bat.attackTimer = 0; tick(); bat.attackTimer = 1.15; tick(); tick();
  assert.deepEqual(ids(sounds), ['sfx.creature.blood-bat.attack']);
  game.player.x = 5000; bat.attackTimer = 0; tick(); bat.attackTimer = 1.15; tick();
  assert.equal(sounds.length, 1);
});

test('quiet friendly creatures do not generate periodic phantom audio', () => {
  const fish = mob('fish', { phase: 0 });
  const { tick, sounds } = fixture([fish]);
  for (let i=0; i<1500; i++) tick();
  assert.equal(sounds.length, 0);
});

test('Geode Maw plays one release per move, follows the closest spire and stays silent after a cancelled charge', () => {
  const maw = mob('geode-maw', { mawPhase: 'dormant', x: 465 });
  const { game, sounds, tick } = fixture([maw]);
  const step = (mawPhase, extra = {}) => {
    Object.assign(maw, { mawPhase, windup: mawPhase === 'windup' ? .65 : 0 }, extra);
    tick();
    tick(); // repeated guest snapshots
  };
  step('wake', { awakened: true });
  step('windup', { mawMove: 'ram' });
  step('dormant', { awakened: false });
  assert.deepEqual(ids(sounds), ['sfx.creature.geode-maw.telegraph']);
  sounds.length = 0;
  step('wake', { awakened: true, mawHot: true });
  for (const mawMove of ['spires', 'quake', 'ram']) {
    step('windup', { mawMove, mawMarks: [100, 24, 176] });
    step('attack');
    step('recover');
  }
  maw.x = 80;
  maw.health = 40;
  queueCreatureDamage(game.world, maw, 60, false);
  tick();
  maw.health = 0;
  queueCreatureDamage(game.world, maw, 40, false);
  game.world.mobs.length = 0;
  tick();
  assert.deepEqual(ids(sounds), ['sfx.boss.geode-maw.enrage',
    ...['spires', 'quake', 'ram'].flatMap(move => ['sfx.creature.geode-maw.telegraph', 'sfx.boss.geode-maw.' + move]),
    'sfx.creature.geode-maw.hit', 'sfx.creature.geode-maw.death']);
  assert.deepEqual(sounds.slice(1, 5).map(s => s.position.x), [24, 24, 465, 465]);
});
