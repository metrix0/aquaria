import { JUNGLE_CAVE_STRUCTURE_KINDS, drawJungleCaveStructure } from './jungle-cave-art.js';
import { mineDecks } from './world/island-cave.js';
import { WEST_EXTENSION } from './world/generation.js';
import { drawMinerLamp, drawPennant, drawSeal } from './relic-art.js';

function hoist(rect, polygon, x, y, time) {
  // A seized pulley, a snapped rope and a bucket still swinging on the other line.
  for (const side of [-1, 1]) {
    const px = x + side * 24;
    rect(px - 6, y - 89, 12, 10, '#3a3440');
    rect(px - 4, y - 91, 8, 14, '#51454b');
    rect(px - 4, y - 88, 8, 8, '#ad7546');
    rect(px - 3, y - 87, 6, 6, '#573e3b');
    rect(px - 1, y - 85, 2, 2, '#dfb676');
    for (let rise = 27; rise < 77; rise += 6) rect(px - 1, y - rise, 2, 1, '#533e39');
  }
  rect(x + 29, y - 84, 1, 16, '#bf9565');
  rect(x + 28, y - 68, 1, 3, '#bf9565');
  rect(x + 30, y - 68, 1, 5, '#bf9565');
  const bx = x - 30 + Math.round(3 * Math.sin(time * 1.6));
  polygon([[x - 31, y - 84], [x - 30, y - 84], [bx + 1, y - 59], [bx, y - 59]], '#bd976b');
  polygon([[bx, y - 61], [bx - 6, y - 56], [bx - 4, y - 49], [bx + 4, y - 49], [bx + 6, y - 56]], '#423a42');
  rect(bx - 4, y - 56, 8, 6, '#89614a');
  rect(bx - 6, y - 57, 12, 2, '#aa9476');
  rect(bx - 4, y - 52, 8, 1, '#483d40');
  rect(bx - 3, y - 55, 1, 5, '#c99056');
}

// Stay inside the renderer's five-by-four tile clipping window. Darker
// recesses separate the ruins from the walkable edges of the foreground.
const halls = {
  shade: '#272539', stone: '#50516c', rim: '#8986a0', face: '#656983',
  brass: '#c7965d', patina: '#80604e', core: '#9fcabc',
};
const abyss = {
  shade: '#2a2332', stone: '#49435a', rim: '#a18581', face: '#655763',
  brass: '#d69149', patina: '#8f5241', core: '#ffbf68',
};

function flutedColumn(rect, x, y, height, p) {
  const top = y - height;
  rect(x - 6, top, 13, height, p.shade);
  rect(x - 5, top, 9, height, p.stone);
  rect(x - 5, top, 1, height, p.rim);
  rect(x + 2, top, 1, height, p.face);
  rect(x - 3, top + 5, 3, height - 12, p.shade);
  rect(x - 2, top + 6, 1, height - 15, p.stone);
  // A cracked course interrupts the fluting.
  const joint = top + 14 + (x & 7);
  rect(x - 5, joint, 10, 1, p.shade);
  rect(x - 5, joint + 1, 3, 1, p.rim);
  rect(x + 3, joint - 2, 2, 2, p.shade);
  for (const at of [top, y - 6]) {
    rect(x - 9, at, 19, 6, p.shade);
    rect(x - 8, at + 1, 16, 3, p.face);
    rect(x - 8, at + 1, 10, 1, p.rim);
    rect(x - 7, at + 4, 15, 1, p.patina);
    rect(x - 6, at + 4, 5, 1, p.brass);
  }
  drawSeal(rect, x - 1, top + 8, p.shade, p.patina, p.brass);
}

// Mineral seams fill old mortar, darker and flatter than mineable gems.
function amberSeam(rect, x, y, slope = 1) {
  for (let i = 0; i < 7; i++) {
    const dx = x + slope * (Math.floor(i * 1.4) - 4 - (i % 2) * 2);
    rect(dx - 1, y + 2 * i, 4, 3, '#703e3b');
    rect(dx, y + 2 * i, 2, 2, i === 3 ? '#ffcb76' : '#d47c42');
  }
  rect(x + (slope > 0 ? 0 : -5), y + 5, 5, 1, '#ae6747');
  rect(x + (slope > 0 ? 3 : -4), y + 3, 2, 2, '#ae6747');
}

