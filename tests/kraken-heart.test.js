import assert from 'node:assert/strict';
import test from 'node:test';
import { ADDONS } from '../src/content.js';
import {
  KRAKEN_DEVOUR_DURATION, KRAKEN_GRAB_WINDUP, KRAKEN_MOUTH, KRAKEN_ROAM, KRAKEN_SURFACE_Y, KRAKEN_TENTACLE_ROOT, KRAKEN_TERRITORY, KRAKEN_VERTICAL_REACH, krakenBarrierX, krakenTerritoryX, stepKraken,
} from '../src/gameplay/enemies/kraken.js';
import { KRAKEN_HEART, inkCooldown, stepKrakenHeart } from '../src/gameplay/kraken-heart.js';
import { damageMob, stepMobs, targetMobAt } from '../src/gameplay/mobs.js';
import { createGame, equippedAddon, moveInventoryStack } from '../src/gameplay/simulation.js';
import { isStackable } from '../src/inventory.js';
import { TILE, WATER } from '../src/world/generation.js';

function hostileSharkNear(game, dx) {
  const shark = game.world.mobs.find((mob) => mob.kind === 'shark');
  Object.assign(shark, { x: game.player.x + dx, y: game.player.y + 11, homeX: game.player.x + dx, homeY: game.player.y + 11,
    health: shark.maxHealth, respawn: 0, blind: 0, windup: 0.3 });
  return shark;
}

test('heart of the kraken is a chest accessory with configurable ink burst', () => {
  const heart = ADDONS['kraken-heart'];
  assert.equal(heart.addonSlot, 'chest');
  assert.deepEqual(Object.keys(heart.inkBurst).sort(), ['blindSeconds', 'cooldown', 'radius', 'threshold']);
  assert.equal(isStackable('kraken-heart'), false);

  const game = createGame();
  const free = game.inventory.backpack.findIndex((stack) => stack === null);
  game.inventory.backpack[free] = { id: 'kraken-heart', count: 1 };
  assert.equal(moveInventoryStack(game, null, { group: 'backpack', index: free }, { group: 'addon-chest', index: 0 }), true);
  assert.equal(equippedAddon(game, 'chest')?.id, 'kraken-heart');
});

test('ink burst blinds nearby foes once health drops below half, then recharges', () => {
  const game = createGame();
  const { player, world } = game;
  Object.assign(player, { x: 200 * TILE, y: WATER + 10 * TILE, health: 80 });
  const near = hostileSharkNear(game, 3 * TILE);
  const far = world.mobs.filter((mob) => mob.kind === 'shark')[1];
  Object.assign(far, { x: player.x + 40 * TILE, y: player.y, health: far.maxHealth, respawn: 0, blind: 0 });
  const effects = [];

  // Without the heart nothing happens.
  stepKrakenHeart(game, 1 / 60, effects);
  player.health = 30;
  assert.equal(stepKrakenHeart(game, 1 / 60, effects), false);

  game.progress.addons.chest = 'kraken-heart';
  player.health = 80;
  stepKrakenHeart(game, 1 / 60, effects);
  player.health = 60; // hit, but still above half
  assert.equal(stepKrakenHeart(game, 1 / 60, effects), false);
  player.health = 45; // hit that drops below half
  assert.equal(stepKrakenHeart(game, 1 / 60, effects), true);
  assert.equal(near.blind, KRAKEN_HEART.inkBurst.blindSeconds);
  assert.equal(near.windup, 0, 'blind cancels a pending attack');
  assert.ok(!(far.blind > 0), 'far foes are untouched');
  assert.ok(game.inkCloud);
  assert.ok(effects.some((effect) => /ink/.test(effect.message ?? '')));
  assert.equal(inkCooldown(game), KRAKEN_HEART.inkBurst.cooldown);

  // On cooldown, further hits do nothing.
  near.blind = 0;
  player.health = 30;
  assert.equal(stepKrakenHeart(game, 1 / 60, effects), false);
  assert.equal(near.blind, 0);

  // After the recharge it fires again.
  game.elapsed += KRAKEN_HEART.inkBurst.cooldown;
  player.health = 20;
  assert.equal(stepKrakenHeart(game, 1 / 60, effects), true);
  assert.ok(near.blind > 0);
});

