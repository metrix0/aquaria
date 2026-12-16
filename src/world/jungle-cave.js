import { JUNGLE_ISLAND } from './jungle-village.js';
import { placeLedgeClimbs } from './climb-placement.js';
import { MATERIAL } from '../content.js';

const CENTER = JUNGLE_ISLAND.center;

export const JUNGLE_CAVE = Object.freeze({
  center: CENTER,
  entry: CENTER,
  entryFloor: 31,
  halfSpan: 76,
  mossStartRow: 64,
  scriptureStartRow: 110,
  deepstoneRow: 235,
  templeStartRow: 308,
  templeVestibuleFloor: 342,
  sanctuaryCenter: CENTER,
  sanctuaryFloor: 564,
  idolColumn: CENTER,
});

export const JUNGLE_DEEPSTONE_ROW = JUNGLE_CAVE.deepstoneRow;

const col = (offset) => CENTER + offset;

// ============================================================================
// PART A — OVERGROWN JUNGLE CAVERNS (rows 23..307)
// Organic multi-tier jungle warrens, spore hollows, and mossy root vaults.
// ============================================================================

const entryRoom = [
  [col(-11), 31, 6], [col(-5), 31, 8], [col(0), 31, 8], [col(5), 31, 8], [col(11), 31, 6],
];

// Tier 1: Forking native descent into a tall central bone vault (floor 74).
const upperCaverns = [
  [[col(-9), 31, 6], [col(-18), 44, 11], [col(-28), 58, 12], [col(-42), 72, 12], [col(-54), 76, 10]],
  [[col(9), 31, 6], [col(18), 43, 11], [col(28), 56, 12], [col(42), 70, 12], [col(54), 74, 10]],
  [[col(-54), 76, 10], [col(-38), 74, 14], [col(-20), 74, 16], [col(0), 74, 18], [col(20), 74, 16], [col(38), 72, 14], [col(54), 74, 10]],
];

// Tier 2: Bioluminescent Fungal Grottoes, false-ground Spore Hollow, and Root Vault (floor 198).
const fungalGrottoes = [
  // Western mossy cavern & hidden ore pocket
  [[col(-50), 76, 10], [col(-58), 96, 14], [col(-66), 118, 15], [col(-64), 138, 14], [col(-50), 140, 13]],
  [[col(-72), 118, 9], [col(-64), 118, 13], [col(-56), 118, 12]],
  // Eastern waterfall-carved canyon & blossom alcove
  [[col(50), 74, 10], [col(58), 94, 14], [col(66), 116, 15], [col(64), 136, 14], [col(48), 138, 13]],
  [[col(56), 116, 12], [col(64), 116, 13], [col(72), 116, 9]],
  // Central crossing bridged over the first false-ground chasm
  [[col(-50), 140, 12], [col(-30), 138, 14], [col(-12), 138, 15], [col(0), 138, 15], [col(14), 138, 15], [col(32), 138, 14], [col(50), 138, 12]],
  // Sunken Spore Hollow beneath false-ground pit (cols -2..+1 at row 138)
  [[col(-18), 168, 13], [col(-4), 168, 30], [col(4), 168, 30], [col(18), 168, 14], [col(32), 182, 15], [col(46), 196, 15]],
  // West & East Tier-2 descents converging into the Bioluminescent Root Vault (floor 198)
  [[col(-54), 140, 12], [col(-64), 160, 14], [col(-66), 180, 15], [col(-54), 196, 15], [col(-38), 198, 15]],
  [[col(52), 138, 12], [col(62), 158, 14], [col(66), 180, 15], [col(54), 196, 15], [col(38), 198, 15]],
  [[col(-44), 198, 14], [col(-24), 198, 20], [col(0), 198, 22], [col(24), 198, 20], [col(44), 198, 14]],
];

