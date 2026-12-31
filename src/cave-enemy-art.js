import { CLAW_SLASH_DURATION } from './gameplay/enemies/frog-cultist.js';
import { drawMinerLamp } from './relic-art.js';
import { GREATSWORD_SWING_DURATION, GREATSWORD_WINDUP, GREATSWORD_SWING_COUNT } from './gameplay/enemies/greatsword-skeleton.js';
import { hammerSkeletonSpec, HAMMER_SLAM_SECONDS, HAMMER_WINDUP_SECONDS } from './gameplay/enemies/hammer-skeleton.js';
import { armoredSkeletonSpec, MORNINGSTAR_MAX_RANGE, MORNINGSTAR_WINDUP } from './gameplay/enemies/armored-skeleton.js';
import { FALSE_WAYFARER_BOW_WINDUP, FALSE_WAYFARER_HORIZON_WINDUP, FALSE_WAYFARER_OVERDRAW_HOLD, FALSE_WAYFARER_SLASH_DURATION, FALSE_WAYFARER_SLASH_WINDUP, FALSE_WAYFARER_SPAWN_DURATION } from './gameplay/enemies/false-wayfarer.js';
import { pickaxePose } from './gameplay/melee.js';
import { drawPickaxe } from './pickaxe-art.js';

function drawFrogCultist(rect, polygon, mob, time) {
  const praying = Boolean(mob.praying && !mob.cultAggro);
  const leaping = !praying && mob.grounded === false;
  const crouching = !praying && !leaping && (mob.leapCooldown ?? 0) > 0 && Math.abs(mob.dx) < 2;
  const slashing = mob.clawSlash != null;
  const moving = !praying && !leaping && Math.abs(mob.dx) > 2;
  const stride = moving ? Math.round(Math.sin(time * 12 + mob.phase) * 2.5) : 0;
  const chant = praying ? Math.sin(time * 3.4 + mob.phase) : 0;

  const dark = '#243a24';
  const skin = '#4a703e';
  const ridge = '#6f9751';
  const belly = '#9fb673';
  const robe = '#512e58';
  const robeTrim = '#7b4982';
  const claw = '#e2dcc4';
  const eye = praying ? '#a3bf67' : '#ffcf54';

  const bodyDrop = praying ? 5 + Math.round(Math.max(0, chant)) : crouching ? 3 : leaping ? -1 : 0;
  const lean = praying ? 3 : leaping ? 4 : crouching ? 2 : 0;

  // Webbed clawed feet / kneeling calves / leaping hind legs
  if (praying) {
    rect(-8, -5, 11, 5, dark);
    rect(-6, -6, 9, 4, skin);
    rect(1, -3, 7, 3, dark);
    rect(2, -2, 6, 2, ridge);
  } else if (leaping) {
    const kick = mob.dy < -20 ? 1 : -1;
    polygon([[-6, -9], [-12, -3 + kick], [-15, 0 + kick], [-10, 0 + kick], [-4, -6]], dark);
    polygon([[-4, -8], [-10, -2 + kick], [-12, -1 + kick], [-3, -5]], skin);
    rect(-15, -1 + kick, 5, 2, claw);
    rect(2, -8, 5, 4, skin);
    rect(5, -6, 4, 2, ridge);
  } else if (crouching) {
    rect(-7, -5, 6, 5, dark);
    rect(-1, -5, 6, 5, skin);
    rect(-9, -2, 7, 2, ridge);
    rect(1, -2, 7, 2, claw);
  } else {
    rect(-6 - stride, -7, 4, 6, dark);
    rect(2 + stride, -7, 4, 6, skin);
    rect(-8 - stride, -2, 7, 2, ridge);
    rect(1 + stride, -2, 7, 2, claw);
  }

  // Hunched amphibious torso & tattered purple cultist vestment
  rect(-7 + lean * 0.4, -20 + bodyDrop, 13, 14, dark);
  rect(-6 + lean * 0.4, -19 + bodyDrop, 11, 12, skin);
  rect(-1 + lean * 0.4, -17 + bodyDrop, 5, 9, belly);
  // Dorsal spines
  rect(-8 + lean * 0.4, -18 + bodyDrop, 2, 3, ridge);
  rect(-8 + lean * 0.4, -13 + bodyDrop, 2, 3, ridge);
  // Cultist loincloth & stole
  rect(-5 + lean * 0.4, -10 + bodyDrop, 10, 5, robe);
  rect(-2 + lean * 0.4, -10 + bodyDrop, 4, 6, robeTrim);

  // Broad monstrous frog head & puffing throat sac
  const headX = -3 + lean;
  const headY = -28 + bodyDrop;
  rect(headX - 2, headY + 2, 12, 9, dark);
  rect(headX - 1, headY + 1, 11, 8, skin);
  // Swelling vocal sac while chanting or leaping
  const sacExpand = praying ? Math.round((chant + 1) * 1.2) : leaping ? 1 : 0;
  rect(headX + 2, headY + 7, 6 + sacExpand, 3 + Math.min(2, sacExpand), belly);

  // Bulging frog eye bumps & amber eyes
  rect(headX + 1, headY - 2, 4, 4, ridge);
  rect(headX + 6, headY - 2, 4, 4, ridge);
  rect(headX + 2, headY - 1, 2, 2, eye);
  rect(headX + 7, headY - 1, 2, 2, eye);
  rect(headX + 3, headY - 1, 1, 2, '#141f14');

  // Fanged frog mouth
  rect(headX + 4, headY + 5, 7, 2, '#2a181d');
  rect(headX + 6, headY + 5, 1, 1, claw);
  rect(headX + 9, headY + 5, 1, 1, claw);

  // Clawed arms
  if (praying) {
    rect(headX + 4, headY + 11, 6, 3, skin);
    rect(headX + 9, headY + 8, 3, 5, ridge);
    rect(headX + 10, headY + 6, 2, 2, claw);
  } else if (slashing) {
    const phase = Math.min(1, mob.clawSlash / CLAW_SLASH_DURATION);
    const sweep = -16 + Math.round(phase * 14);
    polygon([[2, -16], [10, sweep - 2], [13, sweep + 2], [4, -12]], skin);
    rect(12, sweep - 2, 5, 2, claw);
    rect(12, sweep + 1, 4, 2, claw);
    if (phase >= 0.22 && phase <= 0.78) {
      polygon([[10, -24], [22, -14], [18, -3], [14, -7], [17, -14], [8, -21]], '#d8f5aa');
    }
  } else {
    const armY = -16 + bodyDrop;
    rect(2 + lean, armY, 7, 3, skin);
    rect(8 + lean, armY + 1, 4, 2, ridge);
    rect(11 + lean, armY, 3, 1, claw);
    rect(11 + lean, armY + 2, 3, 1, claw);
  }
}

function drawJungleWorm(ctx, rect, polygon, mob, time) {
  const segments = mob.segments?.length ? mob.segments : [{ x: mob.x, y: mob.y, angle: mob.angle ?? 0 }];
  const chomp = mob.aggroTimer > 0 ? Math.abs(Math.sin(time * 9 + (mob.phase ?? 0))) * 2.5 : 0.6;

  for (let i = segments.length - 1; i >= 0; i--) {
    const seg = segments[i];
    ctx.save();
    ctx.translate(Math.round(seg.x - mob.x), Math.round(seg.y - mob.y));
    ctx.rotate(seg.angle ?? 0);

    if (i === segments.length - 1) {
      // Tapered spiky burrow tail
      polygon([[-9, 0], [-2, -6], [6, -5], [6, 5], [-2, 6]], '#382633');
      polygon([[-7, 0], [-1, -4], [5, -4], [5, 4], [-1, 4]], '#5e4352');
      rect(-3, -2, 6, 4, '#9c7b59');
      rect(-8, -1, 4, 2, '#c7a772');
    } else if (i > 0) {
      const taper = Math.max(0.74, 1 - i * 0.022);
      ctx.scale(taper, taper);
      const wiggle = (i % 2 ? 1 : -1) * Math.round(Math.sin(time * 12 + i * 0.9) * 1.2);
      // Side crawling bristles
      rect(-2, -9 + wiggle, 4, 2, '#9c7b59');
      rect(-2, 7 - wiggle, 4, 2, '#9c7b59');
      // Armored ring segment with mossy chitin ridges
      rect(-7, -7, 14, 14, '#382633');
      rect(-6, -6, 12, 12, i % 2 === 0 ? '#5d4252' : '#533b4a');
      rect(-5, -5, 10, 4, '#876866');
      rect(-4, -3, 7, 6, '#b39463');
      rect(-2, -1, 4, 2, '#d4b885');
      if (i % 3 === 1) rect(-4, 2, 4, 3, '#4c7b45');
    } else {
      // Head carapace & snapping pincer mandibles
      polygon([[4, -6 - chomp], [13, -3 - chomp * 0.7], [10, -1], [4, -2]], '#c9bc9f');
      polygon([[4, 6 + chomp], [13, 3 + chomp * 0.7], [10, 1], [4, 2]], '#c9bc9f');
      rect(6, -4 - chomp * 0.6, 5, 2, '#eee3cb');
      rect(6, 2 + chomp * 0.6, 5, 2, '#eee3cb');
      rect(-8, -8, 15, 16, '#33202d');
      rect(-7, -7, 13, 14, '#6b4b5a');
      rect(-6, -6, 10, 5, '#967470');
      rect(-5, -3, 8, 6, '#b89662');
      rect(-3, -6, 4, 3, '#4c7b45');
      // Predatory amber eyes
      rect(1, -5, 3, 2, '#1a1118');
      rect(1, 3, 3, 2, '#1a1118');
      rect(2, -5, 2, 2, '#f7d06b');
      rect(2, 3, 2, 2, '#f7d06b');
    }
    ctx.restore();
  }
}

