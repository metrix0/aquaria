const sprite = typeof Image === 'function' ? new Image() : null;
if (sprite) sprite.src = new URL('./kraken.webp', import.meta.url).href;

// The open beak stays over the bite point as the mantle and arms flex with the current.
export function drawKrakenBody(ctx, mouth, time, { enraged = false, collapse = 0 } = {}) {
  if (!sprite?.naturalWidth) return false;
  const width = 928;
  const height = width * sprite.naturalHeight / sprite.naturalWidth;
  const pace = enraged ? 2.4 : 1.25;
  ctx.save();
  ctx.translate(mouth.x, mouth.y);
  ctx.scale(1 - collapse * .85, 1 - collapse * .85);
  ctx.imageSmoothingEnabled = false;
  const stripHeight = 4;
  for (let y = 0; y < sprite.naturalHeight; y += stripHeight) {
    const fraction = y / sprite.naturalHeight - .54;
    const drift = Math.sin(time * pace - fraction * 8) * fraction ** 2 * 96;
    const rows = Math.min(stripHeight, sprite.naturalHeight - y);
    const top = Math.round(fraction * height);
    const bottom = Math.round((fraction + rows / sprite.naturalHeight) * height);
    ctx.drawImage(sprite, 0, y, sprite.naturalWidth, rows,
      Math.round(-width * .206 + drift), top, width, bottom - top);
  }
  ctx.restore();
  return true;
}