function ruin(rect, polygon, kind, x, y, p, time) {
  const deep = p === abyss;
  if (kind === 'pillar') {
    flutedColumn(rect, x, y, 54, p);
    rect(x - 11, y - 56, 23, 2, p.face);
    rect(x - 9, y - 58, 14, 2, p.stone);
    rect(x - 7, y - 59, 8, 1, p.rim);
    if (deep) amberSeam(rect, x, y - 32);
    else drawPennant(rect, x + 12, y - 53, time, 1, '#354669', '#202b4a', p.brass);
    return;
  }
  if (kind === 'gate') {
    // The portcullis is stuck halfway up, with teeth sheared off at the centre.
    rect(x - 21, y - 43, 43, 43, '#100f2199');
    rect(x - 13, y - 50, 27, 9, '#141423');
    for (let i = -2; i <= 2; i++) {
      const bx = x + i * 6, h = 18 + Math.abs(i) * 4;
      rect(bx - 1, y - 47, 3, h, p.shade);
      rect(bx - 1, y - 47, 1, h - 2, p.face);
      rect(bx, y - 47 + h, 1, 2, p.patina);
    }
    rect(x - 15, y - 37, 31, 3, p.shade);
    rect(x - 14, y - 37, 28, 1, p.patina);
    drawSeal(rect, x, y - 36, p.shade, p.patina, p.core);
  }
  for (const side of [-1, 1]) {
    const post = x + 24 * side;
    flutedColumn(rect, post, y, 42, p);
    // Taper the two half-arches into a high, pointed keystone.
    const point = (dx, rise) => [x + side * dx, y - rise];
    polygon([point(32,42), point(23,53), point(0,64), point(0,51),
      point(11,46), point(16,39), point(16,35), point(22,40)], p.shade);
    polygon([point(30,42), point(21,53), point(0,63), point(0,54),
      point(12,48), point(16,42)], p.face);
    polygon([point(30,42), point(21,53), point(0,63), point(0,61),
      point(20,52), point(28,42)], p.rim);
    rect(x + side * 15 - 1, y - 56, 2, 7, p.shade);
    rect(x + side * 21 - 2, y - 47, 5, 2, p.patina);
    rect(x + side * 21 - 1, y - 47, 2, 1, p.brass);
    if (deep) amberSeam(rect, post, y - (side > 0 ? 31 : 23), side);
  }
  rect(x - 5, y - 64, 11, 11, p.shade);
  rect(x - 4, y - 63, 9, 2, p.brass);
  drawSeal(rect, x, y - 57, p.shade, p.brass, p.core);
  const side = kind === 'gate' ? 1 : -1;
  if (!deep) drawPennant(rect, x + side * 33, y - 40, time, side, '#933f4b', '#54263e', p.brass);
  rect(x - side * 35 - 3, y - 2, 7, 2, p.stone);
  rect(x - side * 35 - 1, y - 3, 4, 1, p.rim);
}

function ruinLamp(rect, x, y, p, time) {
  // Align the glass with LAMP_LIGHT's (-7,-20) origin.
  rect(x - 4, y - 4, 10, 4, p.shade);
  rect(x - 3, y - 4, 7, 1, p.brass);
  rect(x - 1, y - 32, 4, 28, p.shade);
  rect(x, y - 32, 1, 28, p.patina);
  rect(x - 9, y - 31, 13, 2, p.shade);
  rect(x - 8, y - 31, 10, 1, p.brass);
  rect(x - 7, y - 29, 1, 4, p.brass);
  rect(x - 14, y - 27, 15, 15, '#ffa2511a');
  rect(x - 11, y - 25, 9, 11, p.shade);
  rect(x - 9, y - 26, 5, 13, p.patina);
  rect(x - 10, y - 23, 7, 7, p === abyss ? '#ee8739' : '#eca355');
  rect(x - 9, y - 22, 5, 5, '#ffd47e');
  const heat = Math.round(Math.sin(x + time * 7));
  rect(x - 8, y - 22 + heat, 3, 5 - heat, '#fff7bf');
  rect(x - 12, y - 24, 11, 1, p.brass);
  rect(x - 12, y - 16, 11, 1, p.brass);
  rect(x - 7, y - 13, 1, 2, p.brass);
}