function drawCaveFrog(rect, polygon, mob, time) {
  const airborne = mob.grounded === false;
  const mouthOpen = mob.windup > 0 || Boolean(mob.tongue) || (mob.biteTimer ?? 0) > 0;
  const dark = '#244535';
  const skin = '#3f7352';
  const ridge = '#68a169';
  const belly = '#b1c799';
  const mouth = '#7a2237';
  const hopLift = airborne ? (mob.dy < -30 ? 3 : 1) : 0;

  // Elastic pink tongue stretching from mouth to world tip (rendered unflipped relative to facing)
  if (mob.tongue) {
    const localMouthX = 7;
    const localMouthY = -10;
    const tipX = (mob.tongue.tipX - mob.x) * mob.facing;
    const tipY = mob.tongue.tipY - mob.y;
    const dx = tipX - localMouthX;
    const dy = tipY - localMouthY;
    const len = Math.hypot(dx, dy) || 1;
    const nx = (-dy / len) * 1.8;
    const ny = (dx / len) * 1.8;
    polygon([
      [localMouthX + nx, localMouthY + ny],
      [tipX + nx * 0.7, tipY + ny * 0.7],
      [tipX - nx * 0.7, tipY - ny * 0.7],
      [localMouthX - nx, localMouthY - ny],
    ], '#d9647d');
    rect(tipX - 3, tipY - 3, 6, 6, '#f58ca3');
  }

  // Heavy muscular hind jumping legs
  if (airborne) {
    polygon([[-12, -4], [-5, -12], [0, -7], [-8, -1]], skin);
    rect(-15, -3, 6, 2, ridge);
  } else {
    polygon([[-10, -10], [-3, -10], [-1, -2], [-9, -2]], dark);
    polygon([[-9, -11], [-2, -11], [-3, -3], [-10, -3]], skin);
    rect(-12, -2, 8, 2, ridge);
  }

  // Squat cave toad body & warty crest
  rect(-7, -14 - hopLift, 14, 11, dark);
  rect(-6, -15 - hopLift, 13, 10, skin);
  rect(0, -10 - hopLift, 7, 5, belly);
  rect(-5, -16 - hopLift, 7, 2, ridge);

  // Forelegs
  rect(4, -7 - hopLift, 3, 7 + hopLift, skin);
  rect(5, -2, 5, 2, ridge);

  // Broad hinged frog head & mouth
  if (mouthOpen) {
    // Open upper & lower jaw revealing crimson maw and fangs
    rect(1, -18 - hopLift, 10, 6, skin);
    rect(3, -13 - hopLift, 9, 5, mouth);
    rect(2, -9 - hopLift, 10, 3, skin);
    rect(4, -8 - hopLift, 7, 2, belly);
    rect(9, -13 - hopLift, 2, 2, '#ede4cb');
    rect(9, -10 - hopLift, 2, 1, '#ede4cb');
    // Bulging golden eye
    rect(3, -20 - hopLift, 4, 4, ridge);
    rect(4, -19 - hopLift, 2, 2, '#ffcf54');
  } else {
    const throat = Math.round(Math.sin(time * 4 + (mob.phase ?? 0)) * 0.8);
    rect(1, -16 - hopLift, 10, 8, skin);
    rect(3, -10 - hopLift, 7, 3 + Math.max(0, throat), belly);
    rect(4, -12 - hopLift, 7, 1, dark);
    rect(3, -18 - hopLift, 4, 4, ridge);
    rect(4, -17 - hopLift, 2, 2, '#f2b354');
    rect(5, -17 - hopLift, 1, 2, '#1b1d14');
  }
}

function drawMimic(ctx, rect, mob, time) {
  const frame = '#332c30';
  const iron = '#716f65';
  const edge = '#b5aa87';

  if (!mob.awakened) {
    // Disguised mimic matches closed chest pixels identically.
    rect(-9, -16, 18, 2, frame);
    rect(-11, -14, 22, 7, frame);
    rect(-9, -14, 18, 5, '#ac7649');
    rect(-8, -14, 16, 2, '#d0a06a');
    rect(-8, -10, 16, 1, '#81513d');
    rect(-8, -14, 2, 5, iron);
    rect(6, -14, 2, 5, iron);

    rect(-11, -8, 22, 8, frame);
    rect(-9, -7, 18, 6, '#935c3e');
    rect(-9, -7, 18, 2, '#b27b4c');
    rect(-9, -3, 18, 1, '#784532');
    for (const band of [-8, 6]) {
      rect(band, -7, 2, 6, iron);
      rect(band, -6, 1, 1, edge);
    }
    rect(-2, -9, 4, 5, '#bc8b56');
    rect(-1, -8, 2, 1, '#edd09a');
    rect(0, -6, 1, 1, frame);
    return;
  }

  const phase = time * 6 + mob.phase;
  const rest = .39 + Math.sin(phase) * .09;
  const progress = 1 - (mob.biteTimer ?? 0) / .34;
  // Open on launch, snap as soon as a bite connects, then release.
  // A miss closes more slowly through the rest of the damage window.
  let chomp = mob.grounded ? rest : .78;
  if (progress < 1) {
    if (progress < .2) chomp = rest + (1 - rest) * progress / .2;
    else if (progress > .8) chomp = .1 + (rest - .1) * (progress - .8) / .2;
    else chomp = mob.biteHit ? .1 : 1 - (progress - .2) * 1.5;
  }
  const angle = chomp * .62;
  const bob = mob.grounded && (mob.leapCooldown > 0 || mob.biteHit) ? 1 : 0;

  // Lower chest jaw
  rect(-11, -8 + bob, 22, 8 - bob, frame);
  rect(-9, -7 + bob, 18, 6, '#935c3e');
  rect(-9, -7 + bob, 18, 2, '#b27b4c');
  rect(-9, -3 + bob, 18, 1, '#784532');
  for (const band of [-8, 6]) {
    rect(band, -7 + bob, 2, 6, iron);
    rect(band, -6 + bob, 1, 1, edge);
  }
  rect(-2, -7 + bob, 4, 4, '#bc8b56');
  rect(-1, -6 + bob, 2, 1, '#edd09a');

  // Fill the wedge up to the moving lid, pivoting at the rear hinge.
  const slope = Math.tan(angle);
  const jawWidth = Math.round(18 * Math.cos(angle));
  for (let x = 0; x < jawWidth; x += 2) {
    const lift = Math.round((x + 1) * slope);
    rect(x - 9, -9 - lift + bob, 2, lift + 2, '#2b0d14');
    if (lift >= 3) rect(x - 9, -7 - lift + bob, 2, lift - 2, '#591a26');
  }
  if (chomp > .28) {
    const tongueLen = Math.round(chomp * 6);
    rect(-2, -9 + bob, 7, 2, '#c95763');
    rect(4, -8 + bob, tongueLen, 2, '#e8898e');
    rect(3 + tongueLen, -7 + bob, 2, 2 + Math.round(Math.sin(phase)), '#c95763');
  }

  // Lower row of jagged fangs
  for (const fx of [-7, -2, 3, 7]) {
    rect(fx, -10 + bob, 2, 3, '#f2ebda');
    rect(fx, -8 + bob, 1, 1, '#c7baa3');
  }

  // Hinged upper lid & predatory eyes
  ctx.save();
  ctx.translate(-9, -8 + bob);
  ctx.rotate(-angle);
  rect(0, -8, 18, 2, frame);
  rect(-2, -6, 22, 7, frame);
  rect(0, -6, 18, 5, '#ac7649');
  rect(1, -6, 16, 2, '#d0a06a');
  rect(1, -2, 16, 1, '#81513d');
  rect(1, -6, 2, 5, iron);
  rect(15, -6, 2, 5, iron);
  // Glowing eyes under lid shadow
  rect(11, -3, 3, 2, '#ffcf54');
  rect(13, -3, 1, 2, '#ff6b4a');
  // Upper row of fangs
  for (const fx of [4, 9, 14, 18]) {
    rect(fx, 0, 2, fx < 9 ? 2 : 3, '#f2ebda');
  }
  ctx.restore();
  rect(-10, -10 + bob, 3, 4, iron);
  rect(-9, -9 + bob, 1, 1, edge);
}

