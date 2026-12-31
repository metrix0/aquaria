import {
  FALSE_WARDEN_BASH_MAX_RANGE,
  FALSE_WARDEN_BASH_WINDUP,
  FALSE_WARDEN_CLEAVE_DURATION,
  FALSE_WARDEN_CLEAVE_WINDUP,
  FALSE_WARDEN_RAGE_CAST_DURATION,
  FALSE_WARDEN_SLAM_DURATION,
  FALSE_WARDEN_SPAWN_DURATION,
  falseWardenSpec,
} from './gameplay/enemies/false-warden.js';

const clamp = (x, min = 0, max = 1) => Math.max(min, Math.min(max, x));

// Colored, detailed side-view of the Water Temple Warden Statue sentinel.
const PAL = {
  outline: '#121922',
  steelDeep: '#263542',
  steelDark: '#3c505e',
  steelMid: '#5f7786',
  steelLit: '#8ba4ae',
  steelEdge: '#c4d5d8',
  bronzeDark: '#69492a',
  bronze: '#9e703f',
  gold: '#d1a05f',
  gilt: '#f2d399',
  crimsonDeep: '#2c151f',
  crimson: '#5d2734',
  crimsonLit: '#883c4c',
  rune: '#e8ae88',
  runeGlow: '#ffe2c7',
  bladeDark: '#415563',
  bladeMid: '#6f8794',
  bladeEdge: '#dce8ec',
};

function drawCrescentAxe(rect, polygon, powered) {
  // Long armored oak-and-iron ceremonial haft extending above grip with compact rear pommel
  rect(-1, -24, 3, 36, PAL.outline);
  rect(0, -23, 2, 34, PAL.bronzeDark);
  rect(0, -23, 1, 34, PAL.gold);
  // Bronze grip rings & base pommel cap
  rect(-2, -2, 4, 2, PAL.gold);
  rect(-2, 5, 4, 2, PAL.gold);
  polygon([[-1, 11], [2, 11], [1, 15], [0, 15]], PAL.steelMid);
  rect(0, 10, 2, 2, PAL.gilt);

  // Heavy crescent-bladed axe head with rear armor fluke and battle notch
  polygon([[1, -27], [13, -32], [16, -30], [13, -21], [16, -12], [12, -9], [1, -15]], PAL.outline);
  polygon([[2, -26], [12, -30], [13, -23], [10, -20], [13, -13], [11, -11], [2, -16]], PAL.bladeDark);
  polygon([[2, -25], [11, -29], [12, -24], [9, -20], [11, -14], [2, -17]], PAL.bladeMid);
  polygon([[11, -30], [14, -30], [12, -22], [10, -20], [13, -13], [11, -10], [14, -13], [13, -20], [15, -28]], PAL.bladeEdge);
  // Chiseled notch echoing the Warden statue's ceremonial blade
  rect(10, -24, 2, 2, PAL.outline);
  // Rear hammer fluke spike
  polygon([[0, -26], [-6, -29], [-8, -24], [-6, -18], [0, -18]], PAL.steelDark);
  rect(-5, -25, 5, 2, PAL.steelEdge);
  // Burnished bronze socket collar & glowing Warden rune heart
  rect(-1, -24, 4, 8, PAL.bronze);
  rect(0, -23, 2, 6, PAL.gold);
  polygon([[3, -20], [5, -22], [7, -20], [5, -18]], powered ? PAL.runeGlow : PAL.rune);
}

function drawWardShield(rect, polygon, hx, hy, braced, powered) {
  const shift = braced ? 2 : 0;
  const x = hx + shift;
  const y = hy;
  // Engraved narrow octagonal/heater kite shield in 3/4 side perspective
  polygon([
    [x - 4, y - 12], [x + 3, y - 14], [x + 7, y - 10],
    [x + 6, y + 6], [x + 2, y + 14], [x - 4, y + 7],
  ], PAL.outline);
  polygon([
    [x - 3, y - 11], [x + 2, y - 12], [x + 6, y - 9],
    [x + 5, y + 5], [x + 2, y + 12], [x - 3, y + 6],
  ], PAL.steelMid);
  polygon([
    [x - 2, y - 9], [x + 2, y - 10], [x + 4, y - 7],
    [x + 4, y + 4], [x + 1, y + 9], [x - 2, y + 4],
  ], PAL.steelDeep);
  // Burnished bronze leading rim & vertical center rib spine
  rect(x + 4, y - 9, 2, 14, PAL.gold);
  rect(x + 2, y - 12, 2, 23, PAL.bronze);
  rect(x + 1, y - 9, 1, 18, PAL.steelEdge);
  // Sculpted boss + glowing hexagonal Warden ward emblem
  polygon([
    [x + 1, y - 4], [x + 5, y - 2], [x + 5, y + 3],
    [x + 1, y + 5], [x - 1, y + 2], [x - 1, y - 1],
  ], PAL.gold);
  polygon([
    [x + 2, y - 2], [x + 4, y], [x + 2, y + 3], [x, y],
  ], powered ? PAL.runeGlow : PAL.rune);
  // Arm cuff gripping inside rim
  rect(x - 6, y - 2, 4, 4, PAL.steelDark);
  rect(x - 5, y - 2, 3, 1, PAL.steelLit);
}

