import { streetVendors } from './world/marble-city.js';
import { cityGateSolidAt, cityThreshold } from './gameplay/city-gates.js';
import { TRAPS, DESERT_CLIMBS } from './world/western-reaches.js';
import { generateCoralLungs } from './world/coral-lungs.js';
import { CORAL_OPEN_ID, coralWallColumn } from "./world/ocean-layout.js";
import { shipwreckSkeletons } from './world/shipwreck.js';
import { caveClimbs, caveStructures, crumblingSteps, groveGroundGrowth, inRootGrove, ISLAND_DEEPSTONE_ROW, islandTraps, isDryIslandCave, mineDecks, ROOT_GROVE } from './world/island-cave.js';
import { jungleCaveClimbs, jungleCaveStructures, jungleCaveTraps } from './world/jungle-cave.js';
import { MATERIAL, MATERIAL_IDS } from './content.js';
import { DAY_CYCLE_SECONDS } from './environment.js';
import { COLS, ROWS, TILE, WATER_ROW, WEST_EXTENSION, buildTree, generateCaveMushrooms, generateChunk, generateFixtures, generateMobs, generateTrees, generateVents, groundAt, noise } from './world/generation.js';
import { jungleVillageStructures } from './world/jungle-village.js';
import { OVERWORLD_ZONE, createOverworldTempleDoors, isTempleGateSolidAt } from './world/water-temple-interior.js';

export const ISLAND_TENT_ID = 'island-tent';
export const CHUNK_SIZE = 32;
// Add sky above row zero without shifting existing terrain or save coordinates.
export const SKY_TOP_ROW = -100;
export function worldTopRow(world) {
  return world?.grid ? 0 : SKY_TOP_ROW;
}
export const TILE_NEIGHBORS = [[0, -1], [1, 0], [0, 1], [-1, 0]];

export function worldCols(world) {
  return world?.cols ?? COLS;
}

export function worldRows(world) {
  return world?.rows ?? ROWS;
}

export function worldWaterRow(world) {
  return world?.waterRow ?? WATER_ROW;
}
// The finite world contains at most ceil(COLS / 32) * ceil(ROWS / 32) chunks.
// Keep generated chunks: distant enemy simulation otherwise continuously evicts
// terrain needed by the next update. Each chunk uses 2 KiB for tiles and flood masks.
let vents;
let additionalKelp;
export const KELP_REGROW_SECONDS = 300;
let coralLungs;

function baseCoralLungs() {
  if (!coralLungs) {
    const baseline = { chunks: new Map(), edits: new Map() };
    coralLungs = generateCoralLungs({ tile: TILE, westExtension: WEST_EXTENSION, groundAt,
      wet: (x, y) => inWater(baseline, x, y),
      solid: (x, y) => Boolean(tileAt(baseline, Math.floor(x / TILE), Math.floor(y / TILE))),
      vents: baseVents() });
  }
  return coralLungs;
}

function baseVents() {
  if (!vents) {
    const baseline = { chunks: new Map(), edits: new Map() };
    vents = generateVents((x, y) => tileAt(baseline, x, y));
  }
  return vents;
}

function chunkKey(cx, cy) {
  return cx + ',' + cy;
}

function offset(tx, ty) {
  return ((ty % CHUNK_SIZE + CHUNK_SIZE) % CHUNK_SIZE) * CHUNK_SIZE + tx % CHUNK_SIZE;
}

function baseAdditionalKelp(items) {
  if (!additionalKelp) {
    const baseline = { chunks: new Map(), edits: new Map() };
    const existing = items.filter(item => item.kind === 'kelp');
    additionalKelp = [];
    const columns = [-115,-88,-72,-28,-14,88,112,138,
      -225,-270,-315,-360,-405,-450,-495,-540,-585,-630,-675,-720,-765,
      190,240,290,340,390,440,490,540,590,640,690,740,790,840,890,940,990,1040,1090,1140,1190,1240,1290,1340,1390,1440];
    for (const column of columns) {
      for (const shift of [0,1,-1,2,-2,3,-3,4,-4]) {
        const tx = WEST_EXTENSION + column + shift, ty = groundAt(tx);
        if (existing.some(item => Math.abs(item.tx - tx) < 5)) continue;
        if (tileAt(baseline, tx, ty) !== MATERIAL.sand || !waterTileAt(baseline, tx, ty - 1) ||
            !waterTileAt(baseline, tx, ty - 2)) continue;
        const plant = { id: 'kelp-reef-' + column, kind: 'kelp', amount: 1, tx, ty, x: (tx + .5) * TILE, y: ty * TILE - 12 };
        additionalKelp.push(plant); existing.push(plant); break;
      }
    }
  }
  return additionalKelp.map(item => ({ ...item }));
}

