import { TILE, WEST_EXTENSION } from '../world/generation.js';
import { CITY_COLS, MARBLE_CITY_ZONE, cityStreetY } from '../world/marble-city.js';
import { DESERT } from '../world/western-reaches.js';
import { OVERWORLD_ZONE } from '../world/water-temple-interior.js';

function chime(x, floor) {
  return { kind: 'palace-chime', x, y: floor - TILE, prompt: 'Ring the palace chime' };
}

const summit = CITY_COLS * TILE / 2;
export const summitChime = chime(summit, cityStreetY(summit));
export const streetChime = chime((WEST_EXTENSION + DESERT.city + .5) * TILE, 8 * TILE);

export function palaceItem(game) {
  const { player, zone } = game;
  const item = zone === OVERWORLD_ZONE ? streetChime : zone === MARBLE_CITY_ZONE ? summitChime : null;
  if (!item || player.downed || player.cityLift || player.festivalAge != null ||
      Math.abs(player.x - item.x) > (item === streetChime ? 26 : 44) ||
      Math.abs(player.y + player.height - (item.y + TILE)) > 22) return;
  return item;
}

export function ringPalaceChime(game) {
  if (!palaceItem(game)) return false;
  game.player.festivalAge = 0;
  const seals = game.worlds.overworld.harvested;
  if (seals.has('pyramid-sun') && seals.has('pyramid-lotus') && !game.progress.cityOutfits.includes(4)) {
    game.progress.cityOutfits.push(4);
    game.dirty = true;
    game.effects.push({message:'The two seals shine. Eclipse silk awaits at the Silk House.', inventoryChanged:true});
  }
  return true;
}
