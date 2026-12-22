import { CAVE_SYSTEM, COLS, TILE, WATER_ROW, WEST_EXTENSION, groundAt } from './generation.js';
import { caveStructures, ROOT_GROVE } from './island-cave.js';
import { JUNGLE_CAVE, jungleCaveStructures } from './jungle-cave.js';
import { tileAt } from '../world.js';
import { POWERS } from '../gameplay/runes.js';

function shuffled(values, random) {
  const result = [...values];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

export function placeRunes(world, seed, receipts = {}) {
  let state = seed >>> 0;
  const random = () => ((state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296);
  const areas = new Map();
  function anchor(area, column, floor) {
    if (!areas.has(area)) areas.set(area, []);
    areas.get(area).push([column, floor]);
  }
  for (const [,x,y] of caveStructures) {
    if (y < 320 || y > 360) anchor(y < 320 ? 'mines' : 'underground', x, y);
  }
  for (const x of [-62,-52,-29,-20,-10]) anchor('grove', x, ROOT_GROVE.bank);
  for (const [,x,y] of jungleCaveStructures) anchor(y < JUNGLE_CAVE.templeStartRow ? 'jungle' : 'crypt', x, y);
  for (const c of CAVE_SYSTEM.chambers) anchor('flooded', c.x, Math.round(c.y + c.ry));
  for (let tx = 22; tx < COLS - 20; tx += 11) {
    if (groundAt(tx) > WATER_ROW + 8) anchor('sea', tx - WEST_EXTENSION, groundAt(tx));
  }

  world.runes = new Map();
  for (const [area, anchors] of areas) {
    const count = area === 'sea' ? 1 : 2 + Math.floor(random() * 2);
    let placed = 0;
    for (const [column, approximateFloor] of shuffled(anchors, random)) {
      if (placed === count) break;
      for (const offset of shuffled([-7,-5,-3,0,3,5,7], random)) {
        const tx = WEST_EXTENSION + column + offset;
        const floor = area === 'sea' ? groundAt(tx) : approximateFloor;
        if (area === 'sea' && floor < WATER_ROW + 6) continue;
        let row = floor - 8;
        while (row <= floor + 8 && (tileAt(world, tx, row) === 0 || tileAt(world, tx, row - 1) !== 0)) row++;
        if (row > floor + 8) continue;
        const x = (tx + .5) * TILE, y = row * TILE;
        const clear = [-1,0,1].every(dx => [1,2,3,4].every(dy => !tileAt(world,tx+dx,row-dy)));
        if (!clear || world.items.some(item => Math.abs(item.x-x) < (item.kind === 'rune' ? 8*TILE : 26) && Math.abs(item.y-y) < 64)) continue;
        const id = 'rune-' + area + '-' + placed++;
        const rune = { kind: 'rune', id, area, x, y, height: (3 + Math.floor(random()*2))*TILE,
          name: 'Tide stone', prompt: 'Read tide stone', mark: Math.floor(random()*8),
          offers: shuffled(Object.keys(POWERS),random).slice(0,3) };
        const saved = receipts?.[id];
        if (rune.offers.includes(saved?.power) && typeof saved.token === 'string') rune.receipt = {power:saved.power, token:saved.token};
        world.items.push(rune);
        world.fixtureIds.add(id);
        world.runes.set(id, rune);
        break;
      }
    }
  }
}
