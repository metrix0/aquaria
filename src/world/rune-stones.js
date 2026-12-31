import { DESERT, PYRAMIDS, TRAPS, WEST_EXPANSION } from './western-reaches.js';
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
  if (TRAPS.some(([c,r]) => near(c,r,2,2))) return true;
  return world.items.some(item => {
    if (item.kind === 'ocean-landmark') return Math.abs(x-item.x) < item.radius+2*TILE &&
      y > item.topY-TILE && y < item.bottomY+5*TILE;
    return item.kind === 'coral-ruin' && Math.abs(x-item.x) < CORAL_RUIN_RADIUS+2*TILE && Math.abs(y-item.y)<8*TILE;
  });
}

const STONES_PER_BIOME = 2;
export const MIN_RUNE_SPACING = 64*TILE;
const FLOODED_RUNE_SPACING = 48*TILE;
const activePowers = ['skyfin','fault','shoal','comet','pact','seaquake','riposte'];

function spacedApart(stones, area, x, y) {
  for (const stone of stones) {
    const flooded = area === 'flooded' && stone.area === 'flooded';
    if (Math.hypot(stone.x - x, stone.y - y) < (flooded ? FLOODED_RUNE_SPACING : MIN_RUNE_SPACING)) return false;
  }
  return true;
}

function siteAt(world, area, column, approximateFloor, offset, stones) {
  const tx = WEST_EXTENSION + column + offset;
  const floor = area === 'sea' ? groundAt(tx) : approximateFloor;
  if (area === 'sea' && floor < WATER_ROW + 8) return;
  let row = floor - 8;
  while (row <= floor + 8 && (!tileAt(world,tx,row) || tileAt(world,tx,row-1))) row++;
  if (row > floor + 8) return;
  const x = (tx + .5)*TILE, y = row*TILE;
  if (protectedRuneSite(world,x,y)) return;
  if (![-1,0,1].every(dx => [1,2,3,4].every(dy => !tileAt(world,tx+dx,row-dy)))) return;
  if (!spacedApart(stones, area, x, y)) return;
  if (world.items.some(item => Math.abs(item.x-x) < 26 && Math.abs(item.y-y) < 64)) return;
  return {x,y};
}

function supported(world, area, site) {
  const tx = Math.floor(site.x / TILE);
  const row = site.y / TILE;
  // The temple columns and forecourt begin above the formal zone boundary.
  if (area === 'jungle' && row >= JUNGLE_CAVE.deepstoneRow) return false;
  return [-1, 0, 1].every(dx => tileAt(world, tx + dx, row));
}

// Resolve narrow ledges after the seeded draws so an old world's other
// discoveries, power choices and claim tokens stay in sync.
function supportedSite(world, rune, anchors) {
  if (supported(world, rune.area, rune) && spacedApart(world.runes.values(), rune.area, rune.x, rune.y)) return rune;
  const origin = Math.floor(rune.x / TILE) - WEST_EXTENSION;
  const row = rune.y / TILE;
  const distanceToOrigin = ([column, floor]) => Math.hypot(column - origin, floor - row);
  const nearby = anchors.slice().sort((a, b) => distanceToOrigin(a) - distanceToOrigin(b));
  const radius = rune.area === 'flooded' ? 22 : 12;
  for (const [column, floor] of [[origin, row], ...nearby]) {
    if (rune.area === 'jungle' && floor >= JUNGLE_CAVE.deepstoneRow) continue;
    for (let distance = 0; distance <= radius; distance++) {
      for (const offset of distance ? [-distance, distance] : [0]) {
        const site = siteAt(world, rune.area, column, floor, offset, world.runes.values());
        if (site && supported(world, rune.area, site)) return site;
      }
    }
  }
}

function reserveStone(world, area, index, anchors, random, sites) {
  for (const [column, floor] of shuffled(anchors,random)) {
    for (const offset of shuffled([-9,-6,-3,0,3,6,9],random)) {
      const site = siteAt(world, area, column, floor, offset, sites.keys());
      if (!site) continue;
      const rune = { kind:'rune', id:'rune-'+area+'-'+index, area, ...site,
        height:(3.5+Math.floor(random()*2)*.5)*TILE, mark:Math.floor(random()*8),
        name:'Tide stone', prompt:'Read tide stone' };
      sites.set(rune, anchors);
      return;
    }
  }
}

function savedReceipt(receipt) {
  return typeof receipt?.token === 'string' && Object.hasOwn(POWERS,receipt.power);
}

// Retired third stones and old grove/underground claims still consume a
// slot in their biome. Earned levels live separately in character progress.
function restoreReceipts(world, receipts) {
  const surplus = new Map();
  for (const [id,receipt] of Object.entries(receipts ?? {})) {
    if (!savedReceipt(receipt)) continue;
    const rune = world.runes.get(id);
    if (rune) rune.receipt = receipt;
    else {
      const area = /^rune-(mines|grove|underground|jungle|crypt|flooded)-\d+$/.exec(id)?.[1];
      if (!area) continue;
      const group = ['grove','underground'].includes(area) ? 'mines' : area;
      if (!surplus.has(group)) surplus.set(group,[]);
      surplus.get(group).push(receipt);
    }
  }
  for (const rune of world.runes.values()) {
    if (!rune.receipt && surplus.get(rune.area)?.length) rune.receipt = surplus.get(rune.area).shift();
  }
}

