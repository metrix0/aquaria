import { TILE, WEST_EXTENSION } from '../world/generation.js';
import { GATEKEEPER_ARENA } from '../world/island-cave.js';

export const bossIds = Object.freeze(['gatekeeper','geode-maw','kraken','false-warden','false-wayfarer','false-scholar','captain-ghost','bone-parasite','temple-priest','temple-guardian','jade-serpent']);

export function bossId(mob) {
  const id = mob.kind === 'ghost' && mob.resident ? 'captain-ghost' : mob.kind;
  return bossIds.includes(id) ? id : null;
}

export function bossEncounter(game, previous = null) {
  const p = game.player;
  if (p.downed || p.flightOrigin || p.godMode) return null;
  const col = p.x / TILE - WEST_EXTENSION, row = (p.y + p.height) / TILE;
  let nearest = null, distance = Infinity;
  for (const mob of game.world.mobs ?? []) {
    const id = bossId(mob);
    if (!id || !(mob.health > 0) || mob.respawn > 0) continue;
    const d = Math.hypot(mob.x - p.x, mob.y - p.y);
    let active;
    switch (id) {
      case 'geode-maw':
        active = mob.awakened && Math.abs(mob.homeX - p.x) <= 18*TILE && Math.abs(mob.homeY - p.y) <= 14*TILE;
        break;
      case 'gatekeeper':
        active = mob.awakened && (mob.testSpawn ? d < 850 :
          col >= GATEKEEPER_ARENA.left && col <= GATEKEEPER_ARENA.right + 1 &&
          row >= GATEKEEPER_ARENA.top && row <= GATEKEEPER_ARENA.floor + 1);
        break;
      case 'kraken':
        active = d < 600 && (mob.engaged || mob.devour || mob.grabbing);
        break;
      case 'jade-serpent':
        active = d < 280 && (mob.engaged || mob.hurt > 0 || mob.biteFlash > 0 || mob.retreatTimer > 0);
        break;
      case 'bone-parasite':
        active = d < 320 && (mob.hurt > 0 || mob.parasiteMode && mob.parasiteMode !== 'patrol');
        break;
      case 'captain-ghost':
        active = d < 280 && (mob.engaged || mob.hurt > 0);
        break;
      default:
        active = d < 480 && (id.startsWith('false-') || mob.awakened || mob.cultAggro || mob.hurt > 0 || mob.aggroTimer > 0);
    }
    if (!active) continue;
    // Don't swap the camera, score and bar on every step between two enemies.
    // A nearby attacker winding up can still take priority over an idle one.
    const casting = mob.windup > 0 || mob.orbWindup > 0 || mob.waveWindup > 0 ||
      mob.gatePhase === 'windup' || mob.parasiteMode === 'windup' || mob.ghostAttack === 'hand';
    const current = previous && (mob === previous.mob || mob.id != null && mob.id === previous.mob.id);
    const priority = d - (current ? 2 * TILE : 0) - (casting ? 4 * TILE : 0);
    if (priority < distance) {
      distance = priority;
      nearest = { mob, id, phase: mob.health <= mob.maxHealth * .5 ? 2 : 1 };
    }
  }
  return nearest;
}

// The HUD deliberately skips flight mode and can disappear between attacks.
// Keep audio tied to the actual arena, pursuit and grab without changing the
// camera, health bar or combat AI.
export function musicEncounter(game, hud) {
  const p = game.player;
  if (p.downed) return null;
  const current = hud === undefined ? bossEncounter(game) : hud;
  if (current) return current;
  const col = p.x / TILE - WEST_EXTENSION;
  const row = (p.y + p.height) / TILE;
  const arena = GATEKEEPER_ARENA;
  const inArena = col >= arena.left && col < arena.right + 1 && row >= arena.top && row <= arena.floor + 1;
  const grab = game.world.gatekeeperGrab;
  const grabbed = grab && Math.hypot(grab.x - p.x, grab.y - p.y) < TILE * 2;
  let nearest = null, distance = Infinity;
  for (const mob of game.world.mobs ?? []) {
    if (!(mob.health > 0) || mob.respawn > 0) continue;
    const id = bossId(mob);
    if (!id) continue;
    const d = Math.hypot(mob.x - p.x, mob.y - p.y);
    if (d >= distance) continue;
    const preview = mob.testSpawn && d < 320;
    const engaged = id === 'gatekeeper' && !game.world.gatekeeperDefeated && (inArena || grabbed)
      || id === 'geode-maw' && mob.awakened && Math.abs(mob.homeX - p.x) <= 18*TILE && Math.abs(mob.homeY - p.y) <= 14*TILE
      || id === 'jade-serpent' && mob.engaged && d < 280
      || id === 'bone-parasite' && mob.parasiteMode && mob.parasiteMode !== 'patrol' && d < 310
      || id === 'temple-priest' && mob.cultAggro && !mob.testSpawn && d < 680
      || id === 'kraken' && mob.engaged && d < 720;
    if (!preview && !engaged) continue;
    nearest = { id, mob, phase: mob.health <= mob.maxHealth * .5 ? 2 : 1 };
    distance = d;
  }
  return nearest;
}
