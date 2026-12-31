import { MATERIAL } from '../content.js';
import { tileAt, worldTopRow } from '../world.js';
import { COLS, ROWS, TILE } from './generation.js';
import { CORAL_OPEN_ID } from './ocean-layout.js';

// Only opaque, static terrain goes into this layer. Ore visibility, fires,
// animated walls and special architecture are still drawn by the live pass.
export function staticTerrain(material) {
  return material === MATERIAL.stone || material === MATERIAL.deepstone ||
    material === MATERIAL.sand || material === MATERIAL.soil || material === MATERIAL.reef;
}

export function createTerrainCache(canvas, paint, paintWall) {
  const layer = canvas.ownerDocument.createElement('canvas');
  const brush = layer.getContext('2d');
  if (!brush?.clearRect) return null;
  let previous, revision, coralOpen, left, top, right, bottom;
  const fill = (x, y, w, h, color) => {
    brush.fillStyle = color;
    brush.fillRect(Math.round(x), Math.round(y), w, h);
  };
  const painter = { target: brush, rect: fill };
  // Index by world coordinates modulo the layer dimensions. Overlapping
  // tiles retain their slots through a pan, just like the copied pixels.
  let walls, columns, rows;
  const slot = (x, y) => (y % rows) * columns + x % columns;
  const hasWall = paintWall && ((x, y) => walls[slot(x, y)] === 1);
  return function draw(ctx, world, bounds) {
    const open = world.harvested.has(CORAL_OPEN_ID);
    const valid = previous === world && revision === world.terrainRevision && coralOpen === open;
    if (!valid || bounds.left < left || bounds.top < top || bounds.right > right || bounds.bottom > bottom ||
        right - left > bounds.right - bounds.left + 12 || bottom - top > bounds.bottom - bounds.top + 12) {
      const oldLeft = left, oldTop = top, oldRight = right, oldBottom = bottom;
      previous = world;
      revision = world.terrainRevision;
      coralOpen = open;
      left = Math.max(0, bounds.left - 4);
      top = Math.max(worldTopRow(world), bounds.top - 4);
      right = Math.min(COLS, bounds.right + 4);
      bottom = Math.min(ROWS, bounds.bottom + 4);
      // Rounding the visible rectangle out to whole tiles can change its
      // size by one during a pan. Absorb that tile in the four-tile margin
      // rather than discarding all overlapping textures and wall flags.
      const oldWidth = oldRight - oldLeft, oldHeight = oldBottom - oldTop;
      if (valid && Math.abs(right - left - oldWidth) === 1 &&
          left + oldWidth >= bounds.right && left + oldWidth <= COLS) right = left + oldWidth;
      if (valid && Math.abs(bottom - top - oldHeight) === 1 &&
          top + oldHeight >= bounds.bottom && top + oldHeight <= ROWS) bottom = top + oldHeight;
      const width = (right - left) * TILE, height = (bottom - top) * TILE;
      // Copy the overlap on a pan. Only the newly exposed strips need
      // their textures, beach blends and edge highlights regenerated.
      const reuse = valid && layer.width === width && layer.height === height &&
        left < oldRight && right > oldLeft && top < oldBottom && bottom > oldTop;
      if (paintWall && (!walls || columns !== right - left || rows !== bottom - top)) {
        columns = right - left;
        rows = bottom - top;
        walls = new Uint8Array(columns * rows);
      }
      if (reuse) {
        brush.setTransform(1, 0, 0, 1, 0, 0);
        brush.globalCompositeOperation = 'copy';
        brush.drawImage(layer, (oldLeft - left) * TILE, (oldTop - top) * TILE);
        brush.globalCompositeOperation = 'source-over';
      } else {
        if (layer.width !== width) layer.width = width;
        if (layer.height !== height) layer.height = height;
        brush.setTransform(1, 0, 0, 1, 0, 0);
        brush.clearRect(0, 0, width, height);
      }
      brush.setTransform(1, 0, 0, 1, -left * TILE, -top * TILE);
      for (let x = left; x < right; x++) {
        for (let y = top; y < bottom; y++) {
          if (reuse && x >= oldLeft && x < oldRight && y >= oldTop && y < oldBottom) continue;
          const material = tileAt(world, x, y);
          if (staticTerrain(material)) paint(world, x, y, material, painter);
          if (paintWall && y >= 0) walls[slot(x, y)] = !material && paintWall(world, x, y, brush);
        }
      }
    }
    ctx.drawImage(layer, left * TILE, top * TILE);
    return hasWall;
  };
}
