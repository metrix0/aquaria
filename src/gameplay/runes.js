import { INTERACTION_RANGE } from '../content.js';

export const RUNE_HALF_WIDTH = 22;

// Percentage bonuses approach a ceiling while every additional rank contributes.
const linear = step => level => step*level;
const bounded = (first,max) => level => max*level/(level+max/first-1);
const pct = v => Math.round(v*100) + '%';
const number = v => Number(v.toFixed(1));
export const PACT_HEALTH_COST = 20;
export const SKYFIN_JUMP_FACTOR = .84;

export const POWERS = {
  skyfin: { name:'Ghost Fin', color:'#80ffe2', glyph:['10001','11001','10110','01100','00110','01100','10000'], value:linear(1), effect:v => v + ' extra midair jump' + (v === 1 ? '' : 's') + ' before landing' },
  fault: { name:'Stormvein', color:'#ffe36c', glyph:['00011','00110','01100','11111','00110','01100','10000'], value:linear(5), effect:v => 'Mining ore shocks a nearby creature for ' + v + ' damage' },
  shoal: { name:'Mirror Shoal', color:'#8fbaff', glyph:['00100','01110','00100','10001','11011','10001','00000'], value:bounded(.25,.65), effect:v => 'Full bow draws fire two spectral arrows at ' + pct(v) + ' damage each' },
  comet: { name:'Falling Star', color:'#ff9e65', glyph:['10010','01001','00100','01110','11011','01110','00100'], value:linear(8), effect:v => 'Hard landings release a shockwave for up to ' + v + ' damage' },
  pact: { name:'Abyssal Bargain', color:'#b5a0ff', glyph:['11011','01110','00100','10001','01010','00100','01110'], value:linear(6), effect:v => 'At zero air, trade ' + PACT_HEALTH_COST + ' health for ' + v + ' seconds of air. Requires over ' + PACT_HEALTH_COST + ' health.' },
  breath: { name:'Bellows Tide', color:'#78e8ee', glyph:['00100','01110','10101','00100','01010','10001','00100'], value:linear(4), effect:v => '+' + v + ' seconds of air capacity' },
  spring: { name:'Living Spring', color:'#a5ec94', glyph:['00100','10101','01110','00100','00111','01100','00100'], value:linear(.15), effect:v => '+' + number(v*60) + ' health regenerated per minute' },
  stone: { name:'Stonebreaker', color:'#ffc47c', glyph:['00100','01110','11011','00010','00100','01000','10000'], value:bounded(.15,.85), effect:v => '+' + pct(v) + ' mining speed' },
  pearl: { name:'Pearl Diver', color:'#ff9ba8', glyph:['00100','01010','10101','10001','01010','00100','01110'], value:linear(2), effect:v => 'Recover ' + v + ' seconds of air when mining ore' },
  feather: { name:'Featherfall', color:'#d8a5fa', glyph:['00011','00101','01011','01010','11100','01000','10000'], value:bounded(.18,.75), effect:v => pct(v) + ' less fall damage' },
  current: { name:'Riptide', color:'#63dcff', glyph:['10000','01000','00100','11111','00100','00010','00001'], value:bounded(.1,.55), effect:v => '+' + pct(v) + ' swimming speed' },
  fleet: { name:'Fleetfoot', color:'#e6eb92', glyph:['11000','01100','00110','00011','00110','01100','11000'], value:bounded(.08,.4), effect:v => '+' + pct(v) + ' movement speed on land' },
  lung: { name:'Stillwater', color:'#6ac6d2', glyph:['01110','10001','10101','10101','10101','10001','01110'], value:bounded(.1,.55), effect:v => 'Consume ' + pct(v) + ' less air underwater' },
  shell: { name:'Iron Shell', color:'#d4c9af', glyph:['11111','10001','10101','10101','10001','01010','00100'], value:bounded(.06,.36), effect:v => 'Take ' + pct(v) + ' less damage' },
  springheel: { name:'Moonstep', color:'#d1f1a6', glyph:['00100','01110','10101','00100','11111','01010','01010'], value:bounded(.06,.3), effect:v => '+' + pct(v) + ' jump strength' },
  glimmer: { name:'Lantern Eye', color:'#fbe78a', glyph:['00100','01110','10001','10101','10001','01110','00100'], value:bounded(5,24), effect:v => 'Carry a permanent light, +' + number(v) + ' brightness in dark caves' },
  razor: { name:'Blood Edge', color:'#f99b97', glyph:['00011','00111','01110','11100','01100','10100','10000'], value:bounded(.1,.45), effect:v => '+' + pct(v) + ' melee weapon damage' },
  surge: { name:'Abyss Fang', color:'#76bbb7', glyph:['10001','10001','01010','01010','00100','01010','10101'], value:bounded(.12,.5), effect:v => '+' + pct(v) + ' weapon damage while swimming' },
  desperate: { name:'Last Stand', color:'#eb786c', glyph:['00100','01010','10001','11111','10101','01010','00100'], value:bounded(.18,.6), effect:v => '+' + pct(v) + ' weapon damage below 35% health' },
  execution: { name:'Reaper Seal', color:'#bea6d4', glyph:['11100','00110','00011','00010','00100','00100','01000'], value:bounded(.16,.55), effect:v => '+' + pct(v) + ' weapon damage to enemies below 30% health' },
  swift: { name:'Quicksteel', color:'#fbcb80', glyph:['01000','11100','01011','00110','01100','00100','00111'], value:bounded(.08,.45), effect:v => pct(v) + ' shorter weapon cooldowns' },
  longshot: { name:'Horizon Needle', color:'#c8e5ff', glyph:['10000','11000','10100','10010','10001','00010','00100'], value:bounded(.12,.6), effect:v => '+' + pct(v) + ' arrow velocity' },
  pulse: { name:'Heartstone', color:'#fc948d', glyph:['01010','10101','10001','10001','01010','00100','00100'], value:linear(1.5), effect:v => 'Mining ore restores ' + number(v) + ' health' },
  herbal: { name:'Green Covenant', color:'#8bdf78', glyph:['00100','01010','10101','01110','00100','01110','00100'], value:bounded(.15,.65), effect:v => '+' + pct(v) + ' healing from food and dressings' },
  gill: { name:'Silver Gills', color:'#abe9e5', glyph:['10001','01010','10101','01010','10101','01010','10001'], value:bounded(.15,.7), effect:v => '+' + pct(v) + ' air recovery speed' },
  purifier: { name:'Ash of Venom', color:'#a7e892', glyph:['01010','11111','01010','00000','00100','01010','10001'], value:bounded(.2,.7), effect:v => 'Poison and bleeding expire ' + pct(v) + ' faster' },
  scavenger: { name:'Prospector’s Luck', color:'#f3d06e', glyph:['11111','10001','01110','10101','01110','00100','00100'], value:bounded(.12,.5), effect:v => pct(v) + ' chance for one extra ore when mining' },
  seaquake: { name:'Maelstrom Dive', color:'#70aaff', glyph:['10001','01010','10101','01010','00100','01110','11111'], value:linear(5), effect:v => 'A fast plunge into water releases a shockwave for up to ' + v + ' damage' },
  riposte: { name:'Vengeance', color:'#faab84', glyph:['10001','11011','01110','00100','01110','01010','10001'], value:bounded(.22,.65), effect:v => 'After taking a hit, your next weapon strike deals +' + pct(v) + ' damage' },
  crush: { name:'Giant’s Grip', color:'#b9b8ff', glyph:['10101','10101','11111','10001','01010','01110','00100'], value:bounded(.2,.8), effect:v => '+' + pct(v) + ' melee knockback' },
};

