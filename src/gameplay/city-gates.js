import { CITY_EXITS, MARBLE_CITY_ZONE } from '../world/marble-city.js';
import { OVERWORLD_ZONE } from '../world/water-temple-interior.js';
import { TILE, WEST_EXTENSION } from '../world/generation.js';
import { DESERT, ease } from '../world/western-reaches.js';

const center = WEST_EXTENSION + DESERT.city;
const radius = 56;
const street = 8;
const reach = 3.5 * TILE;
const opening = .22;
const closing = .36;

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

export function cityGateLift(world, gate) {
  const pass = world.cityPassage;
  if (pass?.gate !== gate) return 0;
  return ease(pass.age / opening) * (1 - ease(pass.closing / closing));
}

// Remote movement is interpolated toward the latest room pose. Lift the grille
// for a crossing in that short segment, without opening local collision or
// steering a spectator. A player standing against a closed gate stops 14px out.
const remotePassages = new WeakMap();
export function visibleCityGateLift(world, gate, peers = [], now = performance.now() / 1000) {
  const local = cityGateLift(world, gate);
  let passages = remotePassages.get(world);
  let pass = passages?.get(gate);
  let clearance = 0;
  for (const peer of peers) {
    const feet = peer.y + peer.height;
    if (feet > gate.y + 2 || feet < gate.y - 2 * TILE) continue;
    const x = peer.x - gate.x, target = (peer.targetX ?? peer.x) - gate.x;
    if (Math.abs(x) > reach || Math.abs(target - x) > reach) continue;
    const edge = (TILE + peer.width) / 2 - .5;
    if (Math.min(x, target) >= edge || Math.max(x, target) <= -edge) continue;
    if (!passages) remotePassages.set(world, passages = new Map());
    if (!pass || now > pass.until + closing) {
      pass = { start: now };
      passages.set(gate, pass);
    }
    pass.until = now + .3;
    if (Math.abs(x) <= edge + 1) clearance = Math.max(clearance, (gate.y - peer.y + 5) / (5 * TILE));
  }
  if (!pass) return local;
  const lift = (.4 + .6 * ease((now - pass.start) / .14)) * (1 - ease((now - pass.until) / closing));
  return Math.max(local, clearance, lift);
}

export function cityGateSolidAt(world, tx, ty) {
  if (ty >= street || ty < street - 5 || Math.abs(tx - center) !== radius || world.grid) return false;
  const gate = CITY_GATES[Number(tx > center)];
  return ty < street - Math.floor(5 * cityGateLift(world, gate));
}

// Keep the foundation and the walkable threshold clear without modifying old builds.
export function cityThreshold(tx, ty, build) {
  const distance = Math.abs(Math.abs(tx - center) - radius);
  if (ty === street) return distance <= 3 && !build;
  return build && ty < street && distance <= 3 && ty >= street - (distance ? 2 : 5);
}

export function cityGateItem(world, player) {
  if (player.downed || player.isSailingOnRaft || player.cityLift) return;
  // Older saves and the dev preview still have a way back to the island.
  if (world.zone === MARBLE_CITY_ZONE) {
    const exit = CITY_EXITS.find(gate => Math.abs(player.x - gate.x) <= reach &&
      Math.abs(player.y + player.height - gate.y) <= 2 * TILE);
    if (exit) return {
      kind: 'city-gate', gate: exit, x: exit.x, y: exit.y - TILE,
      prompt: 'Leave marble city', targetZone: OVERWORLD_ZONE,
    };
    return;
  }
  if (world.grid || world.cityPassage) return;
  const gate = CITY_GATES[Number(player.x > center * TILE)];
  if (Math.abs(player.x - gate.x) > reach || Math.abs(player.y + player.height - gate.y) > 2 * TILE) return;
  const inside = inMarbleCity(player.x);
  return {
    kind: 'city-gate', gate, x: gate.x, y: gate.y - TILE,
    prompt: inside ? 'Leave marble city' : 'Enter marble city',
  };
}

export function openCityGate(world, player) {
  const item = cityGateItem(world, player);
  if (!item || item.targetZone) return false;
  const { gate } = item;
  player.hook = null;
  player.climb = null;
  // The pause while the grille lifts is not a second directional tap.
  player.mirageTap = 0;
  const direction = inMarbleCity(player.x) ? gate.side : -gate.side;
  world.cityPassage = { gate, direction, age: 0, closing: 0 };
  return true;
}

// A save can land halfway under the arch. Resume with the grille raised
// so restoring the player never falls back to the starting island.
export function resumeCityGate(world, x, y, width, height) {
  // Match collidesTerrain's half-open edges. Standing up against a closed
  // gate and reloading must never open it.
  const left = Math.floor((x - width / 2) / TILE);
  const right = Math.floor((x + width / 2 - .01) / TILE);
  for (const gate of CITY_GATES) {
    if (left <= gate.tx && gate.tx <= right && y < gate.y && y + height - .01 >= gate.y - 5 * TILE) {
      world.cityPassage = { gate, direction: 0, age: opening, closing: 0 };
    }
  }
}

// Let normal walking handle the transition, including collisions with player
// builds and multiplayer pose broadcasts. Never lower the grille on a player.
export function cityGateMovement(world, player, input, dt) {
  const pass = world.cityPassage;
  if (!pass) return input;
  pass.age += dt;
  const dx = player.x - pass.gate.x;
  const crossing = pass.direction && pass.age < 1.45 && dx * pass.direction < 2.75 * TILE;
  if (crossing && Math.abs(dx) < 5 * TILE) {
    const ready = pass.age >= .11;
    return { ...input, up: false, down: false, jump: false,
      left: ready && pass.direction < 0, right: ready && pass.direction > 0 };
  }
  pass.direction = 0;
  if (Math.abs(dx) < TILE) pass.closing = 0;
  else pass.closing += dt;
  if (pass.closing >= closing) world.cityPassage = null;
  return input;
}