test('blinded foes stop acting until the ink wears off', () => {
  const game = createGame();
  const { player, world } = game;
  Object.assign(player, { x: 200 * TILE, y: WATER + 10 * TILE });
  const shark = hostileSharkNear(game, 4 * TILE);
  world.mobs = [shark];
  shark.blind = 1;
  const startX = shark.x;
  for (let i = 0; i < 30; i++) stepMobs(world, player, 1 / 60, i / 60, null, false, game.enemies, game.effects);
  assert.equal(shark.x, startX);
  assert.ok(shark.blind > 0 && shark.blind < 1);
  for (let i = 0; i < 40; i++) stepMobs(world, player, 1 / 60, 1 + i / 60, null, false, game.enemies, game.effects);
  assert.equal(shark.blind, 0);
});

test('kraken territory edge is configurable, warns on approach and pulls trespassers back for one normal hit', () => {
  const game = createGame();
  const { world, player } = game;
  const kraken = world.mobs.find((mob) => mob.kind === 'kraken');
  const edge = krakenTerritoryX(kraken);
  assert.equal(edge, krakenBarrierX(kraken) + KRAKEN_TERRITORY.radius * TILE);
  world.mobs = [kraken];

  // Approaching the edge from inside the territory shows the warning once per cooldown.
  const effects = [];
  Object.assign(player, { x: edge - 2 * TILE, y: WATER + 20 * TILE, health: 100, dx: 0, dy: 0 });
  stepKraken(world, player, kraken, 1 / 60, 10, effects);
  assert.ok(kraken.territoryWarning > 0.5);
  assert.equal(effects.filter((effect) => effect.message === KRAKEN_TERRITORY.warningMessage).length, 1);
  stepKraken(world, player, kraken, 1 / 60, 11, effects);
  assert.equal(effects.filter((effect) => effect.message === KRAKEN_TERRITORY.warningMessage).length, 1);
  stepKraken(world, player, kraken, 1 / 60, 10 + KRAKEN_TERRITORY.warningCooldown, effects);
  assert.equal(effects.filter((effect) => effect.message === KRAKEN_TERRITORY.warningMessage).length, 2);

  // Far from the edge: no warning.
  player.x = kraken.x - 10 * TILE;
  stepKraken(world, player, kraken, 1 / 60, 30, effects);
  assert.equal(kraken.territoryWarning, 0);

  // Crossing the edge triggers a lash, wrap and tow followed by a release.
  player.x = edge;
  stepKraken(world, player, kraken, 1 / 60, 31, effects);
  player.x = edge + 1;
  const phases = [];
  let lastDistance = Infinity;
  let approached = true;
  for (let i = 0; i < 200; i++) {
    stepKraken(world, player, kraken, 1 / 60, 31 + i / 60, effects);
    if (!kraken.devour) break;
    if (phases.at(-1) !== kraken.devour.phase) phases.push(kraken.devour.phase);
    if (kraken.devour?.phase === 'pull') {
      const d = Math.hypot(player.x - (kraken.x + KRAKEN_MOUTH.x), player.y + player.height / 2 - (kraken.y + KRAKEN_MOUTH.y));
      if (d > lastDistance + 0.001) approached = false;
      lastDistance = d;
    }
  }
  assert.deepEqual(phases, ['lash', 'wrap', 'pull']);
  assert.ok(approached, 'player is pulled steadily toward the mouth');
  assert.equal(player.health, 100 - KRAKEN_TERRITORY.pullDamage);
  assert.equal(player.x, kraken.x + KRAKEN_MOUTH.x);
  assert.ok(player.dx < 0 && player.dy < 0);
  assert.ok(kraken.armRelease > 0);
  for (let i = 0; i < 90; i++) stepKraken(world, player, kraken, 1 / 60, 34 + i / 60, effects);
  assert.equal(player.health, 100 - KRAKEN_TERRITORY.pullDamage);
  assert.equal(kraken.devour, null);
  assert.ok(KRAKEN_DEVOUR_DURATION > 1.5);
});