// Tier 3: Deepstone Ruined Approach & Temple Forecourt (rows 198..306).
// Ensures (center - 30, 285) and (center + 36, 283) are dry carved cavern tiles.
const deepCaverns = [
  // Upper West & East Statue Galleries (floor ~264)
  [[col(-44), 198, 12], [col(-56), 224, 15], [col(-58), 248, 16], [col(-46), 264, 17], [col(-16), 264, 21]],
  [[col(44), 198, 12], [col(56), 222, 15], [col(58), 246, 16], [col(46), 264, 17], [col(16), 264, 21]],
  // Bridge across upper statue tier above central fissure
  [[col(-20), 264, 18], [col(0), 264, 21], [col(20), 264, 18]],
  // West & East deep descents passing through (center - 30, 285) and (center + 36, 283) into Temple Forecourt (floor 304)
  [[col(-48), 264, 14], [col(-38), 282, 15], [col(-30), 294, 17], [col(-22), 302, 16], [col(-10), 304, 16]],
  [[col(48), 264, 14], [col(40), 280, 15], [col(36), 292, 17], [col(24), 302, 16], [col(10), 304, 16]],
  // Monumental Temple Forecourt (floor 304)
  [[col(-48), 304, 15], [col(-26), 304, 20], [col(0), 304, 24], [col(26), 304, 20], [col(48), 304, 15]],
];

// ============================================================================
// PART B — SUNKEN JUNGLE TEMPLE (rows 308..564)
// Rectilinear Mesoamerican-Eldritch masonry halls, trap gauntlets & Grand Sanctum.
// ============================================================================

const templeHalls = [
  // Central Forecourt drop shaft into Temple Level 1 Vestibule (floor 342)
  [[col(-10), 304, 14], [col(-10), 342, 38], [col(10), 342, 38], [col(10), 304, 14]],
  // Level 1: West Dart Corridor & East Flame Corridor (floor 342, ceiling 330)
  [[col(-68), 342, 12], [col(-14), 342, 12], [col(14), 342, 12], [col(68), 342, 12]],
  // Level 1 -> Level 2 Twin Drop Shafts (West & East stairwells)
  [[col(-68), 342, 12], [col(-68), 398, 56], [col(-56), 398, 56], [col(-56), 342, 12]],
  [[col(56), 342, 12], [col(56), 398, 56], [col(68), 398, 56], [col(68), 342, 12]],
  // Level 2: Grand Hall of Blades & Spear Vault (floor 398, headroom 18)
  [[col(-68), 398, 18], [col(-28), 398, 18], [col(0), 398, 18], [col(28), 398, 18], [col(68), 398, 18]],
  // Level 2 Sub-Crypt beneath central false-ground bridge (cols -2..+1 at row 398, floor 426)
  [[col(-16), 426, 27], [col(-2), 426, 28], [col(2), 426, 28], [col(16), 426, 27]],
  // Sub-Crypt east escape passage connecting to Level 3
  [[col(10), 426, 12], [col(22), 426, 12], [col(22), 456, 30], [col(14), 456, 30]],
  // Level 2 -> Level 3 Outer Descents
  [[col(-68), 398, 14], [col(-68), 456, 58], [col(-58), 456, 58], [col(-58), 398, 14]],
  [[col(58), 398, 14], [col(58), 456, 58], [col(68), 456, 58], [col(68), 398, 14]],
  // Level 3: Labyrinth of Coils (floor 456, headroom 16)
  [[col(-68), 456, 16], [col(-16), 456, 16], [col(16), 456, 14], [col(68), 456, 16]],
  // Level 3 Hidden Armory Crypt (floor 486) accessed via west crypt shaft
  [[col(-34), 456, 12], [col(-34), 486, 30], [col(-24), 486, 30], [col(-24), 456, 12]],
  [[col(-34), 486, 14], [col(-8), 486, 14], [col(18), 486, 14]],
  // Level 3 -> Level 4 Twin Descents into Pre-Sanctum Antechamber (floor 510)
  [[col(-56), 456, 14], [col(-56), 510, 54], [col(-46), 510, 54], [col(-46), 456, 14]],
  [[col(46), 456, 14], [col(46), 510, 54], [col(56), 510, 54], [col(56), 456, 14]],
  // Level 4: Pre-Sanctum Colonnade (floor 510, headroom 18)
  [[col(-56), 510, 18], [col(0), 510, 18], [col(56), 510, 18]],
];

