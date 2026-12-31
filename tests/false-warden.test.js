import test from 'node:test';
import assert from 'node:assert/strict';

import { SPAWN_CATEGORIES, spawnEnemyNear } from '../src/gameplay/enemy-spawner.js';
import {
  FALSE_WARDEN_BASH_DURATION,
  FALSE_WARDEN_BASH_END_MOMENTUM,
  FALSE_WARDEN_BASH_SPEED,
  FALSE_WARDEN_BASH_WINDUP,
  FALSE_WARDEN_BATTLE_TEMPER_RESIST,
  FALSE_WARDEN_CLEAVE_DURATION,
  FALSE_WARDEN_CLEAVE_WINDUP,
  FALSE_WARDEN_LEAP_MIN_RANGE,
  FALSE_WARDEN_LEAP_SPEED,
  FALSE_WARDEN_RAGE_CAST_DURATION,
  FALSE_WARDEN_RAGE_COOLDOWN,
  FALSE_WARDEN_RAGE_DURATION,
  FALSE_WARDEN_RAGE_LIFESTEAL,
  FALSE_WARDEN_SLAM_AXE_OFFSET,
  FALSE_WARDEN_SLAM_WAVE_DAMAGE,
  FALSE_WARDEN_SPAWN_DURATION,
  createFalseWarden,
  falseWardenSpec,
  stepFalseWarden,
} from '../src/gameplay/enemies/false-warden.js';
import { damageMob, mobSpec } from '../src/gameplay/mobs.js';
import { mobSoulReward } from '../src/loot.js';
import {
  activateColiseumPedestal,
  createGame,
  stepGame,
  transitionZone,
} from '../src/gameplay/simulation.js';
import { TILE } from '../src/world/generation.js';
import {
  COLISEUM_TRIAL_AWAKEN_SECONDS,
  WATER_TEMPLE_INTERIOR,
  WATER_TEMPLE_ZONE,
} from '../src/world/water-temple-interior.js';
import { drawFalseWarden } from '../src/false-warden-art.js';

const NO_INPUT = {
  left: false,
  right: false,
  up: false,
  down: false,
  jump: false,
  mine: false,
};

function assertWardenHitFeedback(effects) {
  assert.deepEqual(effects.map(e => e.message).filter(Boolean), ['Hit by False Warden!']);
}

test('False Warden spec, spawn catalog, knockback immunity, and soul drop', () => {
  const spawnIds = SPAWN_CATEGORIES.flatMap((c) => c.entries.map(([id]) => id));
  assert.ok(spawnIds.includes('false-warden'));
  assert.equal(falseWardenSpec.name, 'False Warden');
  assert.equal(falseWardenSpec.noKnockback, true);

  const game = createGame();
  const spawned = spawnEnemyNear(game.world, game.player, 'false-warden');
  assert.ok(spawned.mob, spawned.error);
  const mob = spawned.mob;
  assert.equal(mobSpec(mob).maxHealth, 42);
  assert.equal(mobSoulReward(mob), 'lesser');

  // Armored sentinel resists knockback and does not flee when hit.
  damageMob(game.world, mob, 6, 0, 180, []);
  assert.equal(mob.health, 36);
  assert.equal(mob.dx, 0);
  assert.equal(mob.dy, 0);
  assert.equal(mob.flee, 0);
});

test('False Warden alternates between crescent battleaxe cleave and engraved shield bash', () => {
  const game = createGame();
  assert.ok(transitionZone(game, WATER_TEMPLE_ZONE));
  const { lowerFloorRow, coliseumStartCol } = WATER_TEMPLE_INTERIOR;
  const floorY = lowerFloorRow * TILE;
  const warden = createFalseWarden((coliseumStartCol + 20) * TILE, floorY, { attackTimer: 0 });
  game.world.mobs.push(warden);

  // 1. In close melee reach -> crescent battleaxe overhead cleave (14 damage).
  game.player.x = warden.x + 38;
  game.player.y = floorY - game.player.height;
  game.player.hurt = 0;
  const startHp = game.player.health;
  const effects = [];
  stepFalseWarden(game.world, game.player, warden, 0.05, effects);
  assert.equal(warden.wardenAttack?.kind, 'cleave');
  stepFalseWarden(game.world, game.player, warden, FALSE_WARDEN_CLEAVE_WINDUP, effects);
  assert.equal(warden.wardenAttack?.windup, 0);
  stepFalseWarden(game.world, game.player, warden, FALSE_WARDEN_CLEAVE_DURATION * 0.5, effects);
  assert.equal(game.player.health, startHp - falseWardenSpec.damage);
  assertWardenHitFeedback(effects);
  effects.length = 0;

  // Finish cleave recovery & cooldown, then test mid-range ward shield bash.
  stepFalseWarden(game.world, game.player, warden, FALSE_WARDEN_CLEAVE_DURATION, effects);
  assert.equal(warden.wardenAttack, null);
  warden.attackTimer = 0;
  game.player.x = warden.x + 110;
  game.player.hurt = 0;
  const beforeBashHp = game.player.health;
  stepFalseWarden(game.world, game.player, warden, 0.05, effects);
  assert.equal(warden.wardenAttack?.kind, 'bash');
  stepFalseWarden(game.world, game.player, warden, FALSE_WARDEN_BASH_WINDUP, effects);
  assert.equal(warden.wardenAttack?.windup, 0);
  // Advance during bash charge until reaching the player
  for (let i = 0; i < 6; i++) {
    stepFalseWarden(game.world, game.player, warden, FALSE_WARDEN_BASH_DURATION / 6, effects);
  }
  assert.equal(game.player.health, beforeBashHp - 10);
  assertWardenHitFeedback(effects);
  assert.ok(FALSE_WARDEN_BASH_SPEED > falseWardenSpec.speed);
});