export function createWorld() {
  const items = generateFixtures();
  items.push(...streetVendors());
  items.push(...baseAdditionalKelp(items));
  const trees = generateTrees();
  const structures = [...caveStructures, ...jungleCaveStructures, ...shipwreckSkeletons].map(([kind, column, floor]) => ({ kind, tx: column + WEST_EXTENSION, floor }));
  return {
    zone: OVERWORLD_ZONE,
    items, trees, saplings: [], plantedTrees: [], caveMushrooms: generateCaveMushrooms(), doors: new Map(), tent: null, rafts: [],
    templeDoors: createOverworldTempleDoors(),
    mobs: generateMobs(),
    krakenDefeated: false,
    gatekeeperDefeated: false,
    jungleCultAggro: false,
    caveTraps: [...islandTraps, ...jungleCaveTraps, ...TRAPS.map(([x,y])=>['jaws',x,y-1]), ...crumblingSteps].map(([kind, column, ty, extra], index) => ({
      kind, tx: column + WEST_EXTENSION, ty, phase: index * .76, timer: 0, state: 'armed', ...(extra ?? {}),
    })),
    caveClimbs: [...caveClimbs, ...jungleCaveClimbs, ...DESERT_CLIMBS].map(([column, top, bottom, kind]) => ({ tx: column + WEST_EXTENSION, top, bottom, kind })),
    caveStructures: structures,
    mineDecks: structures.filter(({ kind }) => Object.hasOwn(mineDecks, kind)),
    projectiles: [],
    get vents() { return baseVents(); },
    get coralLungs() { return baseCoralLungs(); },
    fixtureIds: new Set([
      CORAL_OPEN_ID,
      'hollow-king',
      ISLAND_TENT_ID,
      ...jungleVillageStructures.filter(([, kind]) => kind === 'jungle-monolith').map(([id]) => id),
      ...[...items, ...trees].map(({ id }) => id),
    ]),
    harvested: new Set(),
    kelpRegrowth: new Map(),
    pendingWreckLoot: new Map(),
    chunks: new Map(),
    edits: new Map(),
    recentChunk: null,
  };
}

function getChunk(world, cx, cy) {
  if (world.recentChunk?.cx === cx && world.recentChunk.cy === cy) return world.recentChunk;
  const key = chunkKey(cx, cy);
  let chunk = world.chunks.get(key);
  if (!chunk) {
    const { tiles, flooded } = generateChunk(cx * CHUNK_SIZE, cy * CHUNK_SIZE, CHUNK_SIZE);
    for (const [index, material] of world.edits.get(key) ?? []) tiles[index] = material;
    chunk = { cx, cy, tiles, flooded };
    world.chunks.set(key, chunk);
  }
  world.recentChunk = chunk;
  return chunk;
}

export function tileAt(world, tx, ty) {
  if (world?.grid) {
    if (tx < 0 || tx >= world.cols || ty < 0 || ty >= world.rows) return MATERIAL.bedrock;
    return world.grid[ty * world.cols + tx];
  }
  if (coralWallColumn(tx - WEST_EXTENSION, ty) && !world.harvested?.has(CORAL_OPEN_ID)) return MATERIAL.bedrock;
  if (tx < 0 || tx >= COLS || ty < SKY_TOP_ROW || ty >= ROWS) return MATERIAL.bedrock;
  // The extra sky is empty unless a player builds here; no terrain generation needed.
  if (ty < 0) return world.edits?.get(chunkKey(Math.floor(tx / CHUNK_SIZE), Math.floor(ty / CHUNK_SIZE)))?.get(offset(tx, ty)) ?? MATERIAL.air;
  const chunk = getChunk(world, Math.floor(tx / CHUNK_SIZE), Math.floor(ty / CHUNK_SIZE));
  return chunk.tiles[offset(tx, ty)];
}

