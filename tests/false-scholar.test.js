import assert from 'node:assert/strict';
import test from 'node:test';
import { drawFalseScholar } from '../src/false-scholar-art.js';
import { SPAWN_CATEGORIES, spawnEnemyNear } from '../src/gameplay/enemy-spawner.js';
import {
  BEAST_DRINK_SECONDS,
  FALSE_SCHOLAR_BEAST_COOLDOWN,
  FALSE_SCHOLAR_BEAST_DURATION,
  FALSE_SCHOLAR_CODEX_WINDUP,
  FALSE_SCHOLAR_FEAST_COOLDOWN,
  FALSE_SCHOLAR_HYPER_BEAM_COOLDOWN,
  FALSE_SCHOLAR_HYPER_BEAM_WINDUP,
  FALSE_SCHOLAR_SCEPTER_WINDUP,
  FALSE_SCHOLAR_SPAWN_DURATION,
  FALSE_SCHOLAR_STRIKE_DURATION,
  FALSE_SCHOLAR_STRIKE_WINDUP,
  FEAST_DURATION,
  activateFalseScholarFeast,
  createFalseScholar,
  falseScholarDamageMultiplier,
  falseScholarDamageResistance,
  falseScholarFeastChoice,
  falseScholarSpec,
  falseScholarSpeedMultiplier,
  selectFalseScholarFeast,
  stepFalseScholar,
} from '../src/gameplay/enemies/false-scholar.js';
import { damageMob, mobSpec } from '../src/gameplay/mobs.js';
import { mobSoulReward } from '../src/loot.js';
import { createGame, stepGame, transitionZone } from '../src/gameplay/simulation.js';
import { MATERIAL } from '../src/content.js';
import { TILE } from '../src/world/generation.js';
import { WATER_TEMPLE_INTERIOR, WATER_TEMPLE_ZONE } from '../src/world/water-temple-interior.js';

const NO_INPUT = { left: false, right: false, jump: false, down: false, sprint: false, reducedMotion: false };

test('False Scholar spec, Spawn menu registration, soul reward, and knockback immunity', () => {
  assert.equal(falseScholarSpec.name, 'False Scholar');
  assert.equal(falseScholarSpec.noKnockback, true);
  assert.ok(falseScholarSpec.maxHealth > 0);
  const spawnIds = SPAWN_CATEGORIES.flatMap((c) => c.entries.map(([id]) => id));
  assert.ok(spawnIds.includes('false-scholar'));

  const game = createGame();
  const spawned = spawnEnemyNear(game.world, game.player, 'false-scholar');
  assert.ok(spawned?.mob, spawned?.error);
  assert.equal(spawned.mob.kind, 'false-scholar');
  assert.equal(mobSpec(spawned.mob).maxHealth, falseScholarSpec.maxHealth);
  assert.equal(mobSoulReward(spawned.mob), 'lesser');
  assert.ok(spawned.mob.scholarSpawn > 0, 'Spawned False Scholar starts with ground emergence animation');

  damageMob(game.world, spawned.mob, 6, 0, 180, []);
  assert.equal(spawned.mob.health, falseScholarSpec.maxHealth - 6);
  assert.equal(spawned.mob.dx, 0);
  assert.equal(spawned.mob.flee, 0);
});

