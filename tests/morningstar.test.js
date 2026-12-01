import assert from 'node:assert/strict';
import test from 'node:test';
import { MORNINGSTAR } from '../src/content.js';
import { drawCaveEnemy } from '../src/cave-enemy-art.js';
import { SPAWN_CATEGORIES, spawnEnemyNear } from '../src/gameplay/enemy-spawner.js';
import {
  MORNINGSTAR_COOLDOWN,
  MORNINGSTAR_FLAIL_DURATION,
  MORNINGSTAR_MAX_RANGE,
  MORNINGSTAR_WINDUP,
  armoredSkeletonSpec,
  stepArmoredSkeleton,
} from '../src/gameplay/enemies/armored-skeleton.js';
import { damageMob } from '../src/gameplay/mobs.js';
import { beginMorningstarSwing, createGame, grantItem, releaseMorningstar, stepGame, useWeapon } from '../src/gameplay/simulation.js';
import { TILE, WEST_EXTENSION } from '../src/world/generation.js';
import { isDungeonMasonry } from '../src/world/island-cave.js';

test('morningstar armored skeleton spawns in deep dungeon and in Spawn menu', () => {
  const spawnIds = SPAWN_CATEGORIES.flatMap((c) => c.entries.map(([id]) => id));
  assert.ok(spawnIds.includes('armored-skeleton'), 'Spawn menu should include armored skeleton');

  const game = createGame();
  const placed = game.world.mobs.filter((m) => m.kind === 'armored-skeleton');
  assert.ok(placed.length >= 2, 'deep dungeon hosts armored skeletons');
  assert.ok(placed.some((m) => m.id === 'lower-armored'));
  assert.ok(placed.some((m) => m.id === 'vault-armored'));

  for (const mob of placed) {
    const col = Math.floor(mob.x / TILE) - WEST_EXTENSION;
    const row = Math.floor(mob.y / TILE);
    assert.ok(row >= 500, `${mob.id} must spawn in deep dungeon tiers`);
  }

  const spawned = spawnEnemyNear(game.world, game.player, 'armored-skeleton');
  assert.ok(spawned.mob, spawned.error);
  assert.equal(spawned.mob.health, armoredSkeletonSpec.maxHealth);
  assert.equal(spawned.mob.health, 12);
});

test('armored skeleton takes zero knockback and cannot be interrupted while swinging or flailing', () => {
  const game = createGame();
  const { world, player } = game;
  const mob = {
    kind: 'armored-skeleton',
    id: 'test-armored',
    x: 100,
    y: 200,
    homeX: 100,
    homeY: 200,
    dx: 0,
    dy: 0,
    facing: 1,
    grounded: true,
    health: 12,
    maxHealth: 12,
    attackTimer: 0,
    windup: 0,
    morningstarWindup: 0.2,
    flail: null,
  };
  world.mobs = [mob];

  // Hit with 250 knockback
  damageMob(world, mob, 3, 0, 250, game.effects);
  assert.equal(mob.dx, 0, 'zero horizontal knockback');
  assert.equal(mob.dy, 0, 'zero vertical knockback');
  assert.equal(mob.flee, 0, 'no fleeing');
  assert.equal(mob.morningstarWindup, 0.2, 'morningstar windup uninterrupted');

  mob.morningstarWindup = null;
  mob.flail = { progress: 0.4, angle: 0, facing: 1, hit: false };
  damageMob(world, mob, 2, Math.PI, 300, game.effects);
  assert.equal(mob.dx, 0);
  assert.equal(mob.dy, 0);
  assert.ok(mob.flail != null, 'flail throw uninterrupted by damage');
});

test('armored skeleton drops morningstar with 10% chance upon defeat', () => {
  const game = createGame();
  const { world } = game;

  // 1. Defeat with roll < 0.10 -> drops morningstar
  const mobA = {
    kind: 'armored-skeleton',
    id: 'test-drop-win',
    x: 150,
    y: 250,
    homeX: 150,
    homeY: 250,
    health: 2,
    maxHealth: 12,
  };
  world.mobs = [mobA];
  const winEffects = [];
  damageMob(world, mobA, 5, 0, 0, winEffects, { random: () => 0.05 });
  assert.equal(mobA.health, 0);
  const winDrop = winEffects.find((e) => e.drop);
  assert.ok(winDrop, 'should have dropped an item');
  assert.equal(winDrop.drop.id, MORNINGSTAR.id);
  assert.equal(winDrop.drop.count, 1);

  // 2. Defeat with roll >= 0.10 (e.g. 0.10, 0.50, 0.99) -> does NOT drop morningstar
  const mobB = {
    kind: 'armored-skeleton',
    id: 'test-drop-lose',
    x: 150,
    y: 250,
    homeX: 150,
    homeY: 250,
    health: 2,
    maxHealth: 12,
  };
  world.mobs = [mobB];
  const loseEffects = [];
  damageMob(world, mobB, 5, 0, 0, loseEffects, { random: () => 0.10 });
  assert.equal(mobB.health, 0);
  const loseDrop = loseEffects.find((e) => e.drop);
  assert.equal(loseDrop, undefined, 'must not drop morningstar at 0.10 or higher');

  // Edge check at 0.0999 -> drops
  const mobC = {
    kind: 'armored-skeleton',
    id: 'test-drop-edge',
    x: 150,
    y: 250,
    homeX: 150,
    homeY: 250,
    health: 2,
    maxHealth: 12,
  };
  world.mobs = [mobC];
  const edgeEffects = [];
  damageMob(world, mobC, 5, 0, 0, edgeEffects, { random: () => 0.099 });
  assert.equal(edgeEffects.find((e) => e.drop)?.drop.id, MORNINGSTAR.id);
});

