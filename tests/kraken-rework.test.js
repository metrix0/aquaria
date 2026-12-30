import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import {
  KRAKEN_BAR_Y,
  drawKrakenBoss,
  drawKrakenCapture,
  drawKrakenDeath,
  formatBossHp,
  getActiveKrakenBoss,
} from '../src/kraken-art.js';
import {
  KRAKEN_DEATH_DURATION,
  KRAKEN_GRAB_WINDUP,
  KRAKEN_MOUTH,
  KRAKEN_SUBMERGED_Y,
  KRAKEN_SURFACE_Y,
  KRAKEN_TENTACLE_ROOT,
  stepKraken,
} from '../src/gameplay/enemies/kraken.js';
import { createGame } from '../src/gameplay/simulation.js';
import { combatSegments, krakenPose } from '../src/gameplay/enemies/kraken-pose.js';
import { damageMob, mobSpec, targetMobAt } from '../src/gameplay/mobs.js';
import { overlapsMob } from '../src/gameplay/melee.js';
import { TILE, WATER, clamp } from '../src/world/generation.js';

function makeMockCtx() {
  const colors = [];
  const filters = [];
  const noop = () => {};
  const grad = { addColorStop: noop };
  let filter = 'none';
  const ctx = {
    save: noop,
    restore: noop,
    scale: noop,
    rotate: noop,
    translate: noop,
    setTransform: noop,
    beginPath: noop,
    closePath: noop,
    moveTo: noop,
    lineTo: noop,
    arc: noop,
    quadraticCurveTo: noop,
    setLineDash: noop,
    stroke: noop,
    fill() {
      colors.push(this.fillStyle);
      if (filter !== 'none') filters.push(filter);
    },
    fillRect() {
      colors.push(this.fillStyle);
      if (filter !== 'none') filters.push(filter);
    },
    createRadialGradient: () => grad,
    createLinearGradient: () => grad,
    globalAlpha: 1,
    fillStyle: '#000',
    strokeStyle: '#000',
    lineWidth: 1,
    lineCap: 'butt',
    lineJoin: 'miter',
    get filter() { return filter; },
    set filter(v) { filter = v; },
  };
  const rect = (x, y, w, h, color) => { ctx.fillStyle = color; ctx.fillRect(x, y, w, h); };
  const polygon = (pts, color) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.closePath();
    ctx.fill();
  };
  return { ctx, rect, polygon, colors, filters };
}

test('Kraken spawns surfaced above the waterline, dives underwater, and breaches back out', () => {
  const game = createGame();
  const { world, player } = game;
  const kraken = world.mobs.find((m) => m.kind === 'kraken');
  assert.ok(kraken, 'expected kraken mob');
  assert.ok(kraken.y <= WATER + 8 * TILE, 'kraken spawns towering near the water surface');
  world.mobs = [kraken];
  const effects = [];

  // Far player -> idle cycle should visit surfaced and submerged states.
  Object.assign(player, { x: kraken.x - 60 * TILE, y: WATER - 24, health: 100, godMode: true });
  const stances = new Set();
  for (let i = 0; i < 42 * 20; i++) {
    stepKraken(world, player, kraken, 1 / 20, i / 20, effects);
    stances.add(kraken.stance);
    assert.ok(kraken.submergeProgress >= 0 && kraken.submergeProgress <= 1);
  }
  assert.ok(stances.has('surfaced'), 'visits surfaced stance');
  assert.ok(stances.has('diving'), 'visits diving stance');
  assert.ok(stances.has('submerged'), 'visits submerged stance');
  assert.ok(stances.has('breaching'), 'visits breaching stance');

  // Force submerged, then put a player on the surface -> Kraken breaches back up to tower out of the water.
  kraken.stance = 'submerged';
  kraken.y = KRAKEN_SUBMERGED_Y;
  kraken.stanceTimer = 0;
  kraken.submergeProgress = 1;
  Object.assign(player, { x: kraken.x - 160, y: WATER - 22, godMode: false, flightOrigin: null, health: 100 });
  stepKraken(world, player, kraken, 1 / 60, 50, effects);
  assert.equal(kraken.stance, 'breaching', 'breaches when player approaches above water');

  for (let i = 0; i < 12 * 30; i++) {
    player.health = 100;
    stepKraken(world, player, kraken, 1 / 30, 50 + i / 30, effects);
  }
  assert.equal(kraken.stance, 'surfaced', 'reaches surfaced posture looming above the waves');
  assert.ok(kraken.y <= KRAKEN_SURFACE_Y + 24, 'sits at the waterline when surfaced');
});

