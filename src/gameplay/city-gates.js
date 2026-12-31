import { CITY_EXITS, MARBLE_CITY_ZONE } from '../world/marble-city.js';
import { OVERWORLD_ZONE } from '../world/water-temple-interior.js';
import { TILE, WEST_EXTENSION } from '../world/generation.js';
import { DESERT, ease } from '../world/western-reaches.js';

const center = WEST_EXTENSION + DESERT.city;
const radius = 56;
const street = 8;
const reach = 3.5 * TILE;

export const CITY_GATES = [-1, 1].map(side => {
  const tx = center + side * radius;
  return { side, tx, x: (tx + .5) * TILE, y: street * TILE };
});

export function inMarbleCity(x) {
  return x > CITY_GATES[0].x && x < CITY_GATES[1].x;
}

// The wind falls away in the lee of the arch. This uses the individual
// player's position so a friend outside still sees the same world storm.
export function cityExposure(x) {
  return ease(Math.max(CITY_GATES[0].x - x, x - CITY_GATES[1].x) / (3 * TILE));
}

// The grille sits behind walkers on the exterior street. It rises as a
// traveller approaches, but walking past never triggers a zone change.
export function visibleCityGateLift(world, gate, peers = []) {
  let lift = 0;
  for (const peer of peers) {
    if (Math.abs(peer.y + peer.height - gate.y) <= 2 * TILE) {
      lift = Math.max(lift, ease(1 - Math.abs(peer.x - gate.x) / reach));
    }
  }
  return lift;
}

// Keep the foundation and the walkable threshold clear without modifying old builds.
export function cityThreshold(tx, ty, build) {
  const distance = Math.abs(Math.abs(tx - center) - radius);
  if (ty === street) return distance <= 3 && !build;
  return build && ty < street && distance <= 3 && ty >= street - (distance ? 2 : 5);
}

export function cityGateItem(world, player) {
  if (player.downed || player.isSailingOnRaft || player.cityLift) return;
  const inside = world.zone === MARBLE_CITY_ZONE;
  if (!inside && world.grid) return;
  const gate = (inside ? CITY_EXITS : CITY_GATES).find(gate =>
    Math.abs(player.x - gate.x) <= reach && Math.abs(player.y + player.height - gate.y) <= 2 * TILE);
  if (!gate) return;
  return {
    kind: 'city-gate', gate, x: gate.x, y: gate.y - TILE,
    prompt: inside ? 'Leave marble city' : 'Enter marble city',
    targetZone: inside ? OVERWORLD_ZONE : MARBLE_CITY_ZONE,
  };
}
