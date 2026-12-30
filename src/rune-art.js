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
const sealColor = '#33f5ea';
const hotCore = '#f3ffec';
const unit = t => Math.max(0, Math.min(1, t));
const crystalY = rune => 21 - rune.height;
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

// A broken brass tide dial behind the crystal. The gaps between the arcs
// leave the crown open, and the stone's mark sets the engraved graduations.
function drawDial(ctx, mark, active) {
  ctx.save();
  for (let i = 0; i < 32; i++) {
    ctx.rotate(Math.PI / 16);
    if (i === 31 || (i > 10 && i < 20)) continue;
    const long = (i + 1) % 4 === 0;
    ctx.fillStyle = long ? '#ffcd76' : '#b77941';
    ctx.fillRect(-.6, -19, 1.2, long ? 4 : 2);
    if (active && (i + mark) % 3 === 0) {
      ctx.fillStyle = '#8cffff';
      ctx.fillRect(-.6, -15, 1.2, 1.5);
    }
  }
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(0, 0, 17, -Math.PI / 2 + side * .2, -Math.PI / 2 + side * 1.82, side < 0);
    ctx.strokeStyle = '#d19251';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  ctx.restore();
}

// Each half is a carved basalt fin with a bronze collar and a lit inner edge.
function drawFin(ctx, center, active) {
  const rim = active ? '#54e4f2' : '#507181';
  const tip = center - 9;
  facet(ctx, '#091423', [[6,-13],[8,-23],[15,center+3],[19,tip],[22,center+1],
    [20,-23],[17,-17],[20,-10],[12,-5]]);
  facet(ctx, '#30506a', [[9,-15],[10,-22],[16,center+3],[19,tip+4],[19,center+8],[14,-17]]);
  facet(ctx, '#142940', [[16,center+7],[20,tip+6],[21,center+2],[18,-22],[14,-16]]);
  facet(ctx, '#548aa0', [[8,-16],[10,-22],[16,center+3],[13,center+12]]);
  line(ctx, rim, 1, [[8,-17],[10,-23],[15,center+4],[19,tip+1]]);
  facet(ctx, '#a56734', [[11,-21],[18,-26],[20,-25],[18,-21],[12,-17]]);
  line(ctx, '#ffd487', 1.3, [[11,-21],[18,-26],[20,-25]]);
  line(ctx, '#112339', 1, [[14,-21],[18,-23]]);
  facet(ctx, '#588099', [[15,-15],[18,-19],[19,-12],[15,-10]]);
  ctx.fillStyle = rim;
  ctx.fillRect(17, center + 5, 1, 4);
}

function drawCrystal(ctx, active, tint) {
  facet(ctx, '#081729', [[0,-20],[9,-4],[7,5],[0,17],[-7,5],[-9,-4]]);
  facet(ctx, active ? '#0862ac' : '#274258', [[0,-18],[8,-3],[6,5],[0,15],[-7,3],[-8,-4]]);
  facet(ctx, active ? '#1698c6' : '#436073', [[0,-18],[0,-6],[-5,2],[-8,-4]]);
  facet(ctx, active ? '#103783' : '#162939', [[0,-6],[8,-3],[6,5],[0,15],[3,3]]);
  facet(ctx, active ? '#60fff2' : '#557481', [[0,-18],[8,-3],[3,-7],[0,-4]]);
  facet(ctx, active ? '#9ffff4' : '#466174', [[-8,-4],[-5,0],[0,15],[-7,3]]);
  if (!active) {
    line(ctx, '#0b1b2b', 1.6, [[-6,-6],[1,-2],[-2,2],[4,7]]);
    return;
  }
  facet(ctx, tint, [[0,-13],[4,-2],[0,10],[-4,0]]);
  facet(ctx, hotCore, [[0,-10],[2,-2],[-1,7],[-2,-1]]);
  line(ctx, '#ecffff', 1, [[-7,-5],[0,-18],[2,-14]]);
  line(ctx, tint, 1, [[7,0],[5,5],[0,14]]);
}