test('Kraken melee, aim and projectile collision follow the moving arms and leave open water clear', () => {
  const { world, player } = createGame();
  const mob = world.mobs.find((m) => m.kind === 'kraken');
  world.mobs = [mob];
  for (const time of [0, 1.5, 4.1]) {
    mob.poseTime = time;
    const arm = krakenPose(mob, time).body[4];
    const tip = arm.points.at(-1);
    const x = mob.x + tip.x, y = mob.y + tip.y;
    Object.assign(player, { x: x - 15, y: y - 11 });
    const weapon = { x, y, ux: 1, uy: 0, halfWidth: 5, halfHeight: 2 };
    assert.equal(targetMobAt({ world, player }, x, y), mob);
    assert.ok(overlapsMob(weapon, mob, mobSpec(mob)));
    assert.ok(combatSegments(mob).some(p => Math.hypot(x - p.x, y - p.y) <= p.radius));
    assert.equal(overlapsMob({ ...weapon, x: mob.x, y: mob.y + 36 }, mob, mobSpec(mob)), false);
  }
});

test('Kraken arms bend without stretching or popping between poses', () => {
  const pose = time => krakenPose({ kind: 'kraken' }, time).body;
  const length = ({ points }) => points.slice(1).reduce((sum, p, i) =>
    sum + Math.hypot(p.x - points[i].x, p.y - points[i].y), 0);
  const rest = pose(0);
  assert.equal(rest.length, 9);
  for (const time of [1, 2, 3, 4, 5]) {
    const now = pose(time), next = pose(time + 1 / 60);
    now.forEach((arm, i) => {
      assert.ok(Math.abs(length(arm) - length(rest[i])) < .001);
      assert.deepEqual(arm.points[0], rest[i].points[0]);
      const tip = arm.points.at(-1), after = next[i].points.at(-1);
      assert.ok(Math.hypot(tip.x - after.x, tip.y - after.y) < 4);
    });
  }
});

test('Breaking a grip releases the player immediately and lets the visible arm recoil', () => {
  const { world, player } = createGame();
  const mob = world.mobs.find((m) => m.kind === 'kraken');
  Object.assign(mob, { attackMode: 'grab', grabbing: true, tentacleReach: 1,
    tentacleTarget: { x: mob.x - 320, y: mob.y }, actionTime: 1 });
  damageMob(world, mob, 1, 0, 0, []);
  assert.equal(mob.grabbing, false);
  const extent = () => Math.abs(krakenPose(mob, 0).strikes[0].points.at(-1).x);
  const start = extent();
  stepKraken(world, player, mob, .15, .15, []);
  assert.ok(extent() > 0 && extent() < start);
  stepKraken(world, player, mob, .18, .33, []);
  assert.equal(krakenPose(mob, .33).strikes.length, 1);
  stepKraken(world, player, mob, .62, .95, []);
  assert.equal(krakenPose(mob, .95).strikes.length, 0);
});

test('Kraken draws back existing arms, sweeps through the target once and takes time to recover', () => {
  const { world, player } = createGame();
  const mob = world.mobs.find(m => m.kind === 'kraken');
  Object.assign(mob, { attackTimer: 0, attackIndex: 0 });
  Object.assign(player, { x: mob.x - 180, y: WATER + 7 * TILE, health: 100 });
  const effects = [];
  let launch, contact, recovery, end;
  for (let frame = 0; frame < 245; frame++) {
    const time = frame / 60;
    stepKraken(world, player, mob, 1/60, time, effects);
    if (frame === 0) assert.equal(mob.attackMode, 'tackle');
    const pose = krakenPose(mob, time);
    assert.equal(pose.body.length + pose.strikes.length, 9);
    if (mob.attackMode === 'idle') { end = time; break; }
    assert.equal(pose.strikes.length, 2);
    if (mob.windup > 0) assert.equal(player.health, 100);
    else launch ??= time;
    if (mob.armRecovering) recovery ??= time;
    if (player.health < 100 && contact == null) {
      contact = time;
      assert.ok(pose.strikes.some(({points}) => points.some(p =>
        Math.hypot(mob.x + p.x - player.x, mob.y + p.y - player.y - player.height/2) <= p.radius + 14)));
    }
  }
  assert.ok(launch >= .9 && launch < 1);
  assert.ok(contact - launch >= .4 && contact - launch < .65);
  assert.ok(recovery > contact && end - recovery >= .7 && end - recovery < .8);
  assert.equal(player.health, 76);
  assert.equal(effects.filter(e => e.color === '#d9faff').length, 1);
});