test('False Scholar emerges cleanly on the ground before using crescent scepter and open codex weapons', () => {
  const game = createGame();
  assert.equal(transitionZone(game, WATER_TEMPLE_ZONE), true);
  const { coliseumStartCol, coliseumCols, lowerFloorRow } = WATER_TEMPLE_INTERIOR;
  const colCenter = (coliseumStartCol + coliseumCols / 2) * TILE;
  const scholarGroundX = colCenter + 12 * TILE;
  const floorY = lowerFloorRow * TILE;

  const scholar = createFalseScholar(scholarGroundX, floorY, {
    attackTimer: 0,
    hyperBeamCooldown: 30,
    feastCooldown: 30,
  });
  game.world.mobs = [scholar];
  game.world.projectiles = [];
  game.player.x = scholarGroundX - 150;
  game.player.y = floorY - game.player.height;
  game.player.hurt = 0;

  for (let i = 0; i < 15; i++) {
    stepFalseScholar(game.world, game.player, scholar, 1 / 60, game.effects);
  }
  assert.ok(scholar.scholarSpawn > 0);
  assert.equal(scholar.falseScholarAttack, null);
  assert.equal(scholar.dx, 0);

  game.effects.length = 0;
  for (let i = 0; i < 120 && scholar.scholarSpawn > 0; i++) {
    stepFalseScholar(game.world, game.player, scholar, 1 / 60, game.effects);
  }
  assert.equal(scholar.scholarSpawn, 0);
  assert.ok(game.effects.some((e) => e.color === '#ceaff2'));

  // 1. Mid-range attack cycle: Crescent Scepter crystal lance
  stepGame(game, NO_INPUT, 1 / 60);
  assert.equal(scholar.falseScholarAttack?.kind, 'scepter');
  const scepterFrames = Math.ceil((FALSE_SCHOLAR_SCEPTER_WINDUP + 0.05) * 60);
  for (let i = 0; i < scepterFrames; i++) {
    stepGame(game, NO_INPUT, 1 / 60);
    if (game.world.projectiles.some((p) => p.kind === 'scholar-bolt')) break;
  }
  assert.ok(game.world.projectiles.some((p) => p.kind === 'scholar-bolt'), 'Crescent scepter fires crystal lance');

  // 2. Next ranged attack cycle: Floating Open Codex 3-orb volley
  game.world.projectiles.length = 0;
  scholar.falseScholarAttack = null;
  scholar.attackTimer = 0;
  stepGame(game, NO_INPUT, 1 / 60);
  assert.equal(scholar.falseScholarAttack?.kind, 'codex');
  const codexFrames = Math.ceil((FALSE_SCHOLAR_CODEX_WINDUP + 0.05) * 60);
  for (let i = 0; i < codexFrames; i++) {
    stepGame(game, NO_INPUT, 1 / 60);
    if (game.world.projectiles.some((p) => p.kind === 'scholar-orb')) break;
  }
  assert.equal(game.world.projectiles.filter((p) => p.kind === 'scholar-orb').length, 3, 'Open codex fires 3 fanned arcane orbs');

  // 3. Close range: Crescent Scepter sweeping strike hits player
  game.world.projectiles.length = 0;
  scholar.falseScholarAttack = null;
  scholar.attackTimer = 0;
  game.player.x = scholar.x - 32;
  game.player.y = floorY - game.player.height;
  game.player.hurt = 0;
  const hpBefore = game.player.health;
  stepGame(game, NO_INPUT, 1 / 60);
  assert.equal(scholar.falseScholarAttack?.kind, 'scepter-strike');
  const strikeFrames = Math.ceil((FALSE_SCHOLAR_STRIKE_WINDUP + FALSE_SCHOLAR_STRIKE_DURATION + 0.05) * 60);
  for (let i = 0; i < strikeFrames; i++) {
    stepGame(game, NO_INPUT, 1 / 60);
    if (game.player.health < hpBefore) break;
  }
  assert.ok(game.player.health < hpBefore, 'Close scepter strike damages player');
});

test('False Scholar casts Hyper Beam with telegraph, wall blocking, and cooldown', () => {
  const game = createGame();
  assert.equal(transitionZone(game, WATER_TEMPLE_ZONE), true);
  const { coliseumStartCol, coliseumCols, lowerFloorRow } = WATER_TEMPLE_INTERIOR;
  const colCenter = (coliseumStartCol + coliseumCols / 2) * TILE;
  const floorY = lowerFloorRow * TILE;
  const scholar = createFalseScholar(colCenter, floorY, {
    spawnAnim: 0,
    attackTimer: 0,
    hyperBeamCooldown: 0,
    feastCooldown: 30,
  });
  game.world.mobs = [scholar];
  game.player.x = colCenter + 140;
  game.player.y = floorY - game.player.height;
  game.player.hurt = 0;
  const hpBefore = game.player.health;

  stepGame(game, NO_INPUT, 1 / 60);
  assert.equal(scholar.falseScholarAttack?.kind, 'hyper-beam');
  const beamFrames = Math.ceil((FALSE_SCHOLAR_HYPER_BEAM_WINDUP + 0.05) * 60);
  for (let i = 0; i < beamFrames; i++) {
    stepGame(game, NO_INPUT, 1 / 60);
    if ((scholar.hyperBeamTime ?? 0) > 0) break;
  }
  assert.ok(scholar.hyperBeamTime > 0 && scholar.hyperBeam, 'Hyper Beam fires with beam geometry');
  assert.ok(game.player.health <= hpBefore - 18, 'Hyper Beam hits player in line of sight');
  assert.ok(scholar.hyperBeamCooldown >= FALSE_SCHOLAR_HYPER_BEAM_COOLDOWN - 0.1);

  // Solid wall blocks Hyper Beam reach and protects player behind it
  scholar.hyperBeamCooldown = 0;
  scholar.hyperBeamTime = 0;
  scholar.hyperBeam = null;
  scholar.falseScholarAttack = null;
  scholar.attackTimer = 0;
  const wallCol = Math.floor((colCenter + 64) / TILE);
  const beamRow = Math.floor((floorY - 31) / TILE);
  game.world.grid[beamRow * game.world.cols + wallCol] = MATERIAL.stone;
  game.world.grid[(beamRow + 1) * game.world.cols + wallCol] = MATERIAL.stone;
  game.player.x = colCenter + 140;
  game.player.hurt = 0;
  const blockedHp = game.player.health;
  stepFalseScholar(game.world, game.player, scholar, 1 / 60, []);
  assert.equal(scholar.falseScholarAttack, null);
  assert.equal(game.player.health, blockedHp);

  // Even if fired when player ducks behind a newly raised block, beam stops at the wall
  game.world.grid[(beamRow + 1) * game.world.cols + wallCol] = MATERIAL.air;
  scholar.hyperBeamCooldown = 0;
  scholar.attackTimer = 0;
  stepFalseScholar(game.world, game.player, scholar, 1 / 60, []);
  if (scholar.falseScholarAttack) {
    for (let i = 0; i < beamFrames; i++) {
      stepFalseScholar(game.world, game.player, scholar, 1 / 60, []);
      if ((scholar.hyperBeamTime ?? 0) > 0) break;
    }
    assert.ok(scholar.hyperBeam.endX <= (wallCol + 1) * TILE, 'Beam stops on solid wall');
    assert.equal(game.player.health, blockedHp);
  }
});

