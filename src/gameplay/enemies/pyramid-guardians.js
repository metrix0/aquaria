import { TILE, WEST_EXTENSION, clamp } from '../../world/generation.js';
import { PYRAMIDS, desertCavity } from '../../world/western-reaches.js';
import { OVERWORLD_ZONE } from '../../world/water-temple-interior.js';
import { takeDamage } from '../player.js';

const floor = 44 * TILE;
const edge = 15.5 * TILE;
const body = { width: 62, height: 60, centerY: 0, radius: 31, noKnockback: true };
export const guardianSpecs = {
  'pyramid-sun': { ...body, name: 'the Sun Scarab', maxHealth: 126, color: '#ffbb45' },
  'pyramid-lotus': { ...body, name: 'the Lotus Wraith', maxHealth: 114, color: '#64ffda' },
};
export const isPyramidGuardian = mob => Object.hasOwn(guardianSpecs, mob.kind);

export const PYRAMID_ALTARS = PYRAMIDS.map((base, i) => ({
  id: i ? 'pyramid-lotus' : 'pyramid-sun', kind:'pyramid-altar',
  x: (base + WEST_EXTENSION + 21.5) * TILE, y: floor - TILE,
  prompt: i ? 'Awaken Lotus Wraith' : 'Awaken Sun Scarab',
}));

export function pyramidAltarItem(world, player) {
  if (world.zone !== OVERWORLD_ZONE || player.downed || player.flightOrigin || player.health <= 0) return;
  return PYRAMID_ALTARS.find(altar =>
    Math.abs(player.x - altar.x) <= 2.5 * TILE && Math.abs(player.y + player.height - floor) <= 1.5 * TILE &&
    !world.harvested.has(altar.id) && !world.mobs.some(mob => mob.id === altar.id));
}

export function awakenGuardian(game, id) {
  const { world, player, effects } = game;
  const altar = pyramidAltarItem(world, player);
  if (!altar || altar.id !== id) return false;
  if (world.combatReplica) {
    world.remoteMobAction?.('pyramid', id);
    return true;
  }
  const { maxHealth, color } = guardianSpecs[id];
  world.mobs.push({
    id, kind: id, health: maxHealth, maxHealth, hurt: 0, facing: -1,
    homeX: altar.x, homeY: floor - 32, x: altar.x, y: floor - 32, dx: 0, dy: 0,
    phase: 'rise', progress: 0, duration: 1.1, turn: 0, enraged: false,
    attack: null, marks: [], angles: [], bolts: [],
  });
  effects?.push({ x: altar.x, y: altar.y, color, spread: 110, count: 28, shake: {intensity: 3, duration: .4} });
  return true;
}

// The escape tunnels, surface staircase and cistern are never in the fight.
function inChamber(mob, x, y) {
  return Math.abs(x - mob.homeX) < edge && y < floor && y >= 22 * TILE &&
    desertCavity(Math.floor(x / TILE) - WEST_EXTENSION, Math.floor(y / TILE)) === 1;
}

export function guardianParticipant(mob, p) {
  return p.health > 0 && !p.downed && !p.flightOrigin && p.height > 0 &&
    inChamber(mob, p.x, p.y + p.height / 2);
}

function enter(mob, phase, duration) {
  mob.phase = phase;
  mob.progress = 0;
  mob.duration = duration;
}

function aim(mob, target) {
  // Lock all marks and fan angles on the first frame of the tell. Switching
  // aggro or dodging mid-cast must never drag an attack after its target.
  enter(mob, 'aim', mob.enraged ? .69 : .92);
  mob.facing = target.x < mob.x ? -1 : 1;
  const sun = mob.kind === 'pyramid-sun';
  const alternate = mob.turn++ % 2;
  mob.attack = sun ? (alternate ? 'flare' : 'sunbeam') : (alternate ? 'bloom' : 'petals');
  if (mob.attack === 'petals') {
    const a = Math.atan2(target.y + target.height / 2 - mob.y, target.x - mob.x);
    const count = mob.enraged ? 3 : 2;
    // Even at point-blank range, a short sidestep should clear the outer petals.
    const spread = Math.abs(target.x - mob.x) < 40 ? .62 / count : .43;
    for (let i = -count; i <= count; i++) mob.angles.push(a + i * spread);
  } else if (mob.attack !== 'flare') {
    const count = (sun ? 1 : 2) + Number(mob.enraged);
    const gap = sun ? 89 : 68;
    for (let i = -count; i <= count; i++) {
      const x = target.x + i * gap;
      if (Math.abs(x - mob.homeX) < edge) mob.marks.push(x);
    }
  }
}

