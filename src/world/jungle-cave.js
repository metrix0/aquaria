import { JUNGLE_ISLAND } from './jungle-village.js';
import { MATERIAL } from '../content.js';

const CENTER = JUNGLE_ISLAND.center;

export const JUNGLE_CAVE = Object.freeze({
  center: CENTER,
  entry: CENTER,
  entryFloor: 31,
  halfSpan: 76,
  mossStartRow: 30,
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

export const JUNGLE_BANYAN_HEART = Object.freeze({
  column: col(14),
  floor: 178,
  radius: 22,
});

// ============================================================================
// PART A — OVERGROWN JUNGLE CAVERNS (rows 23..307)
// Organic, asymmetric, interconnected jungle warrens + Sunken Banyan Heart.
// Cross-sections are [column, walking floor, headroom].
// ============================================================================

const entryRoom = [
  [col(-10), 31, 6], [col(-5), 31, 7], [col(0), 31, 8], [col(6), 31, 7], [col(12), 31, 6],
];

const westJungleCaves = [
  // Branch 1: Upper-west sinkhole descent & moss ledge
  [[col(-9), 31, 6], [col(-16), 39, 9], [col(-24), 48, 12], [col(-34), 56, 13], [col(-44), 58, 10]],
  [[col(-54), 60, 8], [col(-46), 58, 14], [col(-36), 58, 17], [col(-26), 60, 14], [col(-18), 65, 11]],
  // Outer west root canyon & iron alcove (floor 106)
  [[col(-72), 106, 9], [col(-65), 106, 15], [col(-56), 104, 16], [col(-49), 92, 13], [col(-42), 77, 11], [col(-36), 58, 11]],
  // West Tier-2 corridor (holds concealed false-ground chute #1 at cols -26..-24, floor 132)
  [[col(-58), 104, 12], [col(-52), 114, 13], [col(-44), 126, 13], [col(-34), 132, 13], [col(-20), 132, 13], [col(-10), 134, 12]],
  // Outer west spore switchback -> Blossom Hollow (floor 162)
  [[col(-56), 132, 11], [col(-64), 146, 13], [col(-68), 160, 14], [col(-58), 162, 13], [col(-46), 162, 12]],
  // Concealed Spore Amber Pocket below false-ground #1 (carved rows 143..153; solid ceiling 132..142)
  [[col(-48), 162, 11], [col(-38), 156, 11], [col(-28), 154, 11], [col(-16), 154, 11], [col(-6), 160, 11]],
  // Lower west mossy canyon & root shrine gallery (floor 204)
  [[col(-62), 162, 12], [col(-66), 182, 14], [col(-60), 198, 15], [col(-48), 204, 16], [col(-30), 204, 15], [col(-16), 200, 13]],
  // Deepstone west statue gallery (floor 258; hosts earliest tentacle-statue inside 230..290)
  [[col(-48), 204, 13], [col(-56), 226, 15], [col(-58), 246, 15], [col(-48), 258, 16], [col(-32), 258, 17], [col(-20), 256, 14]],
  // Deep west descent through required (center - 30, 285) into Temple Forecourt (304)
  [[col(-44), 258, 14], [col(-36), 274, 15], [col(-30), 288, 16], [col(-22), 298, 16], [col(-10), 304, 16]],
];

const eastJungleCaves = [
  // Asymmetric steeper eastern chasm & hanging moss ledge (floor 70..86)
  [[col(10), 31, 6], [col(17), 42, 11], [col(26), 54, 13], [col(38), 66, 14], [col(50), 70, 12]],
  [[col(44), 70, 12], [col(54), 74, 16], [col(65), 84, 15], [col(72), 86, 10]],
  // Eastern waterfall canyon & cobalt cliffside pocket (floor 122..144)
  [[col(62), 84, 12], [col(66), 104, 15], [col(62), 122, 15], [col(50), 138, 14], [col(36), 144, 13]],
  [[col(60), 122, 12], [col(68), 122, 13], [col(74), 124, 9]],
  // Signature Cavern Landmark: Sunken Banyan Heart dome (centered at col(14), floor 178)
  [[col(-6), 160, 11], [col(2), 174, 16], [col(8), 178, 22], [col(14), 178, 27], [col(22), 178, 26], [col(30), 176, 19], [col(38), 166, 14], [col(46), 150, 12]],
  // East deep winding canyon & mineral alcove (floor 220 — staggered below west 204)
  [[col(30), 176, 14], [col(44), 192, 15], [col(56), 212, 15], [col(48), 220, 15], [col(34), 220, 14]],
  [[col(54), 214, 12], [col(64), 218, 12], [col(71), 222, 9]],
  // Deep east descent through required (center + 36, 283) into Temple Forecourt (304)
  [[col(48), 220, 14], [col(56), 240, 15], [col(54), 258, 16], [col(42), 270, 16], [col(36), 286, 17], [col(26), 298, 16], [col(14), 304, 15]],
];

const centralJungleCaves = [
  // Central sinkhole fissure descending right away into an upper bone hollow
  [[col(-4), 31, 6], [col(0), 42, 9], [col(6), 54, 12], [col(14), 62, 13], [col(24), 60, 12], [col(34), 66, 11]],
  // Diagonal upper cross-gallery bridging west shelf -> central skull hollow -> east canyon
  [[col(-26), 60, 11], [col(-14), 76, 13], [col(-4), 88, 16], [col(8), 90, 16], [col(20), 86, 14], [col(34), 92, 13], [col(48), 104, 12], [col(62), 116, 13]],
  // Central scripture gallery weaving through middle rock (avoids col -28..-20 at rows 132..142)
  [[col(-2), 90, 12], [col(6), 106, 13], [col(18), 114, 15], [col(28), 118, 14], [col(42), 132, 13], [col(52), 138, 12]],
  [[col(-12), 134, 11], [col(-4), 132, 13], [col(4), 132, 14], [col(14), 126, 13], [col(24), 118, 13]],
  // Central descent from Tier 2 into the Banyan Heart
  [[col(-14), 134, 11], [col(-8), 148, 12], [col(-2), 164, 13], [col(8), 178, 16]],
  // Mid-deep central worm fault linking west (204) -> central canyon (228) -> east (220)
  [[col(-34), 204, 13], [col(-22), 216, 14], [col(-8), 228, 17], [col(8), 228, 18], [col(22), 224, 15], [col(36), 220, 14]],
  // Deep ruined arch gallery bridging west statue tier (258) to east chasm (268)
  [[col(-32), 258, 14], [col(-16), 256, 16], [col(0), 254, 18], [col(16), 258, 17], [col(34), 268, 15], [col(46), 266, 13]],
  // Central Deepstone Ruin Vault breaking up the approach above the Forecourt
  [[col(-30), 288, 12], [col(-18), 282, 11], [col(-4), 280, 13], [col(10), 280, 13], [col(24), 284, 11], [col(36), 286, 12]],
  [[col(-8), 280, 10], [col(0), 292, 10], [col(8), 304, 14]],
  // Asymmetric Monumental Temple Forecourt (floor 304)
  [[col(-36), 304, 13], [col(-20), 304, 18], [col(0), 304, 22], [col(22), 304, 18], [col(38), 304, 13]],
];

// ============================================================================
// PART B — SUNKEN ZIGGURAT TEMPLE (rows 308..564)
// Stepped grand staircases, staggered asymmetric wings, concealed ambush crypts,
// and the vaulted Grand Frog Cult Sanctum (floor 564).
// ============================================================================

const templeZigguratUpper = [
  // Twin diagonal ceremonial stairways from Forecourt (304) into Narthex (336) & Guardhouse (346)
  [[col(-26), 304, 10], [col(-32), 312, 7], [col(-40), 322, 7], [col(-48), 332, 8], [col(-56), 336, 11]],
  [[col(24), 304, 10], [col(32), 314, 7], [col(42), 328, 7], [col(52), 340, 9], [col(60), 346, 11]],
  // West Outer Narthex (floor 336) stepping down into Central Vestibule (floor 342)
  [[col(-64), 336, 9], [col(-54), 336, 13], [col(-38), 336, 12], [col(-22), 338, 10]],
  [[col(-24), 338, 9], [col(-18), 342, 11]],
  // Central Vestibule of Braziers (floor 342, vaulted roof)
  [[col(-18), 342, 12], [col(-8), 342, 16], [col(0), 342, 19], [col(8), 342, 16], [col(18), 342, 12]],
  // East Guardhouse (floor 346 — asymmetric deeper offset)
  [[col(18), 342, 11], [col(26), 346, 11], [col(42), 346, 13], [col(58), 346, 13], [col(66), 346, 9]],
  // West Switchback Stairway -> Landing Terrace (356) -> Hall of Darts (floor 370)
  [[col(-54), 336, 7], [col(-64), 348, 6], [col(-72), 356, 8]],
  [[col(-74), 356, 8], [col(-66), 356, 8], [col(-58), 364, 7], [col(-50), 370, 9]],
  // West Hall of Darts (floor 370; concealed false-ground #2 at cols -38..-36)
  [[col(-64), 370, 9], [col(-50), 370, 11], [col(-32), 370, 11], [col(-18), 372, 10]],
  // East Upper Stairway from Guardhouse (346) -> Central Atrium (floor 384)
  [[col(42), 346, 7], [col(34), 356, 6], [col(26), 368, 7], [col(18), 382, 9]],
  [[col(-20), 370, 8], [col(-14), 378, 8], [col(-8), 384, 12]],
  // Central Sunken Ziggurat Atrium (floor 384, lofty stepped vault)
  [[col(-16), 384, 12], [col(-6), 384, 19], [col(4), 384, 22], [col(14), 384, 19], [col(24), 384, 13]],
];

const templeZigguratMid = [
  // Concealed Offering Crypt (floor 394) beneath West Hall of Darts (solid ceiling rows 370..382)
  [[col(-52), 394, 9], [col(-38), 394, 11], [col(-24), 394, 11], [col(-16), 386, 8], [col(-10), 384, 10]],
  // East Outer Switchback Stair -> East Blade Gallery (floor 398)
  [[col(54), 346, 7], [col(62), 358, 6], [col(70), 368, 8]],
  [[col(72), 368, 8], [col(66), 368, 7], [col(58), 382, 7], [col(50), 396, 10]],
  // Stepped bridge down from Central Atrium (384) -> East Blade Gallery (398)
  [[col(18), 384, 10], [col(24), 390, 8], [col(32), 398, 12]],
  // East Blade Gallery (floor 398, wide flat floor at cols 32..68 for Cave Frog test & saws) + Reliquary Spur
  [[col(28), 398, 13], [col(40), 398, 16], [col(54), 398, 15], [col(68), 398, 12]],
  [[col(64), 398, 9], [col(70), 392, 9], [col(75), 392, 7]],
  // Central Sunken Altar Crossroads breaking up the middle temple massif (414)
  [[col(-8), 414, 10], [col(4), 414, 12], [col(14), 414, 10], [col(22), 406, 8], [col(28), 398, 10]],
  [[col(-26), 434, 10], [col(-18), 424, 8], [col(-8), 414, 10]],
  // West Coil Switchback -> Hall of Coils (floor 434)
  [[col(-48), 394, 7], [col(-58), 406, 6], [col(-66), 416, 8]],
  [[col(-68), 416, 7], [col(-60), 426, 7], [col(-52), 434, 11]],
  // West Hall of Coils (floor 434) + Arched Cross-Gallery -> East Catacomb (floor 446)
  [[col(-60), 434, 10], [col(-44), 434, 14], [col(-26), 434, 15], [col(-10), 434, 12]],
  [[col(-14), 434, 9], [col(-4), 438, 8], [col(6), 444, 9], [col(14), 446, 11]],
  // East Outer Switchback from Blade Gallery (398) -> East Staggered Catacomb (floor 446)
  [[col(52), 398, 7], [col(62), 412, 6], [col(68), 422, 8]],
  [[col(70), 422, 8], [col(64), 422, 7], [col(56), 436, 7], [col(48), 446, 11]],
  // East Staggered Catacomb (floor 446; concealed false-ground #3 at cols +26..+28)
  [[col(10), 446, 11], [col(26), 446, 13], [col(44), 446, 14], [col(60), 446, 12]],
];

const templeZigguratLower = [
  // Concealed Serpent Ambush Crypt (floor 472) beneath East Catacomb (solid ceiling rows 446..459)
  [[col(14), 472, 10], [col(26), 472, 12], [col(38), 472, 12], [col(46), 476, 8], [col(54), 488, 7], [col(46), 504, 10]],
  // West Switchback Stairway -> Hidden Armory Vault (floor 472)
  [[col(-44), 434, 7], [col(-54), 448, 6], [col(-62), 458, 8]],
  [[col(-64), 458, 8], [col(-58), 458, 7], [col(-50), 468, 8], [col(-42), 472, 12]],
  [[col(-52), 472, 10], [col(-36), 472, 13], [col(-20), 472, 13], [col(-10), 472, 10]],
  // West Ceremonial Ramp & Inner Armory Steps -> Pre-Sanctum Colonnade (floor 504)
  [[col(-14), 472, 8], [col(-4), 482, 7], [col(8), 494, 8], [col(18), 504, 11]],
  [[col(-50), 472, 8], [col(-58), 486, 7], [col(-52), 498, 8], [col(-42), 504, 12]],
  // Pre-Sanctum Processional Colonnade (floor 504)
  [[col(-46), 504, 13], [col(-26), 504, 17], [col(0), 504, 19], [col(26), 504, 17], [col(48), 504, 13]],
];

const cultSanctuaryTier = [
  // Twin stepped Ziggurat switchback stairways down into the Grand Cult Sanctum (floor 564)
  [[col(-44), 504, 8], [col(-54), 518, 7], [col(-62), 532, 9]],
  [[col(-64), 532, 8], [col(-56), 544, 7], [col(-48), 558, 9], [col(-42), 564, 14]],
  [[col(46), 504, 8], [col(56), 518, 7], [col(62), 530, 9]],
  [[col(64), 530, 8], [col(56), 544, 7], [col(48), 558, 9], [col(42), 564, 14]],
  // Grand Frog Cult Sanctum (completely flat stone floor at row 564, stepped cathedral dome ceiling)
  [[col(-48), 564, 16], [col(-32), 564, 22], [col(-20), 564, 30], [col(0), 564, 34], [col(20), 564, 30], [col(32), 564, 22], [col(48), 564, 16]],
];

// Solid rock shelves & temple balcony altars inside tall vaulted rooms.
const rockLedges = [
  // Caverns shelves
  [[col(-10), 82, 1], [col(-4), 81, 2], [col(4), 81, 2], [col(10), 82, 1]],
  [[col(-14), 219, 1], [col(-6), 218, 2], [col(6), 218, 2], [col(14), 219, 1]],
  [[col(-8), 295, 1], [col(0), 294, 2], [col(8), 295, 1]],
  // Central Ziggurat Atrium raised altar balcony
  [[col(-4), 374, 1], [col(2), 373, 2], [col(8), 373, 2], [col(12), 374, 1]],
  // East Blade Gallery upper grapple perch
  [[col(40), 388, 1], [col(46), 387, 2], [col(52), 388, 1]],
  // Pre-Sanctum side balconies
  [[col(-30), 493, 1], [col(-24), 492, 2], [col(-18), 493, 1]],
  [[col(18), 493, 1], [col(24), 492, 2], [col(30), 493, 1]],
  // Grand Sanctum observer balconies
  [[col(-36), 549, 1], [col(-30), 548, 2], [col(-24), 549, 1]],
  [[col(24), 549, 1], [col(30), 548, 2], [col(36), 549, 1]],
];

// Concealed 3-tile brittle slabs flush in corridors over narrow rock-flanked ambush chutes.
const falseGroundBridges = [
  // Overgrown Caverns concealed chute -> Spore Amber Pocket (rows 133..142)
  [col(-26), 132], [col(-25), 132], [col(-24), 132],
  // West Hall of Darts concealed chute -> Offering Crypt (rows 371..382)
  [col(-38), 370], [col(-37), 370], [col(-36), 370],
  // East Staggered Catacomb concealed chute -> Serpent Ambush Crypt (rows 447..459)
  [col(26), 446], [col(27), 446], [col(28), 446],
];

// Narrow concealed chutes directly beneath each false-ground bridge (solid masonry flanks left & right).
const falseGroundChutes = [
  { cols: [col(-26), col(-25), col(-24)], top: 133, bottom: 143 },
  { cols: [col(-38), col(-37), col(-36)], top: 371, bottom: 383 },
  { cols: [col(26), col(27), col(28)], top: 447, bottom: 460 },
];

// Solid carved temple piers inside corridors (host dart traps & break sightlines).
const templePiers = [
  // Central Vestibule overhead masonry lintel blocks (clear 4 tiles of walking space below)
  [col(-13), 328, 337], [col(-12), 328, 337],
  [col(12), 328, 337], [col(13), 328, 337],
  // Pre-Sanctum flanking piers
  [col(-18), 488, 498], [col(-17), 488, 498],
  [col(17), 488, 498], [col(18), 488, 498],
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
  ...westJungleCaves,
  ...eastJungleCaves,
  ...centralJungleCaves,
  ...templeZigguratUpper,
  ...templeZigguratMid,
  ...templeZigguratLower,
  ...cultSanctuaryTier,
]);

for (const chute of falseGroundChutes) {
  for (const x of chute.cols) {
    const rows = dryBands.get(x) ?? new Set();
    for (let y = chute.top; y <= chute.bottom; y++) rows.add(y);
    dryBands.set(x, rows);
  }
}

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

// Short, purposeful ledge climbs that ALWAYS land flush on solid floor (zero mid-air dangling ropes/ladders).
function placeGroundedJungleClimbs(specs, bands) {
  const air = (x, y) => Boolean(bands.get(x)?.has(y));
  const routes = [];
  for (const [seedX, seedY, kind] of specs) {
    let best = null;
    for (let y = seedY - 12; y <= seedY + 12; y++) {
      for (let x = seedX - 10; x <= seedX + 10; x++) {
        if (!air(x, y - 1) || !air(x, y) || !air(x, y + 1)) continue;
        const edgeLeft = !air(x - 1, y) || !air(x - 1, y + 1);
        const edgeRight = !air(x + 1, y) || !air(x + 1, y + 1);
        if (!edgeLeft && !edgeRight) continue;
        let floorRow = null;
        for (let r = y + 7; r <= y + 26; r++) {
          let blocked = false;
          for (let check = y; check <= r; check++) {
            if (!air(x, check)) {
              blocked = true;
              break;
            }
          }
          if (blocked) break;
          if (!air(x, r + 1)) {
            floorRow = r - 1;
            break;
          }
        }
        if (floorRow == null) continue;
        const length = floorRow - y + 1;
        if (length < 7) continue;
        const score = Math.abs(y - seedY) * 0.9 + Math.abs(x - seedX) * 0.35 - length * 0.2;
        if (!best || score < best.score) {
          best = { x, top: y, bottom: floorRow, kind, score };
        }
      }
    }
    if (best && !routes.some((r) => Math.abs(r[0] - best.x) <= 2 && Math.abs(r[1] - best.top) <= 4)) {
      routes.push([best.x, best.top, best.bottom, best.kind]);
    }
  }
  return routes;
}

export const jungleCaveClimbs = placeGroundedJungleClimbs([
  // Cavern cliff shortcuts & balcony accesses
  [col(-44), 59, 'ladder'],
  [col(-18), 55, 'rope'],
  [col(50), 71, 'ladder'],
  [col(-46), 163, 'rope'],
  [col(38), 166, 'rope'],
  [col(-20), 257, 'rope'],
  [col(48), 221, 'rope'],
  // Temple balcony & short landing climbs (every temple tier is also connected by walked stone stairs)
  [col(-20), 339, 'ladder'],
  [col(14), 374, 'ladder'],
  [col(54), 388, 'ladder'],
  [col(-16), 493, 'ladder'],
  [col(32), 493, 'ladder'],
  [col(-22), 549, 'ladder'],
  [col(40), 549, 'ladder'],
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

export function isInJungleCaveRegion(x, y) {
  return y >= 26 && y <= JUNGLE_CAVE.sanctuaryFloor + 18 && protectsJungleCave(x, y);
}

// Dynamic carved masonry shell around every Temple room, diagonal staircase, and secret crypt.
const templeMasonry = new Map();
for (const [x, rows] of dryBands) {
  for (const y of rows) {
    if (y < JUNGLE_CAVE.templeStartRow) continue;
    for (let dx = -3; dx <= 3; dx++) {
      let colSet = templeMasonry.get(x + dx);
      if (!colSet) {
        colSet = new Set();
        templeMasonry.set(x + dx, colSet);
      }
      for (let dy = -3; dy <= 3; dy++) {
        if (y + dy >= JUNGLE_CAVE.templeStartRow) colSet.add(y + dy);
      }
    }
  }
}

/** True when (x, y) lies inside the carved stone masonry shell of the Sunken Jungle Temple. */
export function isJungleTempleMasonry(x, y) {
  if (y < JUNGLE_CAVE.templeStartRow) return false;
  return templeMasonry.get(x)?.has(y) ?? false;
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
  [col(-40), 58, 4, MATERIAL.iron],
  [col(66), 86, 4, MATERIAL.iron],
  [col(-64), 106, 4, MATERIAL.cobalt],
  [col(64), 122, 4, MATERIAL.cobalt],
  [col(-30), 204, 5, MATERIAL.cobalt],
  [col(48), 220, 5, MATERIAL.cobalt],
  [col(-44), 258, 5, MATERIAL.cobalt],
  [col(10), 304, 5, MATERIAL.cobalt],
];

// [kind, column, ty, extra?]
export const jungleCaveTraps = [
  // Overgrown Caverns: rising spikes & concealed false-ground pit
  ['spike', col(-32), 131],
  ['spike', col(-26), 153],
  ['spike', col(-42), 203],
  ['spike', col(4), 227],
  ['spike', col(-32), 257],
  ['spike', col(-22), 303],
  ['spike', col(18), 303],

  // Upper Temple: Narthex, Vestibule & Guardhouse (floors 336, 342, 346)
  ['dart', col(-12), 336, { dir: 1 }],
  ['dart', col(12), 336, { dir: -1 }],
  ['spear-drop', col(-44), 320],
  ['spear-drop', col(44), 333],
  ['flame-jet', col(-8), 341],
  ['flame-jet', col(8), 341],
  ['spike', col(-42), 335],
  ['spike', col(50), 345],

  // West Hall of Darts, Atrium, Blade Gallery & Offering Crypt (370, 384, 394, 398)
  ['dart', col(-65), 367, { dir: 1 }],
  ['spear-drop', col(-52), 359],
  ['spear-drop', col(-26), 360],
  ['flame-jet', col(-2), 383],
  ['flame-jet', col(12), 383],
  ['saw', col(48), 397, { span: 5, speed: 1.8 }],
  ['spear-drop', col(56), 378],
  ['spike', col(-32), 393],

  // West Hall of Coils, East Catacomb & Hidden Armory / Ambush Crypt (434, 446, 472)
  ['dart', col(-61), 431, { dir: 1 }],
  ['saw', col(-34), 433, { span: 6, speed: 1.85 }],
  ['flame-jet', col(-18), 433],
  ['spear-drop', col(-44), 420],
  ['flame-jet', col(36), 445],
  ['spear-drop', col(42), 432],
  ['spike', col(22), 471],
  ['spike', col(-24), 471],

  // Pre-Sanctum Processional Colonnade (floor 504)
  ['dart', col(-18), 497, { dir: -1 }],
  ['dart', col(18), 497, { dir: 1 }],
  ['saw', col(-34), 503, { span: 6, speed: 2.0 }],
  ['saw', col(26), 503, { span: 6, speed: 2.0 }],
  ['spear-drop', col(-10), 486],
  ['spear-drop', col(10), 486],
  ['flame-jet', col(-4), 503],
  ['flame-jet', col(4), 503],

  // Concealed 3-tile false-ground traps flush in floors
  ...falseGroundBridges.map(([column, ty]) => ['false-ground', column, ty]),
];

export const jungleCaveStructures = [
  // Caverns Entry & Upper Tiers
  ['native-torch', col(-5), 31], ['bones', col(1), 31], ['native-torch', col(6), 31],
  ['native-torch', col(-42), 58], ['jungle-bloom', col(-35), 58],
  ['bones', col(22), 60], ['native-torch', col(24), 60],
  ['native-torch', col(54), 74], ['jungle-bloom', col(65), 84],
  ['bones', col(6), 90], ['native-torch', col(9), 90],

  // Caverns Tier 2 (grottoes, scriptures & Banyan Heart)
  ['native-torch', col(-64), 106], ['jungle-bloom', col(-68), 106],
  ['scripture', col(-28), 132], ['native-torch', col(-21), 132], ['bones', col(-19), 132],
  ['jungle-bloom', col(-58), 162], ['native-torch', col(-52), 162],
  ['native-torch', col(-19), 154], ['bones', col(-29), 154],
  ['native-torch', col(12), 178], ['jungle-bloom', col(18), 178], ['scripture', col(24), 178],
  ['native-torch', col(64), 122], ['jungle-bloom', col(68), 122],
  ['scripture', col(-46), 204], ['native-torch', col(-36), 204],
  ['native-torch', col(-6), 228], ['bones', col(8), 228], ['native-torch', col(40), 220],

  // Caverns Deepstone & Temple Forecourt (first statue between rows 231..289)
  ['temple-column', col(-46), 258], ['tentacle-statue', col(-34), 258], ['native-torch', col(-30), 258],
  ['temple-column', col(-26), 304], ['temple-arch', col(-16), 304], ['temple-brazier', col(-8), 304],
  ['serpent-relief', col(0), 304],
  ['temple-brazier', col(8), 304], ['temple-arch', col(14), 304], ['temple-column', col(20), 304],

  // Upper Temple: Narthex (336), Vestibule (342), Guardhouse (346)
  ['serpent-relief', col(-48), 336], ['native-torch', col(-38), 336],
  ['temple-brazier', col(-10), 342], ['temple-arch', col(0), 342], ['temple-brazier', col(10), 342],
  ['temple-column', col(34), 346], ['native-torch', col(46), 346], ['serpent-relief', col(60), 346],

  // Hall of Darts (370), Central Atrium (384), Offering Crypt (394), East Blade Gallery (398)
  ['temple-column', col(-56), 370], ['native-torch', col(-44), 370], ['serpent-relief', col(-32), 370],
  ['tentacle-statue', col(-8), 384], ['temple-brazier', col(2), 384], ['temple-column', col(16), 384],
  ['native-torch', col(-42), 394], ['bones', col(-26), 394],
  ['temple-column', col(34), 398], ['serpent-relief', col(58), 398], ['temple-brazier', col(64), 398],

  // West Hall of Coils (434), East Catacomb (446), Armory & Ambush Crypt (472)
  ['temple-column', col(-52), 434], ['tentacle-statue', col(-24), 434], ['native-torch', col(-14), 434],
  ['native-torch', col(16), 446], ['temple-arch', col(36), 446], ['serpent-relief', col(54), 446],
  ['serpent-relief', col(-44), 472], ['temple-brazier', col(-32), 472], ['native-torch', col(-18), 472],
  ['native-torch', col(20), 472], ['temple-brazier', col(34), 472],

  // Pre-Sanctum Processional Colonnade (floor 504)
  ['temple-column', col(-40), 504], ['tentacle-statue', col(-30), 504], ['temple-brazier', col(-18), 504],
  ['native-torch', col(-12), 504], ['serpent-relief', col(0), 504], ['native-torch', col(12), 504],
  ['temple-brazier', col(18), 504], ['tentacle-statue', col(30), 504], ['temple-column', col(40), 504],

  // Grand Frog Cult Sanctum (centered idol at col(0), floor 564)
  ['temple-brazier', col(-42), 564], ['temple-column', col(-34), 564], ['tentacle-statue', col(-26), 564],
  ['scripture', col(-21), 564], ['temple-column', col(-15), 564], ['native-torch', col(-8), 564],
  ['cult-idol', col(0), 564],
  ['native-torch', col(8), 564], ['temple-column', col(15), 564], ['scripture', col(21), 564],
  ['tentacle-statue', col(26), 564], ['temple-column', col(34), 564], ['temple-brazier', col(42), 564],
];

export const jungleCaveCaches = [
  { id: 'jungle-cave-upper-cache', name: 'Native bone stash', column: col(-66), floor: 106, resource: 'poison-arrow', amount: 14 },
  { id: 'jungle-cave-scripture-cache', name: 'Overgrown relic chest', column: col(22), floor: 178, resource: 'iron', amount: 8 },
  { id: 'jungle-cave-temple-cache', name: 'Sunken temple chest', column: col(72), floor: 392, resource: 'cobalt', amount: 6 },
  {
    id: 'jungle-temple-armory-cache',
    name: 'Temple armory coffer',
    column: col(-36),
    floor: 472,
    resource: 'cobalt',
    amount: 7,
    bonusLoot: [{ id: 'poison-arrow', count: 16 }],
  },
  {
    id: 'jungle-sanctum-vault',
    name: 'Idol sanctum treasury',
    column: col(0),
    floor: 504,
    resource: 'cobalt',
    amount: 8,
    bonusLoot: [{ id: 'ancient-coins', count: 10 }],
  },
];

// Wild chests distributed across Caverns, Secret Crypts & Sunken Temple (id, column, floor, lootTable).
export const jungleCaveWildChestSpots = [
  ['wild-jungle-west-grotto', col(-68), 106, 'jungle-cave'],
  ['wild-jungle-spore-hollow', col(-20), 154, 'jungle-cave'],
  ['wild-jungle-east-grotto', col(67), 122, 'jungle-cave'],
  ['wild-jungle-forecourt', col(-20), 304, 'jungle-cave'],
  ['wild-temple-west-corridor', col(-62), 336, 'jungle-temple'],
  ['wild-temple-east-corridor', col(60), 346, 'jungle-temple'],
  ['wild-temple-subcrypt', col(-46), 394, 'jungle-temple'],
  ['wild-temple-coil-east', col(38), 472, 'jungle-temple'],
  ['wild-temple-sanctum-west', col(-44), 564, 'jungle-temple'],
];

// [id, kind, column, floor, respawnDelay]
export const jungleCaveMobs = [
  // Overgrown Jungle Caverns
  ['jungle-shaman-1', 'shaman', col(-42), 58, 52],
  ['jungle-serpent-upper', 'jade-serpent', col(26), 54, 48],
  ['jungle-shaman-2', 'shaman', col(7), 90, 52],
  ['jungle-brute-cavern', 'tribal-brute', col(-28), 132, 55],
  // jungle-shaman-3 requires >= 8 flat unobstructed walkable tiles to its right (Banyan Heart floor = 178)
  ['jungle-shaman-3', 'shaman', col(10), 178, 52],
  ['jungle-serpent-vault', 'jade-serpent', col(-56), 154, 48],
  ['jungle-giant-spider-west', 'giant-spider', col(-42), 118, 52],
  ['jungle-giant-spider-east', 'giant-spider', col(48), 148, 52],
  ['jungle-worm-mid', 'worm', col(0), 220, 55],
  ['jungle-forecourt-brute', 'tribal-brute', col(20), 304, 55],

  // Sunken Ziggurat Temple
  ['jungle-serpent-vestibule-w', 'jade-serpent', col(-40), 328, 48],
  ['jungle-guardian-east', 'temple-guardian', col(46), 346, 60],
  // First cave-frog requires >= 11 flat unobstructed walkable tiles to its right (East Blade Gallery 398)
  ['jungle-cave-frog-1', 'cave-frog', col(38), 398, 55],
  ['jungle-cave-frog-deep', 'cave-frog', col(-46), 258, 55],
  ['jungle-guardian-blades', 'temple-guardian', col(6), 384, 60],
  ['jungle-giant-spider-deep', 'giant-spider', col(-30), 360, 58],
  ['jungle-worm-deep', 'worm', col(0), 416, 55],
  ['jungle-cave-frog-2', 'cave-frog', col(22), 446, 55],
  ['jungle-serpent-coils', 'jade-serpent', col(-36), 426, 48],
  ['jungle-guardian-crypt', 'temple-guardian', col(-28), 472, 60],
  ['jungle-cave-frog-3', 'cave-frog', col(-26), 504, 55],
  ['jungle-guardian-antechamber', 'temple-guardian', col(22), 504, 60],

  // Grand Frog Cult Sanctum (6 praying frogs symmetric around idol + High Priest boss)
  ['jungle-frog-cultist-1', 'frog', col(-18), 564, 60],
  ['jungle-frog-cultist-2', 'frog', col(-12), 564, 60],
  ['jungle-frog-cultist-3', 'frog', col(-6), 564, 60],
  ['jungle-frog-cultist-4', 'frog', col(6), 564, 60],
  ['jungle-frog-cultist-5', 'frog', col(12), 564, 60],
  ['jungle-frog-cultist-6', 'frog', col(18), 564, 60],
  ['jungle-temple-high-priest', 'temple-priest', col(0), 564, 90],
];