const cultSanctuaryTier = [
  // Twin grand ceremonial descents into the Grand Cult Sanctum (floor 564)
  [[col(-54), 510, 14], [col(-54), 564, 54], [col(-42), 564, 54], [col(-42), 510, 14]],
  [[col(42), 510, 14], [col(42), 564, 54], [col(54), 564, 54], [col(54), 510, 14]],
  // Grand Cult Sanctum: colossal stepped cathedral vault (floor 564, headroom 24..34)
  [[col(-54), 564, 22], [col(-28), 564, 24], [col(-20), 564, 34], [col(0), 564, 34], [col(20), 564, 34], [col(28), 564, 24], [col(54), 564, 22]],
];

// Solid rock shelves & carved temple ledges for multi-level platforming and grappling.
const rockLedges = [
  // Caverns platforms
  [[col(-14), 63, 1], [col(-8), 63, 2], [col(0), 62, 2], [col(8), 63, 2], [col(14), 63, 1]],
  [[col(-12), 186, 1], [col(0), 185, 2], [col(12), 186, 1]],
  [[col(-28), 253, 1], [col(-20), 253, 2], [col(-12), 253, 1]],
  [[col(12), 253, 1], [col(20), 253, 2], [col(28), 253, 1]],
  // Temple Level 2 upper grapple ledges above saw & flame gauntlet
  [[col(-42), 388, 1], [col(-36), 388, 2], [col(-30), 388, 1]],
  [[col(30), 388, 1], [col(36), 388, 2], [col(42), 388, 1]],
  // Temple Level 3 upper balcony ledges
  [[col(-48), 446, 1], [col(-42), 446, 2], [col(-36), 446, 1]],
  [[col(36), 446, 1], [col(42), 446, 2], [col(48), 446, 1]],
  // Temple Level 4 ceremonial balconies
  [[col(-28), 499, 1], [col(-20), 499, 2], [col(-12), 499, 1]],
  [[col(12), 499, 1], [col(20), 499, 2], [col(28), 499, 1]],
  // Sanctum side-balconies for aerial/grappling tactics
  [[col(-40), 551, 1], [col(-34), 551, 2], [col(-28), 551, 1]],
  [[col(28), 551, 1], [col(34), 551, 2], [col(40), 551, 1]],
];

// One-tile thin brittle slabs covering trap pits; deleted from dryBands so they generate solid.
const falseGroundBridges = [
  [col(-1), 138], [col(0), 138], [col(1), 138],
  [col(-2), 398], [col(-1), 398], [col(0), 398], [col(1), 398],
];

// Solid carved temple piers inside corridors (host dart traps & break sightlines).
const templePiers = [
  // Vestibule flanking dart-wall piers (leave 4 tiles open below so player walks/jumps cleanly under)
  [col(-24), 330, 338], [col(-23), 330, 338],
  [col(23), 330, 338], [col(24), 330, 338],
  // Level 2 stepped wall block on west & east sides
  [col(-48), 380, 389], [col(48), 380, 389],
];

function makeBands(profiles) {
  const columns = new Map();
  for (const profile of profiles) {
    for (let i = 1; i < profile.length; i++) {
      const [from, fromFloor, fromHeight] = profile[i - 1];
      const [to, toFloor, toHeight] = profile[i];
      const minX = Math.min(from, to);
      const maxX = Math.max(from, to);
      for (let x = minX; x <= maxX; x++) {
        const t = to === from ? 0 : (x - from) / (to - from);
        const floor = Math.round(fromFloor + (toFloor - fromFloor) * t);
        const roof = Math.round(fromFloor - fromHeight + (toFloor - toHeight - fromFloor + fromHeight) * t);
        const rows = columns.get(x) ?? new Set();
        for (let y = roof; y < floor; y++) rows.add(y);
        columns.set(x, rows);
      }
    }
  }
  return columns;
}

const dryBands = makeBands([
  entryRoom,
  ...upperCaverns,
  ...fungalGrottoes,
  ...deepCaverns,
  ...templeHalls,
  ...cultSanctuaryTier,
]);

