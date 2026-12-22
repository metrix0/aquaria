import { MATERIAL, ORE_MATERIALS } from './content.js';
import { inWater } from './world.js';

// Keep room for overlapping low-oxygen warnings even during a boss defeat.
const MAX_BITS = 168;
const WARNING_RESERVE = 24;

export function emitBurst(bits, { x, y, count, spread, material, color, contact, mining }, wet, reduced) {
  const total = Math.min(MAX_BITS - bits.length, reduced ? Math.min(2, count)
    : contact ? Math.ceil(count / 2) : count);
  if (!(total > 0)) return;
  const start = Math.random() * Math.PI * 2;
  for (let i = 0; i < total; i++) {
    // Distribute fragments around the source, or in a fan along the strike.
    const t = (i + .15 + Math.random() * .7) / total;
    const angle = contact ? contact.angle + (t - .5) * 2.8
      : mining ? Math.PI * (1 + t) : start + t * Math.PI * 2;
    const speed = spread * (.38 + Math.random() * .53);
    const motion = reduced ? .22 : 1;
    const life = reduced ? .22 : .34 + Math.random() * .37;
    bits.push({
      x, y, dx: Math.cos(angle) * speed * motion,
      dy: (Math.sin(angle) * speed - (mining ? 9 : spread * .12)) * motion,
      life, duration: life, wet, material, color, index: i,
      kind: mining || (material && !color && !contact) ? 'chip' : 'spark',
    });
  }
}

export function emitStride(bits, player, surface, impact = 0) {
  const { x, y, height, dx, dy } = player;
  const swim = surface === 'swim';
  const loose = surface === 'soil' || surface === 'sand';
  if (!swim && !loose && impact < 135) return;
  const count = swim ? 4 : impact >= 260 ? 10 : impact ? 6 : 3;
  for (let i = 0; i < count && bits.length < MAX_BITS; i++) {
    const side = impact ? (i % 2 ? 1 : -1) : -Math.sign(dx);
    const life = swim ? .52 + i * .09 : .3 + (i % 3) * .055;
    if (swim) {
      bits.push({
        kind: 'foam', x: x + side * (3 + i) + (i % 2 ? 2 : -2),
        y: y + height * .65 - dy * .055 + i * 2, dx: -dx * .19 + i * 4 - 6, dy: -10 - i * 3,
        life, duration: life, index: i,
      });
    } else {
      bits.push({
        kind: 'dust', x: x + side * 6, y: y + height - 2,
        dx: side * (18 + i * 5), dy: -13 - (i * 7 % 13) - Math.min(impact / 16, 17),
        life, duration: life, index: i, material: MATERIAL[surface],
      });
    }
  }
}

export function emitBreath(bits, player, count) {
  for (let i = 0; i < count && bits.length < MAX_BITS + WARNING_RESERVE; i++) {
    bits.push({
      x: player.x + player.facing * (4 + i), y: player.y + 7 + i, startY: player.y + 7 + i,
      dx: player.facing * (5 + i * 5), dy: -20 - i * 7,
      life: .55 + i * .12, bubbleRadius: i % 2 ? 3 : 2,
    });
  }
}

export function updateParticles(bits, world, dt) {
  let alive = 0;
  for (const bit of bits) {
    bit.life -= dt;
    if (bit.life <= 0) continue;
    bit.x += bit.dx * dt;
    bit.y += bit.dy * dt;
    if (bit.bubbleRadius || bit.kind === 'foam') {
      if (bit.kind === 'foam') bit.x += Math.sin(bit.life * 12 + bit.index) * 12 * dt;
      if (!inWater(world, bit.x, bit.y)) continue;
    } else {
      const drag = Math.exp(-(bit.wet ? 3.8 : bit.kind === 'dust' ? 3 : 1.65) * dt);
      const gravity = bit.wet ? (bit.kind === 'chip' ? 38 : -34) : bit.kind === 'spark' ? 62 : 118;
      bit.dx *= drag;
      bit.dy = bit.dy * drag + gravity * dt;
    }
    bits[alive++] = bit;
  }
  bits.length = alive;
}

export function drawParticles(ctx, rect, bits, palettes, wood, simple) {
  const alpha = ctx.globalAlpha;
  for (const bit of bits) {
    if (bit.bubbleRadius) continue;
    const { x, y, dx, dy, kind, material, index } = bit;
    const palette = palettes[material] ?? wood;
    const color = bit.color ?? palette[1];
    const remaining = bit.life / bit.duration;
    ctx.globalAlpha = alpha * Math.min(1, remaining * 2.3);
    if (simple || remaining < .2) {
      const size = remaining < .2 ? 1 : 2;
      rect(x, y, size, size, kind === 'foam' ? '#b3f6f2' : color);
    } else if (kind === 'foam') {
      ctx.globalAlpha *= .75;
      if (index % 2) {
        rect(x - 1, y, 1, 2, '#a5e5ee');
        rect(x + 1, y, 1, 2, '#68b6d0');
        rect(x, y + 2, 1, 1, '#68b6d0');
      }
      rect(x, y, 1, 1, '#e0ffff');
    } else if (kind === 'spark') {
      const size = index % 3 && remaining > .45 ? 2 : 1;
      const speed = Math.max(Math.abs(dx), Math.abs(dy));
      const tail = Math.min(5, Math.floor(speed / 10));
      for (let j = tail; j > 0; j--) {
        ctx.globalAlpha = alpha * remaining * (.65 - j * .12);
        rect(x - dx * j / speed, y - dy * j / speed, size, size, color);
      }
      ctx.globalAlpha = alpha * Math.min(1, remaining * 2.3);
      if (index % 5 === 0 && remaining > .42) {
        rect(x - 2, y, 5, 1, color);
        rect(x, y - 2, 1, 5, color);
        rect(x, y, 1, 1, '#fffde5');
      } else rect(x, y, size, size, color);
    } else if (kind === 'dust' || material === MATERIAL.sand || material === MATERIAL.soil) {
      if (kind === 'dust') {
        ctx.globalAlpha *= Math.min(.9, remaining * 1.4);
        if (index % 3 === 2) rect(x, y + 1, 2, 2, palette[2]);
      }
      rect(x, y, 1 + index % 3, 1 + (index % 3 === 2 ? 1 : 0), bit.color ?? palette[index % 4]);
    } else if (palette === wood || bit.color) {
      const upright = (index + Math.floor(remaining * 4)) % 2;
      rect(x, y, upright ? 1 : 3, upright ? 3 : 1, color);
      rect(x + Math.sign(dx), y + 1, upright ? 1 : 2, upright ? 2 : 1, bit.color ?? palette[2]);
    } else {
      const ore = ORE_MATERIALS.has(material);
      rect(x, y, 2, 2, palette[index % 3]);
      rect(x, y, ore ? 3 : 1, 1, palette[3]);
      if (ore && index % 3 === 0 && remaining > .5) {
        rect(x + 1, y - 1, 1, 3, palette[3]);
        rect(x + 1, y, 1, 1, '#fffde5');
      }
    }
  }
  ctx.globalAlpha = alpha;
}