function fire(mob, effects) {
  const speed = mob.enraged ? 204 : 168;
  if (mob.attack === 'flare') {
    for (const dir of [-1, 1]) mob.bolts.push({ x: mob.x, y: floor - 7, vx: dir * speed, vy: 0, r: 7 });
  } else if (mob.attack === 'petals') {
    for (const a of mob.angles) {
      mob.bolts.push({ x: mob.x, y: mob.y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, r: 5 });
    }
  }
  const color = guardianSpecs[mob.kind].color;
  for (const x of mob.marks) effects?.push({ x, y: floor - 4, color, count: 9, spread: 78 });
  if (mob.bolts.length) effects?.push({ x: mob.x, y: mob.y, color, count: 10, spread: 58 });
  enter(mob, 'strike', mob.marks.length ? .29 : 2.5);
}

function strike(mob, players, dt) {
  if (mob.bolts.length) {
    mob.bolts = mob.bolts.filter(b => {
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      return inChamber(mob, b.x, b.y);
    });
    if (!mob.bolts.length) mob.progress = 1;
  }
  for (const p of players) {
    if (p.hurt > 0 || p.godMode) continue;
    const half = p.width / 2;
    const column = p.y + p.height > floor - (mob.attack === 'bloom' ? 62 : 104) &&
      mob.marks.some(x => Math.abs(x - p.x) <= half + 15);
    const bolt = mob.bolts.find(b => Math.abs(b.x - p.x) <= half + b.r &&
      b.y + b.r >= p.y && b.y - b.r <= p.y + p.height);
    if (!column && !bolt) continue;
    const damage = column ? 21 : mob.attack === 'flare' ? 18 : 14;
    takeDamage(p, damage);
    p.hurt = .82;
    p.dx = (p.x < mob.x ? -1 : 1) * 94;
    p.dy = -112;
  }
}

export function stepPyramidGuardian(world, mob, targets, dt, effects) {
  const players = targets.filter(p => guardianParticipant(mob, p));
  if (!players.length) {
    // No surviving participant. Returning to the altar starts a fresh duel.
    world.mobs.splice(world.mobs.indexOf(mob), 1);
    return;
  }
  if (!mob.enraged && mob.health <= mob.maxHealth / 2) {
    mob.enraged = true;
    effects?.push({ x: mob.x, y: mob.y, color: guardianSpecs[mob.kind].color,
      count: 24, spread: 105, shake: { intensity: 3, duration: .3 } });
  }
  mob.progress = Math.min(1, mob.progress + dt / mob.duration);
  if (mob.phase === 'rise') mob.y = mob.homeY - Math.sin(Math.PI * mob.progress) * 75 - 12 * mob.progress;
  if (mob.phase === 'rest') {
    const t = mob.progress;
    mob.x = mob.startX + (mob.endX - mob.startX) * t * t * (3 - 2 * t);
    mob.y = floor - 44 + Math.sin(Math.PI * t) * 11;
  }
  if (mob.phase === 'strike') strike(mob, players, dt);
  if (mob.progress < 1) return;
  if (mob.phase === 'aim') return fire(mob, effects);
  const target = players[mob.turn % players.length];
  if (mob.phase === 'strike') {
    // Sweep through melee range, then hover to one side of the next target.
    mob.startX = mob.x;
    mob.endX = clamp(target.x + (mob.x > target.x ? -60 : 60), mob.homeX - 170, mob.homeX + 170);
    mob.marks = [];
    mob.angles = [];
    mob.bolts = [];
    mob.attack = null;
    enter(mob, 'rest', mob.enraged ? .56 : .9);
  } else aim(mob, target);
}