// A single numerical source for the menus and the gameplay hooks.
for (const power of Object.values(POWERS)) {
  const describe = power.effect;
  power.effect = level => describe(power.value(level));
}
export function runeValue(levels, id) {
  const level = levels?.[id];
  return Number.isSafeInteger(level) && level > 0 ? POWERS[id].value(level) : 0;
}

export function runeDistance(player, rune) {
  const cy = player.y + player.height / 2;
  return Math.hypot(Math.max(0, Math.abs(player.x - rune.x) - RUNE_HALF_WIDTH),
    Math.max(0, rune.y - rune.height - cy, cy - rune.y));
}

export function canReachRune(player, rune) {
  return player && !player.downed && (!player.zone || player.zone === 'overworld') && runeDistance(player, rune) < INTERACTION_RANGE;
}

export function runeLevels(levels) {
  return Object.fromEntries(Object.keys(POWERS).filter(id => Number.isSafeInteger(levels?.[id]) && levels[id] > 0).map(id => [id, levels[id]]));
}

// A persisted choice token ties the host's receipt to the choosing character.
// Clearing it together with the level increment makes repeated snapshots harmless.
export function settleRune(game, rune, receipt) {
  if (!rune?.offers.includes(receipt?.power) || typeof receipt.token !== 'string') return false;
  rune.receipt = receipt;
  if (game.progress.runeChoice?.token !== receipt.token || game.progress.runeChoice.id !== rune.id) return false;
  const levels = game.progress.runes ??= {};
  if (game.player) game.player.runes = levels;
  levels[receipt.power] = (levels[receipt.power] || 0) + 1;
  delete game.progress.runeChoice;
  game.dirty = true;
  return true;
}