test('At exactly 30% the Kraken dives mid-attack and stays below a surface swimmer', () => {
  const { world, player } = createGame();
  const mob = world.mobs.find(m => m.kind === 'kraken');
  Object.assign(player, { x: mob.x - 295, y: WATER + 6, health: 100 });
  Object.assign(mob, { health: mob.maxHealth * .31, attackTimer: 0, stance: 'surfaced' });
  const effects = [];
  for (let i = 0; i < 75; i++) stepKraken(world, player, mob, 1/60, i/60, effects);
  assert.equal(mob.stance, 'surfaced');
  assert.ok(mob.actionTime > 0);
  mob.health = mob.maxHealth * .3;
  stepKraken(world, player, mob, 1/60, 1.25, effects);
  assert.equal(mob.stance, 'diving');
  let attacked = false;
  for (let i = 1; i < 540; i++) {
    stepKraken(world, player, mob, 1/30, 1.25 + i/30, effects);
    if (i > 100) {
      assert.equal(mob.stance, 'submerged');
      assert.ok(mob.y >= KRAKEN_SUBMERGED_Y - 10);
      if (mob.windup > 0) attacked = true;
    }
  }
  assert.ok(attacked);
  assert.ok(effects.some(e => e.color === '#8bdfd0' && e.y === WATER + 6));
});

test('Kraken settles beside a stationary player without reversing at close range', () => {
  const { world, player } = createGame();
  const mob = world.mobs.find((m) => m.kind === 'kraken');
  mob.attackTimer = 60;
  Object.assign(player, { x: mob.x - 40, y: WATER + 12 });
  for (let i = 0; i < 360; i++) {
    stepKraken(world, player, mob, 1 / 60, i / 60, []);
    if (i >= 240) assert.ok(Math.abs(mob.roamVx) < 0.2, 'should coast to rest');
  }
});

test('Kraken dive settles at patrol depth without bouncing back up', () => {
  const { world, player } = createGame();
  const mob = world.mobs.find((m) => m.kind === 'kraken');
  Object.assign(mob, { stance: 'diving', attackTimer: 60 });
  Object.assign(player, { x: mob.x - 240, y: WATER + 18 * TILE });
  for (let i = 0; i < 360; i++) {
    const y = mob.y;
    stepKraken(world, player, mob, 1 / 60, i / 60, []);
    assert.ok(mob.y >= y - 0.05, 'no upward reversal after the dive');
  }
  assert.equal(mob.stance, 'submerged');
});

test('Kraken warns with its eyes and arms without drawing lines or crosshairs on the player', () => {
  for (const attackMode of ['grab', 'tackle']) {
    const { ctx, rect, polygon, colors } = makeMockCtx();
    const player = { x: 610, y: WATER, height: 22 };
    const mob = { x: 1000, y: KRAKEN_SURFACE_Y, aim: player, attackMode, windup: 0.2 };
    ctx.stroke = () => assert.fail('unexpected aim line or ring');
    drawKrakenBoss(ctx, (x, y, w, h, color) => {
      assert.ok(x > -350, 'no marker pixels near the player');
      rect(x, y, w, h, color);
    }, polygon, mob, player, 1, false);
    assert.ok(colors.includes('#ffdc86'), 'eyes signal the windup in gold');
    assert.ok(!colors.includes('#da9292'));
  }
});

test('Kraken damage preserves the pixel silhouette and both eyes', () => {
  const mob = { x: 1000, y: KRAKEN_SURFACE_Y, submergeProgress: 0 };
  const player = { x: mob.x - 180, y: mob.y - 156 };
  function frame(hurt) {
    const { ctx } = makeMockCtx();
    const silhouette = [];
    const pupils = [];
    drawKrakenBoss(ctx, (x, y, w, h, color) => {
      silhouette.push([x, y, w, h]);
      if (color === '#192b3e') pupils.push([x, y]);
    }, () => assert.fail('unexpected overlay on the face'), { ...mob, hurt }, player, 1.2, false);
    assert.deepEqual(pupils, [[-29, -156], [19, -152]]);
    return silhouette;
  }
  const idle = frame(0);
  for (const hurt of [.32, .24, .16, .08]) assert.deepEqual(frame(hurt), idle);
});