test('False Warden summons into the Coliseum on trial start, marks trial cleared on defeat, and renders all side-view poses', () => {
  const game = createGame();
  assert.ok(transitionZone(game, WATER_TEMPLE_ZONE));
  const pedestal = game.world.items.find((i) => i.kind === 'coliseum-pedestal');
  game.player.x = pedestal.x;
  game.player.y = WATER_TEMPLE_INTERIOR.lowerFloorRow * TILE - game.player.height;
  assert.equal(activateColiseumPedestal(game, pedestal), true);
  stepGame(game, NO_INPUT, COLISEUM_TRIAL_AWAKEN_SECONDS);

  const warden = game.world.mobs.find((m) => m.kind === 'false-warden');
  assert.ok(warden);
  assert.equal(warden.wardenSpawn, FALSE_WARDEN_SPAWN_DURATION);
  assert.equal(game.world.coliseumTrial.wardenDefeated, false);

  // While False Warden emerges from the forged seal, he holds still before slamming down at spawn end.
  const spawnX = warden.x;
  const spawnEffects = [];
  stepFalseWarden(game.world, game.player, warden, FALSE_WARDEN_SPAWN_DURATION * 0.5, spawnEffects);
  assert.ok(warden.wardenSpawn > 0);
  assert.equal(warden.x, spawnX);
  assert.equal(warden.wardenAttack, null);
  stepFalseWarden(game.world, game.player, warden, FALSE_WARDEN_SPAWN_DURATION * 0.6, spawnEffects);
  assert.equal(warden.wardenSpawn, 0);
  assert.ok(spawnEffects.some((e) => e.shake && e.color === '#e8ae88'));

  // Defeating False Warden starts dissolve and marks trial warden defeated, then removes him cleanly.
  damageMob(game.world, warden, warden.maxHealth, 0, 0, game.effects);
  assert.equal(warden.dying, true);
  assert.equal(game.world.coliseumTrial.wardenDefeated, true);
  stepGame(game, NO_INPUT, 1.4);
  assert.equal(game.world.mobs.some((m) => m.kind === 'false-warden'), false);

  // Renderer test across idle, emerging spawn phases, cleave, slam, and bash poses with both facings
  const calls = [];
  const ctx = {
    save() {}, restore() {}, scale() {}, translate() {}, rotate() {},
    beginPath() {}, arc() {}, ellipse() {}, rect() {}, clip() {}, stroke() {}, moveTo() {}, lineTo() {}, closePath() {}, fill() {},
    fillRect() { calls.push('r'); },
    set fillStyle(_) {}, set strokeStyle(_) {}, set lineWidth(_) {}, set globalAlpha(_) {},
  };
  const rect = (...args) => calls.push(args);
  const poly = (...args) => calls.push(args);
  for (const facing of [1, -1]) {
    for (const spawnRem of [FALSE_WARDEN_SPAWN_DURATION * 0.75, FALSE_WARDEN_SPAWN_DURATION * 0.25]) {
      drawFalseWarden(ctx, rect, poly, { ...warden, facing, dx: 0, wardenSpawn: spawnRem }, 0.8);
    }
    for (const wardenAttack of [
      null,
      { kind: 'cleave', windup: 0.2, elapsed: 0, hit: false },
      { kind: 'cleave', windup: 0, elapsed: 0.14, hit: false },
      { kind: 'slam', windup: 0, elapsed: 0.08, hit: true },
      { kind: 'bash', windup: 0.2, elapsed: 0, hit: false },
      { kind: 'bash', windup: 0, elapsed: 0.18, hit: false },
    ]) {
      drawFalseWarden(ctx, rect, poly, {
        ...warden,
        facing,
        dx: 40,
        battleTemper: wardenAttack?.kind === 'slam',
        rageTime: wardenAttack?.kind === 'cleave' ? 4 : 0,
        rageCast: wardenAttack === null ? 0.25 : 0,
        rageHealFlash: wardenAttack?.kind === 'cleave' ? 0.2 : 0,
        wardenAttack,
        slamWave: wardenAttack?.kind === 'slam'
          ? { originX: warden.x + facing * 28, y: warden.y, facing, dist: 48, maxDist: 175, hit: true }
          : null,
      }, 1.2);
    }
  }
  assert.ok(calls.length > 200);
});