test('morningstar weapon can be equipped in hotbar, swung by player, and hits enemies', () => {
  const game = createGame();
  const { world, player } = game;

  grantItem(game, MORNINGSTAR.id, 1);
  const slot = game.inventory.hotbar.findIndex((s) => s?.id === MORNINGSTAR.id);
  assert.ok(slot >= 0, 'morningstar added to hotbar');

  // Spawn enemy in front of player
  const target = {
    kind: 'spider',
    id: 'test-spider',
    x: player.x + 20,
    y: player.y + player.height / 2,
    homeX: player.x + 20,
    homeY: player.y + player.height / 2,
    health: 6,
    maxHealth: 6,
    dx: 0,
    dy: 0,
    grounded: true,
  };
  world.mobs = [target];

  const beforeHp = target.health;
  useWeapon(game, slot, target.x, target.y);
  assert.ok(game.attack != null, 'swing attack initiated');
  assert.equal(game.attack.kind, MORNINGSTAR.id);
  assert.ok(game.attack.flail, 'morningstar launches chained spike ball');

  // Advance game simulation to register attack hit
  for (let i = 0; i < 30; i++) {
    stepGame(game, {}, 1 / 60);
    if (target.health < beforeHp) break;
  }
  assert.ok(target.health < beforeHp, 'target took damage from morningstar');

  // Hold-to-swing charges reach up to reduced MORNINGSTAR.maxRange (48px); short tap does not reach distant targets
  const farMob = {
    kind: 'spider',
    id: 'far-spider',
    x: player.x + 42,
    y: player.y + player.height / 2,
    homeX: player.x + 42,
    homeY: player.y + player.height / 2,
    health: 10,
    maxHealth: 10,
    dx: 0,
    dy: 0,
    grounded: true,
  };
  world.mobs = [farMob];
  game.attack = null;
  game.morningstarCooldown = 0;

  // Quick tap (no hold) -> short reach (18px), cannot hit mob at 42px
  assert.equal(beginMorningstarSwing(game, slot, farMob.x, farMob.y), true);
  assert.ok(game.morningstarDraw != null, 'holding attack starts morningstar swing windup');
  releaseMorningstar(game);
  assert.equal(game.attack.flail.maxRange, MORNINGSTAR.minRange);
  for (let i = 0; i < 20; i++) stepGame(game, {}, 1 / 60);
  assert.equal(farMob.health, 10, 'short release should not reach distant enemy');

  // Spam protection: cannot start another morningstar swing until cooldown finishes
  assert.ok((game.morningstarCooldown ?? 0) > 0, 'cooldown remains active after quick tap flail ends');
  assert.equal(beginMorningstarSwing(game, slot, farMob.x, farMob.y), true);
  assert.equal(game.morningstarDraw, null, 'spam click during cooldown must not start a swing');
  for (let i = 0; i < 40; i++) stepGame(game, {}, 1 / 60);
  assert.equal(game.morningstarCooldown, 0);

  // Full hold (past 0.72s) -> keeps swinging (elapsed keeps advancing) and caps reach at MORNINGSTAR.maxRange (48px)
  assert.equal(beginMorningstarSwing(game, slot, farMob.x, farMob.y), true);
  for (let i = 0; i < 45; i++) stepGame(game, {}, 1 / 60);
  const atCharge = game.morningstarDraw.elapsed;
  assert.ok(atCharge >= MORNINGSTAR.drawTime);
  for (let i = 0; i < 30; i++) stepGame(game, {}, 1 / 60);
  assert.ok(game.morningstarDraw.elapsed > atCharge, 'morningstar must keep swinging after reaching max charge');
  releaseMorningstar(game);
  assert.equal(game.attack.flail.maxRange, MORNINGSTAR.maxRange);
  for (let i = 0; i < 40; i++) {
    stepGame(game, {}, 1 / 60);
    if (farMob.health < 10) break;
  }
  assert.ok(farMob.health < 10, 'fully charged morningstar hits enemy within reduced 48px reach');

  // Wall collision: morningstar cannot pass through solid blocks to hit enemies behind a wall
  const wallTx = Math.floor((player.x + 24) / TILE);
  const wallTy = Math.floor((player.y + player.height / 2) / TILE);
  const prevTile = game.world.chunks.get(`${Math.floor(wallTx / 32)},${Math.floor(wallTy / 32)}`)?.tiles;
  void prevTile;
  // Place a solid stone wall between player and mob at +42px
  game.world.edits.set(`${Math.floor(wallTx / 32)},${Math.floor(wallTy / 32)}`, new Map([[((wallTy % 32) * 32) + (wallTx % 32), 2]]));
  game.world.chunks.delete(`${Math.floor(wallTx / 32)},${Math.floor(wallTy / 32)}`);
  farMob.health = 10;
  farMob.x = player.x + 42;
  game.attack = null;
  game.morningstarCooldown = 0;
  assert.equal(beginMorningstarSwing(game, slot, farMob.x, farMob.y), true);
  for (let i = 0; i < 45; i++) {
    stepGame(game, {}, 1 / 60);
    farMob.x = player.x + 42;
  }
  releaseMorningstar(game);
  for (let i = 0; i < 40; i++) {
    stepGame(game, {}, 1 / 60);
    farMob.x = player.x + 42;
  }
  assert.equal(farMob.health, 10, 'morningstar must not go through solid blocks to hit enemies');
  assert.ok(MORNINGSTAR.maxRange < MORNINGSTAR_MAX_RANGE, 'player morningstar reach is reduced');

  // Spinning contact: holding LMB deals small chip damage when an enemy touches the spinning spike ball
  const spinMob = {
    kind: 'spider',
    id: 'spin-spider',
    x: player.x + 12,
    y: player.y + player.height / 2,
    homeX: player.x + 12,
    homeY: player.y + player.height / 2,
    health: 10,
    maxHealth: 10,
    dx: 0,
    dy: 0,
    grounded: true,
  };
  world.mobs = [spinMob];
  game.attack = null;
  game.morningstarCooldown = 0;
  assert.equal(beginMorningstarSwing(game, slot, spinMob.x, spinMob.y), true);
  for (let i = 0; i < 15; i++) {
    stepGame(game, {}, 1 / 60);
    spinMob.x = player.x + 12;
  }
  assert.ok(spinMob.health < 10 && spinMob.health >= 6, `expected light chip damage while swinging, got ${spinMob.health}`);
  assert.ok(game.morningstarDraw != null, 'still holding morningstar swing without releasing');
});

