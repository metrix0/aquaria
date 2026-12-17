import test from 'node:test';
import assert from 'node:assert/strict';

import { PINK_DOLPHIN_KNOCKBACK, PINK_DOLPHIN_WINDUP_DURATION, pinkDolphinSpec, stepPinkDolphin } from '../src/gameplay/enemies/pink-dolphin.js';
import { SPAWN_CATEGORIES, spawnEnemyNear } from '../src/gameplay/enemy-spawner.js';
import { createGame } from '../src/gameplay/simulation.js';
import { JUNGLE_FADE_START_COLUMN, TILE, WATER, WATER_ROW, WEST_EXTENSION, groundAt } from '../src/world/generation.js';

function oceanAnchorCol() {
  return JUNGLE_FADE_START_COLUMN + 32 + WEST_EXTENSION;
}

test('pink dolphins populate the green jungle ocean and Spawn menu', () => {
  const { world, player } = createGame();
  const dolphins = world.mobs.filter((m) => m.kind === 'pink-dolphin');
  assert.ok(dolphins.length >= 6, `expected >= 6 jungle ocean pink dolphins, got ${dolphins.length}`);
  const jungleMinX = (JUNGLE_FADE_START_COLUMN + WEST_EXTENSION) * TILE;
  for (const dolphin of dolphins) {
    assert.ok(dolphin.x >= jungleMinX, `${dolphin.id} should be in the jungle ocean`);
    assert.ok(dolphin.y > WATER && dolphin.y < groundAt(Math.floor(dolphin.x / TILE)) * TILE);
  }

  const oceanCategory = SPAWN_CATEGORIES.find((c) => c.name === 'Ocean');
  assert.ok(oceanCategory.entries.some(([id]) => id === 'pink-dolphin'));

  player.x = oceanAnchorCol() * TILE;
  player.y = (WATER_ROW + 5) * TILE;
  const spawned = spawnEnemyNear(world, player, 'pink-dolphin');
  assert.ok(spawned.mob && spawned.mob.kind === 'pink-dolphin');
});

test('pink dolphin locks onto underwater player, dashes, and applies powerful knockback', () => {
  const { world, player, effects } = createGame();
  const col = oceanAnchorCol();
  player.x = col * TILE;
  player.y = (WATER_ROW + 5) * TILE;
  player.hurt = 0;

  const dolphin = {
    id: 'test-dolphin-dash',
    kind: 'pink-dolphin',
    x: player.x + 88,
    y: player.y + 11,
    homeX: player.x + 88,
    homeY: player.y + 11,
    span: 96,
    speed: 66,
    phase: 0.4,
    dx: 0,
    dy: 0,
    facing: -1,
    cooldown: 0,
    attackTimer: 0,
    windup: 0,
    dash: 0,
    flee: 0,
    hurt: 0,
    respawn: 0,
    health: pinkDolphinSpec.maxHealth,
    maxHealth: pinkDolphinSpec.maxHealth,
  };

  const makeCtx = () => ({
    px: player.x,
    py: player.y + 11,
    dist: Math.hypot(player.x - dolphin.x, player.y + 11 - dolphin.y),
    playerInWater: true,
  });

  // Trigger windup lock-on
  stepPinkDolphin(world, player, dolphin, 1 / 60, 0, effects, makeCtx());
  assert.ok(dolphin.windup > 0, 'dolphin winds up once locked within dash range');
  assert.equal(dolphin.facing, -1);

  // Finish windup -> enters high-speed dash
  stepPinkDolphin(world, player, dolphin, PINK_DOLPHIN_WINDUP_DURATION + 0.02, 0.5, effects, makeCtx());
  assert.ok(dolphin.dash > 0, 'dolphin launches underwater dash toward locked player');

  // Step dash until collision -> powerful knockback & health/oxygen loss
  const startHp = player.health;
  for (let i = 0; i < 40 && player.health === startHp; i++) {
    stepPinkDolphin(world, player, dolphin, 1 / 60, 0.6 + i / 60, effects, makeCtx());
  }
  assert.ok(player.health < startHp, 'dolphin dash damages player');
  assert.ok(Math.abs(player.dx) >= PINK_DOLPHIN_KNOCKBACK, `expected strong knockback >= ${PINK_DOLPHIN_KNOCKBACK}, got ${player.dx}`);
  assert.ok(player.dy < -100, 'knockback launches player upward too');
});