export function drawCaveStructure(rect, polygon, structure, x, y, time = 0) {
  const { kind, postFeet = [0, 0] } = structure;
  if (JUNGLE_CAVE_STRUCTURE_KINDS.has(kind)) {
    drawJungleCaveStructure(rect, polygon, structure, x, y, time);
    return;
  }
  const column = structure.tx - WEST_EXTENSION;
  if (structure.floor >= 348 && structure.floor <= 610 && column >= -52 && column <= 177) {
    const palette = structure.floor >= 480 ? abyss : halls;
    if (kind === 'lamp') return ruinLamp(rect, x, y, palette, time);
    if (kind === 'arch' || kind === 'pillar' || kind === 'gate') {
      return ruin(rect, polygon, kind, x, y, palette, time);
    }
  }
  if (kind === 'skeleton') {
    polygon([[x - 19, y - 4], [x - 14, y - 7], [x - 9, y - 6], [x - 2, y - 1], [x - 15, y - 1]], '#72645b');
    rect(x + 7, y - 9, 9, 7, '#c7b393');
    rect(x + 12, y - 6, 2, 2, '#423b42');
    rect(x + 7, y - 4, 7, 3, '#aa987f');
    rect(x - 4, y - 4, 11, 2, '#d2bda1');
    for (let i = 0; i < 3; i++) rect(x - 4 + i * 3, y - 6, 1, 5, '#ad9b83');
    rect(x - 20, y - 1, 11, 1, '#9c8c7a');
    rect(x + 6, y - 12, 9, 4, '#9d7048');
    rect(x + 5, y - 9, 13, 1, '#d4a65c');
    drawMinerLamp(rect, x + 14, y - 11, false);
    polygon([[x - 24, y - 10], [x - 11, y - 3], [x - 12, y - 2], [x - 25, y - 8]], '#ad794f');
    polygon([[x - 28, y - 4], [x - 25, y - 11], [x - 20, y - 13], [x - 24, y - 8]], '#90878a');
  } else if (kind === 'lamp') {
    rect(x - 1, y - 23, 3, 23, '#664b43');
    rect(x - 7, y - 24, 9, 2, '#956749');
    rect(x - 14, y - 27, 14, 15, '#efb16426');
    rect(x - 10, y - 23, 7, 9, '#5f4d49');
    rect(x - 9, y - 22, 5, 6, '#f5be76');
    rect(x - 8, y - 21, 2, 3, '#ffe3a3');
    rect(x - 11, y - 24, 9, 2, '#a86b3e');
    rect(x - 11, y - 16, 9, 1, '#d5994c');
    rect(x - 7, y - 22, 1, 6, '#fff9c5');
    rect(x - 10, y - 19, 7, 1, '#b37441');
    const spark = (time * 9 + x) % 14;
    if (time && spark < 10) rect(x - 7 + Math.round(Math.sin(spark)), y - 24 - Math.floor(spark), 1, 1, '#ffdc89');
  } else if (kind === 'cart') {
    // Broken rails and a tipped ore truck sit beside the fork.
    rect(x - 31, y - 2, 49, 1, '#665958');
    rect(x + 21, y - 3, 7, 1, '#675756');
    for (const tie of [-27, -17, -7, 4, 14, 24]) rect(x + tie, y - 2, 4, 2, '#8a674d');
    polygon([[x - 18, y - 14], [x + 6, y - 18], [x + 3, y - 6], [x - 11, y - 4]], '#484148');
    polygon([[x - 16, y - 13], [x + 3, y - 16], [x + 1, y - 8], [x - 10, y - 6]], '#76584a');
    rect(x - 14, y - 12, 12, 1, '#a37c58');
    rect(x - 9, y - 6, 4, 4, '#423a40');
    rect(x, y - 7, 5, 5, '#423a40');
    rect(x + 2, y - 5, 1, 1, '#8c7671');
    polygon([[x + 10, y - 2], [x + 14, y - 6], [x + 19, y - 4], [x + 17, y - 1]], '#907261');
    for (const [i, dx] of [-13, -9, -4, 5, 12, 17, 22].entries()) {
      const top = y - [16, 18, 19, 6, 7, 5, 4][i];
      rect(x + dx, top, 4, 3, '#426476');
      rect(x + dx + 1, top - 1, 2, 3, '#6c9eab');
      rect(x + dx + 1, top - 1, 1, 1, Math.sin(time * 3 + i) > .93 ? '#dcffff' : '#88bec6');
    }
  } else if (kind === 'trestle') {
    rect(x - 33, y - 6, 67, 6, '#523d3d');
    rect(x - 33, y - 6, 67, 2, '#bd8c5d');
    for (const offset of [-28, -5, 19]) {
      rect(x + offset, y, 3, 23, '#62484a');
      polygon([[x + offset, y + 3], [x + offset + 3, y + 3],
        [x + offset + 20, y + 18], [x + offset + 17, y + 20]], '#78564c');
      rect(x + offset, y - 5, 2, 2, '#493535');
    }
  } else if (kind === 'headframe') {
    for (const [i, side] of [-60, 54].entries()) {
      const base = postFeet[i];
      rect(x + side, y - 116, 6, 116 + base, '#4d3635');
      rect(x + side + 1, y - 113, 2, 110 + base, '#936945');
      rect(x + side - 4, y + base - 6, 14, 6, '#664743');
    }
    for (const { rise } of mineDecks.headframe.slice(1)) {
      rect(x - 66, y - rise, 132, 5, '#76533f');
      rect(x - 63, y - rise, 126, 1, '#b48552');
      if (rise > 47) {
        const braceEnd = rise === 116 ? 83 : 47;
        for (const side of [-1, 1]) {
          const beam = x + side * 57;
          polygon([[beam, y - rise + 5], [x + side * 24, y - braceEnd],
            [x + side * 33, y - braceEnd], [beam, y - rise + 12]], '#63453b');
        }
      }
    }
    rect(x - 25, y - 84, 2, 64, '#967c60');
    rect(x + 22, y - 84, 2, 64, '#967c60');
    rect(x - 26, y - 22, 52, 4, '#684841');
    rect(x - 25, y - 23, 50, 1, '#ab8455');
    const climbHeight = mineDecks.headframe.at(-1).rise;
    for (const rail of [-11, 8]) rect(x + rail, y - climbHeight, 2, climbHeight, '#805c48');
    for (let rung = 4; rung < climbHeight; rung += 8) rect(x - 10, y - rung, 20, 2, '#a37956');
    hoist(rect, polygon, x, y, time);
    for (const side of [-59, 55]) {
      for (const { rise } of mineDecks.headframe.slice(1)) {
        rect(x + side - 2, y - rise, 8, 6, '#403c43');
        rect(x + side - 1, y - rise + 1, 6, 4, '#746058');
        rect(x + side + 1, y - rise + 2, 2, 2, '#d3a569');
      }
    }
  } else if (kind === 'shaft' || kind === 'worksite') {
    for (const side of [-29, 24]) {
      rect(x + side, y - 48, 5, 48, '#665048');
      rect(x + side, y - 47, 1, 46, '#a98762');
    }
    rect(x - 35, y - 49, 69, 5, '#8b684f');
    rect(x - 34, y - 48, 66, 1, '#b4895b');
    polygon([[x - 29, y - 35], [x - 19, y - 46], [x - 14, y - 46], [x - 29, y - 30]], '#856654');
    polygon([[x + 25, y - 35], [x + 14, y - 46], [x + 10, y - 46], [x + 25, y - 30]], '#856654');
    if (kind === 'shaft') {
      rect(x - 8, y - 43, 2, 43, '#9b7957');
      rect(x + 6, y - 43, 2, 43, '#9b7957');
      for (let i = 3; i < 44; i += 7) rect(x - 7, y - i, 14, 2, '#846950');
      rect(x + 17, y - 24, 14, 9, '#533c3d');
      rect(x + 18, y - 23, 12, 7, '#a4714c');
      rect(x + 23, y - 22, 2, 3, '#ffe1a4');
      polygon([[x + 20, y - 20], [x + 28, y - 20], [x + 24, y - 17]], '#ffe1a4');
    } else {
      rect(x - 14, y - 8, 24, 5, '#866350');
      rect(x - 10, y - 5, 2, 5, '#654a42');
      rect(x + 5, y - 5, 2, 5, '#654a42');
      rect(x + 15, y - 10, 8, 10, '#a17b53');
      rect(x + 15, y - 3, 8, 1, '#766260');
      // Pinned survey with a route to the blue vein seen in the overturned cart.
      rect(x - 17, y - 34, 22, 16, '#554343');
      rect(x - 16, y - 35, 20, 15, '#c39a67');
      rect(x - 15, y - 34, 17, 12, '#dfbc83');
      rect(x - 14, y - 33, 2, 2, '#805547');
      rect(x, y - 33, 2, 2, '#805547');
      rect(x - 14, y - 25, 7, 1, '#975d42');
      rect(x - 8, y - 30, 1, 5, '#975d42');
      rect(x - 7, y - 30, 5, 1, '#975d42');
      rect(x - 3, y - 31, 3, 3, '#426476');
      rect(x - 2, y - 31, 1, 1, '#88bec6');
      rect(x - 11, y - 10, 12, 2, '#d5b17c');
      rect(x - 12, y - 11, 3, 4, '#f4d99f');
      rect(x + 5, y - 13, 3, 5, '#bb8652');
      rect(x + 6, y - 15, 1, 3, '#ffde89');
    }
  } else {
    const arch = kind === 'arch' || kind === 'gate';
    if (kind === 'gate') {
      rect(x - 19, y - 45, 38, 45, '#211b2d');
      for (let bar = -16; bar <= 16; bar += 8) {
        rect(x + bar, y - 45, 3, 38 + Math.abs(bar) % 7, '#423a56');
        rect(x + bar, y - 43, 1, 31, '#62506e');
      }
      rect(x - 19, y - 26, 18, 3, '#76627a');
      rect(x + 6, y - 24, 13, 3, '#58516b');
    }
    for (const offset of arch ? [-25, 17] : [-5]) {
      rect(x + offset - 2, y - 47, 13, 5, '#625875');
      for (let sy = -42; sy < 0; sy += 7) {
        rect(x + offset, y + sy, 10, 6, '#504660');
        rect(x + offset, y + sy, 1, 5, '#706583');
        rect(x + offset + 8, y + sy + 1, 2, 4, '#3d3650');
      }
      rect(x + offset - 3, y - 3, 16, 3, '#70627d');
      rect(x + offset + 3, y - 41, 3, 31, '#342e44');
      for (let i = 0; i < 3; i++) {
        drawSeal(rect, x + offset + 4, y - 36 + 11 * i, '#302a40', '#9e785a', '#849da2');
      }
      rect(x + offset - 1, y - 7, 12, 2, '#a5805e');
      rect(x + offset - 1, y - 45, 12, 1, '#d2a668');
    }
    if (arch) {
      polygon([[x - 27, y - 46], [x - 19, y - 58], [x - 8, y - 62], [x + 10, y - 62],
        [x + 22, y - 55], [x + 28, y - 46], [x + 18, y - 47], [x + 10, y - 54],
        [x - 8, y - 54], [x - 17, y - 47]], '#675a77');
      rect(x - 3, y - 63, 7, 10, '#9380a0');
      rect(x - 2, y - 62, 5, 1, '#b29eb3');
      for (const side of [-1, 1]) {
        rect(x + side * 10 - 3, y - 58, 7, 2, '#aa8765');
        rect(x + side * 16 - 2, y - 55, 5, 2, '#926951');
        rect(x + side * 20 - 2, y - 52, 4, 2, '#846651');
      }
      drawSeal(rect, x, y - 58, '#342843', '#ebb670', '#90edd4');
      drawPennant(rect, x - 10, y - 50, time, -1, '#8b3d50', '#592e49', '#daa36b');
      if (kind === 'gate') drawSeal(rect, x + 1, y - 25, '#382938', '#b78556', '#e1b56b');
    }
  }
}