test('False Warden carries forward momentum when dashing and leaping', () => {
  const game = createGame();
  assert.ok(transitionZone(game, WATER_TEMPLE_ZONE));
  const { lowerFloorRow, coliseumStartCol } = WATER_TEMPLE_INTERIOR;
  const floorY = lowerFloorRow * TILE;

  // 1. Dash momentum: shield bash accelerates past base speed and carries a ground slide after ending.
  const dasher = createFalseWarden((coliseumStartCol + 16) * TILE, floorY, { attackTimer: 0 });
  game.player.x = dasher.x + 110;
  game.player.y = floorY - game.player.height;
  game.player.hurt = 0;

  stepFalseWarden(game.world, game.player, dasher, 0.05, []);
  assert.equal(dasher.wardenAttack?.kind, 'bash');
  stepFalseWarden(game.world, game.player, dasher, FALSE_WARDEN_BASH_WINDUP, []);
  stepFalseWarden(game.world, game.player, dasher, FALSE_WARDEN_BASH_DURATION * 0.5, []);
  assert.ok(dasher.dx > falseWardenSpec.speed * 3, `expected surging dash speed, got ${dasher.dx}`);

  // Move player far away before bash finishes so post-bash momentum can be observed cleanly without melee cleave.
  game.player.x = dasher.x + 300;
  stepFalseWarden(game.world, game.player, dasher, FALSE_WARDEN_BASH_DURATION * 0.6, []);
  assert.equal(dasher.wardenAttack, null);
  assert.ok(dasher.momentumDx > falseWardenSpec.speed);
  stepFalseWarden(game.world, game.player, dasher, 1 / 60, []);
  assert.ok(dasher.dx > falseWardenSpec.speed, `expected post-bash skid momentum > ${falseWardenSpec.speed}, got ${dasher.dx}`);
  assert.ok(dasher.dx <= FALSE_WARDEN_BASH_END_MOMENTUM);

  // 2. Leap momentum: stays grounded at close/mid range, launches forward leap at longer distance and damps only after landing.
  const leaper = createFalseWarden((coliseumStartCol + 16) * TILE, floorY, { attackTimer: 1.5 });
  game.player.x = leaper.x + 95;
  game.player.y = floorY - game.player.height;
  stepFalseWarden(game.world, game.player, leaper, 0.05, []);
  assert.equal(leaper.grounded, true, 'should not spam closing leap within close/bash distance');

  game.player.x = leaper.x + FALSE_WARDEN_LEAP_MIN_RANGE + 30;
  stepFalseWarden(game.world, game.player, leaper, 0.05, []);
  assert.equal(leaper.grounded, false);
  assert.ok(leaper.dy < 0);
  assert.ok(leaper.momentumDx >= FALSE_WARDEN_LEAP_SPEED - 4, `expected leap momentum, got ${leaper.momentumDx}`);

  const midAirStartX = leaper.x;
  stepFalseWarden(game.world, game.player, leaper, 0.15, []);
  assert.equal(leaper.grounded, false);
  assert.ok(leaper.dx > falseWardenSpec.speed * 2, `expected airborne leap momentum, got ${leaper.dx}`);
  assert.ok(leaper.x > midAirStartX + 18);

  // Finish the jump and verify momentum eventually settles back down to walking pace on land.
  for (let i = 0; i < 60; i++) {
    stepFalseWarden(game.world, game.player, leaper, 0.05, []);
  }
  assert.equal(leaper.grounded, true);
  assert.ok(Math.abs(leaper.momentumDx) <= falseWardenSpec.speed);
});

