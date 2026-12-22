import { CAVE_SYSTEM, COLS, TILE, WATER_ROW, WEST_EXTENSION, groundAt } from './generation.js';
import { caveStructures, GATEKEEPER_ARENA, ISLAND_CAVE, ROOT_GROVE } from './island-cave.js';
import { JUNGLE_BANYAN_HEART, JUNGLE_CAVE, jungleCaveStructures } from './jungle-cave.js';
import { tileAt } from '../world.js';
import { protectsWaterTemple } from './water-temple.js';
import { CORAL_RUIN_RADIUS } from './ocean-layout.js';
import { HELMET_WRECK_COLUMN, shipwreckOrigin, WRECK_HEIGHT, WRECK_WIDTH } from './shipwreck.js';
import { POWERS } from '../gameplay/runes.js';

function shuffled(values, random) {
  const result = [...values];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

// These original offers consumed four RNG draws per stone. Keep that sequence so
// changing the reward catalogue cannot move other stones or invalidate saved IDs.
const firstPowers = ['breath','spring','stone','pearl','feather'];

export function protectedRuneSite(world, x, y) {
  const column = Math.floor(x/TILE)-WEST_EXTENSION, floor = y/TILE;
  const near = (cx, cy, halfWidth, halfHeight) =>
    Math.abs(column-cx) <= halfWidth && Math.abs(floor-cy) <= halfHeight;
  if (column >= ROOT_GROVE.column-ROOT_GROVE.radius-3 && column <= ROOT_GROVE.approach+10 &&
      floor >= ROOT_GROVE.bank-26 && floor <= ROOT_GROVE.floor+5) return true;
  if (near(ISLAND_CAVE.camp, ISLAND_CAVE.campFloor, 15, 8) ||
      near(JUNGLE_BANYAN_HEART.column,JUNGLE_BANYAN_HEART.floor,JUNGLE_BANYAN_HEART.radius+4,18) ||
      near(JUNGLE_CAVE.sanctuaryCenter,JUNGLE_CAVE.sanctuaryFloor,51,25) ||
      near(JUNGLE_CAVE.entry,JUNGLE_CAVE.entryFloor,15,8) ||
      near(HELMET_WRECK_COLUMN,groundAt(HELMET_WRECK_COLUMN+WEST_EXTENSION),10,13) ||
      protectsWaterTemple(column,floor)) return true;
  if (column >= GATEKEEPER_ARENA.left-4 && column <= GATEKEEPER_ARENA.right+4 &&
      floor >= GATEKEEPER_ARENA.top-4 && floor <= GATEKEEPER_ARENA.floor+5) return true;
  if (column >= shipwreckOrigin.column-3 && column <= shipwreckOrigin.column+WRECK_WIDTH+3 &&
      floor >= shipwreckOrigin.row-3 && floor <= shipwreckOrigin.row+WRECK_HEIGHT+4) return true;
  if (jungleCaveStructures.some(([kind,c,r]) => kind === 'tentacle-statue' && near(c,r,6,8))) return true;
  return world.items.some(item => {
    if (item.kind === 'ocean-landmark') return Math.abs(x-item.x) < item.radius+2*TILE &&
      y > item.topY-TILE && y < item.bottomY+5*TILE;
    return item.kind === 'coral-ruin' && Math.abs(x-item.x) < CORAL_RUIN_RADIUS+2*TILE && Math.abs(y-item.y)<8*TILE;
  });
}

function siteAt(world, area, column, approximateFloor, offset) {
  const tx = WEST_EXTENSION + column + offset;
  const floor = area === 'sea' ? groundAt(tx) : approximateFloor;
  if (area === 'sea' && floor < WATER_ROW + 6) return;
  let row = floor - 8;
  while (row <= floor + 8 && (!tileAt(world,tx,row) || tileAt(world,tx,row-1))) row++;
  if (row > floor + 8) return;
  const x = (tx + .5)*TILE, y = row*TILE;
  if (![-1,0,1].every(dx => [1,2,3,4].every(dy => !tileAt(world,tx+dx,row-dy)))) return;
  if (world.items.some(item => Math.abs(item.x-x) < (item.kind === 'rune' ? 8*TILE : 26) && Math.abs(item.y-y) < 64)) return;
  return {x,y};
}

function relocate(world, rune, anchors, random) {
  for (const [column, floor] of shuffled(anchors,random)) {
    for (const offset of shuffled([-9,-6,-3,0,3,6,9],random)) {
      const site = siteAt(world,rune.area,column,floor,offset);
      if (site && !protectedRuneSite(world,site.x,site.y)) {
        Object.assign(rune,site);
        return;
      }
    }
  }
}

// Every trio includes an active mechanic. Prefer the least offered powers,
// then powers absent from the preceding stone, breaking ties with the world seed.
function dealOffers(stones, receipts, random) {
  const powers = Object.keys(POWERS);
  const counts = new Map(powers.map(id => [id,0]));
  const available = [];
  for (let a=0; a<powers.length; a++) {
    for (let b=a+1; b<powers.length; b++) {
      for (let c=b+1; c<powers.length; c++) {
        const trio = [powers[a],powers[b],powers[c]];
        if (trio.some(id => !firstPowers.includes(id))) available.push(trio);
      }
    }
  }
  const deck = shuffled(available,random);
  let previous = [];
  for (const rune of stones) {
    let best = 0, lowest = Infinity;
    for (let i=0; i<deck.length; i++) {
      const score = deck[i].reduce((total,id) => total + 4*counts.get(id) + Number(previous.includes(id)),0);
      if (score < lowest) { lowest = score; best = i; }
    }
    const trio = deck.splice(best,1)[0];
    for (const id of trio) counts.set(id,counts.get(id)+1);
    previous = trio;
    const offers = shuffled(trio,random);
    const saved = receipts?.[rune.id];
    if (typeof saved?.token === 'string' && (offers.includes(saved.power) || rune.offers.includes(saved.power))) {
      rune.receipt = {power:saved.power,token:saved.token};
      if (!offers.includes(saved.power)) continue; // Keep the original engraving on a legacy stone.
    }
    rune.offers = offers;
  }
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
        const site = siteAt(world,area,column,approximateFloor,offset);
        if (!site) continue;
        const {x,y} = site;
        const id = 'rune-' + area + '-' + placed++;
        const rune = { kind: 'rune', id, area, x, y, height: (3 + Math.floor(random()*2))*TILE,
          name: 'Tide stone', prompt: 'Read tide stone', mark: Math.floor(random()*8),
          offers: shuffled(firstPowers,random).slice(0,3) };
        world.items.push(rune);
        world.fixtureIds.add(id);
        world.runes.set(id, rune);
        break;
      }
    }
  }
  // Relocate only conflicting stones, after their original IDs and shapes are fixed.
  areas.set('grove', [[22,157],[32,161],[-22,219],[-9,219],[-9,247],[12,242],[61,205],[73,219],[91,188],[108,182]]);
  for (const rune of world.runes.values()) {
    if (protectedRuneSite(world,rune.x,rune.y)) relocate(world,rune,areas.get(rune.area),random);
  }
  dealOffers(world.runes.values(),receipts,random);
}
