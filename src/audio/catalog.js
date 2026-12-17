import pack0 from './packs/exploration.js';
import pack1 from './packs/special.js';
import pack2 from './packs/action.js';
import pack3 from './packs/boss-music.js';
import pack4 from './packs/ambience.js';
import pack5 from './packs/movement.js';
import pack6 from './packs/items.js';
import pack7 from './packs/combat.js';
import pack8 from './packs/creatures.js';
import pack9 from './packs/world-ui.js';
export const packs = Object.freeze([pack0, pack1, pack2, pack3, pack4, pack5, pack6, pack7, pack8, pack9]);
export const catalog = Object.freeze(Object.fromEntries(
  packs.flatMap(pack => Object.entries(pack))
));
export function resolveCue(id, registry = catalog) {
  if (!id) return null;
  return registry[id] ? id : null;
}
