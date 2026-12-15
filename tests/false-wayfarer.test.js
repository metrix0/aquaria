import assert from 'node:assert/strict';
import test from 'node:test';
import { drawCaveEnemy } from '../src/cave-enemy-art.js';
import { SPAWN_CATEGORIES, spawnEnemyNear } from '../src/gameplay/enemy-spawner.js';
import {
  createFalseWayfarer,
  falseWayfarerArrowSpeed,
  falseWayfarerMeleeDamageMultiplier,
  falseWayfarerSpec,
  FALSE_WAYFARER_BOW_WINDUP,
  FALSE_WAYFARER_COUNTER_COOLDOWN,
  FALSE_WAYFARER_COUNTER_DURATION,
  FALSE_WAYFARER_HORIZON_COOLDOWN,
  FALSE_WAYFARER_HORIZON_WINDUP,
  FALSE_WAYFARER_MARK_COOLDOWN,
  FALSE_WAYFARER_MARK_DURATION,
  FALSE_WAYFARER_OVERDRAW_COOLDOWN,
  FALSE_WAYFARER_OVERDRAW_HOLD,
  FALSE_WAYFARER_SLASH_DURATION,
  FALSE_WAYFARER_SLASH_WINDUP,
  FALSE_WAYFARER_SPAWN_DURATION,
  FALSE_WAYFARER_SPAWN_HOVER,
} from '../src/gameplay/enemies/false-wayfarer.js';
import { caveEnemySpecs, damageMob } from '../src/gameplay/mobs.js';
import { playerStatusEffects, takeDamage } from '../src/gameplay/player.js';
import { activateColiseumPedestal, createGame, stepGame, transitionZone } from '../src/gameplay/simulation.js';
import { TILE } from '../src/world/generation.js';
import { COLISEUM_TRIAL_AWAKEN_SECONDS, WATER_TEMPLE_INTERIOR, WATER_TEMPLE_ZONE } from '../src/world/water-temple-interior.js';

const NO_INPUT = { left: false, right: false, jump: false, down: false, sprint: false, reducedMotion: false };

test('False Wayfarer is registered in caveEnemySpecs and Spawn menu', () => {
  assert.equal(caveEnemySpecs['false-wayfarer'].name, 'False Wayfarer');
  assert.ok(caveEnemySpecs['false-wayfarer'].maxHealth > 0);
  const spawnIds = SPAWN_CATEGORIES.flatMap((c) => c.entries.map(([id]) => id));
  assert.ok(spawnIds.includes('false-wayfarer'));

  const game = createGame();
  const spawned = spawnEnemyNear(game.world, game.player, 'false-wayfarer');
  assert.equal(spawned?.mob?.kind, 'false-wayfarer');
});

test('False Wayfarer appears above the Wayfarer symbol when the Coliseum trial begins', () => {
  const game = createGame();
  assert.equal(transitionZone(game, WATER_TEMPLE_ZONE), true);
  const { coliseumStartCol, coliseumCols, lowerRowOffset, lowerFloorRow } = WATER_TEMPLE_INTERIOR;
  const colCenter = (coliseumStartCol + coliseumCols / 2) * TILE;
  const ceilingY = lowerRowOffset * TILE + 48;
  const wayfarerSymbolY = ceilingY + 76;

  game.player.x = colCenter - 24;
  game.player.y = lowerFloorRow * TILE - game.player.height;
  assert.equal(activateColiseumPedestal(game), true);

  stepGame(game, NO_INPUT, COLISEUM_TRIAL_AWAKEN_SECONDS + 0.05);
  const warden = game.world.mobs.find((mob) => mob.kind === 'false-warden');
  assert.ok(warden, 'False Warden spawns first when Coliseum trial starts');
  damageMob(game.world, warden, warden.health + 10, 0, 0, game.effects);
  stepGame(game, NO_INPUT, 0.05);

  const wayfarer = game.world.mobs.find((mob) => mob.kind === 'false-wayfarer');
  assert.ok(wayfarer, 'False Wayfarer should spawn above the Wayfarer symbol after False Warden falls');
  assert.equal(wayfarer.x, colCenter);
  assert.ok(wayfarer.y < wayfarerSymbolY, 'False Wayfarer spawns above the Wayfarer symbol');
  assert.ok(wayfarer.wayfarerSpawn > FALSE_WAYFARER_SPAWN_DURATION - 0.1, 'False Wayfarer enters his spawn animation');

  // Remains suspended above the Wayfarer symbol during the materialize hover phase
  const initialY = wayfarer.y;
  for (let i = 0; i < Math.floor((FALSE_WAYFARER_SPAWN_HOVER - 0.1) * 60); i++) {
    stepGame(game, NO_INPUT, 1 / 60);
  }
  assert.equal(wayfarer.y, initialY);
  assert.equal(wayfarer.wayfarerAttack, null);

  // After hover completes, descends onto the Coliseum floor and emits a landing shockwave
  for (let i = 0; i < 120; i++) {
    stepGame(game, NO_INPUT, 1 / 60);
    if (wayfarer.grounded && wayfarer.wayfarerSpawn === 0) break;
  }
  assert.equal(wayfarer.grounded, true);
  assert.ok(wayfarer.y > wayfarerSymbolY, 'False Wayfarer descends onto the Coliseum arena floor');
});