test('pink dolphin launches above water to strike a raft or surface player and dives back in', () => {
  const { world, player, effects } = createGame();
  const col = oceanAnchorCol();
  player.x = col * TILE;
  player.y = WATER - player.height - 6; // Standing on a raft or hovering just above water
  player.onRaft = true;
  player.isSailingOnRaft = true;
  player.hurt = 0;

  const dolphin = {
    id: 'test-dolphin-leap',
    kind: 'pink-dolphin',
    x: player.x - 56,
    y: WATER + 26,
    homeX: player.x,
    homeY: WATER + 64,
    span: 110,
    speed: 68,
    phase: 0.2,
    dx: 0,
    dy: 0,
    facing: 1,
    cooldown: 0,
    attackTimer: 0,
    windup: 0,
    dash: 0,
    flee: 0,
    hurt: 0,
    respawn: 0,
    health: pinkDolphinSpec.maxHealth,
    maxHealth: pinkDolphinSpec.maxHealth,
  };

  const makeCtx = () => ({
    px: player.x,
    py: player.y + 11,
    dist: Math.hypot(player.x - dolphin.x, player.y + 11 - dolphin.y),
    playerInWater: false,
  });

  // Locks onto above-water raft player and initiates leap windup
  stepPinkDolphin(world, player, dolphin, 1 / 60, 0, effects, makeCtx());
  assert.equal(dolphin.leapPending, true);
  assert.ok(dolphin.windup > 0);

  // Completes windup -> launches into the air above WATER
  stepPinkDolphin(world, player, dolphin, PINK_DOLPHIN_WINDUP_DURATION + 0.02, 0.5, effects, makeCtx());
  assert.equal(dolphin.airborne, true);
  assert.ok(dolphin.dy < -180, 'launches strongly upward above surface');

  // Step flight arc -> breaches above WATER, strikes player off helm, and dives back below WATER
  let breachedAboveWater = false;
  let struckPlayer = false;
  const startHp = player.health;
  for (let i = 0; i < 120; i++) {
    stepPinkDolphin(world, player, dolphin, 1 / 60, 0.5 + i / 60, effects, makeCtx());
    if (dolphin.y < WATER) breachedAboveWater = true;
    if (player.health < startHp) struckPlayer = true;
    if (breachedAboveWater && !dolphin.airborne) break;
  }
  assert.equal(breachedAboveWater, true, 'dolphin arcs visibly above water line');
  assert.equal(struckPlayer, true, 'dolphin hits raft/above-water player');
  assert.equal(player.isSailingOnRaft, false, 'powerful strike knocks player off raft helm');
  assert.ok(Math.abs(player.dx) >= PINK_DOLPHIN_KNOCKBACK, 'applies powerful horizontal knockback');
  assert.equal(dolphin.airborne, false, 'dolphin dives back into the water after attack');
  assert.ok(dolphin.diveTime > 0 && dolphin.y >= WATER + 10, 'submerges cleanly into dive recovery');
});

test('patrolling pink dolphin naturally breaches above water and dives back in when no player is nearby', () => {
  const { world, player, effects } = createGame();
  const col = oceanAnchorCol();
  player.x = (col - 40) * TILE; // Far outside sight range
  player.y = WATER + 40;

  const dolphin = {
    id: 'test-dolphin-breach',
    kind: 'pink-dolphin',
    x: col * TILE,
    y: WATER + 28,
    homeX: col * TILE,
    homeY: WATER + 64,
    span: 90,
    speed: 64,
    phase: 0.5,
    breachTimer: 0.01,
    dx: 40,
    dy: 0,
    facing: 1,
    cooldown: 0,
    attackTimer: 1,
    windup: 0,
    dash: 0,
    flee: 0,
    hurt: 0,
    respawn: 0,
    health: pinkDolphinSpec.maxHealth,
    maxHealth: pinkDolphinSpec.maxHealth,
  };

  let wentAboveWater = false;
  let doveBackIn = false;
  for (let i = 0; i < 150; i++) {
    stepPinkDolphin(world, player, dolphin, 1 / 60, i / 60, effects, {
      px: player.x,
      py: player.y + 11,
      dist: Math.hypot(player.x - dolphin.x, player.y + 11 - dolphin.y),
      playerInWater: true,
    });
    if (dolphin.airborne && dolphin.y < WATER) wentAboveWater = true;
    if (wentAboveWater && !dolphin.airborne && dolphin.diveTime > 0) {
      doveBackIn = true;
      break;
    }
  }
  assert.equal(wentAboveWater, true, 'patrolling pink dolphin naturally launches above water');
  assert.equal(doveBackIn, true, 'patrolling pink dolphin naturally dives back underwater');
});
