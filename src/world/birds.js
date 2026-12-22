import { SPAWN, TILE, WATER, WATER_ROW, groundAt, noise } from './generation.js';

const passInterval = 45;

function shoreAt(direction) {
  let column = Math.floor(SPAWN.x / TILE);
  while (groundAt(column) < WATER_ROW) column += direction;
  return column * TILE;
}

const westShore = shoreAt(-1);
const eastShore = shoreAt(1);

function islandBirdFlightAt(worldTime, seed) {
  const pass = Math.floor(worldTime / passInterval);
  const age = worldTime - pass * passInterval - (7 + noise(pass, 1, seed) * 7);
  const duration = 9;
  if (pass % 2 === 1 || age <= 0 || age >= duration) return null;

  const reverse = noise(pass, 2, seed) < .5;
  const progress = age / duration;
  const altitude = noise(pass, 3, seed) * 20;

  return {
    seagull: false,
    pass,
    age,
    x: westShore + (eastShore - westShore) * (reverse ? 1 - progress : progress),
    y: WATER - 154 + altitude + Math.sin(age * 1.5) * 8,
    facing: reverse ? -1 : 1,
    opacity: Math.min(1, age / .8, (duration - age) / .8),
  };
}

function seagullFlightAt(worldTime, seed) {
  // A continuous route across both coasts lets the gull fly away between visits.
  const period = 4 * passInterval;
  const age = worldTime + noise(0, 11, seed) * period;
  const angle = age / period * 2 * Math.PI;
  const center = (westShore + eastShore) / 2;
  const halfIsland = (eastShore - westShore) / 2;
  const range = halfIsland + 40 * TILE;
  const x = center - Math.cos(angle) * range;
  // Climb over the island's hills and descend smoothly towards open water.
  const islandApproach = Math.max(0, 1 - Math.abs(x - center) / (halfIsland + 12 * TILE));
  const climb = 104 * islandApproach ** 2 * (3 - 2 * islandApproach);

  return {
    seagull: true,
    pass: Math.floor(age / (period / 2)),
    age,
    x,
    y: WATER - 84 + noise(0, 3, seed) * 20 + Math.sin(age * 1.5) * 5 - climb,
    facing: Math.sin(angle) >= 0 ? 1 : -1,
    opacity: 1,
  };
}

export function birdFlightsAt(worldTime, seed) {
  const gull = seagullFlightAt(worldTime, seed);
  const islandBird = islandBirdFlightAt(worldTime, seed);
  return islandBird ? [gull, islandBird] : [gull];
}