test('the territory tow respects shields and releases the swimmer even during the final dive', () => {
  const { world, player, kraken } = grabSetup();
  const boundary = krakenTerritoryX(kraken);
  Object.assign(kraken, { lastPlayerX: boundary, health: kraken.maxHealth * .3 });
  Object.assign(player, { x: boundary + 1, y: WATER + 16, health: 100, wardShield: 10 });
  const effects = [];
  for (let i = 0; i < 160; i++) stepKraken(world, player, kraken, 1/60, i/60, effects);
  assert.equal(kraken.devour, null);
  assert.equal(kraken.stance, 'submerged');
  assert.ok(player.x < boundary);
  assert.equal(player.wardShield, 0);
  assert.equal(player.health, 86);
  assert.equal(player.damageSequence, 1);
});

test('kraken roams inside its lair box, presses toward the player and keeps the territory edge fixed', () => {
  const game = createGame();
  const { world, player } = game;
  const kraken = world.mobs.find((mob) => mob.kind === 'kraken');
  world.mobs = [kraken];
  const edge = krakenTerritoryX(kraken);
  const minX = kraken.homeX - KRAKEN_ROAM.forward * TILE;
  const maxX = kraken.homeX + KRAKEN_ROAM.back * TILE;
  const effects = [];
  let idleTravel = 0;
  let closest = kraken.x;
  // Idle: the player is far away, the Kraken drifts.
  Object.assign(player, { x: kraken.homeX - 60 * TILE, y: kraken.y, health: 100, godMode: true });
  for (let i = 0; i < 600; i++) {
    stepKraken(world, player, kraken, 1 / 60, i / 60, effects);
    idleTravel = Math.max(idleTravel, Math.abs(kraken.x - kraken.homeX), Math.abs(kraken.y - kraken.homeY));
  }
  assert.ok(idleTravel > TILE * 0.4, 'kraken is not frozen in place while idle');
  // Engaged: it pushes toward the player but never leaves the box.
  Object.assign(player, { x: kraken.homeX - 14 * TILE, y: kraken.homeY - 20 });
  for (let i = 0; i < 1200; i++) {
    player.health = 100;
    stepKraken(world, player, kraken, 1 / 60, 10 + i / 60, effects);
    assert.ok(kraken.x >= minX - 1e-6 && kraken.x <= maxX + 1e-6, 'x stays inside the lair');
    assert.ok(kraken.y >= KRAKEN_SURFACE_Y - 10 - 1e-6 && kraken.y <= WATER + 28 * TILE + 1e-6, 'y stays within surface-to-abyss bounds');
    closest = Math.min(closest, kraken.x);
    world.mobs = world.mobs.filter((mob) => mob === kraken);
  }
  assert.ok(closest < kraken.homeX - 2 * TILE, 'kraken advances toward the player');
  assert.equal(krakenTerritoryX(kraken), edge);
});

test('kraken enrages below half health and attacks with shorter windups', () => {
  const game = createGame();
  const { world, player } = game;
  const kraken = world.mobs.find((mob) => mob.kind === 'kraken');
  world.mobs = [kraken];
  Object.assign(player, { x: krakenBarrierX(kraken) - 90, y: kraken.y - 4 * TILE, health: 100, dx: 0, dy: 0 });
  const effects = [];
  Object.assign(kraken, { attackMode: 'idle', windup: 0, actionTime: 0, attackTimer: 0, attackIndex: 0 });
  stepKraken(world, player, kraken, 1 / 60, 0, effects);
  const calmWindup = kraken.windup;
  assert.equal(kraken.enraged ?? false, false);

  kraken.health = Math.floor(kraken.maxHealth * 0.4);
  Object.assign(kraken, { attackMode: 'idle', windup: 0, actionTime: 0, attackTimer: 0, attackIndex: 0 });
  stepKraken(world, player, kraken, 1 / 60, 0, effects);
  assert.equal(kraken.enraged, true);
  assert.ok(effects.some((effect) => effect.message === 'The Kraken is enraged!'));
  assert.ok(kraken.windup < calmWindup);
});

