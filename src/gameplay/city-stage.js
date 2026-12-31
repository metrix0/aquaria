import { TILE } from '../world/generation.js';
import { CITY_ROADS, MARBLE_CITY_ZONE } from '../world/marble-city.js';

const [left, right, floor] = CITY_ROADS[1];
export const STAGE = {
  kind: 'city-stage', prompt: 'Join the show',
  x: (left + right + 1) * TILE / 2, y: floor * TILE - 12,
};

export function onStage(actor) {
  return !actor.downed && !actor.cityLift && !actor.flightOrigin &&
    Math.abs(actor.x - STAGE.x) <= 40 && Math.abs(actor.y + actor.height - floor * TILE) <= 2;
}

export function cityStageItem(world, player) {
  if (world.zone === MARBLE_CITY_ZONE && !(player.dancing > 0) && onStage(player)) return STAGE;
}
