import assert from 'node:assert/strict';
import test from 'node:test';
import { createBossTracker, isBossWindingUp } from '../src/boss-hud.js';
import { createGame } from '../src/gameplay/simulation.js';
import { movePlayer } from '../src/gameplay/player.js';
import { stepCaveHazard } from '../src/gameplay/mobs.js';
import { stepTempleGuardian } from '../src/gameplay/enemies/temple-guardian.js';
import { stepTemplePriest } from '../src/gameplay/enemies/temple-priest.js';
import { stepWreckGhost } from '../src/gameplay/enemies/wreck-ghost.js';

const dt = 1 / 60;
const temple = [['temple-guardian', stepTempleGuardian], ['temple-priest', stepTemplePriest]];

test('boss focus holds between crossing enemies, yields to a windup and clears on defeat', () => {
  const serpent = { id: 'a', kind: 'jade-serpent', x: 90, y: 0, engaged: true, health: 16, maxHealth: 16 };
  const sentinel = { id: 'b', kind: 'temple-guardian', x: 100, y: 0, awakened: true, health: 34, maxHealth: 34 };
  const game = { player: { x: 0, y: 0, height: 23 }, world: { mobs: [serpent, sentinel] } };
  const tracker = createBossTracker();
  tracker.update(game, 0);
  serpent.x = 113;
  tracker.update(game, .2);
  assert.equal(tracker.encounter.mob, serpent);
  sentinel.windup = .5;
  tracker.update(game, .4);
  assert.equal(tracker.encounter.mob, sentinel);
  assert.equal(tracker.enteredAt, 0);
  sentinel.health = 0;
  tracker.update(game, .41);
  assert.equal(tracker.encounter.mob, serpent);
  serpent.engaged = false;
  tracker.update(game, .6);
  assert.equal(tracker.encounter, null);
});

test('the captain commits the spectral hand before it can drain health or air', () => {
  const { world, player, effects } = createGame();
  const captain = world.mobs.find(m => m.kind === 'ghost' && m.resident);
  Object.assign(player, { x: captain.x + 28, y: captain.y - player.height / 2 });
  const air = player.oxygen;
  for (let i = 0; i < 70; i++) {
    stepWreckGhost(world, player, captain, dt, i * dt, effects);
    if (i === 12) {
      assert.equal(captain.ghostAttack, 'hand');
      assert.ok(isBossWindingUp(captain));
      player.x = captain.x - 28;
    }
  }
  assert.equal(isBossWindingUp(captain), false);
  assert.equal(player.health, 100);
  assert.equal(player.oxygen, air);
});

test('crossing behind the sentinel or priest during a melee windup evades the swing', () => {
  const { world, player } = createGame();
  world.jungleCultAggro = true;
  for (const [kind, step] of temple) {
    const mob = world.mobs.find(m => m.kind === kind);
    Object.assign(mob, { awakened: true, attackTimer: 0 });
    Object.assign(player, { x: mob.x + 25, y: mob.y - player.height });
    step(world, player, mob, dt, []);
    assert.ok(isBossWindingUp(mob));
    assert.ok(mob.windup >= .4);
    player.x = mob.x - 25;
    for (let i = 0; i < 40; i++) step(world, player, mob, dt, []);
    assert.equal(isBossWindingUp(mob), false);
    assert.equal(player.health, 100);
  }
});

test('temple volleys hit a stationary player but allow a base jump at range in both phases', () => {
  const { world, player } = createGame();
  world.jungleCultAggro = true;
  const room = world.mobs.find(m => m.kind === 'temple-priest');
  for (const [kind, step] of temple) {
    const original = world.mobs.find(m => m.kind === kind);
    for (const phase of [1, 2]) for (const jump of [false, true]) {
      // Use the long level sanctum floor to isolate the projectile pattern.
      const mob = { ...original, x: room.x, y: room.y, homeX: room.x, homeY: room.y,
        health: original.maxHealth / phase, awakened: true, attackTimer: 0 };
      const p = { ...player, x: room.x - 180, y: room.y - player.height, grounded: true };
      world.projectiles = [];
      step(world, p, mob, dt, []);
      const { angles } = mob.volley;
      assert.equal(angles.length, phase === 1 ? 3 : 5);
      for (let i = 0; i < 60 && isBossWindingUp(mob); i++) step(world, p, mob, dt, []);
      assert.equal(world.projectiles.length, angles.length);
      for (const [i, bolt] of world.projectiles.entries()) {
        const speed = Math.hypot(bolt.dx, bolt.dy);
        assert.ok(speed > 0);
        assert.ok(Math.abs(bolt.dx / speed - Math.cos(angles[i])) < 1e-9);
        assert.ok(Math.abs(bolt.dy / speed - Math.sin(angles[i])) < 1e-9);
      }
      for (let i = 0; i < 100; i++) {
        movePlayer(world, p, { jump: jump && i === 30, up: jump && i >= 30 }, dt);
        world.projectiles = world.projectiles.filter(b => stepCaveHazard(world, p, b, dt, []));
      }
      assert.equal(p.health === 100, jump, kind + ' phase ' + phase);
    }
  }
});

test('the priest signals two orbs after blinking and fires from the new position', () => {
  const { world, player } = createGame();
  world.jungleCultAggro = true;
  const mob = world.mobs.find(m => m.kind === 'temple-priest');
  Object.assign(mob, { attackIndex: 2, awakened: true, attackTimer: 0 });
  Object.assign(player, { x: mob.x - 96, y: mob.y - player.height });
  stepTemplePriest(world, player, mob, dt, []);
  assert.ok(mob.blinkFlash > 0 && mob.x > mob.homeX);
  assert.ok(mob.orbWindup > 0);
  assert.equal(mob.volley.angles.length, 2);
  assert.equal(world.projectiles.length, 0);
  const origin = mob.x + mob.volley.x;
  player.x = mob.x + 20;
  for (let i = 0; i < 60 && isBossWindingUp(mob); i++) stepTemplePriest(world, player, mob, dt, []);
  assert.equal(world.projectiles.length, 2);
  assert.ok(world.projectiles.every(b => b.x === origin && b.dx < 0));
});
