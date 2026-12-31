import { MATERIAL } from './content.js';
import { editedTiles, worldCols, worldRows, worldTopRow, worldWaterRow } from './world.js';
import { COLS, ISLAND_CAVE, JUNGLE_ISLAND, TILE, WATER_ROW, WEST_EXTENSION, groundAt } from './world/generation.js';
import { DESERT, GREEN_WATER_START, abyssWeight } from './world/western-reaches.js';

const snapshots = new WeakMap();
let baseline;

function span(left, right) {
  return { left, right, center: (left + right) / 2 };
}

function island(center, surface) {
  let left = WEST_EXTENSION + center, right = left;
  while (surface[left - 1] < WATER_ROW) left--;
  while (surface[right + 1] < WATER_ROW) right++;
  return span(left, right);
}

// Use the generator's coastline, before hidden passages, wrecks and fixtures.
// Looking up every column through tileAt would load distant chunks into play.
function overworld() {
  const surface = new Int16Array(COLS);
  let west = COLS, east = 0;
  for (let tx = 0; tx < COLS; tx++) {
    surface[tx] = groundAt(tx);
    if (abyssWeight(tx - WEST_EXTENSION) > .5) {
      west = Math.min(west, tx);
      east = tx;
    }
  }
  const regions = {
    desert: span(WEST_EXTENSION + DESERT.west, WEST_EXTENSION + DESERT.east),
    abyss: span(west, east),
    home: island(ISLAND_CAVE.center, surface),
    jungle: island(JUNGLE_ISLAND.center, surface),
    green: span(WEST_EXTENSION + GREEN_WATER_START, COLS - 1),
  };
  return { surface, regions };
}

function applyEdits(world, surface) {
  // Mining can arrive out of order across chunks. Only contiguous cuts from
  // the surface change the skyline, and replacing a block closes a cut.
  const cuts = new Set();
  for (const [x, y, material] of editedTiles(world)) {
    if (material !== MATERIAL.air) surface[x] = Math.min(surface[x], y);
    else if (y >= surface[x]) cuts.add(y * COLS + x);
  }
  if (!cuts.size) return;
  for (let x = 0; x < COLS; x++) {
    while (cuts.has(surface[x] * COLS + x)) surface[x]++;
  }
}

// Absolute tile coordinates. Interior grids use local coordinates and have
// their own ceiling and floor, so also expose the original row-major grid.
export function mapTerrain(world) {
  const previous = snapshots.get(world);
  if (previous && previous.revision === world.terrainRevision) return previous;
  const cols = worldCols(world), rows = worldRows(world);
  const { grid } = world;
  let surface, regions = null;
  if (grid) {
    surface = new Int16Array(cols);
    for (let x = 0; x < cols; x++) {
      while (surface[x] < rows && grid[surface[x] * cols + x] === MATERIAL.air) surface[x]++;
    }
  } else {
    baseline ??= overworld();
    surface = baseline.surface.slice();
    regions = baseline.regions;
    if (world.edits?.size) applyEdits(world, surface);
  }
  const snapshot = {
    surface, regions, grid, cols, rows, topRow: worldTopRow(world), waterRow: worldWaterRow(world),
    origin: grid ? 0 : WEST_EXTENSION, tile: TILE, revision: world.terrainRevision,
  };
  snapshots.set(world, snapshot);
  return snapshot;
}
