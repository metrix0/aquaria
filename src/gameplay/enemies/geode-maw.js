import { TILE, clamp } from '../../world/generation.js';
import { MAW_ARENA } from '../../world/island-cave.js';
import { canStand, clearPath, dryCell, hurtPlayer, makeCaveEnemySpec, onFloor } from './cave-shared.js';

export const geodeMawSpec = Object.freeze({
  ...makeCaveEnemySpec('geode-maw', 'Geode Maw', 76, 54, 286, 19, 13 * TILE),
  noKnockback: true,
});

const halfRoom = (MAW_ARENA.right - MAW_ARENA.center) * TILE;
const travel = halfRoom - geodeMawSpec.width / 2;
const cycle = ['ram', 'spires', 'quake'];
const frenzy = ['spires', 'ram', 'quake', 'ram'];
const windup = { ram: .76, quake: .68, spires: .86 };
const amber = '#f6924c';

function phase(mob, name, duration) {
  mob.mawPhase = name;
  mob.mawTimer = mob.mawDuration = duration;
  mob.windup = name === 'windup' ? duration : 0;
}

export function resetGeodeMaw(mob) {
  Object.assign(mob, {
    x: mob.homeX, y: mob.homeY, dx: 0, dy: 0, awakened: false,
    mawHot: false, mawIndex: 0, mawMove: null, mawEnd: mob.homeX,
    mawWave: 0, mawBlocked: 0, mawMarks: [], mawHits: [],
  });
  phase(mob, 'dormant', 0);
}

export function mawParticipant(mob, p) {
  if (!p.height || p.health <= 0 || p.flightOrigin || p.godMode || p.downed) return false;
  const lift = mob.homeY - (p.y + p.height);
  return lift >= -2 && lift < 12*TILE && Math.abs(p.x - mob.homeX) <= halfRoom;
}

function inSight(world, mob, p) {
  return clearPath(world, mob.x, mob.y - 24, p.x, p.y + p.height / 2);
}

// A placed block can obstruct the sleeping spot in a loaded save. Surface at
// the nearest free patch of the same floor, without destroying player edits.
function surface(world, mob) {
  const fits = x => canStand(world, x, mob.homeY, geodeMawSpec) &&
    onFloor(world, x, mob.homeY, geodeMawSpec);
  if (fits(mob.x)) return true;
  for (let offset = 0; offset <= travel; offset += TILE) {
    for (const dir of [-1, 1]) {
      const x = mob.homeX + dir*offset;
      if (!fits(x)) continue;
      resetGeodeMaw(mob);
      mob.x = x;
      return true;
    }
  }
  return false;
}

function burst(effects, x, y, count) {
  effects.push({x, y, color: amber, count, spread: 88});
}

function hit(p, mob, damage, effects) {
  // A new guest pose may arrive before it receives the first damage event.
  // Remember contacts on the attack itself so a single pass hits only once.
  const key = p.netPeerId ?? 'local';
  const hits = mob.mawHits ??= [];
  if (hits.includes(key)) return;
  hits.push(key);
  hurtPlayer(p, damage + (mob.mawHot ? 4 : 0), Math.sign(p.x - mob.x) || mob.facing, undefined, amber, effects);
}

// An edited floor or a fresh wall stops a travelling fracture. Do not let it
// reappear on the other side once the intervening tiles scroll off screen.
function intact(world, x, floor) {
  return onFloor(world, x, floor) && dryCell(world, x, floor - 3);
}

function canErupt(world, mob, x) {
  return intact(world, x, mob.y) && clearPath(world, mob.x, mob.y - 3, x, mob.y - 3) &&
    clearPath(world, x, mob.y - 3, x, mob.y - 64);
}

function prepare(world, mob, target, remote) {
  const moves = mob.mawHot ? frenzy : cycle;
  const dir = mob.facing = target.x >= mob.x ? 1 : -1;
  const aim = clamp(target.x, mob.homeX - halfRoom, mob.homeX + halfRoom);
  const end = clamp(aim + dir*54, mob.homeX - travel, mob.homeX + travel);
  const limited = mob.x + dir * Math.min(geodeMawSpec.reach, Math.abs(end - mob.x));
  // At the edge there is no room to ram. Punish camping with a sidestep
  // instead. Lock one target now, even if a different guest closes in.
  let move = moves[mob.mawIndex++ % moves.length];
  if (move === 'ram' && Math.abs(limited - mob.x) < 36) move = 'spires';
  mob.mawEnd = limited;
  mob.mawWave = mob.mawBlocked = 0;
  mob.mawMarks = [];
  if (move === 'spires') {
    // Leave a full body-width escape lane between teeth in either direction.
    const offsets = mob.mawHot ? [0, -68, 68, -136, 136] : [0, -76, 76];
    mob.mawMarks = offsets.map(dx => aim + dx * dir)
      .filter(x => Math.abs(x - mob.homeX) <= halfRoom && canErupt(world, mob, x));
    if (!mob.mawMarks.length) move = 'quake';
  }
  mob.mawMove = move;
  phase(mob, 'windup', windup[move] - (mob.mawHot ? .13 : 0) + (remote ? .16 : 0));
}

