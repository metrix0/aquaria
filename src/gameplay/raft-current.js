import { TILE, noise } from '../world/generation.js';
import { solidAt } from '../world.js';
import { sailRaised } from './raft-weather.js';

export const SHORE_DRIFT_RANGE = 50 * TILE;
const CURRENT_SPEED = 2.5;
const CURRENT_INTERVAL = 20;

// A seeded open-sea current changes direction at most once per interval.
// It is shared by all rafts in the world and never rerolls every frame.
export function openSeaDirection(worldTime = 0, weatherSeed = 0) {
  const interval = Math.floor(Math.max(0, worldTime) / CURRENT_INTERVAL);
  return noise(interval, 93, weatherSeed) < 0.5 ? -1 : 1;
}

export function raftDriftTarget(world, raft, wind = 0, worldTime = 0, weatherSeed = 0) {
  const deck = raft.cells.filter(cell => cell.deck);
  if (!deck.length) return 0;
  const left = raft.x + Math.min(...deck.map(cell => cell.c)) * TILE;
  const right = raft.x + (Math.max(...deck.map(cell => cell.c)) + 1) * TILE;
  const row = Math.floor(raft.waterY / TILE);
  // Look at blocks at the waterline and just above it, not the deep seabed.
  const blocked = col => solidAt(world, col, row) || solidAt(world, col, row - 1);
  let west = Infinity, east = Infinity;
  const firstWest = Math.ceil(left / TILE) - 1;
  const firstEast = Math.floor(right / TILE);
  for (let i = 0; i <= SHORE_DRIFT_RANGE / TILE; i++) {
    const a = firstWest - i, b = firstEast + i;
    const dw = Math.max(0, left - (a + 1) * TILE);
    const de = Math.max(0, b * TILE - right);
    if (dw < SHORE_DRIFT_RANGE && west === Infinity && blocked(a)) west = dw;
    if (de < SHORE_DRIFT_RANGE && east === Infinity && blocked(b)) east = de;
    if (Math.min(west, east) < Math.min(dw, de) || (dw >= SHORE_DRIFT_RANGE && de >= SHORE_DRIFT_RANGE)) break;
  }
  const random = openSeaDirection(worldTime, weatherSeed);
  const near = Math.min(west, east) < SHORE_DRIFT_RANGE;
  const direction = west < east ? 1 : east < west ? -1 : random;
  const windDrift = wind * (sailRaised(raft) ? 9 : 4);
  // Close to an obstacle, wind can change the speed but not push the idle
  // raft back toward the obstacle. Out at sea, wind can override the current.
  return near ? direction * Math.max(0.5, CURRENT_SPEED + direction * windDrift)
    : random * CURRENT_SPEED + windDrift;
}