function drawWayfarerSpawnAura(ctx, rect, polygon, progress, time) {
  const clamp01 = (v) => Math.max(0, Math.min(1, v));
  const expand = Math.sin(clamp01(progress) * Math.PI);
  const beamW = Math.max(6, Math.round(22 * expand));
  const rx = Math.round(18 * clamp01(progress * 1.6));

  ctx.save();
  // Vertical emerald wind shaft descending from above the Wayfarer symbol
  ctx.globalAlpha = 0.24 * expand;
  rect(-Math.round(beamW / 2), -64, beamW, 66, '#3c6e56');
  rect(-Math.round(beamW / 4), -62, Math.max(2, Math.round(beamW / 2)), 62, '#b4dda1');

  // Overhead glowing horizon sigil ring
  if (ctx.arc) {
    ctx.globalAlpha = 0.7 * expand;
    ctx.strokeStyle = '#9affcc';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, -56, Math.max(4, Math.round(rx * 0.72)), 0, Math.PI * 2);
    ctx.stroke();
  }

  // Sweeping emerald-and-gold wind ribbons + converging motes
  ctx.globalAlpha = 0.78 * expand;
  rect(-rx, -56, rx * 2, 2, '#b4dda1');
  rect(-Math.round(rx * 0.6), -55, Math.round(rx * 1.2), 1, '#f5ffe2');
  for (let i = 0; i < 6; i++) {
    const t = (progress * 1.8 + i * 0.17) % 1;
    const mx = Math.round(Math.sin(time * 9 + i * 2.1) * 14);
    const my = -54 + Math.round(t * 54);
    rect(mx, my, 2, 3, i % 2 === 0 ? '#f5ffe2' : '#ebd094');
  }
  // Upward wind shear streaks while dropping into the arena
  if (progress > 0.35) {
    ctx.globalAlpha = 0.55 * expand;
    for (const sx of [-10, -3, 5, 11]) {
      const sy = -4 - ((Math.round(time * 40) + Math.abs(sx) * 3) % 18);
      polygon([[sx, sy], [sx + 1, sy - 8], [sx + 2, sy - 6]], '#9affcc');
    }
  }
  ctx.restore();
}

function drawFalseWayfarer(ctx, rect, polygon, mob, time, stride, moving) {
  const spawning = (mob.wayfarerSpawn ?? 0) > 0;
  const spawnProgress = spawning ? Math.max(0, Math.min(1, 1 - mob.wayfarerSpawn / FALSE_WAYFARER_SPAWN_DURATION)) : 1;
  const landing = (mob.landFlash ?? 0) > 0;

  if (spawning) {
    drawWayfarerSpawnAura(ctx, rect, polygon, spawnProgress, time);
    if (ctx.rect && ctx.clip && spawnProgress < 0.55) {
      const revealH = Math.round(62 * Math.max(0.12, Math.min(1, spawnProgress / 0.5)));
      ctx.save();
      ctx.beginPath();
      ctx.rect(-36, -54, 72, revealH);
      ctx.clip();
      drawFalseWayfarerBody(ctx, rect, polygon, mob, time, stride, moving, spawning);
      ctx.restore();
      return;
    }
  }

  drawFalseWayfarerBody(ctx, rect, polygon, mob, time, stride, moving, spawning);

  if (landing) {
    const t = 1 - Math.max(0, Math.min(1, mob.landFlash / 0.35));
    const spread = Math.round(8 + t * 22);
    ctx.save();
    ctx.globalAlpha = (1 - t) * 0.85;
    rect(-spread, -2, spread * 2, 2, '#b4dda1');
    rect(-spread - 3, -4, 4, 2, '#f5ffe2');
    rect(spread - 1, -4, 4, 2, '#f5ffe2');
    ctx.restore();
  }
}

