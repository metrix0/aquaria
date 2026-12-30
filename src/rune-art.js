import { POWERS, RUNE_HALF_WIDTH } from './gameplay/runes.js';

export function drawGlyph(ctx, power, x, y, scale = 1, color = POWERS[power].color) {
  ctx.fillStyle = color;
  POWERS[power].glyph.forEach((row, j) => {
    for (let i = 0; i < row.length; i++) if (row[i] === '1') ctx.fillRect(Math.round(x+i*scale),Math.round(y+j*scale),scale,scale);
  });
}

export const RUNE_BREAK_SECONDS = .37;
const transferStart = 1.11;
const transferImpact = 1.28;
const awakeningEnd = 1.94;
const sealColor = '#b2ded8';
const hotCore = '#f3ffec';
const unit = t => Math.max(0, Math.min(1, t));
const sealY = rune => -Math.round(rune.height * .62);
const awakeningAge = rune => rune.flash ? Math.max(0, (performance.now() - rune.flash.at) / 1000) : Infinity;

function path(ctx, points) {
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  for (let i = 1; i < points.length; i++) ctx.lineTo(...points[i]);
}

function facet(ctx, color, points) {
  path(ctx, points);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

function line(ctx, color, width, points) {
  path(ctx, points);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}

// The engraved seal shares the stone's transform and terrain lighting.
function seal(ctx, y, mark, color) {
  const leftNotch = mark & 1 ? y - 8 : y + 1;
  const rightNotch = mark & 2 ? y + 2 : y - 7;
  const main = [[-8, y - 4], [-3, y - 10], [5, y - 10], [8, y - 4],
    [4, y + 2], [1, y + 8], [-2, y + 2], [-8, y - 4]];
  line(ctx, '#091822', 4, main);
  line(ctx, color, 1.5, main);
  line(ctx, color, 1, [[-11, leftNotch - 3], [-11, leftNotch], [-8, leftNotch + 2]]);
  line(ctx, color, 1, [[11, rightNotch - 3], [11, rightNotch], [8, rightNotch + 2]]);
  line(ctx, color, 2, [[mark & 4 ? -2 : 3, y - 5], [1, y], [1, y + 3]]);
}

export function drawRune(ctx, rune) {
  const { x, y, height: h, mark, receipt } = rune;
  const plinth = RUNE_HALF_WIDTH;
  const crown = -h;
  const center = sealY(rune);
  const age = awakeningAge(rune);
  const inscription = !receipt ? sealColor :
    age < RUNE_BREAK_SECONDS ? POWERS[receipt.power].color : '#687977';
  ctx.save();
  ctx.translate(x, y);

  facet(ctx, '#13212d', [[-plinth, 0], [-20, -6], [-15, -10], [-14, crown + 14],
    [-7, crown + 2], [5, crown], [13, crown + 7], [17, crown + 17], [17, -11], [20, -7], [plinth, 0]]);
  facet(ctx, '#354e57', [[-15, -8], [-13, crown + 15], [-6, crown + 4], [5, crown + 2],
    [11, crown + 9], [12, -10], [6, -6], [-9, -6]]);
  facet(ctx, '#212f40', [[5, crown + 2], [13, crown + 7], [16, crown + 17], [16, -10],
    [12, -7], [9, crown + 16]]);
  facet(ctx, '#728886', [[-13, crown + 15], [-7, crown + 2], [5, crown], [9, crown + 4],
    [-5, crown + 5], [-11, crown + 16], [-13, -11], [-15, -8]]);
  facet(ctx, '#4b6265', [[-20, -5], [-15, -10], [-9, -8], [12, -8], [17, -11],
    [20, -7], [16, -4], [-16, -3]]);
  facet(ctx, '#263846', [[-plinth, 0], [-20, -5], [-16, -3], [16, -4], [20, -7], [plinth, 0]]);
  line(ctx, '#84928a', 1, [[-18, -5], [-12, -6], [-4, -5], [4, -5]]);
  line(ctx, '#223843', 1.5, [[-12, crown + 16], [-7, crown + 15], [-5, crown + 10], [0, crown + 9]]);
  line(ctx, '#1a2d39', 1.5, [[12, center + 5], [7, center + 10], [9, center + 15], [5, -11]]);
  line(ctx, '#526e73', 1, [[-11, center + 12], [-7, center + 15], [-8, -12], [-4, -10]]);
  ctx.fillStyle = '#82918a';
  ctx.fillRect(-9, crown + 12, 2, 3);
  ctx.fillRect(4, -13, 2, 2);
  ctx.fillRect(-11, -8, 3, 1);
  seal(ctx, center, mark, inscription);
  ctx.restore();
}

function halo(ctx, x, y, radius, color, alpha) {
  if (alpha <= 0) return;
  const glow = ctx.createRadialGradient(x, y, 0, x, y, radius);
  glow.addColorStop(0, color);
  glow.addColorStop(1, color + '00');
  ctx.globalAlpha = alpha;
  ctx.fillStyle = glow;
  ctx.fillRect(x - radius, y - radius, 2 * radius, 2 * radius);
}

function splitImpact(ctx, x, y, reach, width, alpha, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-.21);
  ctx.globalAlpha = alpha;
  facet(ctx, color, [[-reach, 0], [-12, -width], [0, -width * 1.5],
    [10, -width * .6], [reach, 0], [12, width], [0, width * .85], [-10, width * .5]]);
  facet(ctx, hotCore, [[-reach * .78, 0], [0, -width * .55], [reach * .84, 0], [0, width * .45]]);
  ctx.restore();
}

