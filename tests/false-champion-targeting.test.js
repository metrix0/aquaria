import test from 'node:test';
import assert from 'node:assert/strict';

import { createFalseWarden } from '../src/gameplay/enemies/false-warden.js';
import { createFalseWayfarer } from '../src/gameplay/enemies/false-wayfarer.js';
import { createFalseScholar } from '../src/gameplay/enemies/false-scholar.js';
import {
  FALSE_CHAMPION_TARGET_LOCK_SECONDS,
  FALSE_CHAMPION_THREAT_WINDOW,
  advanceFalseChampionTargeting,
  recordFalseChampionThreat,
  selectFalseChampionTarget,
} from '../src/gameplay/enemies/false-champion-targeting.js';
import { damageMob, stepMobs } from '../src/gameplay/mobs.js';
import { createGame } from '../src/gameplay/simulation.js';

function makePeer(id, x, y, health = 100) {
  return { netPeerId: id, x, y, dx: 0, dy: 0, width: 16, height: 22, health, downed: false };
}

test('False Champions fall back to nearest alive player when damage and HP are tied', () => {
  const near = makePeer('near', 120, 200, 100);
  const far = makePeer('far', 260, 200, 100);
  const world = { combatTargets: [far, near] };

  for (const mob of [
    createFalseWarden(100, 200),
    createFalseWayfarer(100, 200),
    createFalseScholar(100, 200, { spawnAnim: 0 }),
  ]) {
    const target = selectFalseChampionTarget(world, mob, near);
    assert.equal(target, near, `${mob.kind} falls back to nearest player`);
  }
});

test('False Warden focuses highest recent damage dealer, respects hysteresis, and expires old threat', () => {
  const near = makePeer('near', 120, 200, 100);
  const far = makePeer('far', 260, 200, 100);
  const world = { combatTargets: [near, far] };
  const warden = createFalseWarden(100, 200);

  // Initially focuses nearest
  assert.equal(selectFalseChampionTarget(world, warden, near), near);

  // Far player deals 10 damage; while lock timer is active, keeps near
  recordFalseChampionThreat(warden, far, 10);
  assert.equal(selectFalseChampionTarget(world, warden, near), near);

  // Once lock expires, switches to highest damage dealer (far)
  advanceFalseChampionTargeting(warden, FALSE_CHAMPION_TARGET_LOCK_SECONDS + 0.1);
  assert.equal(selectFalseChampionTarget(world, warden, near), far);

  // Near player deals 11 damage (only +10%, below 15% margin): stays on far
  recordFalseChampionThreat(warden, near, 11);
  advanceFalseChampionTargeting(warden, FALSE_CHAMPION_TARGET_LOCK_SECONDS + 0.1);
  assert.equal(selectFalseChampionTarget(world, warden, near), far);

  // Near player deals 5 more (16 vs 10, >15% margin): switches to near
  recordFalseChampionThreat(warden, near, 5);
  advanceFalseChampionTargeting(warden, FALSE_CHAMPION_TARGET_LOCK_SECONDS + 0.1);
  assert.equal(selectFalseChampionTarget(world, warden, near), near);

  // After threat window expires with no new damage, falls back to nearest (near)
  advanceFalseChampionTargeting(warden, FALSE_CHAMPION_THREAT_WINDOW + 0.1);
  assert.equal(warden.threatLog.length, 0);
  assert.equal(selectFalseChampionTarget(world, warden, near), near);
});

test('False Wayfarer focuses lowest-HP player when HP differs and nearest when tied', () => {
  const near = makePeer('near', 120, 200, 100);
  const farWounded = makePeer('far', 260, 200, 45);
  const world = { combatTargets: [near, farWounded] };
  const wayfarer = createFalseWayfarer(100, 200);

  assert.equal(selectFalseChampionTarget(world, wayfarer, near), farWounded);

  // Heal far player back to full HP and expire lock: falls back to nearest
  farWounded.health = 100;
  advanceFalseChampionTargeting(wayfarer, FALSE_CHAMPION_TARGET_LOCK_SECONDS + 0.1);
  assert.equal(selectFalseChampionTarget(world, wayfarer, near), near);
});

test('False Scholar focuses highest damage normally and lowest HP during Beast Flask', () => {
  const nearLowHp = makePeer('near', 120, 200, 30);
  const farHighDps = makePeer('far', 260, 200, 100);
  const world = { combatTargets: [nearLowHp, farHighDps] };
  const scholar = createFalseScholar(100, 200, { spawnAnim: 0 });

  recordFalseChampionThreat(scholar, farHighDps, 12);
  assert.equal(selectFalseChampionTarget(world, scholar, nearLowHp), farHighDps);

  // A spell that is already winding up keeps its target through lock expiry.
  scholar.falseScholarAttack = { kind: 'hyper-beam', windup: 0.25 };
  scholar.beastTime = 8;
  advanceFalseChampionTargeting(scholar, FALSE_CHAMPION_TARGET_LOCK_SECONDS + 0.1);
  assert.equal(selectFalseChampionTarget(world, scholar, nearLowHp), farHighDps);
  scholar.falseScholarAttack = null;
  assert.equal(selectFalseChampionTarget(world, scholar, nearLowHp), nearLowHp);
});

test('False Champions respect Warden taunt, mid-attack lock, and skip ineligible players', () => {
  const p1 = makePeer('p1', 120, 200, 100);
  const p2 = makePeer('p2', 260, 200, 40);
  const world = { combatTargets: [p1, p2] };
  const wayfarer = createFalseWayfarer(100, 200);

  // Wayfarer initially locks onto p2 (lowest HP)
  assert.equal(selectFalseChampionTarget(world, wayfarer, p1), p2);

  // Mid-attack lock prevents switching even if p2 heals above p1 and lock timer is 0
  wayfarer.focusLockTimer = 0;
  p2.health = 100;
  p1.health = 20;
  wayfarer.wayfarerAttack = { kind: 'slash', facing: 1, windup: 0.2, elapsed: 0, hit: false };
  assert.equal(selectFalseChampionTarget(world, wayfarer, p1), p2);
  wayfarer.wayfarerAttack = null;

  // Warden taunt by p2 overrides even if p1 has lower HP
  wayfarer.wardenTaunt = 5;
  wayfarer.wardenTauntBy = 'p2';
  assert.equal(selectFalseChampionTarget(world, wayfarer, p1), p2);

  // If taunter becomes downed/ineligible, falls back to eligible target p1
  p2.downed = true;
  assert.equal(selectFalseChampionTarget(world, wayfarer, p1), p1);
});

test('damageMob + stepMobs integration updates False Warden focus to highest attacker', () => {
  const game = createGame();
  const near = game.player;
  near.netPeerId = 'near';
  const far = makePeer('far', near.x + 180, near.y, 100);
  game.world.combatTargets = [near, far];

  const warden = createFalseWarden(near.x + 24, near.y);
  game.world.mobs = [warden];

  // Initial tick locks onto near
  stepMobs(game.world, near, 1 / 60, game.elapsed, false, false, game.enemies, game.effects);
  assert.equal(warden.focusTargetKey, 'near');

  // Far player damages False Warden, then lock expires
  damageMob(game.world, warden, 8, Math.PI, 0, game.effects, { attacker: far });
  advanceFalseChampionTargeting(warden, FALSE_CHAMPION_TARGET_LOCK_SECONDS + 0.1);

  stepMobs(game.world, near, 1 / 60, game.elapsed, false, false, game.enemies, game.effects);
  assert.equal(warden.focusTargetKey, 'far');
  assert.equal(warden.netTarget, 'far');
});
