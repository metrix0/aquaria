import { abyssWeight, seaWeight } from './western-reaches.js';

// Longitudes are stable encounter IDs across world seeds. Leave calm water
// around the two sandbars, the desert beaches and the mermaid shelf.
export function openSeaPredators(tile, waterRow, ground) {
  const mobs = [];
  function place(kind, column, row, phase) {
    const saw = kind === 'sawfish';
    mobs.push({
      kind, id: kind + '-' + column, x: column * tile, y: row * tile,
      speed: saw ? 54 : 31, span: (saw ? 15 : 10) * tile,
      phase, respawnDelay: 95,
    });
  }
  // The short eastern strait ends well before the existing green sea.
  place('sawfish', 936, waterRow + 7, 1);
  for (let i = 0, col = -1110; col >= -3830; i++, col -= 97 + Math.round(14 * Math.sin(i * 4))) {
    if (seaWeight(col) > .58) place('sawfish', col, waterRow + 5 + i % 6, i * 2.4);
    const trench = col - 46;
    if (trench < -3830 || seaWeight(trench) < .58) continue;
    if (i % 2 || abyssWeight(trench) > .35) {
      place('volt-angler', trench, ground(trench) - 14 - i % 7, i * 1.8);
    }
    if (!(i % 3) || abyssWeight(trench) > .65) {
      place('volt-angler', trench + 4, waterRow + 9 + i % 8, i * 3.5);
    }
  }
  return mobs;
}