export function drawRune(ctx, rune, time = 0) {
  const center = crystalY(rune);
  const age = awakeningAge(rune);
  const active = !rune.receipt || age < RUNE_BREAK_SECONDS;
  const tint = rune.receipt ? POWERS[rune.receipt.power].color : sealColor;
  const phase = time * 1.85 + rune.mark;
  ctx.save();
  ctx.translate(rune.x, rune.y);
  const edge = RUNE_HALF_WIDTH;
  facet(ctx, '#101c31', [[-edge,0],[-edge,-5],[-17,-10],[-14,-16],[-9,-20],
    [0,-17],[9,-20],[14,-16],[17,-10],[edge,-5],[edge,0]]);
  ctx.save();
  ctx.translate(0, center);
  drawDial(ctx, rune.mark, active);
  if (active) {
    halo(ctx, 0, 0, 24, '#00d6ff', .35);
    ctx.globalAlpha = 1;
    ctx.fillStyle = tint;
    ctx.fillRect(-.5, 7, 1, -center - 22);
  }
  ctx.translate(0, active ? Math.sin(phase) : 2);
  drawCrystal(ctx, active, tint);
  ctx.restore();

  for (const side of [-1, 1]) {
    ctx.save();
    ctx.scale(side, 1);
    drawFin(ctx, center, active);
    ctx.restore();
  }

  // The three inlays correspond to the actual choices on this stone.
  facet(ctx, '#455772', [[-20,-5],[-15,-14],[-9,-16],[9,-16],[15,-14],[20,-5]]);
  facet(ctx, '#0a1729', [[-17,-5],[-13,-14],[13,-14],[17,-5]]);
  line(ctx, '#d3934d', 1, [[-18,-6],[-14,-14],[0,-16],[14,-14],[18,-6]]);
  ctx.fillStyle = '#6b8293';
  ctx.fillRect(-edge, -4, edge * 2, 1);
  ctx.fillStyle = '#a77241';
  ctx.fillRect(-16, -5, 32, 1);
  for (const [i, power] of rune.offers.entries()) {
    const color = active ? POWERS[power].color : rune.receipt.power === power ? '#dca859' : '#455465';
    drawGlyph(ctx, power, -12 + i * 9, -13, 1, color);
  }

  if (active && time) {
    for (let i = 0; i < 8; i++) {
      const rise = (time * .32 + i * .375) % 1;
      const side = i % 2 ? 1 : -1;
      const x = side * Math.round(22 - 12 * rise + Math.sin(phase + i) * 3);
      const y = Math.round(-12 - rise * (rune.height - 11));
      ctx.globalAlpha = Math.sin(Math.PI * rise);
      ctx.fillStyle = i % 3 ? tint : '#ffda86';
      ctx.fillRect(x, y, 1, i % 2 ? 3 : 2);
    }
  }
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
  const fall = impactAge / (transferStart - RUNE_BREAK_SECONDS);
  if (fall >= 1) return;
  // The chosen power hangs in the broken crystal until the second strike.
  const reach = 6 + 19 * Math.sin(Math.PI * fall);
  const flick = 3 * Math.sin(impactAge * 41);
  ctx.globalAlpha = .8;
  for (const side of [-1, 1]) {
    line(ctx, color, 1, [[0, center], [side * reach * .48, center + flick],
      [side * reach * .36, center - 5], [side * reach, center - 8 + flick]]);
  }
  halo(ctx, 0, center, 17, color, .5);
  ctx.globalAlpha = 1;
  facet(ctx, hotCore, [[-2, center], [0, center - 8], [2, center], [0, center + 6]]);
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
    const [tipX, tipY] = strike[2];
    halo(ctx, tipX, tipY, 15, color, .55);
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
  const center = crystalY(rune);
  ctx.save();
  ctx.translate(rune.x, rune.y);
  if (!power) {
    ctx.globalCompositeOperation = 'lighter';
    halo(ctx, 0, center, 35, '#168dff', .12);
    halo(ctx, 0, center, 11, sealColor, .31);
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
