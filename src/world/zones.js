import { DESERT, GREEN_WATER_START } from './western-reaches.js';
import { TILE, WEST_EXTENSION, WATER_ROW, JUNGLE_ISLAND } from './generation.js';
import { GATEKEEPER_ARENA, HALL_SEAL, crumblingSteps, isDryIslandCave } from './island-cave.js';
import { JUNGLE_CAVE, isDryJungleCave } from './jungle-cave.js';
import { coralWallBounds } from './ocean-layout.js';

export const ZONES = Object.freeze({
  underground: { name: 'The Undergrounds', color: '#c6bce8' },
  jungle: { name: 'The Jungle', color: '#b2df91' },
  'jungle-temple': { name: 'The Jungle Temple', color: '#6ee6a8' },
  desert: { name: 'The Great Desert', color: '#ffdda0' },
  ocean: { name: 'Open Ocean', color: '#95daff' },
  mermaid: { name: "Mermaids' Lair", color: '#83e5d8' },
});

// The Abyss shares its biome and soundtrack with the upper halls. Only the
// title changes when the player crosses the boundary between the two.
export function zoneTitleAt(player) {
  const zone = zoneAt(player);
  return zone === 'underground' && player.y + player.height / 2 >= 480 * TILE ? 'crystal-abyss' : zone;
}

export function zoneAt(player) {
  const column = Math.floor(player.x / TILE) - WEST_EXTENSION;
  const row = Math.floor((player.y + player.height / 2) / TILE);
  if (column <= DESERT.east + 8) return 'desert';
  if (column < -995 || (column > 905 && column < GREEN_WATER_START)) return 'ocean';
  // Announce only after the player clears the western edge of the reef.
  if (column < coralWallBounds(row)[0]) return 'mermaid';
  // The Gatekeeper chamber and its entrance galleries are still the approach.
  // Announce only on the descent beneath the arena's floor and stone foundation.
  // Mining the seal and breaking the floor create walkable tiles that
  // aren't in the original air mask. Keep both title and score continuous.
  if (row >= GATEKEEPER_ARENA.floor + 3 && (isDryIslandCave(column, row) ||
      (column === HALL_SEAL.column && row >= HALL_SEAL.floor - 4 && row < HALL_SEAL.floor) ||
      crumblingSteps.some(([,x,y]) => column === x && row === y))) return 'underground';
  if (row >= JUNGLE_CAVE.templeStartRow && isDryJungleCave(column, row)) return 'jungle-temple';
  if (isDryJungleCave(column, row) ||
      (row < WATER_ROW && Math.abs(column - JUNGLE_ISLAND.center) <= JUNGLE_ISLAND.halfWidth)) return 'jungle';
  return null;
}
