import { TILE, WEST_EXTENSION, WATER_ROW, JUNGLE_ISLAND } from './generation.js';
import { GATEKEEPER_ARENA, isDryIslandCave } from './island-cave.js';
import { JUNGLE_CAVE, isDryJungleCave } from './jungle-cave.js';
import { coralWallBounds } from './ocean-layout.js';

export const ZONES = Object.freeze({
  underground: { name: 'The Undergrounds', color: '#c6bce8' },
  jungle: { name: 'The Jungle', color: '#b2df91' },
  'jungle-temple': { name: 'The Jungle Temple', color: '#6ee6a8' },
  mermaid: { name: "Mermaids' Lair", color: '#83e5d8' },
});

// Only major regions get announcements. Moving between levels inside the same
// cavern or temple keeps the zone steady without repeated popups.
export function zoneAt(player) {
  const column = Math.floor(player.x / TILE) - WEST_EXTENSION;
  const row = Math.floor((player.y + player.height / 2) / TILE);
  // Announce only after the player clears the western edge of the reef.
  if (column < coralWallBounds(row)[0]) return 'mermaid';
  // The Gatekeeper chamber and its entrance galleries are still the approach.
  // Announce only on the descent beneath the arena's floor and stone foundation.
  if (row >= GATEKEEPER_ARENA.floor + 3 && isDryIslandCave(column, row)) return 'underground';
  if (row >= JUNGLE_CAVE.templeStartRow && isDryJungleCave(column, row)) return 'jungle-temple';
  if (isDryJungleCave(column, row) ||
      (row < WATER_ROW && Math.abs(column - JUNGLE_ISLAND.center) <= JUNGLE_ISLAND.halfWidth)) return 'jungle';
  return null;
}
