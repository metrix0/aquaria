import { TILE } from './generation.js';
import { CITY_ROADS } from './marble-city.js';

// Ledges and rooftops share one survey with the scenery. Steps are low
// enough for an ordinary jump and leave a full-height lane underneath.
function rooftop(road, left, right, height, stairs) {
  const floor = CITY_ROADS[road][2];
  const walk = (kind, start, end, rise) => ({
    road, kind, left: start * TILE, right: end * TILE,
    y: (floor - rise) * TILE, rise: rise * TILE,
  });
  const path = [];
  // A running jump carries a little farther than four tiles. Extend each
  // tread under the next one so players needn't brake in mid-air.
  const fromLeft = stairs === 'left';
  for (let rise = 2; rise < height; rise += 2) {
    const run = (height - rise) / 2 * 4;
    const edge = fromLeft ? left - run : right + run;
    path.push(fromLeft ? walk('step', edge, edge + 6, rise) : walk('step', edge - 6, edge, rise));
  }
  path.push(walk('roof', left, right, height));
  return path;
}

export const CITY_WALKS = [
  ...rooftop(0, 41, 47, 6, 'right'),
  ...rooftop(2, 156, 170, 8, 'right'),
  ...rooftop(6, 438, 452, 8, 'left'),
  ...rooftop(7, 501, 525, 8, 'left'),
  ...rooftop(8, 569, 582, 8, 'right'),
];

// One-way surfaces catch only descending feet, including a partial landing
// at either end. A standing player (or restored save) can query a single y.
export function cityWalkY(x, feet, nextFeet = feet, radius = 0) {
  let landing = Infinity;
  for (const { left, right, y } of CITY_WALKS) {
    if (feet <= y && y <= nextFeet && x + radius >= left && x - radius < right) {
      landing = Math.min(landing, y);
    }
  }
  return landing;
}
