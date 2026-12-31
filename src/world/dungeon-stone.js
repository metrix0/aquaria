import { TILE } from './generation.js';

// Follow the sloping rock beds through the cross galleries. The upper vaults
// retain their brickwork. By the core, both outer routes expose the same seam.
export const MINERAL_STEPS = 16;
export function mineralDepth(column, row) {
  if (column < -40 || column > 186 || row < 436 || row > 624) return 0;
  if (row >= 490) return Math.min(MINERAL_STEPS, (625 - row) * 2);
  const offset = 5 * Math.sin(column * .115) + 2 * Math.cos(column * .37);
  const t = Math.min(1, Math.max(0, (row + offset - 443) / 40));
  return Math.round(MINERAL_STEPS * t * t * (3 - 2 * t));
}

// These veins belong to the back wall. Use the same orange mineral as the
// harvestable spears, but leave the bright tips and free-standing fans to them.
// Plot each fracture through the actual openings, in island tile coordinates.
// Spears grow from the indexed bend in the fault, in local pixel coordinates.
function vein(level, path, spears) {
  const [cx, cy] = path[spears[0][0]];
  const ends = spears.map(([i, dx, dy]) => [path[i][0] + dx / TILE, path[i][1] + dy / TILE]);
  const points = [...path, ...ends];
  const xs = points.map(p => p[0]), ys = points.map(p => p[1]);
  const x = Math.round((Math.min(...xs) + Math.max(...xs)) / 2);
  // Include the surrounding stone up to the next ledge behind the vein.
  const hanging = spears[0][2] > 0;
  const floor = Math.ceil(Math.max(...ys)) + (hanging ? 2 : 8);
  const radius = Math.ceil(Math.max(x - Math.min(...xs), Math.max(...xs) - x)) + 1;
  const height = floor - Math.floor(Math.min(...ys)) + (hanging ? 7 : 1);
  const seam = path.map(([col,row]) => [(col-x)*TILE, (row-floor+.5)*TILE]);
  return { x, floor, radius, height, seam, spears, light: [cx, cy, level] };
}

export const pockets = [
  // A few chips in the mortar above the crossing give way to long spears.
  vein(24, [[-6,441],[-3,443],[1,442],[4,443],[7,441]],
    [[1,21,19,4],[2,7,18,3]]),
  vein(28, [[26,455],[30,454],[32,452],[36,453],[38,451]],
    [[2,21,22,4],[2,3,16,3],[1,24,-3,3]]),
  vein(28, [[89,442],[92,444],[96,443],[99,445],[104,444]],
    [[2,-6,28,5],[2,11,21,3],[3,23,-6,3]]),
  vein(34, [[118,477],[123,471],[126,469],[130,470],[132,471],[133,474]],
    [[2,35,-62,10],[2,9,-43,6],[3,34,-26,5],[1,5,-21,4]]),
  { x: 67, floor: 488, radius: 15, height: 18, light: [67,482,48] },
  // West. Keep the working edge of the wall clear where the player runs.
  vein(42, [[-22,487],[-18,486],[-16,487],[-12,485],[-8,486],[-3,484]],
    [[3,-23,84,13],[3,-49,39,7],[2,-5,48,8],[4,16,22,4],[1,-19,14,4]]),
  vein(35, [[31,508],[33,511],[36,510],[39,512],[42,511],[47,512],[51,510]],
    [[2,52,41,10],[2,13,42,7],[4,31,11,5],[5,12,32,4]]),
  vein(36, [[55,511],[59,508],[63,509],[65,507],[71,506]],
    [[2,27,-35,7],[2,42,-8,5],[1,-14,20,4]]),
  vein(43, [[-12,550],[-8,548],[-5,545],[0,545],[3,546],[7,546],[13,550]],
    [[3,60,-83,14],[3,71,-44,9],[3,12,-58,8],[2,-19,-52,8],[4,54,-29,6],[5,63,-22,5]]),
  vein(38, [[33,568],[38,566],[41,567],[44,565],[48,566],[52,564],[56,565]],
    [[4,40,54,11],[4,6,37,6],[5,19,64,8],[1,25,-3,4]]),
  vein(42, [[-12,575],[-8,574],[-6,575],[-1,573],[4,574],[8,572]],
    [[3,-37,54,10],[3,-9,42,7],[4,43,8,5],[1,-9,24,3]]),
  vein(47, [[-19,594],[-13,592],[-11,593],[-7,591],[-4,592],[0,590],[6,592]],
    [[3,7,96,13],[3,-24,57,8],[2,-31,23,6],[4,-29,33,7],[5,29,16,5]]),
  vein(36, [[14,605],[17,603],[20,604],[24,602],[27,603],[34,601]],
    [[4,39,23,6],[4,12,37,7],[3,9,27,5],[1,-16,21,4]]),
  // East. The vein travels under the vault, then cuts across the last arch.
  vein(43, [[87,492],[90,495],[93,495],[96,497],[99,497],[101,499],[105,499]],
    [[3,-35,90,13],[3,-8,59,8],[2,-54,52,9],[4,-20,42,6],[5,6,28,4]]),
  vein(41, [[116,529],[121,526],[125,526],[129,524],[134,525],[138,530]],
    [[3,-37,-82,13],[3,-6,-63,8],[3,-51,-34,7],[1,18,-38,6],[4,38,-17,4]]),
  vein(45, [[80,560],[84,555],[87,554],[91,551],[94,552],[99,552],[103,554],[108,555]],
    [[3,47,-59,11],[3,12,-32,7],[4,55,-37,8],[2,-13,-35,6],[5,48,-26,5]]),
  vein(38, [[123,552],[127,555],[131,556],[134,556],[137,556],[140,558]],
    [[1,23,45,9],[1,-7,26,5],[2,19,27,5]]),
  vein(43, [[149,572],[153,573],[157,571],[161,572],[164,570],[168,571],[172,569]],
    [[4,-22,64,12],[4,-49,44,8],[5,-11,39,5],[2,29,-28,5]]),
  vein(46, [[129,594],[134,592],[138,593],[142,592],[145,590],[149,590],[154,586]],
    [[3,52,-50,11],[3,19,-61,8],[3,73,-12,7],[2,-15,-43,6],[4,22,-29,5]]),
  vein(40, [[103,606],[107,599],[111,596],[114,595],[116,594],[120,595]],
    [[2,22,-62,10],[2,-5,-35,6],[1,13,-39,6],[3,27,-19,5]]),
  { x: 67, floor: 612, radius: 5, height: 12, side: 1, light: [67,607,40] },
  { x: 94, floor: 612, radius: 5, height: 12, side: -1, light: [94,606,40] },
];
export const mineralFaces = pockets.map(p => p.light);
