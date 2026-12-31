import { TILE } from '../world/generation.js';
import { CITY_COLS, MARBLE_CITY_ZONE, cityStreetY } from '../world/marble-city.js';

const x = CITY_COLS * TILE / 2;
const floor = cityStreetY(x);
const chime = { kind: 'palace-chime', x, y: floor - 16, prompt: 'Ring the palace chime' };

export function palaceItem(game) {
  const { player } = game;
  if (game.zone !== MARBLE_CITY_ZONE || player.downed || player.cityLift ||
      player.festivalAge != null || Math.abs(player.x - x) > 44 ||
      Math.abs(player.y + player.height - floor) > 22) return;
  return chime;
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