export function groveGrassDensityAt(world, tx, row) {
  const column = tx - WEST_EXTENSION;
  if (world.grid || row < 36 || row >= ISLAND_DEEPSTONE_ROW ||
      Math.abs(column - ROOT_GROVE.column) >= ROOT_GROVE.mossReach ||
      !isDryIslandCave(column, row - 1) || tileAt(world, tx, row - 1) || !tileAt(world, tx, row)) return 0;
  const density = groveGroundGrowth(column, row);
  return inRootGrove(column, row) || noise(column, row, 141) <= density ** 1.6 ? density : 0;
}

export function waterTileAt(world, tx, ty) {
  if (world?.grid) {
    if (tx < 0 || tx >= world.cols || ty < 0 || ty >= world.rows) return false;
    const index = ty * world.cols + tx;
    return world.flooded[index] === 1 && world.grid[index] === MATERIAL.air;
  }
  if (coralWallColumn(tx - WEST_EXTENSION, ty) && !world.harvested?.has(CORAL_OPEN_ID)) return false;
  if (tx < 0 || tx >= COLS || ty < WATER_ROW || ty >= ROWS) return false;
  const { tiles, flooded } = getChunk(world, Math.floor(tx / CHUNK_SIZE), Math.floor(ty / CHUNK_SIZE));
  const index = offset(tx, ty);
  return flooded[index] === 1 && tiles[index] === MATERIAL.air;
}

export function hasExposedCaveFloor(world, { tx, floor }) {
  return !tileAt(world, tx, floor - 1) && tileAt(world, tx, floor) !== MATERIAL.air;
}

export function inWater(world, x, y) {
  return waterTileAt(world, Math.floor(x / TILE), Math.floor(y / TILE));
}

export function doorAt(world, tx, ty) {
  if (!world.doors?.size) return;
  if (tx < 0 || tx >= worldCols(world) || ty < worldTopRow(world) || ty >= worldRows(world) - 2) return;
  return world.doors.get(chunkKey(tx, ty)) ?? world.doors.get(chunkKey(tx, ty + 1));
}

export function isDoorOpen(door, x, y, height) {
  const center = (door.tx + .5) * TILE;
  const top = (door.ty - 1) * TILE;
  return Math.abs(x - center) <= 1.5 * TILE && y + height > top && y < top + 2 * TILE;
}

export function activeTent(world) {
  if (world.tent && tileAt(world, world.tent.tx, world.tent.ty + 1)) {
    return { tx: world.tent.tx, ty: world.tent.ty, placed: true, id: 'placed-tent' };
  }
  if (!world.harvested?.has(ISLAND_TENT_ID)) {
    const tx = 53 + WEST_EXTENSION;
    const floor = groundAt(tx);
    if (tileAt(world, tx, floor)) return { tx, ty: floor - 1, placed: false, id: ISLAND_TENT_ID };
  }
  return null;
}

export function tentAt(world, tx, ty) {
  const tent = activeTent(world);
  if (!tent) return null;
  return (tx === tent.tx || tx === tent.tx + 1) && (ty === tent.ty || ty === tent.ty - 1) ? tent : null;
}

export function buildCellFree(world, tx, ty) {
  return tx >= 0 && tx < worldCols(world) && ty >= worldTopRow(world) && ty < worldRows(world) - 2
    && !cityThreshold(tx, ty, true) && !tileAt(world, tx, ty) && !doorAt(world, tx, ty) && !tentAt(world, tx, ty) && !treeAt(world, tx, ty) && !saplingAt(world, tx, ty)
    && !gemGrowthAt(world, tx, ty) && !world.items.some((item) => (item.kind === 'chest' || !world.harvested.has(item.id))
      && Math.floor(item.x / TILE) === tx && Math.floor(item.y / TILE) === ty);
}

export function placeDoor(world, tx, ty) {
  if (!buildCellFree(world, tx, ty) || !buildCellFree(world, tx, ty - 1) || !tileAt(world, tx, ty + 1)) return false;
  setDoor(world, tx, ty, true);
  return true;
}


export function setDoor(world, tx, ty, exists) {
  const key = chunkKey(tx, ty);
  if (exists) world.doors.set(key, { tx, ty });
  else world.doors.delete(key);
}

export function solidAt(world, tx, ty, viewer) {
  return !!tileAt(world, tx, ty) || barrierAt(world, tx, ty, viewer);
}

// Only these worlds have collision determined entirely by terrainRevision
// and the coral wall. Doors depend on the viewer and temple machinery moves.
export function canCacheTerrainCollision(world) {
  return !world.grid && !world.cityPassage && !world.doors?.size && !world.templeGate &&
    !world.coliseumGate && !world.coliseumExitGate && !world.coliseumPiston;
}