test('False Scholar drinks Beast Flask at <=50% HP for 10s triple damage, +25% speed, and 40% damage resist with 40s cooldown', () => {
  const game = createGame();
  assert.equal(transitionZone(game, WATER_TEMPLE_ZONE), true);
  const { coliseumStartCol, coliseumCols, lowerFloorRow } = WATER_TEMPLE_INTERIOR;
  const colCenter = (coliseumStartCol + coliseumCols / 2) * TILE;
  const floorY = lowerFloorRow * TILE;
  const scholar = createFalseScholar(colCenter, floorY, {
    spawnAnim: 0,
    feastCooldown: 30,
    hyperBeamCooldown: 30,
  });
  game.world.mobs = [scholar];
  game.player.x = colCenter + 180;
  game.player.y = floorY - game.player.height;

  // Drop to 50% HP -> immediately starts drinking Beast Flask
  damageMob(game.world, scholar, Math.ceil(scholar.maxHealth * 0.5), 0, 0, []);
  assert.ok(scholar.health <= scholar.maxHealth * 0.5);
  stepFalseScholar(game.world, game.player, scholar, 1 / 60, game.effects);
  assert.ok(scholar.beastDrinkTime > 0, 'Starts flask drinking animation');
  assert.equal(scholar.beastTime, 0);
  assert.equal(scholar.beastCooldown, FALSE_SCHOLAR_BEAST_COOLDOWN);

  const drinkFrames = Math.ceil(BEAST_DRINK_SECONDS * 60) + 1;
  for (let i = 0; i < drinkFrames; i++) {
    stepFalseScholar(game.world, game.player, scholar, 1 / 60, game.effects);
  }
  assert.equal(scholar.beastDrinkTime, 0);
  assert.ok(scholar.beastTime > FALSE_SCHOLAR_BEAST_DURATION - 0.1);
  assert.equal(falseScholarDamageMultiplier(scholar), 3);
  assert.equal(falseScholarSpeedMultiplier(scholar), 1.25);
  assert.equal(falseScholarDamageResistance(scholar), 0.4);

  // 40% damage resistance reduces a 10-damage hit to 6
  const hpBeforeResist = scholar.health;
  damageMob(game.world, scholar, 10, 0, 0, []);
  assert.equal(scholar.health, hpBeforeResist - 6);

  // Expires cleanly after 10s while 40s cooldown keeps him from drinking again right away
  for (let i = 0; i < Math.ceil(FALSE_SCHOLAR_BEAST_DURATION * 60) + 2; i++) {
    stepFalseScholar(game.world, game.player, scholar, 1 / 60, []);
  }
  assert.equal(scholar.beastTime, 0);
  assert.equal(scholar.beastDrinkTime, 0);
  assert.equal(falseScholarDamageMultiplier(scholar), 1);
  assert.equal(falseScholarDamageResistance(scholar), 0);
});