for (const [x, ledges] of makeBands(rockLedges)) {
  for (const row of ledges) dryBands.get(x)?.delete(row);
}
for (const [x, topRow, bottomRow] of templePiers) {
  const rows = dryBands.get(x);
  if (!rows) continue;
  for (let y = topRow; y <= bottomRow; y++) rows.delete(y);
}
for (const [x, row] of falseGroundBridges) {
  dryBands.get(x)?.delete(row);
}

// Follow naturally exposed cliff & temple shaft edges without digging vertical holes.
export const jungleCaveClimbs = placeLedgeClimbs([
  [col(-50), 70, 136, 'rope'],
  [col(50), 68, 134, 'rope'],
  [col(-60), 134, 196, 'rope'],
  [col(60), 132, 196, 'rope'],
  [col(-52), 192, 262, 'rope'],
  [col(52), 192, 262, 'rope'],
  [col(-36), 260, 302, 'rope'],
  [col(36), 258, 302, 'rope'],
  // Forecourt -> Temple Vestibule
  [col(-11), 300, 340, 'ladder'],
  [col(11), 300, 340, 'ladder'],
  // Level 1 -> Level 2
  [col(-57), 338, 396, 'ladder'],
  [col(57), 338, 396, 'ladder'],
  // Sub-Crypt escape -> Level 3
  [col(15), 422, 454, 'ladder'],
  // Level 2 -> Level 3
  [col(-59), 394, 454, 'ladder'],
  [col(59), 394, 454, 'ladder'],
  // Level 3 -> Hidden Armory Crypt
  [col(-25), 452, 484, 'rope'],
  // Level 3 -> Level 4
  [col(-47), 452, 508, 'ladder'],
  [col(47), 452, 508, 'ladder'],
  // Level 4 -> Grand Cult Sanctum
  [col(-43), 506, 562, 'ladder'],
  [col(43), 506, 562, 'ladder'],
], dryBands);

const rockShell = new Map();
const wallThickness = 16;
for (const [x, rows] of dryBands) {
  const roof = Math.min(...rows) - wallThickness;
  const floor = Math.max(...rows) + wallThickness;
  for (let tx = x - wallThickness; tx <= x + wallThickness; tx++) {
    const shell = rockShell.get(tx);
    rockShell.set(tx, [Math.min(shell?.[0] ?? roof, roof), Math.max(shell?.[1] ?? floor, floor)]);
  }
}

export function protectsJungleCave(x, y) {
  const shell = rockShell.get(x);
  return Boolean(shell && y >= shell[0] && y <= shell[1]);
}

export function isDryJungleCave(x, y) {
  return dryBands.get(x)?.has(y) ?? false;
}

const templeMasonryBounds = [
  [col(-13), col(13), 308, 343],
  [col(-70), col(70), 326, 344],
  [col(-70), col(-54), 342, 400],
  [col(54), col(70), 342, 400],
  [col(-70), col(70), 376, 401],
  [col(-19), col(24), 398, 428],
  [col(-70), col(-56), 398, 458],
  [col(56), col(70), 398, 458],
  [col(-70), col(70), 436, 458],
  [col(-37), col(21), 456, 488],
  [col(-58), col(-44), 456, 512],
  [col(44), col(58), 456, 512],
  [col(-58), col(58), 488, 512],
  [col(-56), col(-40), 510, 566],
  [col(40), col(56), 510, 566],
  [col(-56), col(56), 526, 566],
];

/** True when (x, y) lies inside the carved stone masonry bounds of the Sunken Jungle Temple. */
export function isJungleTempleMasonry(x, y) {
  if (y < JUNGLE_CAVE.templeStartRow) return false;
  return templeMasonryBounds.some(([left, right, top, bottom]) =>
    x >= left && x <= right && y >= top && y <= bottom);
}

export function jungleMossProgress(y) {
  if (y < JUNGLE_CAVE.mossStartRow) return 0;
  return Math.min(1, (y - JUNGLE_CAVE.mossStartRow) / (JUNGLE_CAVE.sanctuaryFloor - JUNGLE_CAVE.mossStartRow));
}

export function jungleScriptureProgress(y) {
  if (y < JUNGLE_CAVE.scriptureStartRow) return 0;
  return Math.min(1, (y - JUNGLE_CAVE.scriptureStartRow) / (JUNGLE_CAVE.sanctuaryFloor - JUNGLE_CAVE.scriptureStartRow));
}

