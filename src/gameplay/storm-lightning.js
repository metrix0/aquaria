import { MARBLE_CITY_ZONE } from '../world/marble-city.js';
import { inMarbleCity } from './city-gates.js';
import { MATERIAL } from '../content.js';
import { harmful } from './effect-potency.js';
import { applyDamage } from './player.js';
import { isStormConditions, nextStormStrike, playerSurfaceTileY, rollsSurfaceStrike, SURFACE_MAX_TILE_Y } from '../lightning.js';
import { tileAt } from '../world.js';
import { TILE, WATER, WATER_ROW } from '../world/generation.js';
import { WATER_TEMPLE_ZONE } from '../world/water-temple-interior.js';

export const LIGHTNING_DAMAGE = 22;
export const LIGHTNING_SHOCK_SECONDS = 2.2;
export const SURFACE_HIT_RADIUS = 18;

/**
 * Returns the world Y pixel of the topmost exposed surface (terrain, raft, or water) at `worldX`.
 */
export function strikeSurfaceY(world, worldX) {
  const tx = Math.floor(worldX / TILE);
  let surfaceY = WATER;
  for (let ty = 0; ty < WATER_ROW; ty++) {
    if (tileAt(world, tx, ty) !== MATERIAL.air) {
      surfaceY = ty * TILE;
      break;
    }
  }
  for (const raft of world?.rafts ?? []) {
    for (const cell of raft.cells ?? []) {
      const left = raft.x + cell.c * TILE;
      const top = raft.y + cell.r * TILE;
      if (worldX >= left && worldX < left + TILE && top < surfaceY) {
        surfaceY = top;
      }
    }
  }
  return surfaceY;
}

/**
 * Advances storm surface-lightning targeting, ground impact, damage, and Shocked status.
 */
export function stepStormLightning(game, input) {
  const { player, world } = game;
  const inTemple = game.zone === WATER_TEMPLE_ZONE || world?.zone === WATER_TEMPLE_ZONE;
  const conditions = input?.conditions ?? null;
  if (inTemple || game.zone === MARBLE_CITY_ZONE || inMarbleCity(player.x) || !isStormConditions(conditions)) {
    game.stormStrike = null;
    return { fatalLightning: false };
  }

  const worldTime = Number.isFinite(input?.worldTime) ? input.worldTime : game.worldTime;
  const strikeInfo = nextStormStrike(worldTime, game.weatherSeed, conditions);
  if (!strikeInfo) {
    game.stormStrike = null;
    return { fatalLightning: false };
  }

  const { event, warning, active } = strikeInfo;
  if (game.stormStrike?.event !== event) {
    const surfaceY = strikeSurfaceY(world, player.x);
    const eligible =
      playerSurfaceTileY(player) <= SURFACE_MAX_TILE_Y &&
      !player.downed &&
      !((player.stun ?? 0) > 0) &&
      !((player.hurt ?? 0) > 0) &&
      surfaceY >= player.y - 4;
    if (eligible && rollsSurfaceStrike(event, game.weatherSeed)) {
      game.stormStrike = {
        event,
        surfaceStrike: true,
        resolved: false,
        targetX: player.x,
        surfaceY,
        warningProgress: warning,
        hitPlayer: false,
      };
    } else {
      game.stormStrike = {
        event,
        surfaceStrike: false,
        resolved: true,
      };
    }
  }

  const current = game.stormStrike;
  if (!current?.surfaceStrike) return { fatalLightning: false };

  current.warningProgress = warning;
  current.surfaceY = strikeSurfaceY(world, current.targetX);

  if (!active || current.resolved) return { fatalLightning: false };

  current.resolved = true;
  const hitEligible =
    !player.downed &&
    !player.flightOrigin &&
    !player.godMode &&
    !(player.rushTime > 0) &&
    !((player.hurt ?? 0) > 0) &&
    playerSurfaceTileY(player) <= SURFACE_MAX_TILE_Y &&
    Math.abs(player.x - current.targetX) <= SURFACE_HIT_RADIUS &&
    current.surfaceY >= player.y - 4;

  if (!hitEligible) {
    game.effects.push({
      x: current.targetX,
      y: current.surfaceY - 2,
      color: '#93d5ff',
      count: 14,
      spread: 110,
      shake: { intensity: 7, duration: 0.45, frequency: 38 },
    });
    return { fatalLightning: false };
  }

  current.hitPlayer = true;
  player.hurt = Math.max(player.hurt ?? 0, 1.2);
  player.stun = Math.max(player.stun ?? 0, harmful(player, LIGHTNING_SHOCK_SECONDS));
  const loss = applyDamage(player, LIGHTNING_DAMAGE);
  game.effects.push({
    x: player.x,
    y: player.y + player.height * 0.5,
    color: '#ffe44d',
    count: 16,
    spread: 120,
    message: loss > 0 ? `Struck by lightning! Shocked! −${loss} health` : 'Struck by lightning! Shocked!',
    shake: { intensity: 12, duration: 0.75, frequency: 46 },
  });
  return { fatalLightning: loss > 0 && player.health === 0 };
}
