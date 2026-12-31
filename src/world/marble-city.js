import { MATERIAL } from '../content.js';
import { DESERT } from './western-reaches.js';
import { TILE, WEST_EXTENSION, clamp } from './generation.js';

export const MARBLE_CITY_ZONE = 'marble-city';
export const CITY_COLS = 608;
export const CITY_ROWS = 160;

// Inclusive tile intervals, ordered from west to east. The same survey drives
// collision, stair treads, the skyline, merchants and both cable routes.
export const CITY_ROADS = [
  [0, 55, 136], [80, 119, 112], [144, 183, 88], [208, 247, 64],
  [272, 335, 40],
  [360, 399, 64], [424, 463, 88], [488, 527, 112], [552, 607, 136],
];
export const CITY_STAIRS = CITY_ROADS.slice(1).map(([left, , floor], i) => {
  const [, right, previous] = CITY_ROADS[i];
  return [right + 1, left - 1, previous, floor];
});

const heights = new Uint8Array(CITY_COLS);
for (const [left, right, floor] of CITY_ROADS) heights.fill(floor, left, right + 1);
for (const [left, right, from, to] of CITY_STAIRS) {
  for (let x = left; x <= right; x++) heights[x] = from + Math.sign(to - from) * (x - left + 1);
}
export function cityFloor(tx) {
  return heights[clamp(Math.floor(tx), 0, CITY_COLS - 1)];
}

// Players walk on the slope through the stair treads. A discrete one-block
// rise per column would make the camera hop up and down every few frames.
export function cityStreetY(x) {
  const tx = x / TILE - .5, left = Math.floor(tx);
  const h = cityFloor(left);
  return (h + (cityFloor(left + 1) - h) * (tx - left)) * TILE;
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

// Use the existing caravan, musician's table and cloth sellers on the old
// street. The silk exchange and its original stock stay at DESERT.market.
export function streetVendors() {
  const center = (WEST_EXTENSION + DESERT.city + .5) * TILE;
  const offset = { trader:-651, tavern:-195, tailor:608 };
  return CITY_SHOPS.map(({id, kind, shop, prompt}) => ({
    id, kind, shop, prompt, x:center + offset[shop], y:8*TILE - 12,
  }));
}

export const CITY_LIFTS = [[32, 281], [560, 326]].map(([foot, summit]) => ({
  lower: location(foot), upper: location(summit),
}));

// A suspended track sweeps over the rooftops before dropping onto the
// palace landing. Measure progress from the lower station in either direction.
export function liftPoint(route, progress) {
  const { lower, upper } = route;
  return {
    x: lower.x + (upper.x - lower.x) * progress,
    y: lower.y + (upper.y - lower.y) * progress - 148 * TILE * progress * (1 - progress),
  };
}

const stations = CITY_LIFTS.flatMap(route => [route.lower, route.upper].map((station, index) => ({
  ...station, route, downhill: Boolean(index), kind: 'city-lift',
  prompt: index ? 'Ride to the gates' : 'Ride to the palace',
  y: station.y - 12,
})));

export function cityLiftItem(player) {
  if (player.cityLift || player.downed || player.flightOrigin) return;
  return stations.find(stop => Math.abs(stop.x - player.x) <= 2.5 * TILE &&
    Math.abs(stop.floor * TILE - player.y - player.height) < TILE);
}

export function createMarbleCityWorld() {
  const cols = CITY_COLS, rows = CITY_ROWS;
  const grid = new Uint8Array(cols * rows);
  for (let tx = 0; tx < cols; tx++) {
    for (let ty = cityFloor(tx); ty < rows; ty++) grid[ty * cols + tx] = MATERIAL.bedrock;
  }
  return {
    zone: MARBLE_CITY_ZONE, cols, rows, waterRow: rows, immutableTerrain: true,
    grid, flooded: new Uint8Array(grid.length),
    items: CITY_SHOPS.map(shop => ({ ...shop })), fixtureIds: new Set(CITY_SHOPS.map(shop => shop.id)),
    trees: [], caveMushrooms: [], doors: new Map(), tent: null, mobs: [], rafts: [],
    caveTraps: [], caveClimbs: [], caveStructures: [], mineDecks: [], projectiles: [], vents: [],
    harvested: new Set(), pendingWreckLoot: new Map(), chunks: new Map(), edits: new Map(), recentChunk: null,
    templeDoors: [], coralLungs: [], saplings: [], plantedTrees: [],
  };
}