test('False Warden slams the ground with his axe in front when landing from an airborne leap', () => {
  const game = createGame();
  assert.ok(transitionZone(game, WATER_TEMPLE_ZONE));
  const { lowerFloorRow, coliseumStartCol } = WATER_TEMPLE_INTERIOR;
  const floorY = lowerFloorRow * TILE;

  // 1. Axe hit-box only lands where the blade actually strikes (~28px ahead, near ground); far player is untouched on impact, then hit by ground wave.
  const warden = createFalseWarden((coliseumStartCol + 14) * TILE, floorY, { attackTimer: 1.8 });
  game.player.x = warden.x + FALSE_WARDEN_LEAP_MIN_RANGE + 30;
  game.player.y = floorY - game.player.height;
  game.player.hurt = 0;

  const effects = [];
  stepFalseWarden(game.world, game.player, warden, 0.05, effects);
  assert.equal(warden.grounded, false);
  assert.equal(warden.leaping, true);

  // Stand 55px ahead (beyond visible axe head, before wave travels there) -> untouched at touchdown!
  const beforeLandingHp = game.player.health;
  let landed = false;
  for (let i = 0; i < 40 && !landed; i++) {
    game.player.x = warden.x + 56;
    stepFalseWarden(game.world, game.player, warden, 0.05, effects);
    if (warden.grounded) landed = true;
  }
  assert.equal(landed, true);
  assert.equal(warden.leaping, false);
  assert.equal(warden.wardenAttack?.kind, 'slam');
  assert.equal(warden.wardenAttack?.facing, 1);
  assert.equal(warden.wardenAttack?.hit, false);
  assert.equal(game.player.health, beforeLandingHp);
  assert.ok(warden.slamWave);
  assert.ok(Math.abs(warden.slamWave.originX - (warden.x + FALSE_WARDEN_SLAM_AXE_OFFSET)) < 2);
  assert.ok(effects.some((e) => e.shake && Math.abs(e.x - warden.slamWave.originX) < 1));

  // As the ground wave travels forward across the floor to +56px, it strikes the grounded player once.
  for (let i = 0; i < 8; i++) {
    stepFalseWarden(game.world, game.player, warden, 0.05, effects);
  }
  assert.equal(game.player.health, beforeLandingHp - FALSE_WARDEN_SLAM_WAVE_DAMAGE);
  assertWardenHitFeedback(effects);
  effects.length = 0;

  // 2. Player directly under the landing axe head (28px ahead) takes the direct axe slam hit.
  const warden2 = createFalseWarden((coliseumStartCol + 22) * TILE, floorY, { attackTimer: 1.8 });
  game.player.x = warden2.x + FALSE_WARDEN_LEAP_MIN_RANGE + 30;
  game.player.hurt = 0;
  stepFalseWarden(game.world, game.player, warden2, 0.05, effects);
  const directStartHp = game.player.health;
  landed = false;
  for (let i = 0; i < 40 && !landed; i++) {
    game.player.x = warden2.x + FALSE_WARDEN_SLAM_AXE_OFFSET;
    stepFalseWarden(game.world, game.player, warden2, 0.05, effects);
    if (warden2.grounded) landed = true;
  }
  assert.equal(warden2.wardenAttack?.hit, true);
  assert.equal(game.player.health, directStartHp - falseWardenSpec.damage);
  assertWardenHitFeedback(effects);
});

test('False Warden Battle Temper reduces damage by 20% below 50% health and animates orbiting shield', () => {
  const game = createGame();
  assert.ok(transitionZone(game, WATER_TEMPLE_ZONE));
  const warden = createFalseWarden(
    (WATER_TEMPLE_INTERIOR.coliseumStartCol + 20) * TILE,
    WATER_TEMPLE_INTERIOR.lowerFloorRow * TILE,
  );
  game.world.mobs.push(warden);

  // Above 50% health (42 -> 21+): full damage, Battle Temper inactive.
  const effects = [];
  damageMob(game.world, warden, 10, 0, 0, effects);
  assert.equal(warden.health, 32);
  assert.equal(Boolean(warden.battleTemper), false);

  // Cross below 50% health (< 21): activates Battle Temper without announcing the ability.
  damageMob(game.world, warden, 14, 0, 0, effects);
  assert.equal(warden.health, 18);
  assert.equal(warden.battleTemper, true);
  assert.ok(effects.every(e => !e.message?.includes('Battle Temper')));

  // Below 50% health: incoming damage is reduced by 20% (10 -> 8).
  const beforeTemperedHp = warden.health;
  damageMob(game.world, warden, 10, 0, 0, effects);
  assert.equal(beforeTemperedHp - warden.health, 10 * (1 - FALSE_WARDEN_BATTLE_TEMPER_RESIST));

  // Verify orbiting shield draws both behind (sin < 0) and in front (sin >= 0) across orbit times.
  const calls = [];
  const ctx = {
    save() {}, restore() {}, scale() {}, translate() {}, rotate() {},
    beginPath() {}, arc() {}, ellipse() {}, stroke() {}, moveTo() {}, lineTo() {}, closePath() {}, fill() {},
    fillRect() { calls.push('r'); },
    set fillStyle(_) {}, set strokeStyle(_) {}, set lineWidth(_) {}, set globalAlpha(_) {},
  };
  drawFalseWarden(ctx, (...a) => calls.push(a), (...a) => calls.push(a), warden, 0.4);
  drawFalseWarden(ctx, (...a) => calls.push(a), (...a) => calls.push(a), warden, 1.4);
  assert.ok(calls.length > 80);
});

