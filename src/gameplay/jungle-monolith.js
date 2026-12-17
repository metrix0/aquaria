import { MATERIAL } from '../content.js';
import { tileAt } from '../world.js';
import { TILE, WEST_EXTENSION } from '../world/generation.js';
import { jungleVillageStructures } from '../world/jungle-village.js';
import { OVERWORLD_ZONE } from '../world/water-temple-interior.js';

export const MONOLITH_SLOW_DURATION = 10;
export const MONOLITH_SLOW_RANGE = 7.5 * TILE;
export const MONOLITH_SLOW_FACTOR = 0.45;
export const MONOLITH_MINING_RULE = Object.freeze({ hand: 2.2, pickaxe: 0.65 });
const MONOLITH_HEIGHT_TILES = 3;

export function isMonolithIntact(world, id, column, floor) {
  return !world?.harvested?.has(id) && Boolean(tileAt(world, column + WEST_EXTENSION, floor));
}

export function jungleMonoliths(world) {
  const list = [];
  for (const [id, kind, column, floor] of jungleVillageStructures) {
    if (kind !== 'jungle-monolith') continue;
    if (!isMonolithIntact(world, id, column, floor)) continue;
    const tx = column + WEST_EXTENSION;
    list.push({
      id,
      column,
      tx,
      floor,
      x: (tx + 0.5) * TILE,
      y: floor * TILE,
      runeY: floor * TILE - 25,
    });
  }
  return list;
}

export function monolithAt(world, tx, ty) {
  return jungleMonoliths(world).find(
    (m) => m.tx === tx && ty >= m.floor - MONOLITH_HEIGHT_TILES && ty <= m.floor - 1,
  );
}

export function rootedMonolithAt(world, tx, ty) {
  return jungleMonoliths(world).find((m) => m.tx === tx && m.floor === ty);
}

/**
 * Apply the 10-second jungle monolith slow aura:
 * - While within range of an intact monolith, keeps countdown pinned at 10s and maintains a lightning tether.
 * - When out of range or after destroying the monolith, clears the tether and counts down the bubble from 10s.
 */
export function stepJungleMonoliths(world, player, dt) {
  if (!player) return;
  if (world?.zone !== OVERWORLD_ZONE || player.downed || player.godMode || player.flightOrigin) {
    player.monolithTether = null;
    if (player.downed || player.flightOrigin) player.monolithSlow = 0;
    return;
  }

  const px = player.x;
  const py = player.y + (player.height ?? 22) / 2;
  let nearest = null;
  let bestDist = MONOLITH_SLOW_RANGE;
  for (const monolith of jungleMonoliths(world)) {
    const dist = Math.hypot(px - monolith.x, py - monolith.runeY);
    if (dist <= bestDist) {
      bestDist = dist;
      nearest = monolith;
    }
  }

  if (nearest) {
    player.monolithSlow = MONOLITH_SLOW_DURATION;
    player.monolithTether = { id: nearest.id, x: nearest.x, y: nearest.runeY };
  } else {
    player.monolithTether = null;
    player.monolithSlow = Math.max(0, (player.monolithSlow ?? 0) - dt);
  }
}
