import { MATERIAL } from '../content.js';
import { TEMPLE_SANCTUM_LOOT } from '../loot.js';
import { STARTER_CLASS_IDS, STARTER_CLASSES } from '../starter-classes.js';
import { TILE } from './generation.js';

export const LEGACY_FIRST_TEMPLE_ROOM = Object.freeze({
  cols: 46,
  rows: 26,
  waterRow: 26,
  lowerFloorRow: 20,
  exitColumn: 7,
  exitDoorWidthTiles: 4,
  exitDoorHeightTiles: 6,
  statueColumns: Object.freeze([17, 24, 31]),
  brazierColumns: Object.freeze([5, 11, 13, 21, 28, 35, 38]),
  chestColumn: 40,
});

function fillRect(grid, cols, left, top, right, bottom, material) {
  for (let ty = top; ty <= bottom; ty++) {
    for (let tx = left; tx <= right; tx++) {
      grid[ty * cols + tx] = material;
    }
  }
}

export const LEGACY_STATUE_AWAKEN_SECONDS = 1.65;
const unit = (value) => Math.max(0, Math.min(1, value));

export function legacySanctuaryLightLevel(world) {
  if (world.sanctuaryLit) return 1;
  return unit(((world.statueAwakening?.elapsed ?? 0) / LEGACY_STATUE_AWAKEN_SECONDS - 0.18) / 0.72);
}

export function legacySanctuaryBrazierLevel(world, tx) {
  if (world.sanctuaryLit) return 1;
  const state = world.statueAwakening;
  if (!state) return 0;
  const statue = world.items.find((item) => item.id === state.id);
  const delay = (Math.abs(tx - (statue?.column ?? tx)) / world.cols) * 0.65;
  return unit((state.elapsed / LEGACY_STATUE_AWAKEN_SECONDS - 0.12 - delay) / 0.32);
}

export const LEGACY_CLASS_STATUE_HEIGHT = 68;
export const LEGACY_CLASS_STATUE_HALF_WIDTH = 26;
export const LEGACY_CLASS_STATUES = Object.freeze(
  STARTER_CLASS_IDS.map((classId, index) => {
    const column = LEGACY_FIRST_TEMPLE_ROOM.statueColumns[index];
    const floor = LEGACY_FIRST_TEMPLE_ROOM.lowerFloorRow;
    const def = STARTER_CLASSES[classId];
    return Object.freeze({
      id: 'class-statue-' + classId,
      kind: 'class-statue',
      classId,
      name: def.name,
      accent: def.accent,
      column,
      floor,
      x: (column + 0.5) * TILE,
      y: floor * TILE - 16,
      bounds: Object.freeze({
        x: (column + 0.5) * TILE - LEGACY_CLASS_STATUE_HALF_WIDTH,
        y: floor * TILE - LEGACY_CLASS_STATUE_HEIGHT,
        width: LEGACY_CLASS_STATUE_HALF_WIDTH * 2,
        height: LEGACY_CLASS_STATUE_HEIGHT,
      }),
    });
  }),
);

/** Preserved snapshot of the original 46x26 dry starter-class sanctuary room before reform. */
export function createLegacyFirstTempleRoom() {
  const { cols, rows, waterRow, lowerFloorRow, exitColumn, chestColumn } = LEGACY_FIRST_TEMPLE_ROOM;
  const grid = new Uint8Array(cols * rows);
  const flooded = new Uint8Array(cols * rows);
  fillRect(grid, cols, 0, 0, cols - 1, 2, MATERIAL.stone);
  fillRect(grid, cols, 0, lowerFloorRow, cols - 1, rows - 1, MATERIAL.stone);
  fillRect(grid, cols, 0, 0, 3, rows - 1, MATERIAL.stone);
  fillRect(grid, cols, cols - 4, 0, cols - 1, rows - 1, MATERIAL.stone);
  // Vaulted shoulders are solid, but the entire floor remains open and level.
  for (let i = 0; i < 5; i++) {
    fillRect(grid, cols, 4 + i * 2, 3, 5 + i * 2, 7 - i, MATERIAL.stone);
    fillRect(grid, cols, cols - 6 - i * 2, 3, cols - 5 - i * 2, 7 - i, MATERIAL.stone);
  }

  const width = LEGACY_FIRST_TEMPLE_ROOM.exitDoorWidthTiles * TILE;
  const height = LEGACY_FIRST_TEMPLE_ROOM.exitDoorHeightTiles * TILE;
  const exitX = (exitColumn + 0.5) * TILE;
  const exitBounds = {
    tx: exitColumn,
    floor: lowerFloorRow,
    x: exitX - width / 2,
    y: lowerFloorRow * TILE - height,
    width,
    height,
  };
  const chest = {
    id: 'water-temple-sanctum-chest',
    name: 'Sanctum Chest',
    kind: 'chest',
    loot: { ...TEMPLE_SANCTUM_LOOT },
    x: chestColumn * TILE,
    y: lowerFloorRow * TILE - 8,
  };
  return {
    zone: 'water-temple',
    cols,
    rows,
    waterRow,
    immutableTerrain: true,
    grid,
    flooded,
    items: [...LEGACY_CLASS_STATUES, chest],
    templeDoors: [
      {
        id: 'water-temple-exit-door',
        kind: 'temple-door',
        targetZone: 'overworld',
        name: 'Water Temple Exit',
        prompt: 'Exit Water Temple',
        tx: exitColumn,
        floor: lowerFloorRow,
        x: exitX,
        y: lowerFloorRow * TILE - 16,
        bounds: exitBounds,
      },
    ],
    braziers: LEGACY_FIRST_TEMPLE_ROOM.brazierColumns.map((tx) => ({ tx, floor: lowerFloorRow, main: true })),
    statueAwakening: null,
    sanctuaryLit: false,
    trees: [],
    caveMushrooms: [],
    doors: new Map(),
    tent: null,
    mobs: [],
    caveTraps: [],
    caveClimbs: [],
    caveStructures: [],
    mineDecks: [],
    projectiles: [],
    vents: [],
    fixtureIds: new Set([chest.id, ...LEGACY_CLASS_STATUES.map((s) => s.id)]),
    harvested: new Set(),
    pendingWreckLoot: new Map(),
    chunks: new Map(),
    edits: new Map(),
    recentChunk: null,
    spawnPoint: { x: (exitColumn + 4) * TILE, floorY: lowerFloorRow * TILE, facing: 1 },
  };
}
