import { TILE, WEST_EXTENSION } from '../world/generation.js';
import { GATEKEEPER_ARENA } from '../world/island-cave.js';

export const bossIds = Object.freeze(['gatekeeper','kraken','false-warden','false-wayfarer','false-scholar','captain-ghost','bone-parasite','temple-priest','temple-guardian','jade-serpent']);

export function bossEncounter(game) {
  const p = game.player;
  if (p.downed || p.flightOrigin || p.godMode) return null;
  const col = p.x / TILE - WEST_EXTENSION, row = (p.y + p.height) / TILE;
  let nearest = null, distance = Infinity;
  for (const mob of game.world.mobs ?? []) {
    const id = mob.kind === 'ghost' && mob.resident ? 'captain-ghost' : mob.kind;
    if (!bossIds.includes(id) || !(mob.health > 0) || mob.respawn > 0) continue;
    const d = Math.hypot(mob.x - p.x, mob.y - p.y);
    const active = id === 'gatekeeper' ? mob.awakened && (mob.testSpawn ? d < 850 : col >= GATEKEEPER_ARENA.left && col <= GATEKEEPER_ARENA.right + 1 && row >= GATEKEEPER_ARENA.top && row <= GATEKEEPER_ARENA.floor + 1)
      : id === 'kraken' ? d < 600 && (mob.engaged || mob.devour || mob.grabbing)
      : d < 480 && (id.startsWith('false-') || mob.awakened || mob.cultAggro || mob.hurt > 0 || mob.aggroTimer > 0 || mob.biteFlash > 0 || mob.retreatTimer > 0 || (id === 'captain-ghost' || id === 'bone-parasite') && d < 280);
    if (active && d < distance) { distance = d; nearest = { mob, id, phase: mob.health <= mob.maxHealth * .5 ? 2 : 1 }; }
  }
  return nearest;
}
