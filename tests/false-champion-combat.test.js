import test from 'node:test';
import assert from 'node:assert/strict';
import { MATERIAL } from '../src/content.js';
import { movePlayer } from '../src/gameplay/player.js';
import { createGame, transitionZone } from '../src/gameplay/simulation.js';
import { createFalseWarden, stepFalseWarden } from '../src/gameplay/enemies/false-warden.js';
import { createFalseWayfarer, stepFalseWayfarer } from '../src/gameplay/enemies/false-wayfarer.js';
import { createFalseScholar, stepFalseScholar, stepScholarProjectile } from '../src/gameplay/enemies/false-scholar.js';
import { TILE } from '../src/world/generation.js';
import { WATER_TEMPLE_INTERIOR, WATER_TEMPLE_ZONE } from '../src/world/water-temple-interior.js';

const dt = 1 / 60;
const { coliseumStartCol, coliseumCols, lowerFloorRow } = WATER_TEMPLE_INTERIOR;
const x = (coliseumStartCol + coliseumCols / 2) * TILE;
const y = lowerFloorRow * TILE;

function arena(distance) {
  const game = createGame();
  transitionZone(game, WATER_TEMPLE_ZONE);
  Object.assign(game.player, { x: x + distance, y: y - game.player.height, grounded: true, hurt: 0 });
  return game;
}

test('False Warden commits to the leap and lands facing forward even if the player crosses behind', () => {
  const { world, player } = arena(190);
  const warden = createFalseWarden(x, y, { attackTimer: 0 });
  stepFalseWarden(world, player, warden, 0.75, []);
  assert.ok(warden.leaping);
  assert.equal(warden.wardenAttack, null);
  player.x = warden.x - 20;
  const hp = player.health;
  stepFalseWarden(world, player, warden, 0.15, []);
  assert.equal(warden.wardenAttack?.kind, 'slam');
  assert.equal(warden.slamWave?.facing, 1);
  assert.equal(player.health, hp);
});

test('Wounded False Wayfarer retreats after a slash and can switch to the bow', () => {
  const { world, player } = arena(24);
  const archer = createFalseWayfarer(x, y, { attackTimer: 0 });
  archer.health = archer.maxHealth / 2;
  for (let i = 0; i < 80; i++) stepFalseWayfarer(world, player, archer, dt, []);
  assert.equal(archer.wayfarerAttack?.kind, 'bow');
  assert.equal(archer.facing, 1);
  assert.ok(archer.x < x - 60);
});

for (const [name, create, step, attack, beam, distance] of [
  ['Horizon Shot', createFalseWayfarer, stepFalseWayfarer, 'wayfarerAttack', 'horizonBeam', 140],
  ['Hyper Beam', createFalseScholar, stepFalseScholar, 'falseScholarAttack', 'hyperBeam', -140],
]) {
  test(name + ' fires along the locked preview, allowing a timed jump', () => {
    const { world, player } = arena(distance);
    const mob = create(x, y, { attackTimer: 0, spawnAnim: 0, horizonCooldown: 0, hyperBeamCooldown: 0 });
    const hp = player.health;
    let preview;
    for (let i = 0; i < 50; i++) {
      if (i === 27) preview = mob[attack].beam;
      movePlayer(world, player, { jump: i === 27, up: i >= 27 }, dt);
      step(world, player, mob, dt, []);
      if (mob[beam]) break;
    }
    assert.ok(preview);
    assert.deepEqual(mob[beam], preview);
    assert.equal(player.health, hp);
  });
}

test('New cover shortens the locked sightline and stops Horizon Shot', () => {
  const { world, player } = arena(140);
  const archer = createFalseWayfarer(x, y, { attackTimer: 0, horizonCooldown: 0 });
  const hp = player.health;
  for (let i = 0; i < 28; i++) stepFalseWayfarer(world, player, archer, dt, []);
  assert.ok(archer.wayfarerAttack.beam.endX > player.x);
  const wall = Math.floor((x + 64) / TILE);
  for (const row of [lowerFloorRow - 1, lowerFloorRow - 2]) world.grid[row * world.cols + wall] = MATERIAL.stone;
  stepFalseWayfarer(world, player, archer, dt, []);
  const preview = archer.wayfarerAttack.beam;
  assert.ok(preview.endX <= (wall + 1) * TILE);
  for (let i = 0; i < 14; i++) stepFalseWayfarer(world, player, archer, dt, []);
  assert.deepEqual(archer.horizonBeam, preview);
  assert.equal(player.health, hp);
});

test('Beast Codex shoots the five telegraphed angles and leaves room for a jump at combat range', () => {
  const { world, player } = arena(84);
  const mage = createFalseScholar(x, y, { attackTimer: 0, spawnAnim: 0 });
  mage.scholarCycle = 1;
  mage.beastTime = 8;
  const hp = player.health;
  let preview;
  for (let i = 0; i < 90; i++) {
    movePlayer(world, player, { jump: i === 31, up: i >= 31 }, dt);
    if (i < 40) stepFalseScholar(world, player, mage, dt, []);
    if (i === 30) {
      const { angle, fan } = mage.falseScholarAttack;
      preview = fan.map(offset => angle + offset);
      assert.equal(preview.length, 5);
    }
    if (preview && world.projectiles.length) {
      assert.deepEqual(world.projectiles.map(p => p.angle), preview);
      preview = null;
    }
    world.projectiles = world.projectiles.filter(p => stepScholarProjectile(world, player, p, dt, []));
  }
  assert.equal(preview, null);
  assert.equal(player.health, hp);
});
