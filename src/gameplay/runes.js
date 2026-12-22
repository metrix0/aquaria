import { INTERACTION_RANGE } from '../content.js';

export const POWERS = {
  skyfin: { name:'Ghost Fin', color:'#80ffe2', glyph:['10001','11001','10110','01100','00110','01100','10000'], effect:n => n + ' midair jump' + (n === 1 ? '' : 's') + ' before landing' },
  fault: { name:'Stormvein', color:'#ffe36c', glyph:['00011','00110','01100','11111','00110','01100','10000'], effect:n => 'Mining ore arcs lightning into a nearby creature for ' + n*9 + ' damage' },
  shoal: { name:'Mirror Shoal', color:'#8fbaff', glyph:['00100','01110','00100','10001','11011','10001','00000'], effect:n => 'A full bow draw fires two spectral arrows at ' + n*45 + '% damage each' },
  comet: { name:'Falling Star', color:'#ff9e65', glyph:['10010','01001','00100','01110','11011','01110','00100'], effect:n => 'Hard landings release a shockwave for up to ' + n*15 + ' damage' },
  pact: { name:'Abyssal Bargain', color:'#b5a0ff', glyph:['11011','01110','00100','10001','01010','00100','01110'], effect:n => 'Spend 8 mana on your last breath to recover ' + n*6 + ' seconds of air, up to capacity' },
  breath: { name: 'Bellows Tide', color: '#78e8ee', glyph: ['00100','01110','10101','00100','01010','10001','00100'], effect: n => '+' + n * 6 + ' seconds of air' },
  spring: { name: 'Living Spring', color: '#a5ec94', glyph: ['00100','10101','01110','00100','00111','01100','00100'], effect: n => '+' + (n * 0.5) + ' health per second' },
  stone: { name: 'Stonebreaker', color: '#ffc47c', glyph: ['00100','01110','11011','00010','00100','01000','10000'], effect: n => '+' + n * 20 + '% mining speed' },
  pearl: { name: 'Pearl Diver', color: '#ff9ba8', glyph: ['00100','01010','10101','10001','01010','00100','01110'], effect: n => 'Recover ' + n * 3 + ' seconds of air when you mine ore' },
  feather: { name: 'Featherfall', color: '#d8a5fa', glyph: ['00011','00101','01011','01010','11100','01000','10000'], effect: n => 'Fall damage ÷ ' + (1 + n * 0.5) },
};

export function runeDistance(player, rune) {
  const cy = player.y + player.height / 2;
  return Math.hypot(Math.max(0, Math.abs(player.x - rune.x) - 10),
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
  levels[receipt.power] = (levels[receipt.power] || 0) + 1;
  delete game.progress.runeChoice;
  game.dirty = true;
  return true;
}