test('False Wayfarer uses Quickdraw, Overdraw piercing arrows, Weapon Mastery, and Heat', () => {
  const game = createGame();
  assert.equal(transitionZone(game, WATER_TEMPLE_ZONE), true);
  const { coliseumStartCol, coliseumCols, lowerFloorRow } = WATER_TEMPLE_INTERIOR;
  const colCenter = (coliseumStartCol + coliseumCols / 2) * TILE;
  const floorY = lowerFloorRow * TILE;

  assert.equal(falseWayfarerArrowSpeed(false), 275 * 1.25);
  assert.equal(falseWayfarerArrowSpeed(true), 275 * 1.25 * 1.25);

  const wayfarer = createFalseWayfarer(colCenter, floorY, {
    attackTimer: 0,
    overdrawCooldown: 10,
    horizonCooldown: 20,
    counterCooldown: 20,
    hunterMarkCooldown: 25,
  });
  game.world.mobs = [wayfarer];
  game.world.projectiles = [];

  // Quickdraw normal shot (25% faster speed)
  game.player.x = colCenter + 140;
  game.player.y = floorY - game.player.height;
  game.player.hurt = 0;
  stepGame(game, NO_INPUT, 1 / 60);
  assert.equal(wayfarer.wayfarerAttack?.kind, 'bow');
  assert.equal(wayfarer.wayfarerAttack?.overdraw, false);
  const bowFrames = Math.ceil((FALSE_WAYFARER_BOW_WINDUP + 0.05) * 60);
  for (let i = 0; i < bowFrames; i++) {
    stepGame(game, NO_INPUT, 1 / 60);
    if (game.world.projectiles.length > 0) break;
  }
  const quickArrow = game.world.projectiles.find((p) => p.kind === 'cave-arrow');
  assert.ok(quickArrow, 'Quickdraw bow shot fires a cave-arrow');
  assert.ok(Math.abs(Math.hypot(quickArrow.dx, quickArrow.dy) - falseWayfarerArrowSpeed(false)) < 2);

  // Overdraw bow shot (holds 1 extra second -> +25% more speed and pierces 1 target)
  game.world.projectiles = [];
  wayfarer.wayfarerAttack = null;
  wayfarer.attackTimer = 0;
  wayfarer.overdrawCooldown = 0;
  stepGame(game, NO_INPUT, 1 / 60);
  assert.equal(wayfarer.wayfarerAttack?.kind, 'bow');
  assert.equal(wayfarer.wayfarerAttack?.overdraw, true);
  assert.equal(wayfarer.overdrawCooldown, FALSE_WAYFARER_OVERDRAW_COOLDOWN);
  // Advance past initial 0.5s bow draw into the 1s Overdraw extra-hold phase
  for (let i = 0; i < 36; i++) stepGame(game, NO_INPUT, 1 / 60);
  assert.equal(wayfarer.wayfarerAttack?.extra, true, 'Overdraw highlights arrow during the extra 1s hold');
  for (let i = 0; i < Math.ceil((FALSE_WAYFARER_OVERDRAW_HOLD + 0.1) * 60); i++) {
    stepGame(game, NO_INPUT, 1 / 60);
    if (game.world.projectiles.length > 0) break;
  }
  const overArrow = game.world.projectiles.find((p) => p.kind === 'cave-arrow');
  assert.ok(overArrow && overArrow.extra, 'Overdraw fires enhanced arrow');
  assert.equal(overArrow.pierce, 1);
  assert.ok(Math.abs(Math.hypot(overArrow.dx, overArrow.dy) - falseWayfarerArrowSpeed(true)) < 2);

  // Weapon Mastery (+10% melee) + Heat (up to +30% extra melee damage within 5s)
  game.world.projectiles = [];
  wayfarer.wayfarerAttack = null;
  wayfarer.attackTimer = 0;
  wayfarer.heatHits = [];
  wayfarer.heatBonus = 0;
  assert.ok(Math.abs(falseWayfarerMeleeDamageMultiplier(wayfarer) - 1.1) < 1e-6);

  game.player.x = wayfarer.x + 28;
  game.player.y = floorY - game.player.height;
  game.player.hurt = 0;
  const hpBefore = game.player.health;
  stepGame(game, NO_INPUT, 1 / 60);
  assert.equal(wayfarer.wayfarerAttack?.kind, 'slash');
  for (let i = 0; i < Math.ceil((FALSE_WAYFARER_SLASH_WINDUP + FALSE_WAYFARER_SLASH_DURATION + 0.05) * 60); i++) {
    stepGame(game, NO_INPUT, 1 / 60);
    if (game.player.health < hpBefore) break;
  }
  const meleeDealt = hpBefore - game.player.health;
  assert.equal(meleeDealt, Math.round(falseWayfarerSpec.damage * 1.1));
  assert.ok(wayfarer.heatBonus > 0 && wayfarer.heatBonus <= 0.3, 'Heat builds after melee damage');
  assert.ok(falseWayfarerMeleeDamageMultiplier(wayfarer) > 1.1);

  // Heat expires after 5s
  stepGame(game, NO_INPUT, 5.1);
  assert.equal(wayfarer.heatBonus, 0);
});