export function carveJungleCave(set, { left, right, top, bottom }, westExtension) {
  for (let tx = left; tx <= right; tx++) {
    const x = tx - westExtension;
    for (const y of dryBands.get(x) ?? []) {
      if (y >= top && y <= bottom) set(tx, y, false);
    }
  }
}

// Exposed cobalt and iron seams inside the Overgrown Jungle Caverns (column, row, count, material).
export const jungleOreVeins = [
  [col(-26), 74, 4, MATERIAL.iron],
  [col(30), 72, 4, MATERIAL.iron],
  [col(-64), 118, 4, MATERIAL.cobalt],
  [col(64), 116, 4, MATERIAL.cobalt],
  [col(-36), 198, 5, MATERIAL.cobalt],
  [col(34), 198, 5, MATERIAL.cobalt],
  [col(-46), 264, 5, MATERIAL.cobalt],
  [col(46), 264, 5, MATERIAL.cobalt],
  [col(-26), 304, 5, MATERIAL.cobalt],
];

// [kind, column, ty, extra?]
export const jungleCaveTraps = [
  // Overgrown Caverns: rising spikes & the upper false-ground chasm
  ['spike', col(-24), 137],
  ['spike', col(24), 137],
  ['spike', col(-28), 197],
  ['spike', col(26), 197],
  ['spike', col(-24), 263],
  ['spike', col(24), 263],
  ['spike', col(-18), 303],
  ['spike', col(18), 303],

  // Temple Level 1: West Dart Corridor & East Flame Corridor (floor 342)
  ['dart', col(-69), 339, { dir: 1 }],
  ['dart', col(-24), 337, { dir: -1 }],
  ['dart', col(24), 337, { dir: 1 }],
  ['dart', col(69), 339, { dir: -1 }],
  ['spear-drop', col(-48), 330],
  ['spear-drop', col(-36), 330],
  ['flame-jet', col(32), 341],
  ['flame-jet', col(44), 341],
  ['spike', col(-42), 341],
  ['spike', col(50), 341],

  // Temple Level 2: Grand Hall of Blades (floor 398) + Sub-Crypt spikes (floor 426)
  ['saw', col(-50), 397, { span: 7, speed: 1.7 }],
  ['saw', col(34), 397, { span: 7, speed: 1.85 }],
  ['spear-drop', col(-36), 380],
  ['spear-drop', col(-12), 380],
  ['spear-drop', col(12), 380],
  ['spear-drop', col(36), 380],
  ['flame-jet', col(-24), 397],
  ['flame-jet', col(22), 397],
  ['spike', col(-4), 425],
  ['spike', col(4), 425],

  // Temple Level 3: Labyrinth of Coils & Armory Crypt (floors 456 & 486)
  ['dart', col(-69), 453, { dir: 1 }],
  ['dart', col(69), 453, { dir: -1 }],
  ['saw', col(-14), 455, { span: 6, speed: 1.9 }],
  ['flame-jet', col(-40), 455],
  ['flame-jet', col(28), 455],
  ['spear-drop', col(36), 441],
  ['spear-drop', col(-18), 472],
  ['spike', col(-10), 485],

  // Temple Level 4: Pre-Sanctum Antechamber (floor 510)
  ['saw', col(-32), 509, { span: 6, speed: 2.0 }],
  ['saw', col(26), 509, { span: 6, speed: 2.0 }],
  ['spear-drop', col(-16), 492],
  ['spear-drop', col(16), 492],
  ['flame-jet', col(-6), 509],
  ['flame-jet', col(6), 509],

  // False-ground bridges over deep shafts (tx, solid tile row ty)
  ...falseGroundBridges.map(([column, ty]) => ['false-ground', column, ty]),
];

