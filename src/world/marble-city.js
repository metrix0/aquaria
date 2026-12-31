import { MATERIAL } from '../content.js';
import { TILE, clamp } from './generation.js';

export const MARBLE_CITY_ZONE = 'marble-city';
export const CITY_COLS = 608;
export const CITY_ROWS = 160;

// Inclusive tile intervals, ordered from west to east. The same survey drives
// collision, stair treads, the skyline, merchants and both cable routes.
export const CITY_ROADS = [
  [0, 55, 112], [80, 119, 108], [144, 183, 102], [208, 247, 106],
  [272, 335, 92],
  [360, 399, 100], [424, 463, 106], [488, 527, 103], [552, 607, 112],
];
export const CITY_STAIRS = CITY_ROADS.slice(1).map(([left, , floor], i) => {
  const [, right, previous] = CITY_ROADS[i];
  return [right + 1, left - 1, previous, floor];
});

const heights = new Float32Array(CITY_COLS);
for (const [left, right, floor] of CITY_ROADS) heights.fill(floor, left, right + 1);
for (const [left, right, from, to] of CITY_STAIRS) {
  for (let x = left; x <= right; x++) heights[x] = from + (to - from) * (x - left + 1) / (right - left + 2);
}
export function cityFloor(tx) {
  return Math.round(heights[clamp(Math.floor(tx), 0, CITY_COLS - 1)]);
}

// Players walk on the slope through the stair treads. A discrete one-block
// rise per column would make the camera hop up and down every few frames.
export function cityStreetY(x) {
  const tx = clamp(x / TILE - .5, 0, CITY_COLS - 1);
  const left = Math.floor(tx), right = Math.ceil(tx);
  return (heights[left] + (heights[right] - heights[left]) * (tx - left)) * TILE;
}

function location(tx) {
  const floor = cityFloor(tx);
  return { tx, floor, x: (tx + .5) * TILE, y: floor * TILE };
}

export const CITY_EXITS = [
  { ...location(10), side: -1 }, { ...location(597), side: 1 },
];

export const CITY_SHOPS = [
  ['trader', 573, 'Trade supplies'],
  ['tavern', 507, 'Visit tavern'],
  ['tailor', 445, 'Browse clothes'],
].map(([shop, tx, prompt]) => {
  const place = location(tx);
  return { ...place, id: 'city-' + shop, kind: 'merchant', shop, prompt, y: place.y - 12 };
});

const market = location(45);
export const SILK_EXCHANGE = {
  ...market, id: 'marble-market', kind: 'merchant', name: 'Silk merchant', prompt: 'Trade', y: market.y - 12,
};

export function createMarbleCityWorld() {
  const items = [SILK_EXCHANGE, ...CITY_SHOPS].map(shop => ({ ...shop }));
  const cols = CITY_COLS, rows = CITY_ROWS;
  const grid = new Uint8Array(cols * rows);
  for (let tx = 0; tx < cols; tx++) {
    for (let ty = cityFloor(tx); ty < rows; ty++) grid[ty * cols + tx] = MATERIAL.bedrock;
  }
  return {
    zone: MARBLE_CITY_ZONE, cols, rows, waterRow: rows, immutableTerrain: true,
    grid, flooded: new Uint8Array(grid.length),
    items, fixtureIds: new Set(items.map(shop => shop.id)),
    trees: [], caveMushrooms: [], doors: new Map(), tent: null, mobs: [], rafts: [],
    caveTraps: [], caveClimbs: [], caveStructures: [], mineDecks: [], projectiles: [], vents: [],
    harvested: new Set(), pendingWreckLoot: new Map(), chunks: new Map(), edits: new Map(), recentChunk: null,
    templeDoors: [], coralLungs: [], saplings: [], plantedTrees: [],
  };
}