// Water collision already established that the terrain cell is empty.
export function barrierAt(world, tx, ty, viewer) {
  if (cityGateSolidAt(world, tx, ty) || isTempleGateSolidAt(world, tx, ty)) return true;
  if (!world.doors?.size) return false;
  const door = doorAt(world, tx, ty);
  return Boolean(door && (!viewer || !isDoorOpen(door, viewer.x, viewer.y, viewer.height)));
}

export function hasOpenFace(world, tx, ty, viewer) {
  return TILE_NEIGHBORS.some(([dx, dy]) => !solidAt(world, tx + dx, ty + dy, viewer));
}

export function isTreeStanding(world, tree) {
  return !world.harvested.has(tree.id);
}

export function treeAt(world, tx, ty) {
  const x = tx * TILE;
  const y = ty * TILE;
  return world.trees.find((tree) => isTreeStanding(world, tree) && tree.trunk.some((strip) =>
    strip.x < x + TILE && strip.x + strip.width > x && strip.y < y + TILE && strip.y + 2 > y
  ));
}

export function rootedTreeAt(world, tx, ty) {
  return world.trees.find((tree) => tree.tx === tx && tree.ty === ty && isTreeStanding(world, tree));
}

export function saplingAt(world, tx, ty) {
  return world.saplings?.find((sapling) => sapling.tx === tx && sapling.ty === ty) ?? null;
}

export function plantSapling(world, tx, ty, kind, plantedAt) {
  const sapling = { id: `sapling-${tx}-${ty}-${Math.round(plantedAt * 100)}`, tx, ty, kind, plantedAt };
  (world.saplings ??= []).push(sapling);
  return sapling;
}

export function canGrowSapling(world, sapling, worldTime) {
  if (!sapling || worldTime - sapling.plantedAt < 2 * DAY_CYCLE_SECONDS) return false;
  if (sapling.ty > WATER_ROW || waterTileAt(world, sapling.tx, sapling.ty)) return false;
  const ground = tileAt(world, sapling.tx, sapling.ty + 1);
  if (ground !== MATERIAL.sand && ground !== MATERIAL.soil) return false;
  for (let y = worldTopRow(world); y < sapling.ty; y++) {
    if (tileAt(world, sapling.tx, y)) return false;
  }
  return true;
}

export function stepSaplings(world, worldTime) {
  if (!world.saplings?.length) return false;
  let changed = false;
  const remaining = [];
  for (const sapling of world.saplings) {
    const ground = tileAt(world, sapling.tx, sapling.ty + 1);
    if (ground !== MATERIAL.sand && ground !== MATERIAL.soil || tileAt(world, sapling.tx, sapling.ty)) {
      changed = true;
      continue;
    }
    if (canGrowSapling(world, sapling, worldTime)) {
      const direction = (sapling.tx % 2 === 0 ? 1 : -1);
      const height = sapling.kind === 'jungle' ? 68 + (sapling.tx % 3) * 8 : 48 + (sapling.tx % 3) * 8;
      const tree = buildTree(`planted-${sapling.id}`, sapling.kind, sapling.tx, sapling.ty, height, direction);
      world.trees.push(tree);
      (world.plantedTrees ??= []).push(tree);
      world.fixtureIds.add(tree.id);
      changed = true;
      continue;
    }
    remaining.push(sapling);
  }
  if (changed) world.saplings = remaining;
  return changed;
}

// Only harvested kelp is renewable; chests, trees and other fixtures stay untouched.
export function scheduleKelpRegrowth(world, id, elapsed) {
  if (world.kelpRegrowth && !world.kelpRegrowth.has(id))
    world.kelpRegrowth.set(id, elapsed + KELP_REGROW_SECONDS);
}

export function stepKelpRegrowth(world, elapsed) {
  if (!world.kelpRegrowth) return false;
  let changed = false;
  for (const plant of world.items) {
    if (plant.kind !== 'kelp' || !world.harvested.has(plant.id)) continue;
    if (!world.kelpRegrowth.has(plant.id)) {
      scheduleKelpRegrowth(world, plant.id, elapsed);
      changed = true;
    }
    if (elapsed < world.kelpRegrowth.get(plant.id)) continue;
    const ground = tileAt(world, plant.tx, plant.ty);
    if ((ground !== MATERIAL.sand && ground !== MATERIAL.reef) ||
        !waterTileAt(world, plant.tx, plant.ty - 1) ||
        !waterTileAt(world, plant.tx, plant.ty - 2)) continue;
    world.harvested.delete(plant.id);
    world.kelpRegrowth.delete(plant.id);
    changed = true;
  }
  return changed;
}