test('False Wayfarer fires Horizon Shot with distance-scaling damage and respects 20s cooldown', () => {
  const game = createGame();
  assert.equal(transitionZone(game, WATER_TEMPLE_ZONE), true);
  const { coliseumStartCol, coliseumCols, lowerFloorRow } = WATER_TEMPLE_INTERIOR;
  const colCenter = (coliseumStartCol + coliseumCols / 2) * TILE;
  const floorY = lowerFloorRow * TILE;

  const wayfarer = createFalseWayfarer(colCenter, floorY, {
    attackTimer: 0,
    horizonCooldown: 0,
    counterCooldown: 20,
    hunterMarkCooldown: 25,
  });
  game.world.mobs = [wayfarer];

  // Near distance horizon shot
  game.player.x = colCenter + 110;
  game.player.y = floorY - game.player.height;
  game.player.hurt = 0;
  const hpBeforeNear = game.player.health;
  stepGame(game, NO_INPUT, 1 / 60);
  assert.equal(wayfarer.wayfarerAttack?.kind, 'horizon');
  for (let i = 0; i < Math.ceil((FALSE_WAYFARER_HORIZON_WINDUP + 0.05) * 60); i++) {
    stepGame(game, NO_INPUT, 1 / 60);
    if (wayfarer.beamTime > 0) break;
  }
  assert.ok(wayfarer.horizonBeam && wayfarer.beamTime > 0);
  assert.ok(wayfarer.horizonCooldown > FALSE_WAYFARER_HORIZON_COOLDOWN - 0.1);
  const nearDamage = hpBeforeNear - game.player.health;
  assert.ok(nearDamage > 0);

  // Far distance horizon shot scales higher
  wayfarer.wayfarerAttack = null;
  wayfarer.attackTimer = 0;
  wayfarer.horizonCooldown = 0;
  wayfarer.counterCooldown = 20;
  game.player.x = colCenter + 320;
  game.player.y = floorY - game.player.height;
  game.player.hurt = 0;
  const hpBeforeFar = game.player.health;
  stepGame(game, NO_INPUT, 1 / 60);
  assert.equal(wayfarer.wayfarerAttack?.kind, 'horizon');
  for (let i = 0; i < Math.ceil((FALSE_WAYFARER_HORIZON_WINDUP + 0.05) * 60); i++) {
    stepGame(game, NO_INPUT, 1 / 60);
    if (wayfarer.beamTime > 0 && game.player.health < hpBeforeFar) break;
  }
  const farDamage = hpBeforeFar - game.player.health;
  assert.ok(farDamage > nearDamage, `Horizon Shot scales with distance (${farDamage} > ${nearDamage})`);
});

test('False Wayfarer enters Counterstance for 3s and Counterstrikes when damaged', () => {
  const game = createGame();
  assert.equal(transitionZone(game, WATER_TEMPLE_ZONE), true);
  const { coliseumStartCol, coliseumCols, lowerFloorRow } = WATER_TEMPLE_INTERIOR;
  const colCenter = (coliseumStartCol + coliseumCols / 2) * TILE;
  const floorY = lowerFloorRow * TILE;

  const wayfarer = createFalseWayfarer(colCenter, floorY, {
    attackTimer: 0,
    counterCooldown: 0,
    horizonCooldown: 20,
    hunterMarkCooldown: 25,
  });
  game.world.mobs = [wayfarer];
  game.player.x = colCenter + 40;
  game.player.y = floorY - game.player.height;
  game.player.hurt = 0;

  stepGame(game, NO_INPUT, 1 / 60);
  assert.ok(Math.abs(wayfarer.counterTime - FALSE_WAYFARER_COUNTER_DURATION) < 0.05);
  assert.ok(wayfarer.counterCooldown > FALSE_WAYFARER_COUNTER_COOLDOWN - 0.1);

  const hpBefore = game.player.health;
  damageMob(game.world, wayfarer, 10, 0, 0, game.effects);
  stepGame(game, NO_INPUT, 1 / 60);

  assert.equal(wayfarer.counterTime, 0);
  assert.ok(wayfarer.counterFlash > 0);
  assert.ok(game.player.health < hpBefore, 'Counterstrike punishes attacker in Counterstance');
  assert.ok(wayfarer.heatBonus > 0, 'Counterstrike counts as melee damage for Heat');
});