export const jungleCaveStructures = [
  // Caverns Tier 1 (entry & upper bone vault)
  ['native-torch', col(-6), 31], ['bones', col(-2), 31], ['native-torch', col(6), 31],
  ['bones', col(-36), 74], ['native-torch', col(-28), 74], ['jungle-bloom', col(-16), 74],
  ['bones', col(0), 74], ['native-torch', col(18), 74], ['jungle-bloom', col(38), 72], ['bones', col(10), 74],

  // Caverns Tier 2 (fungal grottoes, scriptures & spore hollow)
  ['native-torch', col(-64), 118], ['jungle-bloom', col(-58), 118], ['bones', col(-18), 138],
  ['scripture', col(-24), 138], ['native-torch', col(-10), 138], ['native-torch', col(12), 138], ['scripture', col(26), 138],
  ['jungle-bloom', col(60), 116], ['native-torch', col(64), 116],
  ['jungle-bloom', col(-10), 168], ['bones', col(0), 168], ['native-torch', col(12), 168],
  ['native-torch', col(-36), 198], ['jungle-bloom', col(-22), 198], ['scripture', col(-8), 198],
  ['jungle-bloom', col(14), 198], ['scripture', col(28), 198], ['native-torch', col(38), 198],

  // Caverns Tier 3 (deepstone ruins & Temple Forecourt)
  ['temple-column', col(-32), 264], ['tentacle-statue', col(-22), 264], ['native-torch', col(-14), 264],
  ['tentacle-statue', col(22), 264], ['temple-column', col(32), 264], ['native-torch', col(14), 264],
  ['temple-column', col(-38), 304], ['temple-arch', col(-24), 304], ['temple-brazier', col(-14), 304],
  ['serpent-relief', col(-32), 304],
  ['temple-brazier', col(14), 304], ['temple-arch', col(24), 304], ['temple-column', col(38), 304],

  // Temple Level 1 (Vestibule & Trap Corridors, floor 342)
  ['temple-brazier', col(-10), 342], ['temple-brazier', col(10), 342],
  ['serpent-relief', col(-50), 342], ['native-torch', col(-34), 342], ['temple-column', col(-20), 342],
  ['temple-column', col(20), 342], ['native-torch', col(36), 342], ['serpent-relief', col(50), 342],

  // Temple Level 2 (Grand Hall of Blades & Sub-Crypt, floors 398 & 426)
  ['temple-column', col(-52), 398], ['serpent-relief', col(-42), 398], ['native-torch', col(-30), 398],
  ['temple-brazier', col(-10), 398], ['temple-brazier', col(10), 398],
  ['native-torch', col(30), 398], ['serpent-relief', col(42), 398], ['temple-column', col(52), 398],
  ['native-torch', col(-10), 426], ['bones', col(0), 426], ['native-torch', col(10), 426],

  // Temple Level 3 (Labyrinth of Coils & Armory Crypt, floors 456 & 486)
  ['temple-column', col(-44), 456], ['tentacle-statue', col(-37), 456], ['native-torch', col(-20), 456],
  ['temple-arch', col(0), 456],
  ['native-torch', col(25), 456], ['tentacle-statue', col(36), 456], ['temple-column', col(43), 456],
  ['serpent-relief', col(-20), 486], ['temple-brazier', col(-4), 486], ['native-torch', col(12), 486],

  // Temple Level 4 (Pre-Sanctum Colonnade, floor 510)
  ['temple-column', col(-40), 510], ['tentacle-statue', col(-32), 510], ['temple-brazier', col(-20), 510],
  ['serpent-relief', col(0), 510],
  ['temple-brazier', col(20), 510], ['tentacle-statue', col(32), 510], ['temple-column', col(40), 510],

  // Grand Frog Cult Sanctum (centered idol at col(0), floor 564)
  ['temple-brazier', col(-48), 564], ['temple-column', col(-40), 564], ['tentacle-statue', col(-32), 564],
  ['scripture', col(-24), 564], ['temple-column', col(-16), 564], ['native-torch', col(-8), 564],
  ['cult-idol', col(0), 564],
  ['native-torch', col(8), 564], ['temple-column', col(16), 564], ['scripture', col(24), 564],
  ['tentacle-statue', col(32), 564], ['temple-column', col(40), 564], ['temple-brazier', col(48), 564],
];