export function activeGemGrowth(world, gem) {
  if (gem.kind !== 'gem-growth' || world.harvested.has(gem.id)) return false;
  for (let tx = gem.leftTx; tx < gem.leftTx + gem.width; tx++) {
    if (!tileAt(world, tx, gem.floor)) return false;
    for (let dy = 1; dy <= Math.ceil(gem.height / TILE); dy++) {
      if (tileAt(world, tx, gem.floor - dy)) return false;
    }
  }
  return true;
}

export function gemGrowthAt(world, tx, ty) {
  return world.items.find(gem => gem.kind === 'gem-growth' && tx >= gem.leftTx &&
    tx < gem.leftTx + gem.width && ty < gem.floor &&
    ty >= gem.floor - Math.ceil(gem.height / TILE) && activeGemGrowth(world, gem));
}

export function rootedGemGrowthAt(world, tx, ty) {
  return world.items.find(gem => gem.kind === 'gem-growth' && tx >= gem.leftTx &&
    tx < gem.leftTx + gem.width && gem.floor === ty && activeGemGrowth(world, gem));
}

export function rootedKelpAt(world, tx, ty) {
  return world.items.find((item) => item.kind === 'kelp' && item.tx === tx && item.ty === ty && !world.harvested.has(item.id));
}

export function kelpAt(world, x, ty) {
  return world.items.find((item) => item.kind === 'kelp' && !world.harvested.has(item.id) && (
    (ty === item.ty - 1 && Math.abs(x - item.x) < TILE / 2) ||
    (ty === item.ty - 2 && Math.abs(x - item.x) < TILE)
  ));
}

export function isEditableTile(tx, ty) {
  return Number.isInteger(tx) && Number.isInteger(ty) && tx >= 0 && tx < COLS && ty >= SKY_TOP_ROW && ty < ROWS - 2;
}

export function hasTileEdit(world, tx, ty) {
  return world.edits.get(chunkKey(Math.floor(tx / CHUNK_SIZE), Math.floor(ty / CHUNK_SIZE)))?.has(offset(tx, ty)) ?? false;
}

export function editTile(world, tx, ty, material) {
  if (world?.immutableTerrain) return false;
  if (!isEditableTile(tx, ty) || (!Number.isInteger(material) || !MATERIAL_IDS[material]) || (material === MATERIAL.bedrock || material === MATERIAL.door)) return false;
  const uprootedGem = material === MATERIAL.air && rootedGemGrowthAt(world, tx, ty);
  const cx = Math.floor(tx / CHUNK_SIZE);
  const cy = Math.floor(ty / CHUNK_SIZE);
  const index = offset(tx, ty);
  const key = chunkKey(cx, cy);
  const edits = world.edits.get(key) ?? new Map();
  // Save restoration and remote edits use this same path. Keep lighting
  // proportional to the number of fires, even in heavily mined worlds.
  if (material === MATERIAL.fireplace) {
    (world.fireplaces ??= new Map()).set(ty * COLS + tx, { tx, ty, floor: ty + 1 });
  } else if (edits.get(index) === MATERIAL.fireplace) {
    world.fireplaces.delete(ty * COLS + tx);
  }
  edits.set(index, material);
  world.terrainRevision = (world.terrainRevision ?? 0) + 1;
  world.edits.set(key, edits);
  const cached = world.chunks.get(key);
  if (cached) cached.tiles[index] = material;
  const uprooted = material === MATERIAL.air && rootedKelpAt(world, tx, ty);
  if (uprooted) world.harvested.add(uprooted.id);
  if (uprootedGem) world.harvested.add(uprootedGem.id);
  const felledTree = material === MATERIAL.air && rootedTreeAt(world, tx, ty);
  if (felledTree) world.harvested.add(felledTree.id);
  return true;
}

export function* editedTiles(world) {
  for (const [key, edits] of world.edits) {
    const [cx, cy] = key.split(',').map(Number);
    for (const [index, material] of edits) {
      yield [cx * CHUNK_SIZE + index % CHUNK_SIZE, cy * CHUNK_SIZE + Math.floor(index / CHUNK_SIZE), material];
    }
  }
}
