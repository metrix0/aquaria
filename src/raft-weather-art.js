import { TILE, noise } from './world/generation.js';

function pixel(ctx, x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), w, h);
}

// Sparse, soft, tapered gust ribbons in world space. No arrowheads or
// repeated glyphs; wind fades continuously with the actual sailing state.
export function drawRaftWind(ctx, camera, waterY, wind, time, reducedMotion, isWater) {
  const strength = Math.abs(wind);
  if (strength < 0.005) return;
  const dir = Math.sign(wind);
  const offset = reducedMotion ? 0 : time * dir * 48;
  const spacing = 145;
  ctx.save();
  const alpha = ctx.globalAlpha;
  for (let lane = 0; lane < 3; lane++) {
    const first = Math.floor((camera.x - offset - 100) / spacing);
    const last = Math.ceil((camera.x + camera.width - offset + 100) / spacing);
    for (let i = first; i <= last; i++) {
      const seed = noise(i, lane + 210);
      if (seed < 0.22) continue;
      const x = i * spacing + noise(i, lane + 215) * 85 + offset;
      const y = waterY - 38 - lane * 35 - noise(i, lane + 220) * 25;
      if (y < camera.y - 8 || y > camera.y + camera.height + 8) continue;
      const length = 38 + noise(i, lane + 225) * 44;
      const curve = 2 + noise(i, lane + 230) * 5;
      const pulse = reducedMotion ? 1 : 0.78 + 0.22 * Math.sin(time * 0.8 + seed * 9);
      for (let d = 0; d < length; d += 2) {
        const u = d / length;
        const xx = x - dir * d;
        if (!isWater(xx)) continue;
        const yy = y + Math.sin(u * Math.PI * 1.25) * curve;
        const taper = Math.pow(Math.sin(Math.PI * u), 1.5);
        ctx.globalAlpha = alpha * strength * pulse * taper * (0.23 + seed * 0.13);
        pixel(ctx, xx, yy, 2, 1, '#e7f7f2');
        if (lane === 0 && u > 0.25 && u < 0.7) {
          ctx.globalAlpha *= 0.28;
          pixel(ctx, xx, yy + 1, 2, 1, '#bde5e2');
        }
      }
    }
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