test('False Scholar Feast cycles spinach, garlic, and carrot and applies 12s buffs, cleanse, and 30s cooldown', () => {
  const game = createGame();
  const scholar = createFalseScholar(1600, 1344, { spawnAnim: 0, feastCooldown: 0 });

  // 1. Activate to cycle -> selects Spinach (+20% damage)
  assert.equal(activateFalseScholarFeast(scholar), true);
  assert.equal(falseScholarFeastChoice(scholar), 'spinach');
  assert.equal(selectFalseScholarFeast(game.world, scholar, game.effects), 'spinach');
  assert.equal(scholar.spinachTime, FEAST_DURATION);
  assert.ok(Math.abs(falseScholarDamageMultiplier(scholar) - 1.2) < 1e-6);
  assert.equal(scholar.feastCooldown, FALSE_SCHOLAR_FEAST_COOLDOWN);
  assert.equal(activateFalseScholarFeast(scholar), false);

  // 2. Garlic cleanses active debuffs
  scholar.feastCooldown = 0;
  scholar.poison = 6;
  scholar.poisonTick = 0.5;
  scholar.markedTime = 8;
  scholar.blind = 3;
  scholar.rooted = 2;
  scholar.scholarConfused = 4;
  activateFalseScholarFeast(scholar);
  scholar.feastCycle = 0.5; // second slot = garlic
  assert.equal(falseScholarFeastChoice(scholar), 'garlic');
  assert.equal(selectFalseScholarFeast(game.world, scholar, game.effects), 'garlic');
  assert.equal(scholar.poison, 0);
  assert.equal(scholar.markedTime, 0);
  assert.equal(scholar.blind, 0);
  assert.equal(scholar.rooted, 0);
  assert.equal(scholar.scholarConfused, 0);

  // 3. Carrot grants +15% speed and triple jump height (sqrt(3) jump velocity)
  scholar.feastCooldown = 0;
  activateFalseScholarFeast(scholar);
  scholar.feastCycle = 1.0; // third slot = carrot
  assert.equal(falseScholarFeastChoice(scholar), 'carrot');
  assert.equal(selectFalseScholarFeast(game.world, scholar, game.effects), 'carrot');
  assert.equal(scholar.carrotTime, FEAST_DURATION);
  assert.ok(Math.abs(falseScholarSpeedMultiplier(scholar) - 1.15) < 1e-6);
});

test('False Scholar renders colored side view across emergence, idle, scepter, codex, strike, beam, and beast poses', () => {
  let rects = 0;
  let polys = 0;
  const ctx = {
    save() {},
    restore() {},
    scale() {},
    translate() {},
    rotate() {},
    beginPath() {},
    rect() {},
    clip() {},
    arc() {},
    moveTo() {},
    lineTo() {},
    fill() {},
    stroke() {},
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    globalAlpha: 1,
  };
  const rect = () => { rects += 1; };
  const polygon = () => { polys += 1; };

  const mob = createFalseScholar(1800, 1344, { facing: -1 });
  drawFalseScholar(ctx, rect, polygon, mob, 0.3);
  mob.scholarSpawn = 0;
  drawFalseScholar(ctx, rect, polygon, mob, 1.4);
  mob.falseScholarAttack = { kind: 'scepter', facing: -1, windup: 0.2, elapsed: 0, hit: false };
  drawFalseScholar(ctx, rect, polygon, mob, 1.8);
  mob.falseScholarAttack = { kind: 'codex', facing: -1, windup: 0.2, elapsed: 0, hit: false };
  drawFalseScholar(ctx, rect, polygon, mob, 2.2);
  mob.falseScholarAttack = { kind: 'hyper-beam', facing: -1, windup: 0.3, elapsed: 0, hit: false, angle: Math.PI };
  drawFalseScholar(ctx, rect, polygon, mob, 2.4);
  mob.falseScholarAttack = null;
  mob.beastDrinkTime = 0.35;
  drawFalseScholar(ctx, rect, polygon, mob, 2.6);
  mob.beastDrinkTime = 0;
  mob.beastTime = 8;
  mob.carrotTime = 8;
  mob.falseScholarAttack = { kind: 'scepter-strike', facing: 1, windup: 0, elapsed: 0.12, hit: false };
  drawFalseScholar(ctx, rect, polygon, mob, 2.9);

  assert.ok(rects > 40 && polys > 25, 'False Scholar renders rich side-view shapes across all ability animations');
});