function drawFalseWayfarerBody(ctx, rect, polygon, mob, time, stride, moving, spawning = false) {
  const atk = mob.wayfarerAttack;
  const slashing = atk?.kind === 'slash';
  const drawingBow = atk?.kind === 'bow';
  const horizonAiming = atk?.kind === 'horizon';
  const countering = (mob.counterTime ?? 0) > 0;
  const counterStriking = (mob.counterFlash ?? 0) > 0;
  const airborne = mob.grounded === false || spawning;
  const heatLevel = Math.min(1, (mob.heatBonus ?? 0) / 0.3);
  const flutter = airborne
    ? Math.round(4 + Math.sin(time * 18 + mob.phase) * 2.4)
    : Math.round(Math.sin(time * (moving ? 11 : 5) + mob.phase) * 1.6);
  const bob = airborne ? -2 : moving ? Math.abs(stride) * -0.5 : 0;

  const cloakDark = '#172b24';
  const cloakMid = '#284a3b';
  const cloakLit = '#3c6e56';
  const cloakEdge = '#5e9676';
  const tunicDark = '#1b282e';
  const tunicMid = '#293d45';
  const tunicLit = '#3a545d';
  const bootDark = '#1f1816';
  const leather = '#593d2b';
  const leatherLit = '#855c3e';
  const bronze = '#9e7543';
  const bronzeLit = '#cfa365';
  const gold = '#ebd094';
  const rune = '#b4dda1';
  const runeBright = '#e6ffdb';
  const steelDark = '#566873';
  const steelMid = '#93aab8';
  const steelLit = '#d7e9f2';

  // Wind-worn billowing mantle trailing behind in side profile
  polygon([
    [-3, -36 + bob],
    [-11, -34 + bob],
    [-16 - flutter, -21 + bob],
    [-18 - flutter, -7],
    [-13 - flutter, -4],
    [-9, -11],
    [-5, -23 + bob],
  ], cloakDark);
  polygon([
    [-4, -34 + bob],
    [-10, -32 + bob],
    [-14 - flutter, -19 + bob],
    [-15 - flutter, -8],
    [-10, -14],
    [-6, -25 + bob],
  ], cloakMid);
  polygon([
    [-5, -32 + bob],
    [-9, -30 + bob],
    [-12 - flutter, -18 + bob],
    [-10, -21 + bob],
  ], cloakLit);
  rect(-16 - flutter, -10, 2, 2, cloakEdge);

  // Back leg & boot
  rect(-4 - stride, -14, 5, 9, tunicDark);
  rect(-5 - stride, -6, 6, 4, bootDark);
  rect(-5 - stride, -2, 7, 2, leather);
  rect(-4 - stride, -6, 4, 1, leatherLit);

  // Front leg & boot
  rect(1 + stride, -14, 5, 9, tunicMid);
  rect(1 + stride, -6, 6, 4, bootDark);
  rect(1 + stride, -2, 8, 2, leather);
  rect(2 + stride, -6, 4, 1, leatherLit);

  // Pilgrim tunic & layered robe hem
  polygon([
    [-6, -36 + bob],
    [5, -36 + bob],
    [7, -21 + bob],
    [8, -11 + bob],
    [-7, -11 + bob],
    [-8, -21 + bob],
  ], tunicDark);
  polygon([
    [-4, -35 + bob],
    [4, -35 + bob],
    [6, -21 + bob],
    [6, -12 + bob],
    [-4, -12 + bob],
  ], tunicMid);
  rect(1, -34 + bob, 3, 13, tunicLit);
  rect(-1, -18 + bob, 1, 6, tunicDark);

  // Bronze belt, gold buckle & diagonal baldric
  rect(-7, -22 + bob, 14, 3, bronze);
  rect(2, -22 + bob, 3, 3, gold);
  polygon([
    [-5, -35 + bob],
    [-2, -36 + bob],
    [6, -23 + bob],
    [3, -22 + bob],
  ], leather);
  polygon([
    [-4, -35 + bob],
    [-3, -35 + bob],
    [5, -23 + bob],
    [4, -23 + bob],
  ], bronzeLit);

  // Shoulder mantle cowl & glowing Wayfarer rune clasp
  polygon([
    [-6, -37 + bob],
    [4, -37 + bob],
    [6, -31 + bob],
    [-3, -29 + bob],
    [-9, -32 + bob],
  ], cloakMid);
  rect(-7, -36 + bob, 9, 2, cloakLit);
  rect(1, -34 + bob, 3, 3, rune);
  rect(2, -33 + bob, 1, 1, runeBright);

  // Side-profile hooded head with shadowed face & glowing rune eye
  polygon([
    [-6, -45 + bob],
    [-1, -48 + bob],
    [5, -47 + bob],
    [7, -42 + bob],
    [5, -36 + bob],
    [-7, -36 + bob],
    [-9, -40 + bob],
  ], cloakDark);
  polygon([
    [-5, -44 + bob],
    [0, -47 + bob],
    [4, -46 + bob],
    [5, -43 + bob],
    [-2, -41 + bob],
    [-8, -40 + bob],
  ], cloakMid);
  rect(-2, -46 + bob, 5, 2, cloakLit);
  rect(-9, -41 + bob, 3, 2, cloakEdge);
  // Shadowed face profile under the hood brim
  polygon([
    [1, -43 + bob],
    [6, -42 + bob],
    [6, -37 + bob],
    [1, -37 + bob],
  ], '#11181c');
  rect(3, -41 + bob, 2, 2, rune);
  rect(4, -41 + bob, 1, 1, runeBright);

  if (slashing) {
    // Recurved bow slung behind shoulder while swinging the long sword
    polygon([
      [-8, -42 + bob],
      [-12, -37 + bob],
      [-13, -27 + bob],
      [-10, -20 + bob],
      [-8, -22 + bob],
      [-11, -28 + bob],
      [-10, -36 + bob],
    ], leather);
    rect(-9, -41 + bob, 1, 20, '#b5c4b8');

    if (atk.windup > 0) {
      const charge = 1 - atk.windup / FALSE_WAYFARER_SLASH_WINDUP;
      // Sword coiled overhead/back during windup
      rect(-2, -37 + bob, 4, 6, cloakLit);
      rect(-4, -41 + bob, 4, 4, leatherLit);
      polygon([
        [-3, -40 + bob],
        [-13 - Math.round(charge * 2), -56 + bob],
        [-10 - Math.round(charge * 2), -58 + bob],
        [0, -42 + bob],
      ], steelDark);
      polygon([
        [-2, -41 + bob],
        [-12 - Math.round(charge * 2), -56 + bob],
        [-10 - Math.round(charge * 2), -57 + bob],
        [0, -42 + bob],
      ], steelLit);
      rect(-5, -42 + bob, 6, 2, gold);
    } else {
      const t = Math.min(1, atk.elapsed / FALSE_WAYFARER_SLASH_DURATION);
      // Forward long-sword slash + glowing emerald-steel arc
      rect(3, -33 + bob, 7, 3, cloakLit);
      rect(8, -33 + bob, 4, 3, leatherLit);
      rect(10, -36 + bob, 2, 8, gold);
      const tipY = Math.round(-40 + t * 24);
      polygon([
        [11, -34 + bob],
        [33, tipY - 2 + bob],
        [35, tipY + 1 + bob],
        [11, -31 + bob],
      ], steelMid);
      polygon([
        [12, -34 + bob],
        [33, tipY - 2 + bob],
        [34, tipY - 1 + bob],
        [12, -33 + bob],
      ], steelLit);
      ctx.save();
      ctx.globalAlpha = 0.65 * (1 - t * 0.5);
      polygon([
        [18, -45 + bob],
        [36, -34 + bob],
        [38, -20 + bob],
        [28, -10 + bob],
        [24, -13 + bob],
        [32, -22 + bob],
        [31, -32 + bob],
        [16, -42 + bob],
      ], rune);
      ctx.restore();
    }
    return;
  }

  // Long sword sheathed at the hip when wielding the recurved bow
  polygon([
    [-12, -16 + bob],
    [-1, -24 + bob],
    [1, -22 + bob],
    [-10, -14 + bob],
  ], '#253136');
  rect(-12, -16 + bob, 2, 2, bronzeLit);
  rect(0, -25 + bob, 3, 4, gold);
  rect(2, -26 + bob, 2, 2, leatherLit);

  // Tall recurved bow held forward in side profile
  if (mob.markArmed > 0) {
    rect(8, -48 + bob, 5, 1, '#c5ed99');
    rect(10, -50 + bob, 1, 5, '#c5ed99');
  }
  if (heatLevel > 0) {
    const pulse = Math.round(Math.sin(time * 12) * 1.5);
    rect(-4, -36 + bob, 2, 2, '#f5c663');
    rect(2, -31 + bob + pulse, 2, 2, '#e5bb85');
  }

  if (countering || counterStriking) {
    // Recurved bow slung behind shoulder during Counterstance / Counterstrike
    polygon([
      [-8, -42 + bob],
      [-12, -37 + bob],
      [-13, -27 + bob],
      [-10, -20 + bob],
      [-8, -22 + bob],
      [-11, -28 + bob],
      [-10, -36 + bob],
    ], leather);
    rect(-9, -41 + bob, 1, 20, '#b5c4b8');

    if (counterStriking) {
      const t = 1 - Math.min(1, (mob.counterFlash ?? 0) / 0.45);
      rect(4, -32 + bob, 8, 3, cloakLit);
      rect(10, -32 + bob, 4, 3, leatherLit);
      rect(12, -35 + bob, 2, 8, gold);
      polygon([[13, -34 + bob], [38, -26 + bob], [40, -23 + bob], [13, -30 + bob]], steelLit);
      ctx.save();
      ctx.globalAlpha = 0.78 * (1 - t * 0.6);
      polygon([[18, -46 + bob], [40, -32 + bob], [42, -16 + bob], [28, -8 + bob], [24, -12 + bob], [34, -20 + bob], [32, -32 + bob], [16, -42 + bob]], '#e5bb85');
      ctx.restore();
    } else {
      // Defensive parry guard: sword angled upright in front of chest
      rect(3, -30 + bob, 6, 3, cloakLit);
      rect(7, -30 + bob, 3, 3, leatherLit);
      rect(8, -32 + bob, 2, 7, gold);
      polygon([[9, -31 + bob], [19, -51 + bob], [21, -50 + bob], [11, -29 + bob]], steelDark);
      polygon([[10, -31 + bob], [19, -51 + bob], [20, -50 + bob], [11, -30 + bob]], '#f3d39a');
    }
    return;
  }

  // Tall recurved bow held forward in side profile
  const usingBow = drawingBow || horizonAiming;
  const bowX = usingBow ? 13 : 10;
  const pull = horizonAiming
    ? Math.round((1 - atk.windup / FALSE_WAYFARER_HORIZON_WINDUP) * 7)
    : drawingBow
      ? Math.round(Math.min(1, Math.max(0, 1 - Math.max(0, atk.windup - (atk.overdraw ? FALSE_WAYFARER_OVERDRAW_HOLD : 0)) / FALSE_WAYFARER_BOW_WINDUP)) * 6)
      : 0;
  // Front arm holding bow riser
  rect(3, -33 + bob, 8, 3, cloakLit);
  rect(9, -33 + bob, 3, 3, leatherLit);
  // Recurved bow limbs (upper & lower)
  polygon([
    [bowX - 3, -44 + bob],
    [bowX + 1, -41 + bob],
    [bowX + 3, -34 + bob],
    [bowX + 2, -27 + bob],
    [bowX + 1, -20 + bob],
    [bowX - 3, -17 + bob],
    [bowX - 1, -21 + bob],
    [bowX + 1, -27 + bob],
    [bowX + 1, -34 + bob],
    [bowX - 1, -40 + bob],
  ], leather);
  polygon([
    [bowX - 2, -43 + bob],
    [bowX + 1, -40 + bob],
    [bowX + 2, -34 + bob],
    [bowX + 1, -27 + bob],
    [bowX, -21 + bob],
    [bowX - 2, -18 + bob],
    [bowX, -22 + bob],
    [bowX + 1, -27 + bob],
    [bowX + 1, -34 + bob],
  ], leatherLit);
  rect(bowX + 1, -34 + bob, 2, 6, horizonAiming || atk?.extra ? '#9affcc' : bronzeLit);
  // Bowstring (pulled back during draw / overdraw / horizon telegraph)
  if (usingBow) {
    ctx.strokeStyle = horizonAiming ? '#f5ffe2' : atk?.extra ? '#9affcc' : '#d4e3d8';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(bowX - 2, -43 + bob);
    ctx.lineTo(bowX - 2 - pull, -31 + bob);
    ctx.lineTo(bowX - 2, -18 + bob);
    ctx.stroke();
    // Back drawing arm & nocked glowing arrow
    rect(2 - Math.round(pull * 0.5), -32 + bob, 6, 3, cloakMid);
    rect(bowX - 2 - pull, -31 + bob, 14 + pull, 1, horizonAiming ? '#f5ffe2' : atk?.extra ? '#9affcc' : '#e6ceaa');
    rect(bowX + 11, -32 + bob, 3, 3, horizonAiming || atk?.extra ? '#9affcc' : rune);
    rect(bowX + 12, -31 + bob, 2, 1, runeBright);
    if (atk?.extra) {
      ctx.save();
      ctx.strokeStyle = '#9affcc';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(bowX + 12, -31 + bob, 5 + Math.sin(time * 16) * 1.2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  } else {
    rect(bowX - 2, -43 + bob, 1, 25, '#c8d6cc');
  }
}

// Advance the planted foot one local pixel back for each pixel travelled.
// The other foot clears the ground and passes forward during that half-step.
function skeletonGait(mob, time) {
  if (mob.grounded === false) {
    const rising = mob.dy < 0;
    return { step: 1, liftL: rising ? 1 : 2, liftR: rising ? 2 : 0, bob: 0 };
  }
  if (!(Math.abs(mob.dx) > 2)) return { step: 0, liftL: 0, liftR: 0, bob: 0 };
  const large = mob.kind === 'armored-skeleton' || mob.kind === 'hammer' || mob.kind === 'greatsword';
  const distance = (mob.x ?? time * mob.dx) * mob.facing / (large ? 1.77 : 1);
  const cycle = ((distance + (mob.phase ?? 0)) % 8 + 8) % 8;
  const step = Math.round(2 - Math.abs(cycle - 4));
  const lift = 2 - Math.abs(step);
  return { step, liftL: cycle >= 4 ? lift : 0, liftR: cycle < 4 ? lift : 0, bob: lift === 2 ? 1 : 0 };
}

export function drawCaveEnemy(ctx, rect, polygon, mob, time) {
  if (mob.kind === 'worm') {
    drawJungleWorm(ctx, rect, polygon, mob, time);
    return;
  }
  if (mob.kind === 'mimic') {
    if (mob.awakened) ctx.scale(mob.facing, 1);
    drawMimic(ctx, rect, mob, time);
    return;
  }
  if (mob.kind === 'cave-frog') {
    ctx.scale(mob.facing, 1);
    drawCaveFrog(rect, polygon, mob, time);
    return;
  }
  if (mob.kind === 'frog') {
    ctx.scale(mob.facing, 1);
    drawFrogCultist(rect, polygon, mob, time);
    return;
  }
  const moving = Math.abs(mob.dx) > 2;
  const stride = moving ? Math.round(Math.sin(time * (mob.dash > 0 ? 24 : 13) + mob.phase) * 2) : 0;
  const windingUp = mob.windup > 0;
  ctx.scale(mob.facing, 1);

  if (mob.kind === 'spider' || mob.kind === 'scorpion') {
    const scorpion = mob.kind === 'scorpion';
    const warning = scorpion ? '#c7f580' : '#ff9953';
    const coil = windingUp ? Math.max(0, Math.min(1, (1 - mob.windup / .38) * 1.4)) : 0;
    const shell = scorpion ? '#735065' : '#524555';
    const edge = scorpion ? '#b28783' : '#826c76';
    const back = scorpion ? 8 : 6;
    const rushing = mob.dash > 0;
    const airborne = mob.grounded === false;
    const shift = -Math.round(coil * 3);
    const drop = Math.round(coil * 2);
    // Anchor the hip to the moving shell and the foot to the floor.
    // Drive alternating pairs by distance so that a blocked rush stops cycling.
    const cycle = (mob.x ?? 0) * mob.facing * (rushing ? .24 : .5) + mob.phase;
    const walking = moving && !windingUp && !airborne;
    const swing = walking ? Math.sin(cycle) : 0;
    const lift = walking ? Math.cos(cycle) : 0;
    for (let i = 0; i < 4; i++) {
      const side = i < 2 ? -1 : 1;
      const pair = i % 2 ? 1 : -1;
      const anchor = (i - 1.5) * (scorpion ? 4 : 3);
      const hip = anchor + shift;
      const rise = airborne ? 3 : Math.round(2 * Math.max(0, lift * pair));
      const foot = Math.round(anchor + side * (airborne ? 1 : 4 + coil) + pair * swing * 1.5);
      const knee = (hip + foot) / 2;
      const bend = -6 + drop - rise;
      polygon([[hip, -6 + drop], [knee + side, bend - 1], [foot + side, -rise],
        [foot - side, -rise], [knee - side, bend + 1], [hip, -4 + drop]], edge);
      rect(foot - 1, -1 - rise, 2, 1, edge);
    }
    ctx.translate(shift, drop);
    if (rushing) {
      rect(-back - 10, -7, 9, 1, warning + '88');
      rect(-back - 6, -4, 5, 1, warning + 'cc');
    }
    rect(-back, -9, back + 6, 5, '#302735');
    rect(-back + 1, -10, back + 3, 5, shell);
    rect(-back + 2, -9, back - 1, 1, edge);
    rect(3, -8, 5, 4, shell);
    rect(5, -7, 2, 1, windingUp ? '#ffdcad' : '#e58d78');

    if (scorpion) {
      // The tail curls over the back, then trails the accelerating shell.
      const sway = Math.sin(time * 5 + mob.phase);
      ctx.save();
      ctx.translate(-7, -7);
      ctx.rotate(.36 * coil + (rushing ? -.32 : .09 * sway));
      ctx.translate(7, 7);
      polygon([[-8, -6], [-13, -10], [-13, -16], [-8, -20], [-4, -19], [-3, -15], [-7, -16], [-10, -14], [-10, -11], [-5, -8]], edge);
      rect(-4, -16, 2, 2, windingUp ? '#dcf297' : '#9ebb79');
      rect(-12, -15, 2, 1, shell);
      rect(-12, -12, 2, 1, shell);
      rect(-9, -19, 1, 3, shell);
      rect(-6, -18, 1, 2, shell);
      ctx.restore();
      const claw = rushing ? 13 : 11 - Math.round(coil);
      const jaw = -8 - drop + (rushing ? 1 : Math.round(sway - 2 * coil));
      rect(6, -6 - drop, claw - 4, 3, edge);
      rect(claw - 1, jaw, 2, -3 - drop - jaw, shell);
      rect(claw, jaw, 4, 2, shell);
      rect(claw, -4 - drop, 4, 2, shell);
      rect(claw + 2, jaw + 1, 2, 1, '#f3c69a');
      rect(claw + 3, -4 - drop, 1, 1, '#f3c69a');
      for (let x = -5; x < 2; x += 3) rect(x, -8, 1, 3, '#492e48');
    } else {
      rect(-5, -10, 5, 1, '#e9a161');
      rect(-4, -9, 3, 1, '#ca6145');
      rect(-3, -8, 1, 1, '#ca6145');
      rect(-4, -7, 3, 1, '#e9a161');
      rect(5, -5, 1, windingUp ? 3 : 2, '#dec3a9');
      rect(7, -5, rushing ? 3 : 1, 2, '#dec3a9');
    }
    if (windingUp) {
      rect(-back + 1, -10, Math.round(coil * back), 1, warning);
      rect(4, -8, 4, 2, warning);
      if (mob.windup < .14) {
        rect(3, -8, 8, 1, warning);
        rect(6, -10, 1, 5, '#fff3cc');
        rect(5, -8, 3, 1, '#fffaf1');
      }
    }
    return;
  }

  const archer = mob.kind === 'archer';
  if (mob.kind === 'armored-skeleton') {
    drawArmoredSkeleton(ctx, rect, polygon, mob, time);
    return;
  }
  if (mob.kind === 'greatsword') {
    drawGreatswordSkeleton(ctx, rect, polygon, mob, time, moving);
    return;
  }
  if (mob.kind === 'hammer') {
    drawHammerSkeleton(ctx, rect, polygon, mob, time, moving);
    return;
  }
  if (mob.kind === 'false-wayfarer') {
    drawFalseWayfarer(ctx, rect, polygon, mob, time, stride, moving);
    return;
  }
  const bone = '#e3cfaf';
  const shade = '#918578';
  const cloth = archer ? '#5e6363' : '#755652';
  const { step, liftL, liftR, bob } = skeletonGait(mob, time);
  // Keep the waist attached as the knees bend. Weapon pivots stay fixed
  // relative to the collision box throughout an attack.
  const rise = mob.minerSwing != null || windingUp ? 0 : bob;
  polygon([[-5,-6-rise],[-1,-6-rise],[-1-step,-1-liftL],[-5-step,-1-liftL]], cloth);
  polygon([[1,-6-rise],[5,-6-rise],[6+step,-1-liftR],[2+step,-1-liftR]], shade);
  rect(-6 - step, -2 - liftL, 5, 2, shade);
  rect(1 + step, -2 - liftR, 5, 2, bone);
  ctx.translate(0, -rise);
  rect(-5, -16, 10, 11, cloth);
  rect(0, -15, 2, 8, bone);
  rect(-3, -14, 6, 1, shade);
  rect(-3, -11, 7, 1, bone);
  rect(-2, -8, 6, 1, shade);
  rect(-5, -23, 10, 7, shade);
  rect(-4, -24, 8, 7, bone);
  rect(0, -21, 2, 2, '#392f39');
  rect(4, -21, 1, 2, '#392f39');
  rect(-1, -17, 5, 2, bone);
  rect(-1, -18, 4, 1, shade);

  if (archer) {
    rect(-8, -16, 4, 9, '#65423b');
    rect(-8, -15, 4, 2, '#c8955e');
    for (const x of [-9, -7]) {
      rect(x, -20, 1, 5, '#ba855c');
      rect(x - 1, -22, 2, 3, '#a74c55');
      rect(x, -22, 1, 1, '#e59e72');
    }
    rect(-5, -25, 8, 3, '#3c5655');
    rect(-6, -23, 3, 7, '#324546');
    rect(-4, -23, 8, 1, '#8b9c75');
    // Upper arm, wrist, grip and string rotate about the same shoulder.
    const draw = windingUp ? Math.max(0, 1 - mob.windup / .38) : 0;
    const aim = mob.bowAim ? Math.atan2(mob.bowAim.dy, Math.abs(mob.bowAim.dx)) : 0;
    const bowX = 8 + Math.round(4 * Math.min(1, draw * 2));
    ctx.translate(3, -13);
    ctx.rotate(windingUp ? aim * Math.min(1, draw * 4) : .16 + step * .05);
    ctx.translate(-3, 13);
    rect(2, -14, bowX - 1, 2, bone);
    rect(bowX - 1, -15, 3, 4, '#65423b');
    polygon([[bowX - 2, -20], [bowX + 2, -17], [bowX + 2, -10], [bowX - 2, -7], [bowX + 1, -11], [bowX + 1, -16]], '#be9368');
    if (windingUp) {
      const nock = bowX - 2 - Math.round(8 * Math.min(1, draw * 1.3));
      polygon([[bowX-2,-20],[nock,-14],[bowX-2,-7],[nock-1,-14]], '#ece1c7');
      rect(-2, -13, nock + 2, 2, shade);
      rect(nock - 1, -15, 2, 4, bone);
      rect(nock, -14, 14, 1, '#e6ceaa');
      rect(nock + 13, -15, 2, 3, mob.windup < .13 ? '#fff6bd' : '#a7afba');
    } else rect(bowX - 2, -19, 1, 11, '#ccc0b1');
    rect(bowX, -14, 2, 2, bone);
  } else {
    rect(-7, -23, 13, 3, '#9d784b');
    rect(-4, -25, 8, 3, '#b69159');
    drawMinerLamp(rect, 3, -24, true);
    // Match the pivot and swing of the damaging pickaxe head.
    ctx.translate(2, -12);
    ctx.rotate(mob.minerSwing == null ? .07 * step : pickaxePose(mob.minerSwing / .44).angle);
    rect(-2, -2, 5, 4, cloth);
    rect(2, -1, 4, 2, bone);
    drawPickaxe(rect, 1);
    rect(5, -1, 3, 3, shade);
    rect(5, -2, 3, 2, bone);
  }
}

// Anchor both ends of each bone, including the frames when the fist passes
// directly above the shoulder. The elbow bends out of the way of the haft.
function linkedBones(rect, polygon, sx, sy, ex, ey, wx, wy, upper, lower) {
  const bone = (x, y, u, v, tint) => {
    const dx = Math.abs(u - x) < Math.abs(v - y) ? 1 : 0;
    const dy = 1 - dx;
    polygon([[x-dx,y-dy], [x+dx,y+dy], [u+dx,v+dy], [u-dx,v-dy]], tint);
  };
  bone(sx, sy, ex, ey, upper);
  bone(ex, ey, wx, wy, lower);
  rect(ex-1, ey-1, 2, 2, upper);
}

// The larger sentries are drawn in articulated pieces on the same pixel grid.
// Two rows of each breastplate sit behind the jaw so the skull can move freely.
const sentryColors = {
  X: '#211d2d', x: '#362c3c',
  // Bone in shadow, weathered ivory and polished edges.
  u: '#756272', s: '#ac9587', b: '#d8cfb8', B: '#f8e8c6',
  // Tempered iron, leather and brass fittings.
  d: '#303043', m: '#4f5866', M: '#778396', L: '#aab5c4', W: '#d8e0eb',
  r: '#693e38', a: '#ae7141', A: '#eab96a', v: '#463451', V: '#78486c',
};

// Bake only the rigid pieces once. Pose, chain and hit effects stay dynamic.
function sentryPiece(rows) {
  const runs = [];
  for (const [y, row] of rows.entries()) {
    for (let x = 0; x < row.length;) {
      let end = x + 1;
      while (row[end] === row[x]) end++;
      if (row[x] !== '.') runs.push([x, y, end - x, sentryColors[row[x]]]);
      x = end;
    }
  }
  let sprite;
  return (ctx, rect, left, top) => {
    if (ctx.drawImage && typeof OffscreenCanvas !== 'undefined') {
      if (!sprite) {
        sprite = new OffscreenCanvas(Math.max(...rows.map(r => r.length)), rows.length);
        const brush = sprite.getContext('2d');
        for (const [x, y, w, color] of runs) {
          brush.fillStyle = color;
          brush.fillRect(x, y, w, 1);
        }
      }
      const smoothing = ctx.imageSmoothingEnabled;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(sprite, left, top);
      ctx.imageSmoothingEnabled = smoothing;
    } else {
      for (const [x, y, w, color] of runs) rect(left + x, top + y, w, 1, color);
    }
  };
}

const bareSkull = sentryPiece([
  '...XXXXXX...',
  '..XbbBsBBX..',
  '.XsbbbbsBBX.',
  'XusbbbsbBBBX',
  'XusbbbbsbsbX',
  'XusxXXXsbXX.',
  '.XuXXXXbbXX.',
  '..XubbbsXBs.',
  '...XusbsbXb.',
  '....sXxXxX..',
  '....Xubbbs..',
]);

const bareRibs = sentryPiece([
  '...ssus.....',
  '.sbBBBbbbsb.',
  'ubusssbXXbbX',
  '.sbbsXbBbXbs',
  '..sXuXsXsbb.',
  '..sbbbsbb.b.',
  '..u.uss.Xb..',
  '...sbsbbs...',
  '....us......',
  '..bsusXbs...',
  '..ussbbbs...',
  '...uX..u....',
]);

// A beaten brow band over a low, soot-stained skull.
const smithSkull = sentryPiece([
  '..Aa...XX.....',
  '..raXXXLLWX...',
  '...raMMLMmmX..',
  '.XdmmMMmmmmX..',
  'XdraamrAaraAX.',
  'XmmmdussbbbX..',
  '.XdmXXsXsXX...',
  '.XdrXXXXbXX...',
  '..XdubbsXbb...',
  '...XusbXsbX...',
  '....uXxXxX....',
  '....Xussbb....',
]);

const smithHarness = sentryPiece([
  'L....L.........',
  '.LM.XMX....X...',
  '.XMMmmXXdmmMX..',
  '.XLLLLLMXXdmMX.',
  'XmMMMmmXaXbXmdX',
  'XmdmaXdsaAbbsXX',
  '.XddXsbbXsaXbX.',
  '..XsXussbXXas..',
  '...XrsbbbsbrX..',
  '...XarrraAarX..',
  '...XvVVvrarvX..',
  '..XvVvvVvXrvX..',
  '..XvvXvVVvXXX..',
  '..XvX.XvVvX....',
  '.XvX..XvvX.....',
  '.......XvX.....',
]);

// Swept horns frame a recessed visor over the warden's exposed jaw.
const wardenSkull = sentryPiece([
  '............A......',
  '.b........XALX...B.',
  '.sb....XXmMLLmx.bB.',
  '.ubB.XdmMMmALmXsb..',
  '..sbbsdmMMmALmbbX..',
  '...urAmdmmmaMmaX...',
  '....XmmLLLLAALMX...',
  '....XdrsXxxaxXX....',
  '.....XmXXXXbXX.....',
  '.....XmusbsXbs.....',
  '......XusbsbXb.....',
  '.......uXxXxX......',
  '.......Xusbbs......',
]);

const wardenPlate = sentryPiece([
  '......xxx.......',
  '...XdrVvvVVXMX..',
  '..XLLLLXXXvMLMX.',
  '.XMMmmmdXrAXmmX.',
  'XdmmdmmXmMaLLmdX',
  'XraaAaXmMmMMLmX.',
  '.XdmmXdmMMMLMX..',
  '..XddXddmMLMmX..',
  '...XrarrArarX...',
  '...XmvvaAavmX...',
  '..XmmXvVVvXLmX..',
  '..XddXvVvX.dX...',
  '.....XvvvX......',
  '......XvX.......',
]);

function heavyLegs(rect, polygon, gait, offset) {
  for (const side of [-1, 1]) {
    const rear = side < 0;
    const foot = (rear ? -4 : 3) + side * gait.step;
    const y = -(rear ? gait.liftL : gait.liftR);
    const hip = side * 3, knee = foot + 1 - y;
    linkedBones(rect, polygon, hip, -9 + offset, knee, y - 5, foot, y - 1,
      rear ? sentryColors.u : sentryColors.s, sentryColors.d);
    rect(foot-2, y-5, 4, 4, rear ? sentryColors.d : sentryColors.m);
    rect(foot-1, y-5, 4, 2, rear ? sentryColors.m : sentryColors.M);
    rect(foot+1, y-5, 2, 1, rear ? sentryColors.M : sentryColors.L);
    rect(foot-2, y-2, 5, 2, rear ? sentryColors.d : sentryColors.m);
    rect(foot-2, y-1, 6, 1, sentryColors.d);
    rect(foot+1, y-2, 3, 1, rear ? sentryColors.m : sentryColors.M);
  }
}

function drawArmoredSkeleton(ctx, rect, polygon, mob, time) {
  const gait = skeletonGait(mob, time);
  const rise = mob.morningstarWindup != null || mob.flail ? 0 : gait.bob;
  const step = gait.step;
  ctx.scale(1.77, 1.71);
  heavyLegs(rect, polygon, gait, -rise);
  ctx.translate(0, -rise);
  // The tattered mantle hangs off the back shoulder, clear of the chain.
  const hem = -9 - Math.round(Math.sin(time * 3 + (mob.phase ?? 0)) + step * .6);
  polygon([[-6,-16],[-3,-16],[-4,-6],[hem+2,-4],[hem+2,-7],[hem-2,-5]], '#463451');
  polygon([[-6,-16],[-5,-14],[hem,-7],[hem-1,-7]], '#78486c');
  linkedBones(rect, polygon, -5, -14, -7, -11, -6-step, -8, '#4f5866', '#a6948b');
  rect(-7-step, -9, 3, 3, '#756272');
  rect(-7-step, -9, 3, 1, '#d8cfb8');
  wardenPlate(ctx, rect, -8, -18);
  wardenSkull(ctx, rect, -9, -28);
  rect(0, -20, 2, 1, '#ff7357');
  rect(3, -20, 1, 1, '#ff7357');
  if (mob.morningstarWindup != null) rect(1, -20, 1, 1, '#fff0af');

  const drawChain = (x0, y0, x1, y1, links) => {
    for (let i = 1; i < links; i++) {
      const t = i / links;
      rect(Math.round(x0 + (x1 - x0) * t) - 1, Math.round(y0 + (y1 - y0) * t) - 1, 2, 2, i % 2 ? '#8f9cab' : '#5e6875');
    }
  };
  const drawSpikedBall = (bx, by) => {
    const rx = Math.round(bx);
    const ry = Math.round(by);
    rect(rx - 3, ry - 2, 6, 4, '#343649');
    rect(rx - 2, ry - 3, 4, 6, '#4f5866');
    rect(rx - 2, ry - 2, 4, 3, '#7d8999');
    rect(rx - 1, ry - 1, 2, 2, '#343649');
    rect(rx - 1, ry - 1, 1, 1, '#eab96a');
    // Keep the angled spikes inside the same seven-pixel contact radius.
    for (const side of [-1, 1]) {
      const tip = side * 4;
      polygon([[rx-1,ry+side*2],[rx,ry+tip],[rx+1,ry+side*2]], '#d8e0eb');
      polygon([[rx+side*2,ry-1],[rx+tip,ry],[rx+side*2,ry+1]], '#d8e0eb');
      rect(rx+side*2, ry-3, 1, 2, '#aab5c4');
      rect(rx+side*2, ry+1, 1, 2, '#7d8999');
    }
  };

  const wind = Math.min(1, (mob.morningstarWindup ?? 0) / MORNINGSTAR_WINDUP);
  const handX = mob.flail ? 8 : 7;
  const handY = -12 - Math.round(wind * 3);
  const grip = (tipX, tipY) => {
    linkedBones(rect, polygon, 3, -14, 5, handY + 1, handX, handY, '#4f5866', '#b9a78d');
    ctx.save();
    ctx.translate(handX, handY);
    ctx.rotate(Math.atan2(tipY - handY, tipX - handX));
    rect(-1, -1, 6, 2, '#7a5438');
    rect(4, -1, 1, 2, '#9aa7b8');
    ctx.restore();
    rect(handX - 1, handY - 1, 3, 3, '#4f5866');
    rect(handX - 1, handY - 1, 3, 1, '#b2c2be');
  };
  if (mob.flail) {
    const t = Math.min(1, mob.flail.progress);
    const reach = Math.sin(t * Math.PI) * MORNINGSTAR_MAX_RANGE;
    // The simulation measures reach from the skeleton's center, not its hand.
    const bx = Math.cos(mob.flail.angle) * reach / 1.77;
    const by = (armoredSkeletonSpec.centerY + Math.sin(mob.flail.angle) * reach) / 1.71;
    const tipX = handX + 5 * Math.cos(mob.flail.angle);
    const tipY = handY + 5 * Math.sin(mob.flail.angle);
    grip(tipX, tipY);
    drawChain(tipX, tipY, bx, by, Math.max(3, Math.ceil(Math.hypot(bx - tipX, by - tipY) / 2)));
    drawSpikedBall(bx, by);
  } else if (mob.morningstarWindup != null) {
    const spin = Math.PI * (.5 - 3.75 * wind);
    const tipX = handX + 5 * Math.sin(Math.PI * wind);
    const tipY = handY + 5 * Math.cos(Math.PI * wind);
    grip(tipX, tipY);
    const radius = 3 + 5 * wind;
    const bx = tipX + Math.cos(spin) * radius;
    const by = tipY + Math.sin(spin) * radius;
    drawChain(tipX, tipY, bx, by, 5);
    drawSpikedBall(bx, by);
  } else {
    const sway = Math.round(step * .5);
    grip(handX, handY + 5);
    drawChain(handX, handY + 5, handX + sway, handY + 8, 3);
    drawSpikedBall(handX + sway, handY + 8);
  }
}

function drawHammerSkeleton(ctx, rect, polygon, mob, time, moving) {
  const bone = '#cbc2ad';
  const boneHi = '#e4dcc9';
  const shade = '#8a7f72';
  const ironDark = '#303043';
  const ironMid = '#586373';
  const ironLit = '#8d99a8';
  const ironEdge = '#c4cfd9';
  const bronze = '#a67b46';

  const winding = (mob.windup ?? 0) > 0;
  const slamming = (mob.hammerSlam ?? 0) > 0;
  const windupT = winding ? Math.min(1, Math.max(0, 1 - mob.windup / HAMMER_WINDUP_SECONDS)) : 0;
  const slamT = slamming ? Math.min(1, Math.max(0, 1 - mob.hammerSlam / HAMMER_SLAM_SECONDS)) : 0;
  const idleBob = moving || winding || slamming ? 0 : Math.round(Math.sin(time * 2.4 + (mob.phase ?? 0)) * 0.7);
  const gait = skeletonGait(mob, time);
  const lift = Math.min(1, windupT / .67);
  const snap = winding ? Math.max(0, 1 - mob.windup / .145) ** 2 : 0;
  const recover = Math.max(0, (slamT - .38) / .62);
  const torsoOffset = winding ? Math.round(-lift + 2*snap) :
    slamming ? Math.round(1 - recover) : idleBob - gait.bob;

  ctx.scale(1.77, 1.71);

  heavyLegs(rect, polygon, gait, torsoOffset);
  smithHarness(ctx, rect, -8, -20 + torsoOffset);
  const lean = winding ? Math.round(-2 * lift + 3 * snap) : slamming ? Math.round(1 - recover) : 0;
  smithSkull(ctx, rect, -6 + lean, -27 + torsoOffset);
  const eye = winding || slamming ? '#ffd089' : '#ff6b4a';
  rect(lean, -20 + torsoOffset, 2, 1, eye);
  rect(3 + lean, -20 + torsoOffset, 1, 1, eye);
  if (winding) rect(1 + lean, -20 + torsoOffset, 1, 1, '#fff2cf');

  // Massive two-handed dungeon warhammer with overhead windup & ground-slam arc
  let handX = 6;
  let handY = -14 + torsoOffset;
  let angle = 0.42 + (moving ? Math.sin(time * 8 + (mob.phase ?? 0)) * 0.08 : 0);
  if (winding) {
    // Finish the downswing on the simulation's impact frame.
    handX = 6 + lift;
    handY = -14 - 10 * lift + 13 * snap;
    angle = .42 - lift * 1.15 + snap * 2.55;
  } else if (slamming) {
    // At 1.82 radians the leading corner touches the floor at the impact.
    handX = 7 - recover;
    handY = -11 - recover * 3;
    angle = 1.82 - recover * 1.4;
  }

  // Both hands follow the same rotated haft, four pixels apart.
  const backX = handX - 4 * Math.sin(angle), backY = handY + 4 * Math.cos(angle);
  const raised = lift - snap;
  linkedBones(rect, polygon, -3, -15+torsoOffset, 0, -10-6*raised, backX, backY, shade, bone);
  linkedBones(rect, polygon, 5, -16+torsoOffset, 9, -12-7*raised, handX, handY, bone, boneHi);

  ctx.save();
  ctx.translate(handX, handY);
  ctx.rotate(angle);
  // Long oak-and-iron haft
  rect(-1, -15, 2, 22, '#69442c');
  rect(-1, -15, 1, 22, '#9c6e4b');
  rect(-1, -2, 2, 2, bronze);
  rect(-1, 5, 2, 2, bronze);
  rect(-2, 2, 4, 3, '#604638');
  rect(-1, 3, 3, 2, bone);
  rect(-1, -2, 3, 3, '#8c6345');
  rect(-1, -1, 3, 2, boneHi);
  // Heavy beveled iron-and-stone maul head
  rect(-6, -21, 12, 7, ironDark);
  rect(-5, -20, 10, 5, ironMid);
  rect(-5, -20, 10, 1, ironLit);
  rect(-6, -21, 2, 7, ironMid);
  rect(3, -21, 3, 7, ironMid);
  rect(3, -21, 3, 1, ironEdge);
  rect(5, -20, 1, 5, ironLit);
  rect(-2, -21, 4, 7, ironDark);
  rect(-1, -21, 2, 7, bronze);
  rect(-1, -21, 2, 1, '#f1c883');
  rect(-2, -19, 4, 3, '#69442c');
  rect(-1, -19, 2, 2, '#eab96a');
  if (winding && mob.windup <= hammerSkeletonSpec.bracedWindup) {
    rect(-6, -21, 12, 2, '#f39446');
    rect(-5, -21, 10, 1, '#fff1ac');
    rect(4, -19, 2, 5, '#ffc56e');
  }
  // Rear armor spike & bronze collar
  polygon([[-6, -20], [-9, -18], [-6, -15]], ironLit);
  rect(-2, -15, 4, 2, bronze);
  ctx.restore();

  // Ground-slam shockwave arc on early slam impact frames
  if (slamming && slamT < 0.5) {
    ctx.save();
    ctx.globalAlpha = (1 - slamT * 2) * 0.72;
    polygon([[6, -1], [14, -4], [20, -2], [28, -6], [34, -1], [30, 0], [8, 0]], '#f5d7a8');
    ctx.restore();
  }
}

function drawGreatswordBlade(rect, polygon) {
  // A shallow bronze crossguard and a chipped steel cutting edge.
  rect(-5, -1, 2, 2, '#bf9359');
  rect(-3, -1, 5, 2, '#654645');
  polygon([[2,-3],[5,-2],[17,-2],[21,0],[17,2],[5,2],[2,3]], '#536076');
  polygon([[3,-1],[5,-2],[17,-2],[21,0],[17,0],[5,0]], '#b9c6d2');
  rect(5, -2, 4, 1, '#f3ebda');
  rect(10, -2, 5, 1, '#dae3e8');
  rect(5, 0, 10, 1, '#768196');
  polygon([[17,-2],[21,0],[17,2],[18,0]], '#dce5ea');
  polygon([[0,-4],[2,-4],[4,0],[2,4],[0,4],[1,0]], '#8e6951');
  rect(1, -3, 1, 6, '#d5aa69');
  rect(1, -1, 3, 2, '#604342');
  rect(2, -1, 1, 1, '#f8cd80');
}

function drawGreatswordSkeleton(ctx, rect, polygon, mob, time, moving) {
  const bone = '#dfd6be';
  const boneHi = '#f0ead8';
  const shade = '#94887a';
  const swing = mob.greatswordSwing;
  const winding = Boolean(swing && swing.windup > 0) || mob.windup > 0;
  const swinging = Boolean(swing && swing.windup === 0);
  const gait = skeletonGait(mob, time);

  ctx.scale(1.77, 1.71);

  // Bare leg bones & skeletal feet (no armor or cloth)
  for (const side of [-1, 1]) {
    const hip = side * 3, foot = hip + side * gait.step;
    const y = -(side < 0 ? gait.liftL : gait.liftR);
    const knee = Math.round((hip+foot)/2) + 1 - y;
    const tint = side < 0 ? shade : bone;
    linkedBones(rect, polygon, hip, -9-gait.bob, knee, y-5, foot, y-1, tint, tint);
    rect(foot-1, y-2, 3, 2, tint);
    rect(foot+2, y-1, 2, 1, side < 0 ? shade : boneHi);
    rect(knee-1, y-6, 3, 2, tint);
    rect(knee, y-6, 2, 1, side < 0 ? bone : boneHi);
    rect(knee-1, y-4, 2, 1, side < 0 ? '#756272' : shade);
  }
  ctx.translate(0, -gait.bob);

  // Arch the spine into the windup. The weapon pivot stays in simulation space.
  const progress = swinging ? Math.min(1, swing.elapsed / GREATSWORD_SWING_DURATION) : 0;
  const front = !swinging || swing.phase % 2 === 0;
  const lean = Math.sin(progress * Math.PI) * (front ? 1 : -1);
  const head = 1 + Math.round(lean);
  // Reach forward for balance as the blade trails, folding the free arm
  // into the ribcage as the blade cuts in front of the body.
  const wristX = Math.round(7 - gait.step - lean * 2);
  const wristY = Math.round(-10 - lean * 2);
  linkedBones(rect, polygon, 3, -15, 4, -11, wristX, wristY, shade, bone);
  rect(wristX - 1, wristY, 3, 2, shade);
  rect(wristX, wristY, 2, 1, bone);
  rect(wristX + 1, wristY + 2, 1, 1, shade);
  bareRibs(ctx, rect, -6, -19);
  bareSkull(ctx, rect, -5 + head, -26);
  rect(head - 1, -21, 2, winding || swinging ? 2 : 1, winding || swinging ? '#ff3a3a' : '#d62229');
  rect(head, -21, 1, 1, '#ff8b82');

  // Greatsword pose: drags behind on the ground when idle/moving, cleaves front/back in swings
  let pivotX = -5;
  let pivotY = -10;
  const dragAngle = Math.PI - Math.asin((10 + gait.bob) / 21);
  let angle = dragAngle;
  if (swinging) {
    // Reach horizontal on the damage frame (30%). Each backswing passes
    // through the same overhead pose instead of swapping the hand sideways.
    const finish = swing.phase === GREATSWORD_SWING_COUNT - 1 && progress > .5;
    const sweep = finish ? -1 : lean;
    const lower = finish ? (progress * 2 - 1) ** 2 : 0;
    pivotX = 4 * sweep - lower;
    pivotY = -19 + 6 * sweep * sweep + 3 * lower;
    angle = -Math.PI / 2 + 1.95 * sweep;
    angle += (dragAngle - Math.PI * 2 - angle) * lower;
    ctx.save();
    ctx.globalAlpha *= 0.34 * Math.min(1, Math.max(0, (.78 - progress) * 4));
    ctx.strokeStyle = front ? '#e8eef2' : '#ff7b76';
    ctx.lineWidth = 4;
    ctx.beginPath();
    if (front) ctx.arc(pivotX, pivotY, 17, -Math.PI/2, angle);
    else ctx.arc(pivotX, pivotY, 17, angle, -Math.PI/2);
    ctx.stroke();
    ctx.restore();
  } else if (winding) {
    const t = 1 - (swing?.windup ?? mob.windup) / GREATSWORD_WINDUP;
    const raise = t * t * (3 - 2 * t);
    pivotX += 5 * raise;
    pivotY -= 9 * raise;
    angle += (Math.PI * 1.5 - dragAngle) * raise;
  } else {
    if (moving && mob.grounded !== false) {
      rect(-23, -1+gait.bob, 2, 1, '#e6bf86');
      rect(-21, -2+gait.bob, 1, 1, '#cfd7de');
    }
  }

  linkedBones(rect, polygon, -3, -16, pivotX/2-4, pivotY/2-5, pivotX, pivotY, shade, bone);
  ctx.save();
  ctx.translate(pivotX, pivotY);
  ctx.rotate(angle);
  drawGreatswordBlade(rect, polygon);
  rect(-1, -1, 2, 2, boneHi);
  ctx.restore();
}
