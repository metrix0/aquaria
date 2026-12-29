import { TILE, clamp } from './world/generation.js';
import { tileAt, waterTileAt } from './world.js';

// Use the same occluded light field as the terrain. The light gradient decides
// which edge faces a torch, even when the character carries their own white light.
export function spriteLight(world, x, y, conditions, surface, cave) {
  const tx = Math.floor(x / TILE), ty = Math.floor(y / TILE);
  const tint = cave.colorAt(tx, ty);
  const sky = world.grid ? 0 : surface.at(tx, ty);
  const wet = waterTileAt(world, tx, ty);
  const daylight = sky * (1 - (conditions.darkness || 0)) * (1 - (conditions.rain || 0) * .6);
  const sun = (.5 - (conditions.skyProgress ?? .5)) * 2;
  const light = {
    dx: sky > .5 && Math.abs(sun) > .22 ? Math.sign(sun) : 0,
    dy: -1,
    color: wet ? '#9cfff3' : daylight > .46 ? '#ffe5ac' : '#abcffa',
    alpha: .26 + daylight * .16 + (wet ? .09 : 0),
  };
  if (tint.strength > .04) {
    const horizontal = cave.colorAt(tx + 1, ty).strength - cave.colorAt(tx - 1, ty).strength;
    const vertical = cave.colorAt(tx, ty + 1).strength - cave.colorAt(tx, ty - 1).strength;
    const threshold = Math.max(.005, Math.max(Math.abs(horizontal), Math.abs(vertical)) * .45);
    light.dx = Math.abs(horizontal) > threshold ? Math.sign(horizontal) : 0;
    light.dy = Math.abs(vertical) > threshold ? Math.sign(vertical) : (light.dx ? 0 : -1);
    light.color = 'rgb(' + [tint.r, tint.g, tint.b].map(c => Math.round(62 + .75 * c)).join(',') + ')';
    light.alpha = .32 + tint.strength * .38;
  }
  return light;
}

export function contactShadow(rect, world, x, feet, width) {
  const radius = clamp(Math.round(width * .6), 4, 16);
  const left = Math.round(x) - radius, right = Math.round(x) + radius;
  const maxGap = TILE * 1.5;
  for (let col = Math.floor(left / TILE); col * TILE < right; col++) {
    let row = Math.ceil((feet - 1) / TILE);
    while (row * TILE - feet < maxGap && (!tileAt(world, col, row) || tileAt(world, col, row - 1))) row++;
    const y = row * TILE;
    const contact = clamp(1 - (y - feet) / maxGap, 0, 1) ** 2;
    if (!contact) continue;
    const a = Math.max(left, col * TILE), b = Math.min(right, (col + 1) * TILE);
    for (let px = a; px < b; px++) {
      const fade = clamp(1 - Math.abs(px + .5 - x) / radius, 0, 1) * contact;
      const alpha = Math.round(fade * 108);
      if (alpha) rect(px, y, 1, 1, '#0c1927' + alpha.toString(16).padStart(2, '0'));
      const fringe = Math.round(alpha * .4);
      if (fringe) rect(px, y + 1, 1, 1, '#0c1927' + fringe.toString(16).padStart(2, '0'));
    }
  }
}

// Reuse two small buffers. Subtract a one-pixel translated copy of the alpha
// mask to isolate the lit edge without reading pixels back from the GPU.
export function createSpriteLayer(canvas, ctx, radius) {
  const size = radius * 2;
  const art = canvas.ownerDocument.createElement('canvas');
  const mask = canvas.ownerDocument.createElement('canvas');
  art.width = art.height = mask.width = mask.height = size;
  const brush = art.getContext('2d'), edge = mask.getContext('2d');
  if (!brush?.clearRect || !edge?.clearRect) return null;

  function begin(x = 0, y = 0) {
    brush.clearRect(0, 0, size, size);
    brush.save();
    brush.translate(radius - x, radius - y);
  }
  function finish(light, x = 0, y = 0, outline = false) {
    brush.restore();
    edge.clearRect(0, 0, size, size);
    edge.drawImage(art, 0, 0);
    edge.globalCompositeOperation = 'source-in';
    if (outline) {
      edge.fillStyle = '#0a1327';
      edge.fillRect(0, 0, size, size);
      for (const dx of [-1, 1]) for (const dy of [-1, 1]) {
        ctx.drawImage(mask, x - radius + dx, y - radius + dy);
      }
    }
    edge.fillStyle = light.color;
    edge.fillRect(0, 0, size, size);
    edge.globalCompositeOperation = 'destination-out';
    edge.drawImage(art, -light.dx, -light.dy);
    edge.globalCompositeOperation = 'source-over';
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(art, x - radius, y - radius);
    ctx.globalAlpha *= light.alpha;
    ctx.drawImage(mask, x - radius, y - radius);
    ctx.restore();
  }
  return { brush, begin, finish };
}
