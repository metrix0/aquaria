import {
  BEAST_DRINK_SECONDS,
  FALSE_SCHOLAR_HYPER_BEAM_WINDUP,
  FALSE_SCHOLAR_SPAWN_DURATION,
  FALSE_SCHOLAR_STRIKE_DURATION,
} from './gameplay/enemies/false-scholar.js';

const clamp = (x, min = 0, max = 1) => Math.max(min, Math.min(max, x));

// Colored, detailed side-view of the Water Temple Scholar Statue sentinel.
const PAL = {
  outline: '#101622',
  cloakDeep: '#15192d',
  cloakDark: '#252c4b',
  cloakMid: '#3c4870',
  cloakLit: '#6879a6',
  robeDeep: '#1a2f38',
  robeDark: '#294854',
  robeMid: '#3d6673',
  robeLit: '#5b8a96',
  bronzeDark: '#69492a',
  bronze: '#9e703f',
  gold: '#d6af6e',
  gilt: '#f5dc9c',
  crystalDeep: '#5b319c',
  crystalMid: '#965fe0',
  crystalLit: '#ceaff2',
  crystalCore: '#f6ebff',
  parchment: '#e7dcf2',
  parchmentEdge: '#b7a4cc',
  beastDark: '#354834',
  beastMid: '#5a7852',
  beastLit: '#a4dd72',
  beastGlow: '#ecf8c6',
  beastClaw: '#e8d6af',
  carrotGlow: '#e69145',
};