// Draw varied combinations with some overlap across discoveries so players
// can stack powers. Each stone offers at least one action-based mechanic.
function dealOffers(stones, random) {
  const powers = Object.keys(POWERS);
  const seen = new Set();
  const counts = new Map(powers.map(id=>[id,0]));
  let last = [];
  for (const rune of stones) {
    let offers, key;
    do {
      const scores = new Map(powers.map(id => [id, random()*2 + .48*counts.get(id) + .5*Number(last.includes(id))]));
      const ordered = [...powers].sort((a,b)=>scores.get(a)-scores.get(b));
      const first = ordered.find(id=>activePowers.includes(id));
      offers = [first,...ordered.filter(id=>id!==first).slice(0,2)];
      key = [...offers].sort().join(',');
    } while (seen.has(key));
    seen.add(key);
    for (const id of offers) counts.set(id,counts.get(id)+1);
    last = offers;
    rune.offers = shuffled(offers,random);
  }
}

function seededRandom(seed) {
  let state = seed >>> 0;
  return () => ((state = (Math.imul(state,1664525)+1013904223) >>> 0) / 4294967296);
}

// The retired third mine stone still consumes a shuffle before the next
// biome. Keep the old draw order independent of new lamps and landmarks.
const legacyUndergroundAnchors = [
  [-11,372],[-6,372],[134,368],[35,399],[45,399],[93,396],[103,396],
  [-13,431],[2,433],[0,450],[132,422],[148,422],[131,441],[46,459],
  [54,459],[84,451],[90,451],[137,474],[145,474],[-22,493],[6,493],
  [86,505],[25,520],[48,520],[143,529],[149,529],[-16,550],[116,560],
  [123,560],[118,560],[46,574],[54,574],[50,602],[110,600],
];

// Reproduce the original candidate sequence, including the occasional spare.
// Skipping those draws would reroll every later location and power offer in saves.
function drawCandidates(world, seed) {
  const random = seededRandom(seed);
  const sites = new Map();
  const island = caveStructures.map(([,x,y])=>[x,y]);
  const mainBands = [island.filter(([,y])=>y>=48 && y<=145),
    island.filter(([,y])=>y>=220 && y<320),
    legacyUndergroundAnchors];
  const mainCount = 2+Math.floor(random()*2);
  for (let i=0;i<mainCount;i++) reserveStone(world, 'mines', i, mainBands[i], random, sites);

  const jungle = jungleCaveStructures.map(([,x,y])=>[x,y]);
  const areas = [
    ['jungle',jungle.filter(([,y])=>y<JUNGLE_CAVE.templeStartRow)],
    ['crypt',jungle.filter(([,y])=>y>=JUNGLE_CAVE.templeStartRow)],
    ['flooded',CAVE_SYSTEM.chambers.map(c=>[c.x,Math.round(c.y+c.ry)])],
    ['sea',[]],
  ];
  for (let tx=22+WEST_EXPANSION;tx<COLS-20;tx+=11) {
    if (groundAt(tx)>WATER_ROW+8) areas[3][1].push([tx-WEST_EXTENSION,groundAt(tx)]);
  }
  for (const [area,anchors] of areas) {
    const count = area === 'sea' ? 1 : 2+Math.floor(random()*2);
    for (let i=0;i<count;i++) reserveStone(world, area, i, anchors, random, sites);
  }
  // Use a separate stream for new locations so the original offers stay intact.
  const expansion = seededRandom(seed ^ 0x9e3779b9);
  const westernSea = [];
  for (let x = DESERT.east + 64; x < WEST_EXPANSION - WEST_EXTENSION; x += 11) {
    westernSea.push([x, groundAt(x + WEST_EXTENSION)]);
  }
  reserveStone(world, 'sea', 1, westernSea, expansion, sites);
  PYRAMIDS.forEach((x, i) => reserveStone(world, 'desert', i, [[x-19,36]], expansion, sites));
  dealOffers(sites.keys(), random);
  return sites;
}

export function placeRunes(world, seed, receipts = {}) {
  if (world.runes) {
    world.items = world.items.filter(item => item.kind !== 'rune');
    for (const id of world.runes.keys()) world.fixtureIds.delete(id);
  }
  world.runes = new Map();
  const placed = new Map();
  for (const [rune, anchors] of drawCandidates(world, seed)) {
    const count = placed.get(rune.area) ?? 0;
    if (count >= STONES_PER_BIOME) continue;
    const site = supportedSite(world, rune, anchors);
    if (!site) continue;
    rune.x = site.x;
    rune.y = site.y;
    world.items.push(rune);
    world.fixtureIds.add(rune.id);
    world.runes.set(rune.id, rune);
    placed.set(rune.area, count + 1);
  }
  restoreReceipts(world,receipts);
  for (const rune of world.runes.values()) {
    if (rune.receipt && !rune.offers.includes(rune.receipt.power)) rune.offers[2] = rune.receipt.power;
  }
}
