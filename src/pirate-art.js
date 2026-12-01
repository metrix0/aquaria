import { PIRATE_TUNING, bowX, shipLengthPx } from './gameplay/pirate-body.js';
import { TILE } from './world/generation.js';

// Pixel art for the cursed pirate ship encounter. Every function draws in world coordinates.

function box(ctx, x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), w, h);
}

function shape(ctx, points, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(Math.round(points[0][0]), Math.round(points[0][1]));
  for (const [x, y] of points.slice(1)) ctx.lineTo(Math.round(x), Math.round(y));
  ctx.closePath();
  ctx.fill();
}

const WOOD = '#2e3833';
const WOOD_LIGHT = '#43524a';
const WOOD_EDGE = '#5d6f62';
const MOSS = '#557d62';
const TRIM = '#8a7a52';
const GLOW = '#a6f2c8';
const SAIL = '#bdb69b';
const SAIL_SHADE = '#8f8a74';

function sail(ctx, mastX, top, bottom, width, belly, tear) {
  const left = mastX - width / 2;
  const right = mastX + width / 2;
  const torn = [];
  for (let i = 0; i <= 6; i++) {
    const x = right - (i / 6) * width;
    torn.push([x + belly * 0.5, bottom - ((i * 7 + tear) % 5) - (i % 2) * 3]);
  }
  shape(ctx, [[left, top], [right, top], [right + belly, (top + bottom) / 2], ...torn, [left + belly, (top + bottom) / 2]], SAIL);
  shape(ctx, [[left + 2, top + 2], [mastX, top + 2], [mastX + belly * 0.6, (top + bottom) / 2], [mastX - 2, bottom - 6], [left + belly, (top + bottom) / 2]], SAIL_SHADE);
  // Holes in the cursed canvas.
  box(ctx, mastX + width * 0.18 + belly * 0.4, top + 8, 4, 3, '#2b3433');
  box(ctx, mastX - width * 0.28 + belly * 0.5, bottom - 14, 3, 4, '#2b3433');
  box(ctx, left - 1, top - 2, width + 2, 2, WOOD_EDGE);
}