function drawWardenForgePortal(ctx, rect, polygon, progress) {
  const expand = Math.sin(clamp(progress, 0, 1) * Math.PI);
  const rx = Math.round(22 * clamp(progress * 1.55, 0.25, 1));
  ctx.save();
  // Forged bronze-and-ember floor seal beneath False Warden's boots
  ctx.globalAlpha = 0.35 + 0.55 * expand;
  rect(-rx, -3, rx * 2, 4, PAL.outline);
  rect(-rx + 2, -2, Math.max(4, rx * 2 - 4), 3, PAL.bronze);
  rect(-Math.round(rx * 0.72), -2, Math.round(rx * 1.44), 2, PAL.rune);
  rect(-Math.round(rx * 0.42), -1, Math.round(rx * 0.84), 1, PAL.runeGlow);
  // Warm molten forge light column rising from the Coliseum floor
  ctx.globalAlpha = 0.24 * expand;
  const beamW = Math.max(10, Math.round(28 * expand));
  rect(-Math.round(beamW / 2), -64, beamW, 64, PAL.rune);
  rect(-Math.round(beamW / 4), -60, Math.round(beamW / 2), 60, PAL.runeGlow);
  // Floating ancient forge sparks inside the pillar
  ctx.globalAlpha = 0.78 * expand;
  for (let i = 0; i < 8; i++) {
    const t = (progress * 1.7 + i * 0.13) % 1;
    const fx = Math.round(Math.sin(progress * 8 + i * 1.9) * (rx * 0.72));
    const fy = -4 - Math.round(t * 54);
    rect(fx, fy, 2, 2, i % 2 === 0 ? PAL.runeGlow : PAL.gilt);
  }
  ctx.restore();
}

function drawMiniRedSkull(ctx, rect, sx, sy) {
  // Subtle crimson glow halo behind crisp 6x6 red skull with eye hollows and teeth
  ctx.save();
  ctx.globalAlpha *= 0.36;
  rect(sx - 4, sy - 5, 8, 9, '#ff263d');
  ctx.restore();
  rect(sx - 3, sy - 3, 6, 4, '#29070d');
  rect(sx - 2, sy - 4, 4, 5, '#e62238');
  rect(sx - 2, sy - 3, 5, 3, '#ff4757');
  rect(sx - 1, sy - 4, 3, 1, '#ffb3ab');
  rect(sx - 1, sy + 1, 3, 2, '#e62238');
  // Eye sockets & jaw teeth gap
  rect(sx - 2, sy - 2, 2, 1, '#170306');
  rect(sx + 1, sy - 2, 2, 1, '#170306');
  rect(sx, sy + 1, 1, 2, '#170306');
}

function drawOrbitMiniShield(ctx, rect, polygon, ox, oy, orbit) {
  const perspective = 0.62 + 0.38 * Math.abs(Math.sin(orbit));
  ctx.save();
  ctx.translate(Math.round(ox), Math.round(oy));
  ctx.scale(perspective, 1);
  polygon([[0, -6], [5, -3], [5, 3], [0, 6], [-5, 3], [-5, -3]], PAL.outline);
  polygon([[0, -5], [4, -2], [4, 2], [0, 5], [-4, 2], [-4, -2]], PAL.gold);
  polygon([[0, -3], [2, -1], [2, 1], [0, 3], [-2, 1], [-2, -1]], PAL.steelDeep);
  rect(-1, -1, 2, 2, PAL.runeGlow);
  ctx.restore();
}

function drawBattleTemperShields(ctx, rect, polygon, time, phase, frontPass) {
  for (let k = 0; k < 2; k++) {
    const angle = time * 3.2 + phase + k * Math.PI;
    if ((Math.sin(angle) >= 0) !== frontPass) continue;
    drawOrbitMiniShield(ctx, rect, polygon, Math.cos(angle) * 20, -26 + Math.sin(angle) * 5, angle);
  }
}