test('armored skeleton renders horned steel helm, chestplate, and morningstar flail/windup', () => {
  const fills = [];
  const rect = (x, y, w, h, color) => {
    fills.push({ x, y, w, h, color });
  };
  const polygon = (_pts, color) => {
    fills.push({ color, poly: true });
  };
  const ctx = {
    save() {},
    restore() {},
    scale() {},
    translate() {},
    rotate() {},
  };

  // Idle state
  const mob = {
    kind: 'armored-skeleton',
    facing: 1,
    dx: 0,
    dy: 0,
    phase: 0,
    flail: null,
    morningstarWindup: null,
  };
  drawCaveEnemy(ctx, rect, polygon, mob, 0);

  // Horns & iron armor
  assert.ok(fills.some((f) => f.color === '#d8cfb8'), 'renders bone horn');
  assert.ok(fills.some((f) => f.color === '#4f5866'), 'renders steel armor');
  assert.ok(fills.some((f) => f.color === '#ff7357'), 'renders glowing eyes');

  // Windup spin state
  fills.length = 0;
  mob.morningstarWindup = 0.3;
  drawCaveEnemy(ctx, rect, polygon, mob, 0);
  assert.ok(fills.some((f) => f.color === '#7a5438'), 'renders wooden morningstar haft');
  assert.ok(fills.some((f) => f.color === '#8f9cab' || f.color === '#5e6875'), 'renders spinning morningstar chain');

  // Flail throw state
  fills.length = 0;
  mob.morningstarWindup = null;
  mob.flail = { progress: 0.5, angle: 0, hit: false };
  drawCaveEnemy(ctx, rect, polygon, mob, 0);
  assert.ok(fills.some((f) => f.color === '#d8e0eb'), 'renders spiked ball highlights');
});