function drawFracture(ctx, rune, center, color, age) {
  const impactAge = age - RUNE_BREAK_SECONDS;
  if (impactAge < 0) {
    const charge = age / RUNE_BREAK_SECONDS;
    ctx.globalAlpha = .2 + charge * .75;
    for (const side of [-1, 1]) {
      const tip = side * (9 + 43 * (1 - charge) ** 2);
      facet(ctx, color, [[tip, center], [tip + side * 19, center - side * 9],
        [tip + side * 8, center - side * 2], [tip + side * 23, center - side * 3]]);
    }
    return;
  }

  const shock = impactAge / .24;
  if (shock < 1) {
    splitImpact(ctx, 0, center, 27 + 64 * (1 - (1 - shock) ** 3),
      1 + 4 * (1 - shock), (1 - shock) ** 1.5, color);
    ctx.globalAlpha = (1 - shock) ** 2;
    facet(ctx, hotCore, [[-3, center + 13], [-1, center - 10], [6, center - 38], [3, center + 3]]);
  }
  const fall = impactAge / .74;
  if (fall >= 1) return;
  ctx.globalAlpha = (1 - fall) ** 1.3;
  for (let i = 0; i < 16; i++) {
    const side = i % 2 ? -1 : 1;
    const speed = 21 + (i * 17 + rune.mark * 7) % 58;
    const dx = side * (5 + speed * (1 - (1 - fall) ** 2));
    const dy = center + ((i * 11) % 19 - 10) - (22 + i * 2) * fall + 68 * fall ** 2;
    if (dy >= 0) continue;
    facet(ctx, i % 4 === 0 ? hotCore : i % 3 === 0 ? color : '#768e91',
      [[dx - side * 5, dy + 2], [dx, dy - 1], [dx + side * (i % 4 + 3), dy - 2], [dx, dy + 2]]);
  }
}

function drawTransfer(ctx, rune, center, color, age, recipient) {
  if (age < transferStart) return;
  // Use the claim position if the diver leaves the area before the transfer lands.
  const nearby = recipient && Math.hypot(recipient.x - rune.x, recipient.y - rune.y) < 112;
  const x = (nearby ? recipient.x : rune.flash.x) - rune.x;
  const y = (nearby ? recipient.y + recipient.height / 2 : rune.flash.y) - rune.y;
  const direction = x < 0 ? -1 : 1;
  if (age < transferImpact) {
    const progress = unit((age - transferStart) / (transferImpact - transferStart));
    const bend = direction * (rune.mark & 1 ? 9 : 15);
    const point = t => [x * t + Math.sin(Math.PI * t) * bend,
      center + (y - center) * t - Math.sin(Math.PI * t) * 18];
    const strike = [point(unit(progress - .62)), point(unit(progress - .28)), point(progress)];
    ctx.globalAlpha = .72;
    line(ctx, color, 5 - 2 * progress, strike);
    ctx.globalAlpha = 1;
    line(ctx, hotCore, 1.25, strike);
    return;
  }
  const t = unit((age - transferImpact) / (awakeningEnd - transferImpact));
  splitImpact(ctx, x, y, 13 + 43 * (1 - (1 - t) ** 3), 1 + 2 * (1 - t), (1 - t) ** 3, color);
  ctx.globalAlpha = (1 - t) ** 2;
  for (const side of [-1, 1]) {
    const offset = side * (5 + 23 * t);
    line(ctx, color, 1.25, [[x + offset - side * 6, y - 13 - 9 * t], [x + offset, y - 6],
      [x + offset + side * 3, y + 5], [x + offset - side * 4, y + 10 + 9 * t]]);
  }
}

export function drawRuneLight(ctx, rune, quiet, recipient) {
  const age = awakeningAge(rune);
  const power = POWERS[rune.receipt?.power];
  if (rune.receipt && age >= awakeningEnd) return;
  const center = sealY(rune);
  ctx.save();
  ctx.translate(rune.x, rune.y);
  if (!power) {
    halo(ctx, 0, center, 24, sealColor, .22);
  } else if (quiet) {
    halo(ctx, 0, center, 24, power.color, .3 * (1 - age / awakeningEnd));
  } else {
    const pulse = age < RUNE_BREAK_SECONDS ? .28 + age / RUNE_BREAK_SECONDS * .3 :
      .65 * (1 - unit((age - RUNE_BREAK_SECONDS) / .55)) ** 2;
    halo(ctx, 0, center, 30, power.color, pulse);
    drawFracture(ctx, rune, center, power.color, age);
    drawTransfer(ctx, rune, center, power.color, age, recipient);
  }
  ctx.restore();
}