/** Render foreground Rage particles, Battle Temper shields, and Warden spawn crest burst. */
export function drawFalseWardenOverlay(ctx, rect, polygon, mob, time) {
  const phase = mob.phase ?? 0;
  const atk = mob.wardenAttack;
  const emerging = (mob.wardenSpawn ?? 0) > 0;
  const spawnProgress = emerging ? clamp(1 - mob.wardenSpawn / FALSE_WARDEN_SPAWN_DURATION) : 1;
  const rageActive = (mob.rageTime ?? 0) > 0;
  const rageCasting = (mob.rageCast ?? 0) > 0 && !atk;
  const battleTemper = Boolean(mob.battleTemper || (mob.health > 0 && mob.health < (mob.maxHealth ?? 42) * 0.5));

  if (atk?.windup > 0) {
    ctx.save();
    ctx.scale(atk.facing, 1);
    const tint = battleTemper ? '#ff896d' : PAL.rune;
    if (atk.kind === 'bash') {
      // Three pairs of shield chevrons light up in order along the charge.
      const t = 1 - atk.windup / FALSE_WARDEN_BASH_WINDUP;
      for (let i = 0; i < 3; i++) {
        const x = Math.round((i + 1) * FALSE_WARDEN_BASH_MAX_RANGE / 3) - 7;
        ctx.globalAlpha = 0.22 + 0.64 * clamp(3 * t - i);
        for (const dx of [x - 6, x]) {
          polygon([[dx, -13], [dx + 6, -8], [dx, -3], [dx + 2, -8]], dx === x ? PAL.runeGlow : tint);
        }
      }
    } else if (atk.kind === 'cleave') {
      // Trace the edge of the axe's reach as the Warden raises it.
      const t = 1 - atk.windup / FALSE_WARDEN_CLEAVE_WINDUP;
      ctx.globalAlpha = 0.32 + 0.52 * t;
      ctx.strokeStyle = tint;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, -26, falseWardenSpec.reach + 4, -0.48, -0.38 + 0.76 * t);
      ctx.stroke();
    }
    ctx.restore();
  }

  if (emerging) {
    ctx.save();
    if (spawnProgress >= 0.68) {
      // Expanding hexagonal Warden emblem wave + floor sparks as axe plants at entrance climax
      const t = clamp((spawnProgress - 0.68) / 0.32);
      const r = 13 + t * 24;
      const hw = r * 0.866;
      const hh = r * 0.5;
      ctx.globalAlpha = (1 - t * 0.75) * 0.85;
      if (ctx.stroke) {
        ctx.strokeStyle = t < 0.45 ? PAL.runeGlow : PAL.rune;
        ctx.lineWidth = t < 0.4 ? 2.5 : 1.5;
        ctx.beginPath();
        ctx.moveTo(0, -26 - r);
        ctx.lineTo(hw, -26 - hh);
        ctx.lineTo(hw, -26 + hh);
        ctx.lineTo(0, -26 + r);
        ctx.lineTo(-hw, -26 + hh);
        ctx.lineTo(-hw, -26 - hh);
        ctx.closePath();
        ctx.stroke();
      }
      const impactX = mob.facing * 24;
      const spread = Math.round(t * 14);
      rect(impactX - 7 - spread, -2, 8, 2, PAL.runeGlow);
      rect(impactX + spread, -2, 8, 2, PAL.runeGlow);
      rect(impactX - 2 - Math.round(spread * 0.5), -6 - Math.round((1 - t) * 4), 2, 2, PAL.gilt);
      rect(impactX + 3 + Math.round(spread * 0.5), -5 - Math.round((1 - t) * 4), 2, 2, PAL.rune);
    } else {
      // Foreground forge ember motes rising around the ascending sentinel
      const fade = Math.sin(clamp(spawnProgress / 0.68) * Math.PI);
      ctx.globalAlpha = 0.82 * fade;
      for (let i = 0; i < 4; i++) {
        const rx = Math.round(Math.sin(spawnProgress * 7 + i * 1.8) * 18);
        const ry = Math.round(-6 - ((spawnProgress * 1.9 + i * 0.25) % 1) * 48);
        rect(rx, ry, 2, 2, i % 2 === 0 ? PAL.runeGlow : PAL.gold);
      }
    }
    ctx.restore();
  }

  if (rageCasting) {
    const castProgress = 1 - Math.max(0, Math.min(1, (mob.rageCast ?? 0) / FALSE_WARDEN_RAGE_CAST_DURATION));
    ctx.save();
    ctx.globalAlpha = 0.72 * (1 - castProgress * 0.7);
    ctx.strokeStyle = '#ff5442';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, -26, 12 + castProgress * 30, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  if (rageActive) {
    // Vivid rising ember sparks alternating with little red skulls during 8s Rage
    ctx.save();
    for (let i = 0; i < 8; i++) {
      const p = (time * 0.92 + i * 0.135 + phase) % 1;
      const spreadX = i % 2 === 0 ? 16 : 21;
      const rx = Math.round(Math.sin(i * 2.1 + time * 3.4) * spreadX);
      const ry = Math.round(-5 - p * 58);
      const alpha = Math.min(1, (1 - p) * 2.4) * 0.98;
      ctx.globalAlpha = alpha;
      if (i % 2 === 1) {
        drawMiniRedSkull(ctx, rect, rx, ry);
      } else {
        // Luminous rising ember spark with warm crimson-orange glow & gold-white core
        ctx.save();
        ctx.globalAlpha = alpha * 0.42;
        rect(rx - 2, ry - 2, 5, 5, '#ff3b22');
        ctx.restore();
        rect(rx - 1, ry - 1, 3, 3, '#ff6d28');
        rect(rx, ry, 2, 2, '#fff099');
        rect(rx, ry + 2, 1, 3, '#ff7d3b');
      }
    }
    if ((mob.rageHealFlash ?? 0) > 0) {
      const hf = Math.min(1, mob.rageHealFlash / 0.38);
      ctx.globalAlpha = 0.9 * hf;
      rect(-1, -40 - Math.round((1 - hf) * 8), 2, 6, '#ff5c4a');
      rect(-3, -38 - Math.round((1 - hf) * 8), 6, 2, '#ffd89c');
    }
    ctx.restore();
  }

  if (battleTemper) {
    drawBattleTemperShields(ctx, rect, polygon, time, phase, true);
  }
}

