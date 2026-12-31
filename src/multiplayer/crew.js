import { MARBLE_CITY_ZONE } from '../world/marble-city.js';
import { BACKPACK_SIZE, HOTBAR_SIZE, ITEMS, normalizeItemStack } from '../inventory.js';

// Room transport IDs change on reconnect. Keep a character ID in the private
// progress section of this save only, never in the host's shared opening world.
const idPattern = /^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
export const validMember = id => typeof id === 'string' && idPattern.test(id);

export function canToss(id) {
  return typeof id === 'string' && Object.hasOwn(ITEMS,id) && id !== 'lesser-soul' &&
    id !== 'greater-soul' && ITEMS[id].type !== 'recipe';
}

// Save only the return address. The drag's stack reference belongs to the UI.
export function tossOrigin(slot) {
  const {group,index} = slot ?? {};
  const size = group === 'hotbar' ? HOTBAR_SIZE : group === 'backpack' ? BACKPACK_SIZE : 0;
  return Number.isInteger(index) && index >= 0 && index < size ? {group,index} : null;
}

const sequence = n => Number.isSafeInteger(n) && n > 0;
export function decodeCrew(raw) {
  if (!validMember(raw?.id)) return;
  const crew = {id:raw.id};
  if (sequence(raw.seq)) crew.seq = raw.seq;
  for (const [member,result] of Object.entries(raw.receipts ?? {})) {
    if (!validMember(member) || !validMember(result?.id) || !sequence(result.seq) || typeof result.ok !== 'boolean') continue;
    (crew.receipts ??= {})[member] = {seq:result.seq,id:result.id,ok:result.ok};
  }
  for (const [stone,pick] of Object.entries(raw.picks ?? {})) {
    if (stone.startsWith('rune-') && validMember(pick?.token) && typeof pick.power === 'string') {
      (crew.picks ??= {})[stone] = {token:pick.token,power:pick.power};
    }
  }
  if (Array.isArray(raw.outbox)) {
    crew.outbox = [];
    for (const entry of raw.outbox.slice(0,12)) {
      if (!validMember(entry?.id) || crew.outbox.some(e=>e.id === entry.id)) continue;
      const stack = normalizeItemStack(entry.stack);
      if (stack?.count !== 1 || !canToss(stack.id)) continue;
      const item = {id:entry.id,stack};
      const origin = tossOrigin(entry.origin);
      if (origin) item.origin = origin;
      if (entry.target != null) {
        const {target,seq,x,y,zone} = entry;
        if (!validMember(target) || !sequence(seq) || !Number.isFinite(x) || !Number.isFinite(y) ||
            !['overworld','water-temple',MARBLE_CITY_ZONE].includes(zone)) continue;
        Object.assign(item,{target,seq,x,y,zone});
        crew.seq = Math.max(crew.seq ?? 0,seq);
      }
      crew.outbox.push(item);
    }
  }
  return crew;
}

export function ensureCrew(game) {
  if (!validMember(game.progress.crew?.id)) {
    game.progress.crew = { id: crypto.randomUUID() };
    game.dirty = true;
  }
  return game.progress.crew;
}