test('False Wayfarer arms Hunter Mark and marks the player for 12s (+10% damage taken)', () => {
  const game = createGame();
  assert.equal(transitionZone(game, WATER_TEMPLE_ZONE), true);
  const { coliseumStartCol, coliseumCols, lowerFloorRow } = WATER_TEMPLE_INTERIOR;
  const colCenter = (coliseumStartCol + coliseumCols / 2) * TILE;
  const floorY = lowerFloorRow * TILE;

  const wayfarer = createFalseWayfarer(colCenter, floorY, {
    attackTimer: 0,
    hunterMarkCooldown: 0,
    counterCooldown: 20,
    horizonCooldown: 20,
  });
  game.world.mobs = [wayfarer];
  game.player.x = colCenter + 28;
  game.player.y = floorY - game.player.height;
  game.player.hurt = 0;
  game.player.markedTime = 0;

  stepGame(game, NO_INPUT, 1 / 60);
  assert.equal(wayfarer.markArmed, 1);
  assert.ok(wayfarer.hunterMarkCooldown > FALSE_WAYFARER_MARK_COOLDOWN - 0.1);

  for (let i = 0; i < Math.ceil((FALSE_WAYFARER_SLASH_WINDUP + FALSE_WAYFARER_SLASH_DURATION + 0.05) * 60); i++) {
    stepGame(game, NO_INPUT, 1 / 60);
    if (game.player.markedTime > 0) break;
  }
  assert.equal(wayfarer.markArmed, 0);
  assert.ok(game.player.markedTime > FALSE_WAYFARER_MARK_DURATION - 0.25);
  assert.ok(playerStatusEffects(game.player).some((e) => e.id === 'hunter-mark'));

  // Marked player takes 10% more damage from all sources
  game.player.health = 100;
  const lossMarked = takeDamage(game.player, 20);
  assert.equal(lossMarked, 22);
});

test('False Wayfarer renders side view and all skill animations cleanly', () => {
  let rects = 0;
  let polys = 0;
  let arcs = 0;
  let clips = 0;
  const ctx = {
    save() {},
    restore() {},
    scale() {},
    beginPath() {},
    rect() {},
    clip() { clips += 1; },
    moveTo() {},
    lineTo() {},
    arc() { arcs += 1; },
    stroke() {},
    strokeStyle: '',
    lineWidth: 1,
    globalAlpha: 1,
  };
  const rect = () => { rects += 1; };
  const polygon = () => { polys += 1; };

  const mob = createFalseWayfarer(1600, 1344, { facing: -1, wayfarerSpawn: FALSE_WAYFARER_SPAWN_DURATION * 0.85, grounded: false });
  drawCaveEnemy(ctx, rect, polygon, mob, 0.2);
  mob.wayfarerSpawn = FALSE_WAYFARER_SPAWN_DURATION * 0.3;
  drawCaveEnemy(ctx, rect, polygon, mob, 0.8);
  mob.wayfarerSpawn = 0;
  mob.grounded = true;
  mob.landFlash = 0.25;
  mob.markArmed = 1;
  mob.heatBonus = 0.25;
  drawCaveEnemy(ctx, rect, polygon, mob, 1.2);
  mob.landFlash = 0;
  mob.wayfarerAttack = { kind: 'bow', facing: -1, windup: 0.4, elapsed: 0, hit: false, overdraw: true, extra: true };
  drawCaveEnemy(ctx, rect, polygon, mob, 1.5);
  mob.wayfarerAttack = { kind: 'horizon', facing: 1, windup: 0.3, elapsed: 0, hit: false, angle: 0 };
  drawCaveEnemy(ctx, rect, polygon, mob, 1.6);
  mob.wayfarerAttack = { kind: 'slash', facing: 1, windup: 0, elapsed: 0.12, hit: false };
  drawCaveEnemy(ctx, rect, polygon, mob, 1.8);
  mob.wayfarerAttack = null;
  mob.counterTime = 2.0;
  drawCaveEnemy(ctx, rect, polygon, mob, 2.0);
  mob.counterTime = 0;
  mob.counterFlash = 0.3;
  drawCaveEnemy(ctx, rect, polygon, mob, 2.2);

  assert.ok(rects > 40 && polys > 25 && arcs >= 2 && clips >= 1);
});