test('False Warden Rage triggers when injured, heals 30% of weapon damage for 8s, and respects 25s cooldown', () => {
  const game = createGame();
  assert.ok(transitionZone(game, WATER_TEMPLE_ZONE));
  const floorY = WATER_TEMPLE_INTERIOR.lowerFloorRow * TILE;
  const warden = createFalseWarden(
    (WATER_TEMPLE_INTERIOR.coliseumStartCol + 20) * TILE,
    floorY,
    { attackTimer: 2 },
  );
  game.player.x = warden.x + 40;
  game.player.y = floorY - game.player.height;
  game.player.hurt = 0;

  // Rule check: does NOT activate Rage at full health.
  const effects = [];
  stepFalseWarden(game.world, game.player, warden, 0.05, effects);
  assert.equal(warden.rageTime, 0);

  // Once injured to <= 75% HP while engaged, activates Rage (8s duration, 25s cooldown).
  warden.health = 24;
  stepFalseWarden(game.world, game.player, warden, 0.05, effects);
  assert.ok(warden.rageTime > FALSE_WARDEN_RAGE_DURATION - 0.1);
  assert.ok(warden.rageCooldown > FALSE_WARDEN_RAGE_COOLDOWN - 0.1);
  assert.ok(warden.rageCast > FALSE_WARDEN_RAGE_CAST_DURATION - 0.1);
  assert.ok(effects.some(e => e.shake && !e.message));

  // Wait out the brief roar cast, then verify crescent axe cleave recovers 30% of 14 damage (= 4.2 HP).
  warden.rageCast = 0;
  warden.attackTimer = 0;
  const preCleaveHp = warden.health;
  stepFalseWarden(game.world, game.player, warden, 0.05, effects);
  assert.equal(warden.wardenAttack?.kind, 'cleave');
  stepFalseWarden(game.world, game.player, warden, FALSE_WARDEN_CLEAVE_WINDUP, effects);
  stepFalseWarden(game.world, game.player, warden, FALSE_WARDEN_CLEAVE_DURATION * 0.5, effects);
  assert.ok(Math.abs((warden.health - preCleaveHp) - falseWardenSpec.damage * FALSE_WARDEN_RAGE_LIFESTEAL) < 0.001);
  assert.ok(warden.rageHealFlash > 0);

  // After 8s expires, Rage ends and stays on cooldown until full 25s elapses.
  warden.wardenAttack = null;
  warden.attackTimer = 2;
  warden.rageTime = 0.02;
  warden.rageCooldown = 17;
  stepFalseWarden(game.world, game.player, warden, 0.05, effects);
  assert.equal(warden.rageTime, 0);
  assert.ok(warden.rageCooldown > 16);

  // Once the remaining cooldown finishes while still injured, False Warden can enter Rage again.
  warden.wardenAttack = null;
  warden.rageCooldown = 0.02;
  warden.attackTimer = 2;
  stepFalseWarden(game.world, game.player, warden, 0.05, effects);
  assert.ok(warden.rageTime > 7.9);
  assert.ok(warden.rageCooldown > 24.9);
});

test('enemy hit feedback formats health to at most one decimal place', () => {
  const game = createGame();
  const warden = createFalseWarden(game.player.x + 24, game.player.y);
  warden.health = 14.400000000000002;
  game.world.mobs = [warden];

  const decimalHit = damageMob(game.world, warden, 1, 0, 0, game.effects);
  assert.equal(decimalHit.message, 'Hit False Warden (13.6/42 HP)');

  warden.health = 41;
  const integerHit = damageMob(game.world, warden, 1, 0, 0, game.effects);
  assert.equal(integerHit.message, 'Hit False Warden (40/42 HP)');
});
