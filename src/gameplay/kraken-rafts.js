import { KRAKEN_COLUMN, TILE, WATER, WEST_EXTENSION, groundAt } from '../world/generation.js';

// One-way platforms anchored to the lair. Player-built rafts have their own
// collision, ownership and saves. Only the Kraken's break times travel on the wire.
const homeX = (KRAKEN_COLUMN + WEST_EXTENSION) * TILE;
export const REBUILD_TIME = 7;
export const RISE_TIME = 4.5;
export const KRAKEN_RAFTS = [
  [-364, 48], [-268, 80], [-176, 44], [-98, 60], [78, 44], [164, 68],
].map(([offset, width], index) => {
  const x = homeX + offset;
  const pallet = width < 50;
  const floor = groundAt(Math.floor(x / TILE)) * TILE;
  return { index, x, width, pallet, top: WATER - (pallet ? 4 : 7), bottom: floor - 24 };
});

export function raftReturnTime(mob, raft) {
  return Math.max(0, (mob.brokenDecks?.[raft.index] ?? 0) - (mob.poseTime ?? 0));
}

export function raftHeight(mob, raft) {
  const left = raftReturnTime(mob, raft);
  if (left > RISE_TIME) return null;
  // Fast ascent in the depths, slowing as the deck breaks the surface.
  const t = left / RISE_TIME;
  return raft.top + (raft.bottom - raft.top) * t * (.18 + .82 * t * t);
}

export function krakenDeckAt(world, x, width = 0) {
  if (Math.abs(x - homeX) > 410) return null;
  const raft = KRAKEN_RAFTS.find(r => Math.abs(r.x - x) < (r.width + width) / 2);
  if (!raft) return null;
  const mob = world.mobs?.find(m => m.id === 'kraken-east' && m.health > 0);
  return mob && !raftReturnTime(mob, raft) ? raft : null;
}

export function breakKrakenDeck(mob, raft, effects) {
  if (!raft || mob.id !== 'kraken-east' || raftReturnTime(mob, raft)) return;
  mob.brokenDecks ??= {};
  mob.brokenDecks[raft.index] = mob.poseTime + REBUILD_TIME;
  effects.push({ x: raft.x, y: raft.top, color: '#e5ab65', count: 14, spread: 76 });
}
