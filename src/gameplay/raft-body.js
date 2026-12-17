import { TILE } from '../world/generation.js';
import { sailRaised } from './raft-weather.js';

// Balance knobs for rafts. Speeds are px/s, distances px unless noted.
export const RAFT_TUNING = Object.freeze({
  maxLogs: 15, // deck logs per raft, placed one by one on the water
  minLogsForHelm: 3, // a raft needs this many logs before it takes a ship's wheel, and keeps them while it has one
  maxBlocks: 20, // blocks built on top of one raft (walls, roof, …)
  maxRafts: 10, // rafts in one world, so the sea never fills up
  maxSpeed: 140, // top speed while someone holds the wheel
  acceleration: 70, // px/s² while steering
  lengthPenaltyPerLog: 0.06, // speed/accel penalty per log beyond minLogsForHelm
  sailSpeedMultiplier: 1.5, // speed/accel boost when a sail is hoisted
  headwindPenalty: 0.58,
  leakPenalty: 0.15,
  maxLeaks: 3,
  leakInterval: 32,
  reverseBoost: 1.8, // extra braking when steering against the current motion
  drag: 0.5, // share of speed lost per second while steering
  idleDrag: 1.4, // share of speed lost per second with nobody at the wheel
  buoyancy: 28, // spring pulling the raft back to its waterline
  damping: 7,
  bobAmplitude: 1.5, // bobbing while under way; a stopped raft lies still on the tile grid
  bobSpeed: 1.7,
  dockSpeed: 24, // below this speed, with nobody steering, the raft glides onto the nearest tile column
  buildHeight: 6, // blocks above the deck you can build
  buildOverhang: 1, // blocks past either end of the deck you can build
  wheelRange: 24, // how close the player must be to take the wheel
});

export function raftList(world) {
  return world?.rafts ?? [];
}

/** Effective top speed and acceleration for `raft`: longer hulls are slower; a sail boosts speed. */
export function raftSpeedProfile(raft, wind = 0, direction = 0) {
  const logs = Math.max(
    RAFT_TUNING.minLogsForHelm,
    raft?.cells?.filter((cell) => cell.deck).length ?? 0,
  );
  const lengthFactor = 1 / (1 + (logs - RAFT_TUNING.minLogsForHelm) * RAFT_TUNING.lengthPenaltyPerLog);
  const sailFactor = sailRaised(raft) ? RAFT_TUNING.sailSpeedMultiplier : 1;
  const headwind = sailRaised(raft) && direction * wind < 0
    ? 1 - RAFT_TUNING.headwindPenalty * Math.min(1, Math.abs(wind)) : 1;
  const damage = 1 - RAFT_TUNING.leakPenalty * Math.min(RAFT_TUNING.maxLeaks, raft?.leaks?.length ?? 0);
  const scale = lengthFactor * sailFactor * headwind * damage;
  return {
    maxSpeed: RAFT_TUNING.maxSpeed * scale,
    acceleration: RAFT_TUNING.acceleration * scale,
  };
}

function cellOverlaps(raft, cell, left, right, top, bottom, rx = raft.x, ry = raft.y) {
  const cx = rx + cell.c * TILE;
  const cy = ry + cell.r * TILE;
  return right > cx + 0.01 && left < cx + TILE - 0.01 && bottom > cy + 0.01 && top < cy + TILE - 0.01;
}

/** The raft whose cells overlap a body at (x, y), if any. */
export function raftAt(world, x, y, height, width) {
  const left = x - width / 2;
  const right = x + width / 2;
  for (const raft of raftList(world)) {
    if (raft.cells.some((cell) => cellOverlaps(raft, cell, left, right, y, y + height))) return raft;
  }
  return null;
}

// Raft cells are full tiles laid out on a grid that moves with each raft.
export function raftCollides(world, x, y, height, width) {
  return Boolean(raftAt(world, x, y, height, width));
}

/** True when `raft` placed at (rx, ry) would overlap any other raft. */
export function raftHitsOtherRaft(world, raft, rx, ry) {
  for (const other of raftList(world)) {
    if (other === raft) continue;
    for (const cell of raft.cells) {
      const left = rx + cell.c * TILE;
      const top = ry + cell.r * TILE;
      if (other.cells.some((o) => cellOverlaps(other, o, left + 0.25, left + TILE - 0.25, top + 0.5, top + TILE - 0.5))) return true;
    }
  }
  return false;
}
