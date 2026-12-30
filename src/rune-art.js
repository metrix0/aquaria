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
const sealColor = '#a0f2dc';
const hotCore = '#f3ffec';
const unit = t => Math.max(0, Math.min(1, t));
const engravingY = rune => 25 - rune.height;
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

// Chisel the crest into the same face as the three smaller inscriptions.
// The dark cut and the light lip stay visible once the stone has been used.
const tideMark = [
  '          #          ',
  '         ###         ',
  '        #####        ',
  '       ## # ##       ',
  '  #       #       #  ',
  '  ##      #      ##  ',
  '  ###     #     ###  ',
  '  #       #       #  ',
  '  #       #       #  ',
  '  ###     #     ###  ',
  '    ###   #   ###    ',
  '      #########      ',
  '         ###         ',
  '          #          ',
  '          #          ',
  '    ###   #   ###    ',
  '  ##   ## # ##   ##  ',
  ' #       ###       # ',
  '          #          ',
  '          #          ',
].flatMap((row, y) => Array.from(row.matchAll(/#+/g), match =>
  ({ x: match.index - 11, y: y - 10, width: match[0].length })));

function inscription(ctx, center, color) {
  // Each row is cut a pixel deeper along its top edge.
  for (const [dy, ink] of [[1, '#84938a'], [-1, '#16272c'], [0, color]]) {
    ctx.fillStyle = ink;
    for (const { x, y, width } of tideMark) ctx.fillRect(x, center + y + dy, width, 1);
  }
}

export function drawRune(ctx, rune, time = 0) {
  const top = -rune.height;
  const center = engravingY(rune);
  const active = !rune.receipt || awakeningAge(rune) < RUNE_BREAK_SECONDS;
  const tint = rune.receipt ? POWERS[rune.receipt.power].color : sealColor;
  const edge = RUNE_HALF_WIDTH;
  ctx.save();
  ctx.translate(rune.x, rune.y);

  // One rough slab, with a broken shoulder and a darker right-hand face.
  facet(ctx, '#14232c', [[-edge,0],[-20,-13],[-18,-18],[-19,top+19],[-17,top+12],
    [-12,top+6],[-3,top+3],[0,top],[10,top],[16,top+6],[16,top+13],
    [19,top+17],[18,-24],[16,-21],[19,-17],[edge,0]]);
  facet(ctx, '#35454d', [[8,top+2],[15,top+6],[15,top+14],[18,top+18],
    [17,-25],[14,-21],[18,-16],[20,-3],[8,-3],[11,-25]]);
  facet(ctx, '#63726f', [[-18,-6],[-16,-18],[-17,top+16],[-10,top+7],
    [6,top+2],[12,top+8],[11,top+18],[13,top+20],[12,-23],[10,-21],[13,-18],[14,-5]]);
  facet(ctx, '#4d5e60', [[-17,-8],[-14,-25],[-6,-23],[2,-26],[12,-31],
    [12,-23],[10,-21],[14,-17],[15,-5],[-18,-3]]);
  facet(ctx, '#84918a', [[-17,top+17],[-10,top+7],[-2,top+4],[1,top+1],
    [9,top+1],[12,top+6],[6,top+5],[-8,top+10],[-14,top+18],[-16,-22]]);
  line(ctx, '#a8aca0', 1, [[-16,top+14],[-11,top+8],[-4,top+6]]);
  line(ctx, '#2c3d41', 1.5, [[7,top+2],[3,top+9],[4,top+12],[3,top+14]]);
  line(ctx, '#24323c', 1, [[15,top+14],[13,top+16],[16,top+20],[15,top+23]]);
  line(ctx, '#273a40', 1.5, [[17,-24],[9,-22],[6,-19],[0,-18]]);
  line(ctx, '#84908a', 1, [[11,-21],[7,-18],[3,-18]]);
  line(ctx, '#243639', 1, [[-17,-20],[-12,-22],[-10,-25],[-7,-25]]);

  // Weathering follows the slab, including in the player's moving light.
  for (let i = 0; i < 32; i++) {
    const x = (i * 17 + rune.mark * 3) % 29 - 15;
    const y = top + 10 + (i * i * 7 + i * 3 + rune.mark) % (rune.height - 18);
    ctx.fillStyle = i % 3 ? '#22363b55' : '#c5ccaf60';
    ctx.fillRect(x, y, 1 + i % 3, 1);
  }
  ctx.fillStyle = '#394f3a';
  ctx.fillRect(-14, top + 7, 9, 3);
  ctx.fillRect(-10, top + 5, 8, 3);
  ctx.fillRect(-14, top + 9, 3, 6);
  ctx.fillRect(-9, top + 8, 2, 4);
  ctx.fillStyle = '#879354';
  ctx.fillRect(-13, top + 7, 6, 2);
  ctx.fillRect(-10, top + 5, 6, 2);
  ctx.fillRect(-6, top + 4, 4, 1);
  ctx.fillRect(-13, top + 9, 1, 4);

  if (active) {
    halo(ctx, -1, center, 16, tint, .11 + .04 * Math.sin(time * 2 + rune.mark));
    ctx.globalAlpha = 1;
  }
  inscription(ctx, center, active ? tint : '#2a3839');
  for (const [i, power] of rune.offers.entries()) {
    const x = -12 + i * 9;
    drawGlyph(ctx, power, x, -15, 1, '#223134');
    const ink = active ? POWERS[power].color : rune.receipt.power === power ? '#b9ae8d' : '#374446';
    drawGlyph(ctx, power, x, -14, 1, ink);
  }

  // Small rocks and moss anchor the broad foot directly to the cave floor.
  facet(ctx, '#293a40', [[-edge,0],[-edge,-5],[-18,-10],[-14,-9],[-11,-5],
    [-4,-4],[4,-6],[14,-5],[17,-10],[21,-7],[edge,0]]);
  facet(ctx, '#586767', [[-21,-4],[-18,-9],[-15,-8],[-13,-5],[-18,-3]]);
  facet(ctx, '#47585a', [[11,-3],[17,-9],[20,-6],[19,-3]]);
  ctx.fillStyle = '#74854e';
  ctx.fillRect(-20, -7, 5, 2);
  ctx.fillRect(-15, -6, 3, 2);
  ctx.fillRect(12, -5, 5, 1);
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
  // Charge the carving until the second strike.
  const reach = 6 + 19 * Math.sin(Math.PI * fall);
  const flick = 3 * Math.sin(impactAge * 41);
  ctx.globalAlpha = .8;
  for (const side of [-1, 1]) {
    line(ctx, color, 1, [[0, center], [side * reach * .48, center + flick],
      [side * reach * .36, center - 5], [side * reach, center - 8 + flick]]);
  }
  halo(ctx, 0, center, 17, color, .5);
  ctx.globalAlpha = 1;
  line(ctx, hotCore, 1.5, [[-1, center - 7], [-1, center + 8]]);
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
  const center = engravingY(rune);
  ctx.save();
  ctx.translate(rune.x, rune.y);
  if (!power) {
    ctx.globalCompositeOperation = 'lighter';
    halo(ctx, -1, center, 15, sealColor, .09);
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