function drawCrescentScepter(ctx, rect, polygon, powered, beamCharge, time) {
  // Slender dark-bronze & gold ritual staff shaft centered around grip (0, 0)
  rect(-1, -18, 3, 43, PAL.outline);
  rect(0, -17, 2, 41, PAL.bronzeDark);
  rect(0, -17, 1, 41, PAL.gold);
  rect(-1, -3, 3, 2, PAL.gilt);
  rect(-1, 6, 3, 2, PAL.gold);
  polygon([[-1, 24], [2, 24], [1, 29], [0, 29]], PAL.robeMid);
  rect(0, 23, 2, 2, PAL.gold);

  // Sculpted gold collar & twin stone-and-gold crescent cradle horns
  rect(-2, -20, 5, 3, PAL.bronze);
  rect(-1, -19, 3, 2, PAL.gilt);
  polygon([
    [0, -20], [-6, -24], [-7, -30], [-4, -31], [-3, -26], [1, -23],
    [5, -26], [6, -31], [9, -30], [8, -24], [2, -20],
  ], PAL.outline);
  polygon([
    [0, -21], [-5, -24], [-6, -29], [-4, -30], [-3, -25], [1, -22],
    [5, -25], [6, -30], [8, -29], [7, -24], [2, -21],
  ], PAL.robeMid);
  rect(-6, -30, 2, 4, PAL.gold);
  rect(6, -30, 2, 4, PAL.gold);

  // Hovering faceted amethyst crystal suspended between the crescent horns
  const bob = beamCharge > 0 ? 0 : Math.sin(time * 4.5) * 0.8;
  if ((powered || beamCharge > 0) && ctx.arc) {
    const auraR = beamCharge > 0 ? 12 - beamCharge * 4 + Math.sin(time * 28) * 1.5 : 8;
    ctx.save();
    ctx.globalAlpha = beamCharge > 0 ? 0.38 : 0.28;
    ctx.fillStyle = PAL.crystalLit;
    ctx.beginPath();
    ctx.arc(1, -27 + bob, Math.max(4, auraR), 0, Math.PI * 2);
    ctx.fill();
    if (beamCharge > 0) {
      ctx.globalAlpha = 0.72;
      ctx.strokeStyle = PAL.crystalCore;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(1, -27, Math.max(3, 13 * (1 - beamCharge * 0.65)), 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }
  polygon([
    [1, -32 + bob], [5, -27 + bob], [1, -22 + bob], [-3, -27 + bob],
  ], PAL.crystalDeep);
  polygon([
    [1, -31 + bob], [4, -27 + bob], [1, -23 + bob], [-2, -27 + bob],
  ], powered || beamCharge > 0 ? PAL.crystalCore : PAL.crystalLit);
  rect(0, -28 + bob, 2, 2, PAL.crystalCore);
}

function drawFloatingCodex(ctx, rect, polygon, cx, cy, openFactor, powered, time) {
  const spread = Math.round(openFactor * 2);
  ctx.save();
  ctx.translate(cx, cy);

  if (powered && ctx.arc) {
    const pulse = Math.sin(time * 10) * 1.2;
    ctx.save();
    ctx.globalAlpha = 0.34;
    ctx.strokeStyle = PAL.crystalLit;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, 10 + pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 0.16;
    ctx.fillStyle = PAL.crystalMid;
    ctx.beginPath();
    ctx.arc(0, 0, 9 + pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  polygon([
    [-8 - spread, -4], [0, -1], [8 + spread, -5],
    [7 + spread, 5], [0, 7], [-7 - spread, 4],
  ], PAL.outline);
  polygon([
    [-7 - spread, -3], [0, 0], [7 + spread, -4],
    [6 + spread, 4], [0, 6], [-6 - spread, 3],
  ], PAL.cloakMid);
  polygon([[-6 - spread, -3], [-1, 0], [-1, 5], [-5 - spread, 2]], PAL.parchment);
  polygon([[1, 0], [6 + spread, -4], [5 + spread, 3], [1, 5]], PAL.parchment);
  rect(-1, -1, 2, 7, PAL.gold);
  rect(-6 - spread, -4, 2, 2, PAL.gilt);
  rect(5 + spread, -5, 2, 2, PAL.gilt);
  rect(-5 - spread, 0, 3, 1, powered ? PAL.crystalLit : PAL.crystalMid);
  rect(2, -1, 3 + spread, 1, powered ? PAL.crystalCore : PAL.crystalMid);
  rect(2, 2, 2 + spread, 1, PAL.parchmentEdge);

  const moteY = -7 - Math.round(Math.abs(Math.sin(time * 5)) * 2);
  rect(0, moteY, 2, 2, powered ? PAL.crystalCore : PAL.crystalLit);
  ctx.restore();
}

function drawEmergencePortal(ctx, rect, progress) {
  const expand = Math.sin(clamp(progress, 0, 1) * Math.PI);
  const rx = Math.round(18 * clamp(progress * 1.4, 0.25, 1));
  ctx.save();
  ctx.globalAlpha = 0.25 + 0.45 * expand;
  rect(-rx, -2, rx * 2, 3, PAL.crystalDeep);
  rect(-Math.round(rx * 0.78), -2, Math.round(rx * 1.56), 2, PAL.crystalLit);
  rect(-Math.round(rx * 0.45), -1, Math.round(rx * 0.9), 1, PAL.gilt);
  ctx.globalAlpha = 0.28 * expand;
  const beamW = Math.max(8, Math.round(24 * expand));
  rect(-Math.round(beamW / 2), -62, beamW, 62, PAL.crystalMid);
  rect(-Math.round(beamW / 4), -58, Math.round(beamW / 2), 58, PAL.crystalCore);
  ctx.globalAlpha = 0.7 * expand;
  for (let i = 0; i < 6; i++) {
    const t = (progress * 1.8 + i * 0.17) % 1;
    const mx = Math.round(Math.sin(progress * 9 + i * 2.1) * (rx * 0.72));
    const my = -4 - Math.round(t * 50);
    rect(mx, my, 2, 2, i % 2 === 0 ? PAL.crystalCore : PAL.gilt);
  }
  ctx.restore();
}

function drawBeastFlaskArm(ctx, rect, bob, drinkTime, time) {
  const phase = clamp(1 - drinkTime / BEAST_DRINK_SECONDS);
  const lift = Math.min(1, phase / 0.25, (1 - phase) / 0.2);
  const hx = Math.round(9 - 3 * lift);
  const hy = Math.round(-28 - 10 * lift + bob);
  // Raised sleeve forearm carrying the green bubbling flask up to the hood
  rect(3, -33 + bob, 6, 4, PAL.robeMid);
  rect(Math.max(4, hx - 2), hy, 5, Math.max(4, -29 + bob - hy), PAL.robeLit);
  rect(hx - 1, hy - 1, 4, 3, PAL.gold);

  ctx.save();
  ctx.translate(hx + 1, hy - 2);
  ctx.rotate(-lift * 0.7);
  rect(-2, -5, 4, 2, '#c8b58d');
  rect(-1, -3, 2, 2, '#d6ddd0');
  rect(-3, -1, 6, 6, '#202f35');
  rect(-2, 0, 4, 4, PAL.beastLit);
  rect(-2, 0, 1, 3, PAL.beastGlow);
  rect(1, 2, 1, 2, '#58854a');
  ctx.restore();

  // Rising emerald elixir bubbles during sip
  const fizz = Math.round(Math.abs(Math.sin(time * 18)) * 3);
  rect(hx, hy - 7 - fizz, 2, 2, PAL.beastGlow);
  rect(hx + 3, hy - 5 - (3 - fizz), 1, 1, PAL.beastLit);
}

/** Render False Scholar in colored detailed side view with Hyper Beam, Beast Flask, and Feast animations. */
export function drawFalseScholar(ctx, rect, polygon, mob, time) {
  const emerging = (mob.scholarSpawn ?? 0) > 0;
  const spawnProgress = emerging ? clamp(1 - mob.scholarSpawn / FALSE_SCHOLAR_SPAWN_DURATION) : 1;
  const atk = mob.falseScholarAttack;
  const beamWind = atk?.kind === 'hyper-beam' && atk.windup > 0;
  const beamFiring = (mob.hyperBeamTime ?? 0) > 0;
  const beamCharge = beamWind ? clamp(1 - atk.windup / FALSE_SCHOLAR_HYPER_BEAM_WINDUP) : 0;
  const scepterWind = atk?.kind === 'scepter' && atk.windup > 0;
  const codexWind = atk?.kind === 'codex' && atk.windup > 0;
  const strikeWind = atk?.kind === 'scepter-strike' && atk.windup > 0;
  const strikeSwing = atk?.kind === 'scepter-strike' && atk.windup === 0;
  const drinking = (mob.beastDrinkTime ?? 0) > 0;
  const beast = (mob.beastTime ?? 0) > 0;
  const spinach = (mob.spinachTime ?? 0) > 0;
  const carrot = (mob.carrotTime ?? 0) > 0;
  const powered = Boolean(atk || mob.windup > 0 || emerging || beamFiring || beast);

  const moving = !emerging && !drinking && !atk && Math.abs(mob.dx) > 2;
  const phase = mob.phase ?? 0;
  const strideSpeed = carrot || beast ? 11 : 8;
  const stride = moving ? Math.round(Math.sin(time * strideSpeed + phase) * 3) : 0;
  const bob = strikeSwing ? 1 : powered ? -1 : moving ? Math.abs(Math.round(Math.sin(time * strideSpeed + phase))) : Math.round(Math.sin(time * 2.4 + phase) * 0.5);
  const lean = strikeSwing || beamFiring ? 2 : scepterWind || codexWind || beamWind ? 1 : moving ? 1 : 0;
  const cloakSway = moving ? -stride * 0.6 - 2 : powered ? -3 : Math.round(Math.sin(time * 2.4 + phase));
  const emergeSink = emerging ? Math.round((1 - clamp(spawnProgress / 0.82)) * 20) : 0;

  ctx.save();
  ctx.scale(mob.facing, 1);

  if (emerging) {
    drawEmergencePortal(ctx, rect, spawnProgress);
    if (ctx.rect && ctx.clip) {
      const revealH = Math.round(64 * clamp(spawnProgress / 0.85, 0.08, 1));
      ctx.save();
      ctx.beginPath();
      ctx.rect(-46, -revealH, 92, revealH + 3);
      ctx.clip();
    }
  }

  ctx.save();
  if (emergeSink > 0) ctx.translate(0, emergeSink);

  // Beast transformation aura halo around silhouette
  if (beast) {
    const pulse = Math.round(Math.sin(time * 10) * 1.5);
    ctx.save();
    ctx.globalAlpha = 0.22;
    rect(-12 - pulse, -50 + bob, 26 + pulse * 2, 50, PAL.beastLit);
    ctx.restore();
  }

  // 1. Trailing dark-indigo outer scholar cloak flowing behind in side profile
  polygon([
    [-4 + lean * 0.3, -40 + bob], [-12 + cloakSway, -24 + bob],
    [-15 + cloakSway, -5 + bob], [-7 + cloakSway * 0.5, -2], [-3, -16 + bob],
  ], PAL.outline);
  polygon([
    [-4 + lean * 0.3, -39 + bob], [-11 + cloakSway, -23 + bob],
    [-13 + cloakSway, -6 + bob], [-7 + cloakSway * 0.5, -4], [-3, -18 + bob],
  ], beast ? PAL.beastDark : PAL.cloakDark);
  polygon([
    [-5 + lean * 0.3, -37 + bob], [-10 + cloakSway, -22 + bob],
    [-11 + cloakSway, -11 + bob], [-7 + cloakSway * 0.6, -13 + bob],
  ], beast ? PAL.beastMid : PAL.cloakMid);
  rect(-13 + cloakSway, -7, 5, 2, beast ? PAL.beastLit : PAL.gold);

  // 2. Boots peeking beneath the long ceremonial robe hem (+ carrot wind glints when buffed)
  rect(-4 - stride, -6, 5, 5, PAL.outline);
  rect(-3 - stride, -5, 4, 4, PAL.cloakDeep);
  rect(-2 - stride, -2, 5, 2, carrot ? PAL.carrotGlow : PAL.bronze);
  rect(1 + stride, -6, 5, 5, PAL.outline);
  rect(2 + stride, -5, 4, 4, PAL.cloakDark);
  rect(2 + stride, -2, 6, 2, carrot ? PAL.carrotGlow : PAL.bronze);
  if (carrot) {
    rect(-10 - stride, -3, 5, 1, PAL.carrotGlow);
    rect(-12 - stride, -1, 4, 1, PAL.gilt);
  }

  // 3. Tall pleated ritual temple robe (echoing statue's long sculpted vestments)
  polygon([
    [-6 + lean * 0.3, -39 + bob], [5 + lean * 0.3, -39 + bob], [8 + lean * 0.4, -22 + bob],
    [10 + lean * 0.4, -4 + bob], [-8 + lean * 0.3, -4 + bob], [-7 + lean * 0.3, -22 + bob],
  ], PAL.outline);
  polygon([
    [-5 + lean * 0.3, -38 + bob], [4 + lean * 0.3, -38 + bob], [7 + lean * 0.4, -22 + bob],
    [9 + lean * 0.4, -5 + bob], [-7 + lean * 0.3, -5 + bob], [-6 + lean * 0.3, -22 + bob],
  ], PAL.robeDark);
  polygon([
    [-1 + lean * 0.3, -37 + bob], [4 + lean * 0.3, -37 + bob], [6 + lean * 0.4, -22 + bob],
    [8 + lean * 0.4, -6 + bob], [0 + lean * 0.4, -6 + bob],
  ], PAL.robeMid);
  rect(4 + lean * 0.4, -20 + bob, 2, 13, PAL.robeLit);
  for (let j = 0; j < 3; j++) {
    rect(-1 + j + lean * 0.4, -29 + j * 4 + bob, 5, 1, beast ? PAL.beastLit : PAL.gold);
  }
  rect(-7 + lean * 0.3, -7 + bob, 16, 2, PAL.bronze);
  rect(1 + lean * 0.4, -7 + bob, 8, 1, PAL.gilt);

  // 4. Ornate gold-and-amethyst ceremonial stole & sash collar
  rect(-6 + lean * 0.4, -23 + bob, 13, 3, PAL.bronze);
  rect(1 + lean * 0.4, -23 + bob, 6, 2, PAL.gold);
  polygon([
    [-5 + lean * 0.4, -39 + bob], [5 + lean * 0.4, -39 + bob], [7 + lean * 0.4, -33 + bob],
    [2 + lean * 0.4, -30 + bob], [-4 + lean * 0.4, -33 + bob],
  ], beast ? PAL.beastMid : PAL.bronze);
  polygon([
    [0 + lean * 0.4, -38 + bob], [5 + lean * 0.4, -38 + bob], [6 + lean * 0.4, -33 + bob],
    [2 + lean * 0.4, -31 + bob],
  ], beast ? PAL.beastLit : PAL.gilt);
  rect(2 + lean * 0.4, -31 + bob, 4, 21, PAL.cloakMid);
  rect(3 + lean * 0.4, -30 + bob, 2, 19, PAL.cloakLit);
  polygon([
    [3 + lean * 0.4, -34 + bob], [6 + lean * 0.4, -32 + bob], [3 + lean * 0.4, -30 + bob], [1 + lean * 0.4, -32 + bob],
  ], beast ? PAL.beastGlow : powered ? PAL.crystalCore : PAL.crystalLit);

  // 5. Bowed hooded scholar head in crisp side profile (+ beast fangs/eyes when transformed)
  const hx = lean;
  const hy = -45 + bob;
  polygon([
    [hx - 7, hy - 3], [hx - 3, hy - 7], [hx + 4, hy - 6],
    [hx + 8, hy - 1], [hx + 6, hy + 6], [hx - 6, hy + 6], [hx - 8, hy + 1],
  ], PAL.outline);
  polygon([
    [hx - 6, hy - 2], [hx - 2, hy - 6], [hx + 3, hy - 5],
    [hx + 6, hy - 2], [hx + 1, hy + 4], [hx - 6, hy + 4],
  ], beast ? PAL.beastDark : PAL.cloakDark);
  polygon([
    [hx - 4, hy - 5], [hx + 2, hy - 5], [hx + 5, hy - 2],
    [hx - 1, hy - 1], [hx - 6, hy + 1],
  ], beast ? PAL.beastMid : PAL.cloakMid);
  rect(hx - 2, hy - 5, 5, 1, beast ? PAL.beastLit : PAL.cloakLit);
  rect(hx - 8, hy + 2, 4, 2, PAL.gold);
  polygon([
    [hx + 1, hy - 2], [hx + 7, hy - 1], [hx + 6, hy + 5], [hx + 1, hy + 5],
  ], PAL.outline);
  rect(hx + 3, hy + 1, 3, 2, beast ? PAL.beastLit : powered ? PAL.crystalCore : PAL.crystalLit);
  rect(hx + 4, hy + 1, 1, 1, '#ffffff');
  if (beast) {
    // Glowing beast fangs protruding below the hood shadow
    rect(hx + 4, hy + 4, 2, 2, PAL.beastClaw);
    rect(hx + 7, hy + 4, 1, 2, PAL.beastClaw);
  }

  // 6. Crescent Crystal Scepter held by main hand (aimed horizontally when charging/firing Hyper Beam)
  let scepterX = 7 + lean * 0.5;
  let scepterY = -23 + bob;
  let scepterAngle = moving ? Math.sin(time * strideSpeed + phase) * 0.08 + 0.14 : 0.14 + Math.sin(time * 2.2 + phase) * 0.03;
  if (drinking) {
    scepterX = -4;
    scepterY = -20 + bob;
    scepterAngle = -0.35;
  } else if (beamWind || beamFiring) {
    scepterX = 10;
    scepterY = -31 + bob;
    scepterAngle = Math.PI / 2;
  } else if (scepterWind) {
    scepterX = 11;
    scepterY = -28 + bob;
    scepterAngle = 0.72;
  } else if (strikeWind) {
    scepterX = 0;
    scepterY = -33 + bob;
    scepterAngle = -1.75;
  } else if (strikeSwing) {
    const progress = clamp(atk.elapsed / FALSE_SCHOLAR_STRIKE_DURATION);
    scepterX = 8;
    scepterY = -30 + bob;
    scepterAngle = -1.6 + progress * 2.85;
    if (ctx.arc) {
      ctx.save();
      ctx.globalAlpha = 0.45 * (1 - progress * 0.45);
      ctx.strokeStyle = beast ? PAL.beastGlow : PAL.crystalLit;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(scepterX, scepterY, 28, -1.5, scepterAngle);
      ctx.stroke();
      ctx.strokeStyle = PAL.gilt;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(scepterX, scepterY, 31, -1.4, scepterAngle);
      ctx.stroke();
      ctx.restore();
    }
  }
  ctx.save();
  ctx.translate(Math.round(scepterX), Math.round(scepterY));
  ctx.rotate(scepterAngle);
  drawCrescentScepter(ctx, rect, polygon, powered || scepterWind || strikeSwing || beamFiring, beamCharge, time);
  ctx.restore();

  // Ritual sleeve cuff & arm (enlarged muscular beast / spinach forearm when buffed)
  const bulk = beast ? 2 : spinach ? 1 : 0;
  rect(Math.round(scepterX) - 6, -34 + bob, 7 + bulk, 4 + bulk, beast ? PAL.beastMid : PAL.robeMid);
  rect(Math.round(scepterX) - 2, Math.round(scepterY) - 2, 5 + bulk, 4 + bulk, beast ? PAL.beastDark : PAL.robeLit);
  rect(Math.round(scepterX) - 1, Math.round(scepterY) - 2, 3 + bulk, 2, beast ? PAL.beastLit : spinach ? '#63a85c' : PAL.gold);
  if (beast) {
    rect(Math.round(scepterX) + 3, Math.round(scepterY) - 1, 3, 2, PAL.beastClaw);
  }

  // Hyper Beam windup telegraph line extending out from the forward scepter crystal
  if (beamWind && ctx.stroke) {
    const aimX = (atk.angle ? Math.cos(atk.angle) * mob.facing : 1) * 140;
    const aimY = atk.angle ? Math.sin(atk.angle) * 140 : 0;
    ctx.save();
    ctx.globalAlpha = 0.25 + 0.55 * beamCharge;
    ctx.strokeStyle = PAL.crystalCore;
    ctx.lineWidth = 1 + beamCharge * 2;
    ctx.beginPath();
    ctx.moveTo(20, -31);
    ctx.lineTo(20 + aimX, -31 + aimY);
    ctx.stroke();
    ctx.restore();
  }

  // 7. Front interaction: drinking Beast Flask or channeling the Floating Open Codex
  if (drinking) {
    drawBeastFlaskArm(ctx, rect, bob, mob.beastDrinkTime, time);
  } else {
    const codexActive = codexWind;
    const codexHover = Math.round(Math.sin(time * 3.4 + phase) * 1.8);
    const codexX = codexActive ? 16 : 12 + lean * 0.4;
    const codexY = (codexActive ? -32 : -30) + bob + codexHover;
    rect(3, -29 + bob, 6 + bulk, 3 + bulk, beast ? PAL.beastMid : PAL.robeMid);
    rect(7, -28 + bob, 3 + bulk, 2 + bulk, beast ? PAL.beastClaw : PAL.crystalLit);
    drawFloatingCodex(ctx, rect, polygon, Math.round(codexX), Math.round(codexY), codexActive ? 1 : 0.25, codexActive || emerging || beast, time);
  }

  ctx.restore();

  if (emerging && ctx.rect && ctx.clip) {
    ctx.restore();
  }
  ctx.restore();
}
