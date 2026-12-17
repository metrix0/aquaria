import { TILE, noise } from './world/generation.js';

function pixel(ctx, x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), w, h);
}

// Wind streaks sweep through the air above open ocean, never through the deck
// or underwater. Their tapered arrow-like heads also read in reduced motion.
export function drawRaftWind(ctx, camera, waterY, wind, time, reducedMotion, isWater) {
  const strength = Math.abs(wind);
  if (strength < 0.035) return;
  const dir = Math.sign(wind);
  const top = Math.max(camera.y, waterY - 145);
  const bottom = Math.min(camera.y + camera.height, waterY - 16);
  if (bottom <= top) return;
  const span = camera.width + 100;
  const count = Math.min(28, Math.max(5, Math.ceil(camera.width / 25)));
  ctx.save();
  const alpha = ctx.globalAlpha;
  for (let i = 0; i < count; i++) {
    const seed = noise(i, 170);
    const phase = reducedMotion ? seed : ((time * (0.22 + strength * 0.18) + seed) % 1 + 1) % 1;
    const x = camera.x - 50 + (dir > 0 ? phase : 1 - phase) * span;
    const y = waterY - 20 - noise(i, 171) * 120;
    if (y < top || y > bottom || !isWater(x)) continue;
    const length = Math.round(12 + noise(i, 172) * 20 + strength * 12);
    const envelope = reducedMotion ? 0.8 : Math.min(1, phase * 8, (1 - phase) * 8);
    ctx.globalAlpha = alpha * strength * envelope * (0.23 + seed * 0.23);
    for (let d = 0; d < length; d += 3) {
      const xx = x - dir * d;
      if (!isWater(xx)) continue;
      const dy = Math.round(Math.sin(d / length * Math.PI) * 2);
      pixel(ctx, xx, y + dy, 3, 1, d < length * 0.55 ? '#e8f8f4' : '#a7d9df');
    }
    // Distinct moving tip and a small curled tail.
    pixel(ctx, x, y - 1, 2, 1, '#f0fffb');
    pixel(ctx, x - dir * 3, y - 2, 2, 1, '#e8f8f4');
    pixel(ctx, x - dir * 3, y + 1, 2, 1, '#e8f8f4');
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
