import { MATERIAL } from '../content.js';
import { TILE } from '../world/generation.js';

// Balance knobs for the pirate ship encounter. Speeds are px/s, distances in tiles unless noted.
export const PIRATE_TUNING = Object.freeze({
  // Spawning: rolled only while the player stands on or steers a raft.
  spawnCheckSeconds: 1, // how often the spawn chance is rolled
  spawnChanceStart: 0.004, // chance per roll right after minAboardSeconds…
  spawnChanceMax: 0.03, // …rising steadily to this after spawnRampSeconds more aboard (median wait ~1.5 min)
  spawnRampSeconds: 300,
  minAboardSeconds: 60, // actual sailing time before the first roll
  encounterCooldown: 1200, // 20 min of play after an encounter before another can start (kept across reloads)
  spawnDistance: 26, // tiles between the raft and the ship when it appears
  // Ship and pursuit.
  shipLength: 12, // tiles
  castleLength: 3, // tiles of raised stern deck where the captain stands
  pursuitSpeed: 120, // cruising chase speed (the raft tops out at 140, so a good helmsman can pull away)
  catchUpSpeed: 165, // used while the raft is far ahead, so the chase never ends by distance alone
  catchUpDistance: 22, // tiles
  shipAcceleration: 70,
  holdGap: 1.5, // tiles the ship keeps between its bow and the raft when alongside
  giveUpSeconds: 25, // seconds the player can spend off every raft before the ship sails away
  despawnDistance: 70, // tiles: a ship this far behind gives up
  // Boarding.
  boardingDistance: 4, // tiles between bow and raft at which the crew starts to leap across
  leapRange: 6, // tiles a skeleton can jump between ship and raft
  leapInterval: 0.7, // seconds between two skeletons leaping
  crewSize: 4,
  // Captain cannons.
  cannonRange: 34, // tiles
  cannonCooldown: 3.4, // seconds between shots (±20 %)
  cannonWindup: 0.8, // fuse time, shown on the ship before every shot
  cannonballSpeed: 170, // horizontal speed used to pick the flight time
  cannonGravity: 320,
  cannonSpread: 20, // px of random aim error
  cannonDamage: 18,
  explosionRadius: 28, // px
  explosionKnockback: 190,
  splashRadius: 22, // px: a geyser this close lifts a swimmer
  splashHitRadius: 18, // px: a ball landing this close to a swimmer hits them for full cannon damage
  // Crew.
  skeletonHealth: 4,
  skeletonDamage: 10,
  skeletonSpeed: 46,
  skeletonReach: 15, // px
  skeletonWindup: 0.4,
  skeletonCooldown: 1.2,
  captainHealth: 18,
  captainDamage: 14, // cutlass, once the player boards his ship
  captainSpeed: 48,
  captainReach: 24, // px: starts a swing this close
  captainHitReach: 32, // px: a swing lands anywhere this close, on either side of him
  captainWindup: 0.3,
  captainCooldown: 0.8,
});

export const pirateSkeletonSpec = Object.freeze({
  name: 'pirate skeleton',
  width: 10,
  height: 24,
  centerY: -12,
  radius: 12,
  maxHealth: PIRATE_TUNING.skeletonHealth,
  damage: PIRATE_TUNING.skeletonDamage,
  speed: PIRATE_TUNING.skeletonSpeed,
  reach: PIRATE_TUNING.skeletonReach,
  material: MATERIAL.wood,
  color: '#e3cfaf',
});

export const pirateCaptainSpec = Object.freeze({
  name: 'squid-faced captain',
  width: 16,
  height: 30,
  centerY: -15,
  radius: 15,
  maxHealth: PIRATE_TUNING.captainHealth,
  damage: PIRATE_TUNING.captainDamage,
  speed: PIRATE_TUNING.captainSpeed,
  reach: PIRATE_TUNING.captainReach,
  material: MATERIAL.wood,
  color: '#5d9b8f',
  noKnockback: true,
});

export const pirateMobSpecs = Object.freeze({
  'pirate-skeleton': pirateSkeletonSpec,
  'pirate-captain': pirateCaptainSpec,
});

export function shipLengthPx() {
  return PIRATE_TUNING.shipLength * TILE;
}

/** Deck top of a ship floating on a surface at `waterY`: two tiles above the water, one above a raft deck. */
export function shipDeckY(waterY) {
  return waterY - 2 * TILE;
}

/** Left edge of the raised stern deck. The bow faces `ship.facing`, the stern is the other end. */
export function castleLeft(ship) {
  const castle = PIRATE_TUNING.castleLength * TILE;
  return ship.facing > 0 ? ship.x : ship.x + shipLengthPx() - castle;
}

export function bowX(ship) {
  return ship.facing > 0 ? ship.x + shipLengthPx() : ship.x;
}

/** Solid boxes of a ship at x (its left edge): the hull down to one tile under water, and the stern castle. */
export function shipRects(ship, x = ship?.x) {
  if (!ship || ship.sinking) return [];
  const deck = ship.y;
  const castle = PIRATE_TUNING.castleLength * TILE;
  const cx = castleLeft(ship) + (x - ship.x);
  return [
    { left: x, top: deck, right: x + shipLengthPx(), bottom: ship.waterY + TILE },
    { left: cx, top: deck - 2 * TILE, right: cx + castle, bottom: deck },
  ];
}

export function activeShip(world) {
  return world?.pirates?.ship ?? null;
}

export function shipHitsBox(world, left, top, right, bottom) {
  return shipRects(activeShip(world)).some((r) =>
    right > r.left + 0.01 && left < r.right - 0.01 && bottom > r.top + 0.01 && top < r.bottom - 0.01);
}

/**
 * True when a player stands on or steers this raft (refreshed every frame by the pirate step),
 * or it is the raft the ship is hunting: a player knocked into the sea must find it intact.
 */
export function raftManned(world, raft) {
  if (!raft) return false;
  return Boolean(raft.driver) || Boolean(world?.pirates?.manned?.has(raft.id)) ||
    activeShip(world)?.targetRaftId === raft.id;
}

function raftCellsHitShip(world, raft, x, y) {
  return raft.cells.some((cell) => {
    const cx = x + cell.c * TILE;
    const cy = y + cell.r * TILE;
    return shipHitsBox(world, cx, cy, cx + TILE, cy + TILE);
  });
}

/**
 * The ship only blocks rafts with someone aboard. Empty rafts drift through its hull, and a raft
 * that already overlaps it (someone jumped on while the ship passed) may always move out.
 */
export function shipBlocksRaft(world, raft, x, y) {
  if (!activeShip(world) || !raftManned(world, raft)) return false;
  return raftCellsHitShip(world, raft, x, y) && !raftCellsHitShip(world, raft, raft.x, raft.y);
}

/** Bodies collide with the ship like with rafts: (x, y) is the top centre of the body. */
export function shipCollides(world, x, y, height, width) {
  return shipHitsBox(world, x - width / 2, y, x + width / 2, y + height);
}