export const jungleCaveCaches = [
  { id: 'jungle-cave-upper-cache', name: 'Native bone stash', column: col(-28), floor: 74, resource: 'poison-arrow', amount: 14 },
  { id: 'jungle-cave-scripture-cache', name: 'Overgrown relic chest', column: col(40), floor: 198, resource: 'iron', amount: 8 },
  { id: 'jungle-cave-temple-cache', name: 'Sunken temple chest', column: col(-62), floor: 398, resource: 'cobalt', amount: 6 },
  {
    id: 'jungle-temple-armory-cache',
    name: 'Temple armory coffer',
    column: col(6),
    floor: 486,
    resource: 'cobalt',
    amount: 7,
    bonusLoot: [{ id: 'poison-arrow', count: 16 }],
  },
  {
    id: 'jungle-sanctum-vault',
    name: 'Idol sanctum treasury',
    column: col(0),
    floor: 510,
    resource: 'cobalt',
    amount: 8,
    bonusLoot: [{ id: 'ancient-coins', count: 10 }],
  },
];

// Wild chests distributed across both Caverns and Sunken Temple (id, column, floor, lootTable).
export const jungleCaveWildChestSpots = [
  ['wild-jungle-west-grotto', col(-68), 118, 'jungle-cave'],
  ['wild-jungle-spore-hollow', col(-12), 168, 'jungle-cave'],
  ['wild-jungle-east-grotto', col(68), 116, 'jungle-cave'],
  ['wild-jungle-forecourt', col(-40), 304, 'jungle-cave'],
  ['wild-temple-west-corridor', col(-62), 342, 'jungle-temple'],
  ['wild-temple-east-corridor', col(62), 342, 'jungle-temple'],
  ['wild-temple-subcrypt', col(-12), 426, 'jungle-temple'],
  ['wild-temple-coil-east', col(62), 456, 'jungle-temple'],
  ['wild-temple-sanctum-west', col(-50), 564, 'jungle-temple'],
];

// [id, kind, column, floor, respawnDelay]
export const jungleCaveMobs = [
  // Overgrown Jungle Caverns
  ['jungle-shaman-1', 'shaman', col(-32), 74, 52],
  ['jungle-serpent-upper', 'jade-serpent', col(28), 64, 48],
  ['jungle-shaman-2', 'shaman', col(24), 138, 52],
  ['jungle-brute-cavern', 'tribal-brute', col(-20), 138, 55],
  ['jungle-shaman-3', 'shaman', col(-14), 198, 52],
  ['jungle-serpent-vault', 'jade-serpent', col(18), 186, 48],
  ['jungle-worm-mid', 'worm', col(0), 220, 55],
  ['jungle-cave-frog-deep', 'cave-frog', col(-26), 264, 55],
  ['jungle-forecourt-brute', 'tribal-brute', col(24), 304, 55],

  // Sunken Jungle Temple
  ['jungle-serpent-vestibule-w', 'jade-serpent', col(-40), 335, 48],
  ['jungle-guardian-east', 'temple-guardian', col(38), 342, 60],
  ['jungle-cave-frog-1', 'cave-frog', col(-24), 398, 55],
  ['jungle-guardian-blades', 'temple-guardian', col(26), 398, 60],
  ['jungle-worm-deep', 'worm', col(0), 416, 55],
  ['jungle-cave-frog-2', 'cave-frog', col(28), 456, 55],
  ['jungle-serpent-coils', 'jade-serpent', col(-38), 446, 48],
  ['jungle-guardian-crypt', 'temple-guardian', col(-4), 486, 60],
  ['jungle-cave-frog-3', 'cave-frog', col(-14), 510, 55],
  ['jungle-guardian-antechamber', 'temple-guardian', col(26), 510, 60],

  // Grand Frog Cult Sanctum (6 praying frogs symmetric around idol + High Priest boss)
  ['jungle-frog-cultist-1', 'frog', col(-18), 564, 60],
  ['jungle-frog-cultist-2', 'frog', col(-12), 564, 60],
  ['jungle-frog-cultist-3', 'frog', col(-6), 564, 60],
  ['jungle-frog-cultist-4', 'frog', col(6), 564, 60],
  ['jungle-frog-cultist-5', 'frog', col(12), 564, 60],
  ['jungle-frog-cultist-6', 'frog', col(18), 564, 60],
  ['jungle-temple-high-priest', 'temple-priest', col(0), 564, 90],
];