/** Render the False Warden in detailed colored side view matching the Warden statue's armor and weapons. */
export function drawFalseWarden(ctx, rect, polygon, mob, time, { skipOverlay = false } = {}) {
  const emerging = (mob.wardenSpawn ?? 0) > 0;
  const spawnProgress = emerging ? clamp(1 - mob.wardenSpawn / FALSE_WARDEN_SPAWN_DURATION) : 1;
  const atk = mob.wardenAttack;
  const cleaveWind = atk?.kind === 'cleave' && atk.windup > 0;
  const cleaveSwing = atk?.kind === 'cleave' && atk.windup === 0;
  const slamStrike = atk?.kind === 'slam';
  const bashWind = atk?.kind === 'bash' && atk.windup > 0;
  const bashDash = atk?.kind === 'bash' && atk.windup === 0;
  const rageActive = (mob.rageTime ?? 0) > 0;
  const rageCasting = (mob.rageCast ?? 0) > 0 && !atk;
  const battleTemper = Boolean(mob.battleTemper || (mob.health > 0 && mob.health < (mob.maxHealth ?? 42) * 0.5));
  const powered = Boolean(atk || mob.windup > 0 || mob.dash > 0 || emerging || rageActive || rageCasting || (mob.leaping && mob.grounded === false));

  const airborne = !emerging && mob.grounded === false;
  const skidding = !emerging && !airborne && !atk && Math.abs(mob.dx) > 65;
  const moving = !emerging && !airborne && !skidding && !cleaveWind && !cleaveSwing && !slamStrike && !bashWind && !bashDash && !rageCasting && Math.abs(mob.dx) > 2;
  const phase = mob.phase ?? 0;
  const stride = airborne ? (mob.dy < 0 ? 3 : 2) : skidding || slamStrike ? 3 : bashDash ? 4 : moving ? Math.round(Math.sin(time * 8.5 + phase) * 3.5) : 0;
  const spawnPlant = emerging && spawnProgress >= 0.66 && spawnProgress <= 0.88;
  const bob = slamStrike ? 3 : spawnPlant ? 2 : airborne ? (mob.dy < 0 ? -1 : 1) : skidding ? 1 : bashWind ? 2 : bashDash ? 1 : cleaveSwing ? 1 : rageCasting ? -1 : moving ? Math.abs(Math.round(Math.sin(time * 8.5 + phase))) : Math.round(Math.sin(time * 2.2 + phase) * 0.5);
  const lean = slamStrike || bashDash ? 4 : spawnPlant ? 3 : airborne ? (mob.dy < 0 ? 2 : 3) : skidding ? 2.5 : bashWind ? 2 : cleaveSwing ? 2 : cleaveWind || rageCasting ? -1 : moving ? 1 : 0;
  const capeSway = airborne ? (mob.dy < 0 ? -5 : -7) : bashDash || skidding || slamStrike || spawnPlant ? -6 : emerging ? -3 : moving ? -stride * 0.5 - 2 : Math.round(Math.sin(time * 2.5 + phase));
  const emergeSink = emerging ? Math.round((1 - clamp(spawnProgress / 0.56)) * 26) : 0;

  // Gatekeeper-style traveling ground shockwave surging outward from the axe impact spot.
  if (mob.slamWave) {
    const wave = mob.slamWave;
    const wx = Math.round(wave.originX + wave.facing * wave.dist - mob.x);
    const wy = Math.round(wave.y - mob.y);
    const fadeStart = wave.maxDist * 0.72;
    const waveFade = wave.dist > fadeStart
      ? Math.max(0, 1 - (wave.dist - fadeStart) / Math.max(1, wave.maxDist - fadeStart))
      : 1;
    ctx.save();
    ctx.translate(wx, wy);
    ctx.scale(wave.facing, 1);
    ctx.globalAlpha = waveFade;
    // Jagged stone-and-ember shockwave crest mirroring the Gatekeeper wave silhouette
    polygon([[-22, 0], [-15, -12], [-5, -22], [5, -9], [19, 0]], PAL.outline);
    polygon([[-20, 0], [-14, -11], [-5, -20], [4, -8], [17, 0]], '#5c493e');
    polygon([[-17, 0], [-11, -9], [-4, -17], [3, -7], [13, 0]], PAL.rune);
    polygon([[-10, 0], [-5, -7], [-2, -12], [2, -4], [7, 0]], PAL.runeGlow);
    rect(-12, -3, 24, 3, PAL.runeGlow);
    ctx.restore();
  }

  if (battleTemper) {
    // Faint orbital trace ring behind False Warden and far-side orbiting shield
    ctx.save();
    ctx.globalAlpha = 0.24;
    ctx.strokeStyle = PAL.rune;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(0, -26, 20, 5, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    drawBattleTemperShields(ctx, rect, polygon, time, phase, false);
  }

  ctx.save();
  ctx.scale(mob.facing, 1);

  if (emerging) {
    drawWardenForgePortal(ctx, rect, polygon, spawnProgress);
    if (ctx.rect && ctx.clip) {
      const revealH = Math.round(68 * clamp(spawnProgress / 0.6, 0.1, 1));
      ctx.save();
      ctx.beginPath();
      ctx.rect(-48, -revealH, 96, revealH + 4);
      ctx.clip();
    }
  }

  ctx.save();
  if (emergeSink > 0) ctx.translate(0, emergeSink);

  if (rageActive) {
    // Blazing crimson-amber bloodlust aura flickering behind False Warden
    const pulse = Math.sin(time * 10 + phase);
    ctx.save();
    ctx.globalAlpha = 0.28 + 0.08 * Math.sin(time * 7.5);
    polygon([
      [-12, -2], [-15, -22 + Math.round(pulse * 2)], [-10, -44],
      [0, -58 - Math.round(Math.abs(pulse) * 4)], [10, -44], [14, -20], [11, -2],
    ], '#ff5342');
    ctx.globalAlpha = 0.24;
    polygon([
      [-9, -4], [-11, -24], [-6, -42], [0, -52 - Math.round(pulse * 3)], [7, -40], [10, -22], [8, -4],
    ], '#ff9b54');
    ctx.restore();
  }

  // 1. Deep crimson-burgundy armored cape billowing behind
  polygon([
    [-5 + lean * 0.3, -39 + bob],
    [-11 + capeSway, -24 + bob],
    [-14 + capeSway, -7 + bob],
    [-7 + capeSway * 0.5, -5 + bob],
    [-3, -18 + bob],
  ], PAL.crimsonDeep);
  polygon([
    [-4 + lean * 0.3, -38 + bob],
    [-9 + capeSway, -23 + bob],
    [-12 + capeSway, -9 + bob],
    [-7 + capeSway * 0.5, -8 + bob],
    [-3, -20 + bob],
  ], PAL.crimson);
  polygon([
    [-5 + lean * 0.3, -37 + bob],
    [-9 + capeSway, -22 + bob],
    [-11 + capeSway, -13 + bob],
    [-8 + capeSway * 0.6, -15 + bob],
  ], PAL.crimsonLit);
  rect(-13 + capeSway, -9 + bob, 6, 2, PAL.bronze);

  // 2. Far (rear) leg + steel greave + heavy sabaton boot
  const rearX = -3 - stride;
  rect(rearX - 2, -19 + bob, 5, 11, PAL.outline);
  rect(rearX - 1, -18 + bob, 4, 10, PAL.steelDeep);
  rect(rearX, -13 + bob, 3, 2, PAL.steelDark);
  rect(rearX - 2, -8, 5, 6, PAL.steelDeep);
  rect(rearX - 2, -4, 8, 4, PAL.outline);
  rect(rearX - 1, -3, 7, 3, PAL.steelDark);
  rect(rearX, -3, 5, 1, PAL.steelMid);

  // 3. Main-hand Crescent Ceremonial Battleaxe pose setup
  let axeX = -3 + lean * 0.3;
  let axeY = -22 + bob;
  let axeAngle = moving ? -0.62 + Math.sin(time * 8.5 + phase) * 0.08 : -0.58 + Math.sin(time * 2.2 + phase) * 0.03;
  let cleaveProgress = 0;
  let slamProgress = 0;
  if (emerging) {
    if (spawnProgress < 0.55) {
      axeX = -3;
      axeY = -28 + bob;
      axeAngle = -0.82;
    } else if (spawnProgress < 0.72) {
      const strikeT = clamp((spawnProgress - 0.55) / 0.17);
      axeX = Math.round(-3 + strikeT * 9);
      axeY = Math.round(-28 + strikeT * 2) + bob;
      axeAngle = -0.82 + strikeT * (1.88 + 0.82);
    } else if (spawnProgress < 0.84) {
      axeX = 6;
      axeY = -26 + bob;
      axeAngle = 1.88;
    } else {
      const recoverT = clamp((spawnProgress - 0.84) / 0.16);
      axeX = Math.round(6 - recoverT * 9);
      axeY = Math.round(-26 + recoverT * 4) + bob;
      axeAngle = 1.88 - recoverT * (1.88 + 0.58);
    }
  } else if (slamStrike) {
    slamProgress = Math.min(1, atk.elapsed / FALSE_WARDEN_SLAM_DURATION);
    const snap = Math.min(1, slamProgress / 0.22);
    axeX = 6;
    axeY = -26 + bob;
    axeAngle = -0.35 + snap * (1.92 + 0.35);
  } else if (cleaveWind) {
    axeX = -4;
    axeY = -30 + bob;
    axeAngle = -0.92;
  } else if (cleaveSwing) {
    cleaveProgress = Math.min(1, atk.elapsed / FALSE_WARDEN_CLEAVE_DURATION);
    axeX = 3;
    axeY = -29 + bob;
    axeAngle = -0.85 + cleaveProgress * 3.1;
  } else if (bashWind || bashDash) {
    axeX = -4 + lean * 0.4;
    axeY = -23 + bob;
    axeAngle = -1.25;
  } else if (rageCasting) {
    axeX = -2;
    axeY = -30 + bob;
    axeAngle = -0.32;
  } else if (airborne) {
    // Raise crescent battleaxe overhead during airborne leap ready for landing slam.
    axeX = -3;
    axeY = -31 + bob;
    axeAngle = mob.dy > 0 ? -0.32 : -0.78;
  }
  const drawAxeNow = () => {
    ctx.save();
    ctx.translate(Math.round(axeX), Math.round(axeY));
    ctx.rotate(axeAngle);
    drawCrescentAxe(rect, polygon, powered);
    ctx.restore();
    rect(Math.round(axeX) - 2, Math.round(axeY) - 2, 5, 4, PAL.steelDark);
    rect(Math.round(axeX) - 1, Math.round(axeY) - 2, 3, 2, PAL.gold);
  };
  const axeInFront = slamStrike || (emerging && axeAngle > 0.15) || (cleaveSwing && axeAngle > 0.15);
  if (!axeInFront) drawAxeNow();

  // 4. Crimson battle tunic skirt & side-profile sculpted steel cuirass
  polygon([
    [-7 + lean * 0.4, -23 + bob],
    [6 + lean * 0.4, -23 + bob],
    [8 + lean * 0.4, -10 + bob],
    [-8 + lean * 0.4, -10 + bob],
  ], PAL.crimsonDeep);
  rect(-4 + lean * 0.4, -21 + bob, 9, 10, PAL.crimson);
  // Side cuirass chestplate (bold rounded breastplate facing +x)
  polygon([
    [-7 + lean * 0.4, -40 + bob],
    [5 + lean * 0.4, -40 + bob],
    [9 + lean * 0.4, -33 + bob],
    [7 + lean * 0.4, -23 + bob],
    [-6 + lean * 0.4, -23 + bob],
  ], PAL.outline);
  polygon([
    [-6 + lean * 0.4, -39 + bob],
    [4 + lean * 0.4, -39 + bob],
    [8 + lean * 0.4, -33 + bob],
    [6 + lean * 0.4, -24 + bob],
    [-5 + lean * 0.4, -24 + bob],
  ], PAL.steelDark);
  polygon([
    [-1 + lean * 0.4, -38 + bob],
    [4 + lean * 0.4, -38 + bob],
    [7 + lean * 0.4, -33 + bob],
    [5 + lean * 0.4, -27 + bob],
    [-1 + lean * 0.4, -28 + bob],
  ], PAL.steelMid);
  rect(4 + lean * 0.4, -36 + bob, 2, 6, PAL.steelEdge);
  // Chest filigree bronze rib & glowing Warden core gem in profile
  rect(-3 + lean * 0.4, -33 + bob, 8, 2, PAL.gold);
  polygon([
    [4 + lean * 0.4, -35 + bob],
    [7 + lean * 0.4, -33 + bob],
    [4 + lean * 0.4, -31 + bob],
    [2 + lean * 0.4, -33 + bob],
  ], powered ? PAL.runeGlow : PAL.rune);

  // Bronze waist belt & front clasp
  rect(-6 + lean * 0.4, -25 + bob, 13, 3, PAL.bronze);
  rect(-5 + lean * 0.4, -24 + bob, 11, 1, PAL.gold);
  rect(3 + lean * 0.4, -26 + bob, 4, 4, PAL.gilt);

  // Three horizontal engraved steel thigh tasset plates (matching the statue's triple tassets)
  for (let j = 0; j < 3; j++) {
    const ty = -21 + j * 3 + bob;
    rect(-5 + lean * 0.4, ty, 10, 2, j === 0 ? PAL.steelMid : PAL.steelDark);
    rect(0 + lean * 0.4, ty, 5, 1, PAL.steelLit);
  }
  rect(-4 + lean * 0.4, -13 + bob, 8, 1, PAL.bronze);

  // 5. Lead (front) armored leg, knee poleyn, greave, and sabaton
  const leadX = stride;
  rect(leadX - 2, -20 + bob, 6, 12, PAL.outline);
  rect(leadX - 1, -19 + bob, 5, 10, PAL.steelMid);
  rect(leadX + 2, -18 + bob, 2, 8, PAL.steelLit);
  // Sculpted bronze-rimmed knee poleyn
  rect(leadX - 1, -12 + bob, 6, 4, PAL.gold);
  rect(leadX, -11 + bob, 4, 2, PAL.steelEdge);
  // Armored shin greave & pointed sabaton
  rect(leadX - 2, -9, 6, 6, PAL.steelDark);
  rect(leadX + 1, -9, 3, 6, PAL.steelLit);
  rect(leadX - 2, -4, 9, 4, PAL.outline);
  rect(leadX - 1, -3, 8, 3, PAL.steelMid);
  rect(leadX + 1, -3, 5, 1, PAL.steelEdge);
  rect(leadX - 1, -1, 7, 1, PAL.bronzeDark);

  // 6. Sculpted Side-View Sentinel Helmet (crest ridge, cheek guard, glowing ember eye)
  const hx = Math.round(lean * 0.6);
  const hy = bob;
  // Gorget neck collar
  rect(hx - 4, -43 + hy, 9, 4, PAL.bronzeDark);
  rect(hx - 2, -42 + hy, 6, 2, PAL.gold);
  // Helmet crest dorsal ridge (side view silhouette of statue's crest)
  polygon([
    [hx - 6, -50 + hy], [hx - 3, -56 + hy], [hx + 3, -57 + hy],
    [hx + 6, -53 + hy], [hx + 4, -49 + hy],
  ], PAL.outline);
  polygon([
    [hx - 5, -51 + hy], [hx - 2, -55 + hy], [hx + 3, -56 + hy],
    [hx + 5, -52 + hy], [hx + 2, -50 + hy],
  ], PAL.gold);
  polygon([
    [hx - 3, -54 + hy], [hx + 2, -55 + hy], [hx + 4, -52 + hy], [hx + 1, -52 + hy],
  ], PAL.gilt);
  // Helm skull bowl, flared neck flange, projecting brow & cheek guard
  polygon([
    [hx - 7, -42 + hy], [hx - 6, -50 + hy], [hx + 2, -53 + hy],
    [hx + 7, -49 + hy], [hx + 7, -43 + hy], [hx + 3, -40 + hy], [hx - 6, -40 + hy],
  ], PAL.outline);
  polygon([
    [hx - 6, -43 + hy], [hx - 5, -49 + hy], [hx + 2, -52 + hy],
    [hx + 6, -49 + hy], [hx + 6, -44 + hy], [hx + 2, -41 + hy], [hx - 5, -41 + hy],
  ], PAL.steelDark);
  polygon([
    [hx - 2, -50 + hy], [hx + 2, -51 + hy], [hx + 6, -48 + hy], [hx + 5, -45 + hy], [hx - 1, -46 + hy],
  ], PAL.steelMid);
  rect(hx + 2, -50 + hy, 4, 2, PAL.steelEdge);
  // Descending cheek guard & recessed dark visor slit + glowing ember eye
  rect(hx + 1, -47 + hy, 6, 2, PAL.outline);
  rect(hx + 3, -47 + hy, 3, 2, rageActive || rageCasting ? '#ff4a3d' : powered ? PAL.runeGlow : PAL.rune);
  polygon([
    [hx - 1, -45 + hy], [hx + 5, -45 + hy], [hx + 5, -41 + hy], [hx + 1, -40 + hy], [hx - 2, -42 + hy],
  ], PAL.steelLit);
  rect(hx + 1, -41 + hy, 4, 1, PAL.gold);
  rect(hx - 6, -43 + hy, 4, 2, PAL.bronze);

  // 7. Heavy Layered Shoulder Pauldron & Forearm Gauntlet + Narrow Ward Shield
  const armX = Math.round(lean * 0.5);
  // Pauldron (upper shoulder armor in side view)
  polygon([
    [armX - 7, -39 + bob], [armX + 4, -41 + bob], [armX + 7, -36 + bob],
    [armX + 5, -31 + bob], [armX - 6, -32 + bob],
  ], PAL.outline);
  polygon([
    [armX - 6, -38 + bob], [armX + 3, -40 + bob], [armX + 6, -36 + bob],
    [armX + 4, -33 + bob], [armX - 5, -33 + bob],
  ], PAL.steelMid);
  rect(armX - 4, -39 + bob, 7, 2, PAL.steelEdge);
  rect(armX - 5, -34 + bob, 10, 2, PAL.gold);
  // Forearm holding shield forward
  const shieldX = (bashDash ? 11 : bashWind ? 10 : cleaveWind ? 5 : rageCasting ? 9 : 8) + Math.round(lean * 0.5);
  const shieldY = (bashWind || bashDash ? -24 : rageCasting ? -26 : -22) + bob;
  polygon([
    [armX, -32 + bob], [shieldX - 3, shieldY - 1], [shieldX - 3, shieldY + 3], [armX - 2, -28 + bob],
  ], PAL.steelDark);
  drawWardShield(rect, polygon, shieldX, shieldY, bashWind || bashDash, powered);

  if (axeInFront) drawAxeNow();
  if (cleaveSwing) {
    ctx.save();
    ctx.globalAlpha = 0.44 * (1 - cleaveProgress * 0.4);
    ctx.strokeStyle = PAL.runeGlow;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(axeX, axeY, 30, -Math.PI / 2 - 0.85, -Math.PI / 2 + axeAngle);
    ctx.stroke();
    ctx.strokeStyle = PAL.bladeEdge;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(axeX, axeY, 33, -Math.PI / 2 - 0.75, -Math.PI / 2 + axeAngle);
    ctx.stroke();
    ctx.restore();
  }

  if (emerging) {
    if (spawnProgress < 0.55) {
      axeX = -3;
      axeY = -28 + bob;
      axeAngle = -0.82;
    } else if (spawnProgress < 0.72) {
      const strikeT = clamp((spawnProgress - 0.55) / 0.17);
      axeX = Math.round(-3 + strikeT * 9);
      axeY = Math.round(-28 + strikeT * 2) + bob;
      axeAngle = -0.82 + strikeT * (1.88 + 0.82);
    } else if (spawnProgress < 0.84) {
      axeX = 6;
      axeY = -26 + bob;
      axeAngle = 1.88;
    } else {
      const recoverT = clamp((spawnProgress - 0.84) / 0.16);
      axeX = Math.round(6 - recoverT * 9);
      axeY = Math.round(-26 + recoverT * 4) + bob;
      axeAngle = 1.88 - recoverT * (1.88 + 0.58);
    }
  } else if (slamStrike) {
    const fade = 1 - slamProgress;
    ctx.save();
    if (slamProgress < 0.35) {
      ctx.globalAlpha = 0.42 * (1 - slamProgress / 0.35);
      ctx.strokeStyle = PAL.runeGlow;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(axeX, axeY, 29, -Math.PI / 2 - 0.35, -Math.PI / 2 + axeAngle);
      ctx.stroke();
    }
    // Stone shockwave burst on the floor in front where False Warden slammed his axe
    ctx.globalAlpha = 0.72 * fade;
    const spread = Math.round(slamProgress * 10);
    polygon([[20 - spread, -1], [29, -5 - Math.round(fade * 4)], [38 + spread, -1]], PAL.runeGlow);
    rect(16 - spread, -2, 10, 2, PAL.steelLit);
    rect(30 + spread, -2, 10, 2, PAL.steelLit);
    rect(25 - Math.round(spread * 0.6), -7 - Math.round(fade * 3), 2, 2, PAL.gilt);
    rect(33 + Math.round(spread * 0.6), -6 - Math.round(fade * 3), 2, 2, PAL.rune);
    ctx.restore();
  }

  if (bashWind || bashDash) {
    ctx.save();
    ctx.globalAlpha = bashDash ? 0.34 : 0.2;
    polygon([
      [shieldX + 5, shieldY - 13], [shieldX + 10, shieldY - 8],
      [shieldX + 10, shieldY + 6], [shieldX + 4, shieldY + 13], [shieldX + 6, shieldY],
    ], PAL.runeGlow);
    ctx.restore();
  }

  ctx.restore();

  if (emerging && ctx.rect && ctx.clip) {
    ctx.restore();
  }
  ctx.restore();

  if (!skipOverlay) {
    drawFalseWardenOverlay(ctx, rect, polygon, mob, time);
  }
}