function attack(mob, effects) {
  mob.mawHits = [];
  const speed = mob.mawHot ? 352 : geodeMawSpec.speed;
  if (mob.mawMove === 'ram') {
    mob.dx = mob.facing * speed;
    phase(mob, 'attack', Math.abs(mob.mawEnd - mob.x) / speed);
  } else if (mob.mawMove === 'spires') {
    phase(mob, 'attack', .36 + (mob.mawMarks.length - 1) * .12);
  } else {
    phase(mob, 'attack', (halfRoom + Math.abs(mob.x - mob.homeX)) / speed);
  }
  burst(effects, mob.x + mob.facing*22, mob.y - 4, 12);
}

function ram(world, mob, targets, dt, effects) {
  const next = mob.x + mob.dx*dt;
  const tip = next + mob.facing*36;
  if (!canStand(world, next, mob.y, geodeMawSpec) || !onFloor(world, tip, mob.y)) {
    mob.mawTimer = 0;
    burst(effects, mob.x + mob.facing*36, mob.y - 8, 18);
    return;
  }
  const previous = mob.x;
  mob.x = next;
  for (const p of targets) {
    const distance = (p.x - next)*mob.facing;
    if (distance >= 10 - Math.abs(next - previous) && distance <= 44 &&
        mob.y - (p.y + p.height) < 24 && inSight(world, mob, p)) hit(p, mob, geodeMawSpec.damage, effects);
  }
}

function quake(world, mob, targets, dt, effects) {
  const last = mob.mawWave;
  mob.mawWave += (mob.mawHot ? 352 : geodeMawSpec.speed) * dt;
  for (const dir of [-1, 1]) {
    const bit = dir < 0 ? 1 : 2;
    if (mob.mawBlocked & bit) continue;
    const x = mob.x + dir * mob.mawWave;
    if (Math.abs(x - mob.homeX) > halfRoom || !intact(world, x, mob.y)) {
      mob.mawBlocked |= bit;
      continue;
    }
    for (const p of targets) {
      const d = (p.x - mob.x) * dir;
      if (d >= last - 8 && d <= mob.mawWave + 8 && mob.y - (p.y + p.height) < 15 &&
          clearPath(world, x, mob.y - 3, p.x, p.y + p.height/2)) hit(p, mob, 14, effects);
    }
  }
}

function spires(world, mob, targets, dt, effects) {
  const age = mob.mawDuration - mob.mawTimer;
  for (let i = 0; i < mob.mawMarks.length; i++) {
    const x = mob.mawMarks[i];
    const t = age - i*.12;
    if (t < 0 || t >= .22 || !canErupt(world, mob, x)) continue;
    if (t < dt) burst(effects, x, mob.y - 4, 8);
    const height = Math.min(1, t/.06) * 64;
    for (const p of targets) {
      if (Math.abs(p.x - x) < 15 + p.width/2 && mob.y - (p.y + p.height) < height &&
          clearPath(world, x, mob.y - 3, p.x, p.y + p.height/2)) hit(p, mob, 17, effects);
    }
  }
}

export function stepGeodeMaw(world, player, mob, dt, effects = []) {
  if (mob.health <= 0) return;
  const players = world.combatTargets ?? [player];
  if (!players.some(p => mawParticipant(mob, p))) {
    if (mob.awakened) resetGeodeMaw(mob);
    return;
  }
  const targets = players.filter(p => mawParticipant(mob, p));
  if (!surface(world, mob)) return;
  const hot = mob.health <= mob.maxHealth / 2;
  if (!mob.awakened || !mob.mawPhase || (hot && !mob.mawHot)) {
    if (!mob.awakened && mob.health === mob.maxHealth &&
        !targets.some(p => Math.abs(p.x - mob.x) <= geodeMawSpec.reach && inSight(world, mob, p))) return;
    mob.awakened = true;
    mob.mawHot = hot;
    mob.mawIndex = mob.mawWave = mob.mawBlocked = mob.dx = 0;
    mob.mawMarks = [];
    mob.mawMove = null;
    phase(mob, 'wake', hot ? .55 : .75);
    burst(effects, mob.x, mob.y - 26, hot ? 32 : 16);
    return;
  }

  const step = Math.min(dt, mob.mawTimer);
  mob.mawTimer -= step;
  if (mob.mawPhase === 'windup') mob.windup = mob.mawTimer;
  if (mob.mawPhase === 'attack') {
    if (mob.mawMove === 'ram') ram(world, mob, targets, step, effects);
    else if (mob.mawMove === 'quake') quake(world, mob, targets, step, effects);
    else spires(world, mob, targets, step, effects);
    if (!mob.mawTimer) {
      mob.dx = 0;
      phase(mob, 'recover', (hot ? .32 : .52) + (mob.mawMove === 'ram' ? .24 : 0));
    }
  } else if (!mob.mawTimer) {
    if (mob.mawPhase === 'windup') attack(mob, effects);
    else {
      const target = targets.includes(player) && inSight(world, mob, player)
        ? player : targets.find(p => inSight(world, mob, p));
      if (target) prepare(world, mob, target, targets.some(p => p.remoteCombat));
    }
  }
}
