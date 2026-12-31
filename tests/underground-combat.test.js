import test from 'node:test';
import assert from 'node:assert/strict';
import { MATERIAL } from '../src/content.js';
import { bossEncounter } from '../src/gameplay/boss-encounter.js';
import { damageMob, mobSpec, resetHostiles, stepCaveEnemy, stepMobs } from '../src/gameplay/mobs.js';
import { createGame } from '../src/gameplay/simulation.js';
import { encodeSave, decodeSave } from '../src/save.js';
import { editTile } from '../src/world.js';
import { TILE } from '../src/world/generation.js';

const dt = 1 / 60;

// Exercise the real rooms and generated enemy templates. Isolate the attacker
// and hold the victim still so a miss cannot be caused by incidental knockback.
function encounter(id, distance) {
  const game = createGame();
  const { world, player, effects } = game;
  const mob = world.mobs.find(m => m.id === id);
  assert.ok(mob, id);
  mob.attackTimer = 0;
  Object.assign(player, { x: mob.x + distance, y: mob.y - player.height, grounded: true, health: 100 });
  const tick = () => stepCaveEnemy(world, player, mob, dt, effects);
  function until(condition, frames = 180) {
    for (let i = 0; i < frames && !condition(); i++) tick();
    assert.ok(condition(), id + ' did not reach ' + condition);
  }
  return { game, world, player, mob, effects, tick, until };
}

test('all five Undergrounds attacks show a windup before striking an exposed player', () => {
  for (const id of ['abyss-mimic', 'prison-keeper', 'watch-stalker', 'prison-knight', 'hollow-king']) {
    const { mob, player, until } = encounter(id, id === 'watch-stalker' ? 0 : 30);
    until(() => mob.windup > 0);
    assert.ok(mob.windup >= .3, id);
    until(() => !mob.windup, 60);
    assert.equal(player.health, 100, id);
    until(() => player.health < 100, 60);
    assert.equal(player.health, 100 - mobSpec(mob).damage, id);
  }
});

test('crystal mimic stays disguised at range, springs past a sidestep and respawns disguised', () => {
  const { game, mob, player, world, effects, tick, until } = encounter('abyss-mimic', 60);
  tick();
  assert.equal(mob.awakened, false);
  player.x = mob.x + 30;
  until(() => mob.windup > 0);
  player.x = mob.x - 35;
  until(() => mob.dash > 0);
  until(() => mob.dash === 0);
  assert.ok(mob.x > mob.homeX + 2 * TILE);
  assert.equal(player.health, 100);

  damageMob(world, mob, mob.health, 0, 0, effects);
  assert.ok(mob.respawn > 0);
  mob.respawn = dt;
  player.x += 1000;
  stepMobs(world, player, dt, 0, false, false, game.enemies, effects);
  assert.equal(mob.health, mob.maxHealth);
  assert.equal(mob.awakened, false);
  assert.equal(mob.x, mob.homeX);
});

test('the lantern pulse rallies an exposed skeleton but cannot pass through a wall', () => {
  for (const blocked of [false, true]) {
    const { mob, player, world, until } = encounter('prison-keeper', 30);
    const ally = world.mobs.find(m => m.id === 'prison-guard');
    ally.attackTimer = 3;
    until(() => mob.windup > 0);
    if (blocked) {
      const x = Math.floor(mob.x / TILE) + 3;
      for (let y = mob.y / TILE - 3; y < mob.y / TILE; y++) editTile(world, x, y, MATERIAL.stone);
    }
    until(() => mob.shock > 0);
    assert.equal(Boolean(ally.lastSeenPlayer), !blocked);
    assert.equal(ally.attackTimer < 1, !blocked);
    player.x = mob.x - 90;
    until(() => mob.shock === 0);
    assert.equal(player.health, 100);
  }
});

test('stepping clear of a ceiling ambush works, and resetting after landing re-arms the drop', () => {
  const { player, world, mob, until } = encounter('watch-stalker', 0);
  until(() => mob.windup > 0);
  assert.ok(mob.y < mob.homeY - 3 * TILE);
  player.x += 3 * TILE;
  until(() => mob.airborne);
  until(() => mob.grounded && !mob.airborne);
  assert.equal(player.health, 100);
  resetHostiles(world);
  player.x = mob.homeX;
  until(() => mob.windup > 0);
  until(() => mob.airborne);
  until(() => mob.grounded && !mob.airborne);
  assert.equal(player.health, 100 - mobSpec(mob).damage);
});

test('knight locks the hook direction and newly built cover interrupts the cast', () => {
  const { world, player, mob, until } = encounter('prison-knight', 114);
  until(() => mob.windup > 0);
  const aim = mob.dashDx;
  assert.ok(aim > 114);
  player.x -= TILE;
  const x = Math.floor(mob.x / TILE) + 3;
  for (let y = mob.y / TILE - 3; y < mob.y / TILE; y++) editTile(world, x, y, MATERIAL.stone);
  until(() => mob.dash > 0);
  assert.equal(mob.dashDx, aim);
  until(() => mob.dash === 0, 15);
  assert.equal(player.health, 100);
});

test('the Hollow King waits on his throne, alternates a jumpable wave with a lunge and stays defeated', () => {
  const { game, mob, world, player, effects, tick, until } = encounter('hollow-king', 140);
  tick();
  assert.equal(bossEncounter(game), null);
  player.x = mob.x + 75;
  until(() => mob.windup > 0);
  const firstWindup = mob.windup;
  assert.equal(bossEncounter(game).phase, 1);
  until(() => mob.shock > 0);
  player.y -= 2 * TILE;
  player.grounded = false;
  until(() => mob.shock === 0);
  assert.equal(player.health, 100);
  player.y = mob.y - player.height;
  player.grounded = true;

  damageMob(world, mob, mob.maxHealth / 2, 0, 0, effects);
  assert.equal(bossEncounter(game).phase, 2);
  until(() => mob.windup > 0);
  assert.ok(mob.windup < firstWindup);
  until(() => mob.dash > 0);
  until(() => player.health < 100);
  damageMob(world, mob, mob.health, 0, 0, effects);
  assert.equal(bossEncounter(game), null);
  assert.ok(world.soulRewards.some(r => r.id === mob.id && r.type === 'greater'));
  assert.ok(effects.some(e => e.drop?.id === 'morningstar'));
  const restored = createGame(decodeSave(encodeSave(game)));
  assert.ok(!restored.world.mobs.some(m => m.id === mob.id));
  assert.ok(restored.world.mobs.some(m => m.kind === 'gatekeeper'));
});
