import { playSound } from '../audio/engine.js';
import { itemCue } from '../audio/packs/items.js';
import { ITEMS } from '../inventory.js';
import { MOB_LOOT } from '../loot.js';

const relics = ['pyramid-sun', 'pyramid-lotus'].map(kind => MOB_LOOT[kind].entry.id);

export function pendingRelics(saved) {
  return Array.isArray(saved) ? [...new Set(saved.filter(id => relics.includes(id)))] : [];
}

// These guardians cannot respawn after defeat. Hold the last hitter’s actual
// prize, independent of the Lesser Soul distributed to the whole party.
export function deferGuardianLoot(game, drop) {
  if (!relics.includes(drop.id) || drop.count !== 1) return false;
  const pending = game.progress.pendingRelics ??= [];
  if (!pending.includes(drop.id)) pending.push(drop.id);
  game.dirty = true;
  return true;
}

export function flushGuardianLoot(game) {
  const pending = game.progress.pendingRelics;
  if (!pending?.length) return;
  const { backpack, hotbar } = game.inventory;
  // The last hotbar slot is reserved. Avoid building a placement plan every
  // frame while the bag remains full.
  if (!backpack.includes(null) && !hotbar.some((slot, i) => i < hotbar.length - 1 && !slot)) return;
  while (pending.length && game.inventory.add(pending[0], 1)) {
    const id = pending.shift();
    game.dirty = true;
    playSound(itemCue('pickup', id));
    game.effects.push({ inventoryChanged: true, message: ITEMS[id].name + ' received.' });
  }
}