test('Reworked Kraken renders surfaced foam, violet skin, sea-glass eyes, poison tint on head only, death & capture', () => {
  const { ctx, rect, polygon, colors, filters } = makeMockCtx();
  const baseMob = {
    x: 1000,
    y: KRAKEN_SURFACE_Y,
    roamVx: 0,
    roamVy: 0,
    stance: 'surfaced',
    submergeProgress: 0,
    splashTimer: 0.6,
    poison: 0,
    hurt: 0,
    enraged: false,
    windup: 0,
    actionTime: 0,
    attackMode: 'idle',
  };
  const player = { x: 860, y: WATER - 22, height: 22 };

  // Surfaced + splashing
  drawKrakenBoss(ctx, rect, polygon, baseMob, player, 1.2, false, {
    waterY: WATER, KRAKEN_MOUTH, KRAKEN_TENTACLE_ROOT, KRAKEN_GRAB_WINDUP, clamp,
  });
  assert.ok(KRAKEN_BAR_Y < -170, 'health bar sits cleanly above crown and upper whips');
  assert.ok(colors.includes('#6942b5'), 'uses violet midtone');
  assert.ok(colors.includes('#b575b6'), 'uses mauve suction cup undersides');
  assert.ok(colors.includes('#8bdfd0'), 'uses sea-glass eyes');
  assert.ok(colors.includes('#e3f5f8') || colors.includes('#86cbd8'), 'renders subtle pixel sea foam when surfaced');
  assert.equal(filters.length, 0, 'no poison filter when healthy');

  // Poisoned -> strictly head/mantle tinted (< 40 filtered ops) and reset afterwards
  colors.length = 0;
  filters.length = 0;
  drawKrakenBoss(ctx, rect, polygon, { ...baseMob, poison: 4 }, player, 1.2, false, {
    waterY: WATER, KRAKEN_MOUTH, KRAKEN_TENTACLE_ROOT, KRAKEN_GRAB_WINDUP, clamp,
  });
  assert.ok(filters.length > 0 && filters.length < 40, `expected head-only poison tint (<40), got ${filters.length}`);
  assert.equal(ctx.filter, 'none', 'poison filter is reset after mantle');

  // Submerged + enraged + grab + sonar
  colors.length = 0;
  drawKrakenBoss(ctx, rect, polygon, {
    ...baseMob,
    y: KRAKEN_SUBMERGED_Y,
    stance: 'submerged',
    submergeProgress: 1,
    splashTimer: 0,
    enraged: true,
    attackMode: 'grab',
    actionTime: 0.9,
    tentacleReach: 1,
    grabbing: true,
    tentacleTarget: { x: 900, y: KRAKEN_SUBMERGED_Y },
    sonarTime: 0.8,
  }, { x: 900, y: KRAKEN_SUBMERGED_Y - 11, height: 22 }, 2.4, false, {
    waterY: WATER, KRAKEN_MOUTH, KRAKEN_TENTACLE_ROOT, KRAKEN_GRAB_WINDUP, clamp,
  });
  assert.ok(colors.includes('#f1f3e5'), 'enraged palette visible');

  // Death animation both stages
  drawKrakenDeath(ctx, rect, polygon, { ...baseMob, deathTime: KRAKEN_DEATH_DURATION * 0.8 }, 1.0, KRAKEN_DEATH_DURATION);
  drawKrakenDeath(ctx, rect, polygon, { ...baseMob, deathTime: KRAKEN_DEATH_DURATION * 0.2 }, 1.0, KRAKEN_DEATH_DURATION);

  // Capture coils release without closing jaws.
  drawKrakenCapture(ctx, rect, polygon, {
    mobs: [{ kind: 'kraken', devour: { phase: 'pull', progress: 0.5 } }],
  }, player);
});

test('Kraken native HUD boss health bar markup and helpers handle proximity, enrage, and HP formatting', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(html, /id="kraken-boss-bar"/);
  assert.match(html, /class="boss-bar-name">KRAKEN<\/strong>/);
  assert.doesNotMatch(html, /kraken-enraged-tag|kraken-coils|kraken-portrait|kraken-arms/);
  assert.match(html, /id="kraken-hp-fill"/);
  assert.match(html, /id="kraken-hp-ghost"/);

  assert.equal(formatBossHp(80), '80');
  assert.equal(formatBossHp(62.5), '62.5');
  assert.equal(formatBossHp(0), '0');

  const kraken = { kind: 'kraken', x: 1000, y: 368, health: 80, maxHealth: 80, engaged: false };
  const farGame = { world: { zone: 'overworld', mobs: [kraken] }, player: { x: 0, y: 240, height: 22 } };
  assert.equal(getActiveKrakenBoss(farGame), null);

  const nearGame = { world: { zone: 'overworld', mobs: [kraken] }, player: { x: 600, y: 240, height: 22 } };
  assert.equal(getActiveKrakenBoss(nearGame), kraken);

  const templeGame = { world: { zone: 'water-temple', mobs: [kraken] }, player: { x: 950, y: 360, height: 22 } };
  assert.equal(getActiveKrakenBoss(templeGame), null);

  const deadKraken = { ...kraken, health: 0, deathTime: 0 };
  assert.equal(getActiveKrakenBoss({ world: { zone: 'overworld', mobs: [deadKraken] }, player: { x: 950, y: 360, height: 22 } }), null);
});
