import { TILE, noise } from './world/generation.js';

function pixel(ctx, x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), w, h);
}

// Short-lived gusts travel across the viewport much faster than a raft.
// Each packet has independent timing, speed, height and life; it is never
// anchored to a world-space grid that the player can sail past.
export function windGusts(camera, waterY, wind, time, reducedMotion) {
  const strength = Math.abs(wind);
  if (strength < 0.005) return [];
  const dir = Math.sign(wind);
  const top = Math.max(camera.y, waterY - 180);
  const bottom = Math.min(camera.y + camera.height, waterY - 14);
  if (bottom <= top) return [];
  const span = camera.width + 84;
  const count = Math.min(36, Math.max(12, Math.ceil(camera.width / 22)));
  const gusts = [];
  for (let i = 0; i < count; i++) {
    const seed = noise(i, 301);
    const speed = 205 + seed * 180;
    const period = span / speed + 0.25 + noise(i, 302) * 1.1;
    const clock = (reducedMotion ? 0 : time) + noise(i, 303) * 7;
    const cycle = Math.floor(clock / period);
    const age = clock - cycle * period;
    const duration = span / speed;
    if (age >= duration) continue;
    const phase = age / duration;
    const variation = noise(i, cycle + 400);
    const x = camera.x - 42 + (dir > 0 ? phase : 1 - phase) * span;
    const baseY = top + noise(i, cycle + 500) * (bottom - top);
    const y = baseY + Math.sin(phase * Math.PI * 1.5 + seed * 7) * (2 + variation * 5);
    const length = 12 + variation * 27;
    const opacity = strength * Math.min(1, phase * 6, (1 - phase) * 6) * (0.42 + seed * 0.34);
    gusts.push({x, y, dir, length, opacity, seed, variation});
  }
  return gusts;
}

export function drawRaftWind(ctx, camera, waterY, wind, time, reducedMotion, isWater) {
  ctx.save();
  const alpha = ctx.globalAlpha;
  for (const gust of windGusts(camera, waterY, wind, time, reducedMotion)) {
    const { x, y, dir, length, opacity, seed, variation } = gust;
    // A luminous leading edge and a trailing, dissolving tail make the
    // direction legible even in a still frame. The longer gusts shed spray.
    for (let d = 0; d < length; d += 2) {
      const u = d / length;
      const xx = x - dir * d;
      const yy = y + Math.sin(u * Math.PI * 1.3) * (2 + variation * 3);
      if (yy >= waterY - 8 || !isWater(xx)) continue;
      ctx.globalAlpha = alpha * opacity * Math.pow(1 - u, 0.85);
      pixel(ctx, xx, yy, 2, d < 4 && seed > 0.55 ? 2 : 1, '#f3fffa');
      if (seed > 0.62 && d > 4 && d < length * 0.65) {
        ctx.globalAlpha *= 0.35;
        pixel(ctx, xx - dir * 2, yy + 3 + Math.round(variation * 2), 2, 1, '#d0ebe7');
      }
    }
    if (seed > 0.48) {
      for (let j = 0; j < 3; j++) {
        const xx = x - dir * (length + 3 + j * (4 + variation * 3));
        if (!isWater(xx)) continue;
        ctx.globalAlpha = alpha * opacity * (0.32 - j * 0.07);
        pixel(ctx, xx, y + (j % 2 ? 3 : -2), 1 + (j === 0 ? 1 : 0), 1, '#e5faf4');
      }
    }
  }
  ctx.restore();
}

// A real cloth pennant attached to the mast, visible even with a furled sail.
// The tip flies downwind, while the calm cloth hangs vertically.
export function drawWindPennant(ctx, x, y, wind, status, time, reducedMotion) {
  const strength = Math.abs(wind);
  const dir = Math.sign(wind) || 1;
  const length = 2 + strength * 15;
  const color = status === 'headwind' ? '#e28c65' : status === 'tailwind' ? '#8ddbd0' : '#e6d1a0';
  const outline = status === 'headwind' ? '#8c4e3f' : status === 'tailwind' ? '#427c78' : '#9b805c';
  ctx.save();
  pixel(ctx, x - 1, y - 7, 2, 8, '#b89b68');
  for (let d = 0; d < length; d++) {
    const u = d / length;
    const wave = reducedMotion ? 0 : Math.sin(time * 12 - u * 6) * strength * u * 2;
    const xx = x + dir * d;
    const yy = y - 7 + (1 - strength) * u * 8 + wave;
    const height = Math.max(1, Math.round(6 * (1 - u)));
    pixel(ctx, xx, yy, 1, height, outline);
    if (height > 2) pixel(ctx, xx, yy + 1, 1, height - 2, color);
  }
  ctx.restore();
}

export function drawRaftLeak(ctx, raft, column, time, reducedMotion) {
  const x = Math.round(raft.x + (column + 0.5) * TILE);
  const y = Math.round(raft.y);
  // Dark split in the log with wet edges; a small persistent fountain.
  pixel(ctx, x - 4, y + 1, 8, 4, '#332b29');
  pixel(ctx, x - 3, y + 2, 6, 5, '#173b4a');
  pixel(ctx, x - 2, y + 1, 4, 2, '#6bbccc');
  pixel(ctx, x - 1, y - 4, 3, 7, '#80d9e5');
  pixel(ctx, x, y - 5, 1, 6, '#e6fcf7');
  ctx.save();
  const alpha = ctx.globalAlpha;
  for (let i = 0; i < 8; i++) {
    const seed = noise(i, column + 83);
    const phase = reducedMotion ? seed : (time * (1.5 + seed) + seed) % 1;
    const arc = 4 * phase * (1 - phase);
    const xx = x + (seed < 0.5 ? -1 : 1) * phase * (4 + seed * 7);
    const yy = y - 2 - arc * (8 + seed * 9);
    ctx.globalAlpha = alpha * (0.95 - phase * 0.55);
    pixel(ctx, xx, yy, i % 3 === 0 ? 2 : 1, i % 3 === 0 ? 2 : 1, '#d5f7f5');
  }
  ctx.restore();
}