/** The ship hull, castle, masts, sails, flag, bow cannon and the boarding plank. */
export function drawPirateShip(ctx, ship, time, reducedMotion) {
  if (!ship) return;
  const t = reducedMotion ? 0 : time;
  const length = shipLengthPx();
  const half = length / 2;
  const deck = ship.y;
  const water = ship.waterY + (ship.y - (ship.waterY - 2 * TILE));
  const bottom = water + TILE;
  ctx.save();
  ctx.translate(Math.round(ship.x + half), 0);
  if (ship.sinking) {
    ctx.globalAlpha *= Math.max(0, 1 - ship.sinking / 4.2);
    ctx.translate(0, water);
    ctx.rotate(Math.min(0.35, ship.sinking * 0.09) * -ship.facing);
    ctx.translate(0, -water);
  }
  ctx.scale(ship.facing, 1);
  const sway = Math.sin(t * 1.3) * 2;

  // Masts and sails behind the hull.
  for (const [mx, height, width] of [[18, 112, 58], [-40, 92, 46]]) {
    box(ctx, mx - 2, deck - height, 4, height, '#3b2f26');
    box(ctx, mx - 1, deck - height, 1, height, '#5a4a3a');
    sail(ctx, mx, deck - height + 10, deck - height * 0.42, width, 5 + sway, Math.floor(mx));
    box(ctx, mx - width / 2 - 2, deck - height * 0.42 + 2, width + 4, 2, WOOD_EDGE);
  }
  // Rigging lines.
  ctx.save();
  ctx.strokeStyle = '#6e6a5a88';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(18, deck - 112); ctx.lineTo(half + 22, deck - 16);
  ctx.moveTo(18, deck - 112); ctx.lineTo(-half + 6, deck - 2 * TILE - 6);
  ctx.moveTo(-40, deck - 92); ctx.lineTo(-half + 20, deck - 2 * TILE - 4);
  ctx.stroke();
  ctx.restore();
  // Black flag with a skull, flapping.
  const flagTop = deck - 124;
  const wave = (i) => Math.sin(t * 6 + i * 0.9) * 2;
  shape(ctx, [[18, flagTop], [36, flagTop + wave(1)], [38, flagTop + 11 + wave(2)], [20, flagTop + 12]], '#141a1a');
  box(ctx, 25, flagTop + 3 + wave(1) * 0.5, 6, 5, '#d7d2c1');
  box(ctx, 26, flagTop + 5 + wave(1) * 0.5, 1, 1, '#141a1a');
  box(ctx, 29, flagTop + 5 + wave(1) * 0.5, 1, 1, '#141a1a');

  // Hull: a raised bow, a long belly under the water and a square stern.
  const hull = [
    [-half, deck - 2 * TILE], [-half + 4, deck - 2 * TILE], [-half + 4, deck], [half - 10, deck], [half + 14, deck - 10],
    [half + 10, deck - 4], [half, water + 2], [half - 26, bottom], [-half + 14, bottom], [-half, water - 2],
  ];
  shape(ctx, hull, WOOD);
  for (let y = deck + 4; y < bottom - 2; y += 5) box(ctx, -half + 4, y, length - 18, 1, WOOD_LIGHT);
  box(ctx, -half + 4, deck, length - 14, 2, TRIM);
  box(ctx, -half + 6, deck + 13, length - 34, 2, TRIM);
  // Moss and barnacles on the waterline.
  for (let i = 0; i < 14; i++) box(ctx, -half + 10 + i * 13, water - 3 + (i % 3), 6 + (i % 2) * 3, 2, MOSS);
  // Gun ports with cannons poking out.
  for (let i = 0; i < 5; i++) {
    const px = -half + 40 + i * 26;
    box(ctx, px, deck + 5, 7, 6, '#151b18');
    box(ctx, px + 2, deck + 7, 4, 3, '#30363a');
  }
  // Stern castle with glowing windows and a rail.
  box(ctx, -half, deck - 2 * TILE, PIRATE_TUNING.castleLength * TILE, 2 * TILE, WOOD_LIGHT);
  box(ctx, -half, deck - 2 * TILE, PIRATE_TUNING.castleLength * TILE, 2, TRIM);
  const glow = 0.65 + Math.sin(t * 2.4) * 0.25;
  ctx.save();
  ctx.globalAlpha *= glow;
  for (let i = 0; i < 3; i++) box(ctx, -half + 6 + i * 14, deck - 22, 6, 8, GLOW);
  ctx.restore();
  for (let i = 0; i < 7; i++) box(ctx, -half + 2 + i * 7, deck - 2 * TILE - 7, 2, 7, WOOD_EDGE);
  box(ctx, -half, deck - 2 * TILE - 8, PIRATE_TUNING.castleLength * TILE, 2, WOOD_EDGE);
  // Stern lantern.
  box(ctx, -half - 4, deck - 2 * TILE - 2, 4, 6, '#2b2b22');
  ctx.save();
  ctx.globalAlpha *= 0.35 * glow;
  ctx.fillStyle = GLOW;
  ctx.beginPath(); ctx.arc(-half - 2, deck - 2 * TILE + 1, 9, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  box(ctx, -half - 3, deck - 2 * TILE, 2, 3, GLOW);
  // Deck rail.
  for (let x = -half + PIRATE_TUNING.castleLength * TILE + 4; x < half - 10; x += 10) box(ctx, x, deck - 6, 2, 6, WOOD_EDGE);
  box(ctx, -half + PIRATE_TUNING.castleLength * TILE, deck - 7, length - PIRATE_TUNING.castleLength * TILE - 10, 2, WOOD_EDGE);
  // Bowsprit.
  shape(ctx, [[half + 8, deck - 10], [half + 34, deck - 22], [half + 34, deck - 20], [half + 10, deck - 7]], '#3b2f26');

  // Bow chaser cannon: recoils on each shot, its fuse sparks while the captain gives the order.
  const kick = ship.recoil > 0 ? ship.recoil * 14 : 0;
  const cx = half - 22 - kick;
  box(ctx, cx - 2, deck - 4, 10, 4, '#3b2f26');
  box(ctx, cx, deck - 9, 18, 6, '#22272b');
  box(ctx, cx + 16, deck - 10, 4, 8, '#2e353b');
  box(ctx, cx + 2, deck - 9, 12, 1, '#4b545c');
  if (ship.fuse > 0) {
    const flick = Math.floor(t * 30) % 2;
    box(ctx, cx - 2, deck - 12 - flick, 3, 3, flick ? '#ffd166' : '#ff7a2f');
    box(ctx, cx - 4 + flick * 3, deck - 15, 1, 1, '#fff0b0');
  }
  if (ship.recoil > 0.2) {
    ctx.save();
    ctx.globalAlpha *= (ship.recoil - 0.2) / 0.15;
    ctx.fillStyle = '#ffcf6b';
    ctx.beginPath(); ctx.arc(half + 4, deck - 7, 7, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  // Boarding plank and grappling lines once the ship is alongside.
  if (ship.boarding && ship.gap > 0) {
    const reach = Math.min(ship.gap + 6, 3 * TILE);
    shape(ctx, [[half - 6, deck - 1], [half + reach, deck + TILE - 3], [half + reach, deck + TILE], [half - 6, deck + 2]], '#6b5438');
    box(ctx, half - 4, deck - 1, 3, 3, '#3b2f26');
    ctx.save();
    ctx.strokeStyle = '#a89b78';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(half - 12, deck - 6);
    ctx.quadraticCurveTo(half + reach / 2, deck - 4, half + reach - 2, deck + TILE - 6);
    ctx.stroke();
    ctx.restore();
  }

  // The sea covers the part of the hull under the waterline.
  ctx.save();
  ctx.beginPath();
  ctx.rect(-half - 40, water, length + 80, 2 * TILE);
  ctx.clip();
  ctx.globalAlpha *= 0.42;
  shape(ctx, hull, '#1f5d7a');
  ctx.restore();
  for (let i = 0; i < 12; i++) {
    const fx = -half + i * 17 + ((t * 20 + i * 5) % 8);
    box(ctx, fx, water - 1 + Math.round(Math.sin(t * 3 + i) * 1), 5, 1, '#d8f1f7');
  }
  ctx.restore();

  // Bow wave while under way.
  const speed = Math.abs(ship.vx ?? 0);
  if (speed > 10 && !ship.sinking) {
    const bow = bowX(ship);
    ctx.save();
    ctx.globalAlpha *= Math.min(0.8, speed / 140);
    for (let i = 0; i < 6; i++) {
      const fx = bow + ship.facing * (4 + i * 3) + Math.sin(t * 9 + i) * 2;
      box(ctx, fx, water - 3 - (i % 3), 3, 2, '#e8f7fb');
    }
    ctx.restore();
  }
}

/** A skeleton deckhand with a bandana and cutlass; feet at the origin. */
export function drawPirateSkeleton(ctx, mob, time) {
  const moving = Math.abs(mob.dx ?? 0) > 2 && mob.grounded;
  const stride = moving ? Math.round(Math.sin(time * 13 + mob.phase) * 2) : 0;
  const winding = (mob.windup ?? 0) > 0;
  const striking = !winding && (mob.cooldown ?? 0) > 0.95;
  ctx.scale(mob.facing || 1, 1);
  const bone = '#e3cfaf';
  const shade = '#9a8e7f';
  // Legs and ragged trousers.
  box(ctx, -4 - stride, -6, 3, 6, bone);
  box(ctx, 2 + stride, -6, 3, 6, shade);
  box(ctx, -5, -10, 10, 5, '#4a3b55');
  box(ctx, -5, -6, 3, 2, '#4a3b55');
  // Ribs and sash.
  box(ctx, -4, -17, 8, 7, '#2f2a2c');
  box(ctx, -3, -16, 6, 1, bone);
  box(ctx, -3, -14, 6, 1, bone);
  box(ctx, -3, -12, 6, 1, bone);
  box(ctx, -5, -11, 10, 2, '#a3403a');
  // Skull with bandana and eye patch.
  box(ctx, -4, -24, 8, 7, bone);
  box(ctx, -4, -25, 8, 3, '#b8423a');
  box(ctx, -6, -24, 3, 2, '#b8423a');
  box(ctx, 1, -21, 2, 2, '#1b1a1d');
  box(ctx, -2, -21, 2, 1, '#1b1a1d');
  box(ctx, -3, -22, 7, 1, '#1b1a1d');
  box(ctx, 0, -18, 4, 1, shade);
  box(ctx, 2, -21, 1, 1, '#7de8c0');
  // Arm and cutlass: raised back on the wind-up, swept forward on the strike.
  if (winding) {
    box(ctx, -3, -22, 2, 6, bone);
    shape(ctx, [[-3, -23], [-8, -33], [-6, -34], [-1, -24]], '#cfd6dc');
    box(ctx, -4, -24, 3, 2, '#8a6a3a');
  } else if (striking) {
    box(ctx, 3, -15, 6, 2, bone);
    shape(ctx, [[8, -16], [19, -12], [19, -10], [8, -13]], '#dfe5ea');
    box(ctx, 7, -16, 2, 4, '#8a6a3a');
  } else {
    box(ctx, 3, -16, 2, 6, bone);
    shape(ctx, [[4, -11], [12, -18], [13, -17], [6, -9]], '#cfd6dc');
    box(ctx, 3, -12, 3, 2, '#8a6a3a');
  }
}

/** The squid-faced captain at the helm: long coat, tricorn hat, writhing face tentacles; feet at the origin. */
export function drawPirateCaptain(ctx, mob, time, reducedMotion) {
  const t = reducedMotion ? 0 : time;
  const ordering = (mob.windup ?? 0) > 0;
  ctx.scale(mob.facing || 1, 1);
  // Boots and coat.
  box(ctx, -5, -5, 4, 5, '#1d1a18');
  box(ctx, 2, -5, 4, 5, '#1d1a18');
  shape(ctx, [[-7, -20], [7, -20], [8, -4], [3, -6], [0, -4], [-3, -6], [-8, -4]], '#24344a');
  box(ctx, -1, -19, 2, 14, '#2f4560');
  box(ctx, 2, -17, 1, 1, '#d8b552');
  box(ctx, 2, -13, 1, 1, '#d8b552');
  box(ctx, 2, -9, 1, 1, '#d8b552');
  box(ctx, -7, -12, 14, 2, '#5b3a28');
  // Head: a bulbous green mantle with a curtain of tentacles for a beard.
  shape(ctx, [[-6, -21], [6, -21], [7, -26], [5, -31], [-4, -31], [-7, -26]], '#4f8f80');
  box(ctx, -4, -29, 3, 2, '#6fb3a0');
  box(ctx, 2, -27, 3, 2, '#ffe28a');
  box(ctx, 3, -27, 1, 2, '#1a1f1e');
  for (let i = 0; i < 6; i++) {
    const tx = -5 + i * 2.2;
    const curl = Math.sin(t * 3 + i * 1.3) * 2;
    shape(ctx, [[tx, -22], [tx + 2, -22], [tx + 1.5 + curl, -15 - (i % 3)], [tx + curl, -14 - (i % 3)]], i % 2 ? '#5aa08f' : '#3f7a6c');
  }
  // Tricorn hat.
  shape(ctx, [[-10, -31], [10, -31], [7, -34], [3, -38], [-3, -38], [-7, -34]], '#171a22');
  box(ctx, -9, -32, 18, 1, '#8a7a52');
  box(ctx, -1, -37, 3, 2, '#d7d2c1');
  // Arm: points the sword at the prey to order the cannon fired.
  if (ordering) {
    box(ctx, 4, -19, 7, 3, '#24344a');
    box(ctx, 10, -19, 2, 3, '#4f8f80');
    shape(ctx, [[11, -19], [24, -22], [24, -21], [11, -17]], '#dfe5ea');
    box(ctx, 7, -26, 1, 1, '#ffe28a');
  } else {
    box(ctx, 5, -19, 3, 9, '#24344a');
    box(ctx, 5, -10, 3, 2, '#4f8f80');
    shape(ctx, [[6, -9], [7, -2], [8, -2], [8, -9]], '#cfd6dc');
  }
}

export function drawCannonballs(ctx, balls, time) {
  for (const ball of balls ?? []) {
    ctx.save();
    ctx.globalAlpha *= 0.35;
    for (let i = 1; i <= 4; i++) {
      ctx.fillStyle = '#d8d2c6';
      ctx.beginPath();
      ctx.arc(ball.x - ball.vx * 0.012 * i, ball.y - ball.vy * 0.012 * i, 2 + i * 0.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    ctx.fillStyle = '#16191c';
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, 3.5, 0, Math.PI * 2);
    ctx.fill();
    box(ctx, ball.x - 2, ball.y - 2, 1, 1, '#7c858d');
  }
}

/** Fire bursts for hits on wood, rock or people; white geysers for shots that land in the sea. */
export function drawPirateBlasts(ctx, blasts, reducedMotion) {
  for (const blast of blasts ?? []) {
    const p = Math.min(1, blast.age / blast.life);
    ctx.save();
    if (blast.kind === 'fire') {
      const radius = 6 + p * PIRATE_TUNING.explosionRadius;
      ctx.globalAlpha *= 1 - p;
      ctx.fillStyle = '#4b4440';
      ctx.beginPath(); ctx.arc(blast.x, blast.y - p * 14, radius * 0.9, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ff7a2f';
      ctx.beginPath(); ctx.arc(blast.x, blast.y, radius * (1 - p * 0.3), 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffd166';
      ctx.beginPath(); ctx.arc(blast.x, blast.y, radius * 0.55 * (1 - p), 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff6d8';
      ctx.beginPath(); ctx.arc(blast.x, blast.y, Math.max(0, 5 - p * 8), 0, Math.PI * 2); ctx.fill();
      if (!reducedMotion) {
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2 + 0.3;
          const d = radius * (0.8 + p * 0.8);
          box(ctx, blast.x + Math.cos(a) * d, blast.y + Math.sin(a) * d + p * p * 20, 2, 2, i % 2 ? '#ffb347' : '#3a302a');
        }
      }
    } else {
      // Geyser: a column of white water that rises, then collapses into rings.
      const rise = Math.sin(Math.min(1, p * 1.6) * Math.PI) * 46;
      ctx.globalAlpha *= 1 - p * 0.8;
      ctx.fillStyle = '#e8f7fb';
      ctx.beginPath();
      ctx.moveTo(blast.x - 7, blast.y);
      ctx.quadraticCurveTo(blast.x - 4, blast.y - rise * 0.6, blast.x - 2, blast.y - rise);
      ctx.lineTo(blast.x + 2, blast.y - rise);
      ctx.quadraticCurveTo(blast.x + 4, blast.y - rise * 0.6, blast.x + 7, blast.y);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#9fd8ee';
      ctx.fillRect(Math.round(blast.x - 1), Math.round(blast.y - rise * 0.9), 2, Math.round(rise * 0.8));
      for (let i = 0; i < 10; i++) {
        const side = i % 2 ? 1 : -1;
        const spread = (4 + i * 2.2) * p * 3;
        const arc = blast.y - rise * 0.8 + (p * p) * 70 - (i % 3) * 4;
        box(ctx, blast.x + side * spread, Math.min(blast.y, arc), 2, 2, i % 3 ? '#e8f7fb' : '#b9e6f5');
      }
      ctx.strokeStyle = '#e8f7fb';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(blast.x, blast.y, 6 + p * 26, 1.5 + p * 2, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }
}