function grabSetup() {
  const game = createGame();
  const { world, player } = game;
  const kraken = world.mobs.find((mob) => mob.kind === 'kraken');
  world.mobs = [kraken];
  Object.assign(kraken, { attackMode: 'idle', windup: 0, actionTime: 0, attackTimer: 0, attackIndex: 0 });
  return { game, world, player, kraken };
}

test('kraken attack tentacles stay rooted in its head even when the player is far below', () => {
  const { world, player, kraken } = grabSetup();
  // Below the old 180px cutoff that used to spawn a free-floating tentacle at the player's depth.
  Object.assign(player, { x: kraken.x - 260, y: kraken.y + 250, health: 100, dx: 0, dy: 0 });
  const effects = [];
  let grabbed = false;
  let grabMode = false;
  for (let i = 0; i < 150; i++) {
    stepKraken(world, player, kraken, 1 / 60, i / 60, effects);
    if (kraken.tentacleTarget && kraken.attackMode !== 'idle') {
      assert.equal(kraken.tentacleTarget.ox, kraken.x + KRAKEN_TENTACLE_ROOT.x);
      assert.equal(kraken.tentacleTarget.oy, kraken.y + KRAKEN_TENTACLE_ROOT.y);
    }
    if (kraken.attackMode === 'grab') grabMode = true;
    if (kraken.grabbing) {
      grabbed = true;
      player.y += 3; // being dragged deeper must not move the root
    }
  }
  assert.ok(grabMode);
  assert.ok(grabbed);
});

test('kraken ignores players beyond its vertical reach instead of growing a detached arm', () => {
  const { world, player, kraken } = grabSetup();
  Object.assign(player, { x: kraken.x - 200, y: kraken.y + KRAKEN_VERTICAL_REACH + 80, health: 100 });
  for (let i = 0; i < 120; i++) stepKraken(world, player, kraken, 1 / 60, i / 60, []);
  assert.equal(kraken.engaged, false);
  assert.equal(kraken.attackMode, 'idle');
  assert.equal(player.health, 100);
});

test('kraken grab is telegraphed at a locked aim point and can be dodged', () => {
  const { world, player, kraken } = grabSetup();
  Object.assign(player, { x: kraken.x - 300, y: kraken.y, health: 100, dx: 0, dy: 0 });
  const effects = [];
  stepKraken(world, player, kraken, 1 / 60, 0, effects);
  assert.equal(kraken.attackMode, 'grab');
  assert.ok(kraken.windup >= KRAKEN_GRAB_WINDUP - 0.05, 'grab windup leaves time to react');
  assert.deepEqual(kraken.aim, { x: player.x, y: player.y + player.height / 2 });
  // Swim off the marked line during the windup.
  player.y += 90;
  for (let i = 0; i < 240; i++) stepKraken(world, player, kraken, 1 / 60, i / 60, effects);
  assert.equal(kraken.grabbing, false);
  assert.equal(player.health, 100);
});

test('striking the kraken or its gripping arm breaks the grab and pushes the player free', () => {
  const game = createGame();
  const { world, player } = game;
  const kraken = world.mobs.find((mob) => mob.kind === 'kraken');
  world.mobs = [kraken];
  Object.assign(kraken, { attackMode: 'idle', windup: 0, actionTime: 0, attackTimer: 0, attackIndex: 0 });
  Object.assign(player, { x: kraken.x - 300, y: kraken.y, health: 100, dx: 0, dy: 0 });
  const effects = [];
  for (let i = 0; i < 160 && !kraken.grabbing; i++) stepKraken(world, player, kraken, 1 / 60, i / 60, effects);
  assert.ok(kraken.grabbing);
  // The gripping arm is part of the hitbox: aiming at the player targets the Kraken.
  assert.equal(targetMobAt(game, player.x, player.y + player.height / 2), kraken);
  damageMob(world, kraken, 1, Math.PI, 0, effects);
  assert.equal(kraken.grabbing, false);
  assert.equal(kraken.segments, null);
  assert.ok(effects.some((effect) => effect.message === 'You broke free from the Kraken!'));
  stepKraken(world, player, kraken, 1 / 60, 3, effects);
  assert.ok(player.dy < 0 && player.dx < 0, 'freed player is pushed up and away');
  assert.equal(kraken.attackMode, 'idle');
});
