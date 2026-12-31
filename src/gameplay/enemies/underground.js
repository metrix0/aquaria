import { TILE } from '../../world/generation.js';
import {
  canStand, clearPath, hurtPlayer, makeCaveEnemySpec, onFloor, stepCaveEnemyBase,
} from './cave-shared.js';

export const UNDERGROUND_TIMING = Object.freeze({
  pulseDuration: .4, pulseRadius: 54, chainDuration: .76, waveDuration: .58, waveRadius: 112,
});
const { pulseDuration, pulseRadius, chainDuration, waveDuration, waveRadius } = UNDERGROUND_TIMING;

const crystal = makeCaveEnemySpec('crystal-mimic', 'crystal mimic', 20, 20, 53, 17, 70);
const keeper = makeCaveEnemySpec('lantern-keeper', 'lantern keeper', 19, 34, 31, 13, 128);
const stalker = makeCaveEnemySpec('ceiling-stalker', 'ceiling stalker', 22, 14, 64, 15, 25);
const knight = {
  ...makeCaveEnemySpec('chained-knight', 'chained knight', 28, 41, 32, 21, 144),
  bracedWindup: .36,
};
const king = {
  ...makeCaveEnemySpec('hollow-king', 'Hollow King', 36, 53, 47, 27, 126),
  noKnockback: true,
};

function canWake(world, player, mob, spec, range) {
  const y = mob.y + spec.centerY;
  const py = player.y + player.height / 2;
  return mob.health < mob.maxHealth || mob.testSpawn ||
    (!player.flightOrigin && !player.downed && Math.hypot(player.x - mob.x, py - y) <= range &&
      clearPath(world, mob.x, y, player.x, py));
}

function sparks(effects, mob, offset, color, count = 8) {
  effects.push({ x: mob.x, y: mob.y + offset, color, count, spread: 65 });
}

function strike({ player, mob, spec, effects, active }, color, direction = mob.facing) {
  if (!active || mob.shockHit || player.godMode || player.downed) return;
  mob.shockHit = true;
  hurtPlayer(player, spec.damage, direction, 'Struck by ' + spec.name + '!', color, effects);
}

// The orange outcrop splits first, then springs along the committed lane.
// Sidestepping after takeoff leaves the mimic exposed on landing.
function stepCrystal(world, player, mob, dt, effects) {
  if (!mob.awakened) {
    if (!canWake(world, player, mob, crystal, 38) && onFloor(world, mob.x, mob.y, crystal)) return;
    mob.awakened = true;
    mob.attackTimer = .16;
    sparks(effects, mob, -9, '#ffb15d');
  }
  stepCaveEnemyBase(world, player, mob, crystal, dt, effects, {
    windupDuration: .36,
    attackCooldown: 1.24,
    onWindupComplete() {
      mob.shockHit = false;
      mob.dash = .34;
      mob.dy = -94;
      mob.grounded = false;
    },
    stepActive(ctx) {
      if (!(mob.dash > 0)) return;
      mob.dash = Math.max(0, mob.dash - dt);
      if (Math.abs(ctx.deltaY) < 20 && Math.abs(ctx.deltaX) < 17) strike(ctx, '#ffb15d');
      return mob.facing * 190;
    },
  });
}

const skeletons = new Set(['miner', 'archer', 'hammer', 'greatsword', 'armored-skeleton', 'chained-knight']);

// A single flare rouses the room. Only exposed allies can see the signal,
// and they still have to approach and telegraph their own attacks.
function rally(world, player, mob, effects) {
  for (const other of world.mobs) {
    if (!skeletons.has(other.kind) || other.health <= 0 || other.respawn > 0 ||
        Math.hypot(other.x - mob.x, other.y - mob.y) > 9 * TILE ||
        !clearPath(world, mob.x, mob.y - 17, other.x, other.y - 12)) continue;
    other.lastSeenPlayer = { x: player.x, y: player.y + player.height / 2 };
    other.attackTimer = Math.min(other.attackTimer, .45);
    sparks(effects, other, -16, '#ffe39b', 4);
  }
}

function stepKeeper(world, player, mob, dt, effects) {
  if (mob.flee > 0) mob.shock = 0;
  stepCaveEnemyBase(world, player, mob, keeper, dt, effects, {
    windupDuration: .72,
    attackCooldown: 2.8,
    chaseDistance: 36,
    onWindupComplete({ active }) {
      mob.shockHit = false;
      mob.shock = pulseDuration;
      sparks(effects, mob, -17, '#ffe39b');
      if (active) rally(world, player, mob, effects);
    },
    stepActive(ctx) {
      if (mob.shock > 0) {
        mob.shock = Math.max(0, mob.shock - dt);
        const radius = pulseRadius * (1 - mob.shock / pulseDuration);
        if (Math.abs(ctx.distance - radius) <= 10) strike(ctx, '#ffe39b', Math.sign(ctx.deltaX) || mob.facing);
        return 0;
      }
      if (ctx.active || mob.windup > 0 || !mob.grounded || Math.abs(mob.x - mob.homeX) > 50) return;
      const ahead = mob.x + mob.facing * 12;
      if (Math.abs(ahead - mob.homeX) > 50 || !onFloor(world, ahead, mob.y) ||
          !canStand(world, ahead, mob.y, keeper)) mob.facing *= -1;
      return mob.facing * 13;
    },
  });
}

// Keep homeY on the original floor so respawns can re-evaluate a mined roof.
function findCeiling(world, mob) {
  for (let top = mob.y - TILE; top >= mob.y - TILE * 18; top -= TILE) {
    if (!canStand(world, mob.x, top + stalker.height, stalker)) {
      if (top + 2 * TILE >= mob.y) break;
      mob.y = top + TILE + stalker.height;
      return true;
    }
  }
  return false;
}

function stepStalker(world, player, mob, dt, effects) {
  if (!mob.awakened) {
    if (mob.y === mob.homeY && !findCeiling(world, mob)) mob.awakened = true;
    else if (mob.hurt > 0 || canStand(world, mob.x, mob.y - 1, stalker)) mob.awakened = true;
    else if (mob.windup > 0) {
      mob.windup = Math.max(0, mob.windup - dt);
      mob.awakened = !mob.windup;
    } else if (canWake(world, player, mob, stalker, 18 * TILE)) {
      const dx = player.x - mob.x;
      if (Math.abs(dx) > 1) mob.facing = Math.sign(dx);
      const x = mob.x + mob.facing * 40 * dt;
      if (Math.abs(dx) <= 12) {
        mob.windup = .48;
        sparks(effects, mob, -3, '#beb1d4', 5);
      } else if (canStand(world, x, mob.y, stalker) && !canStand(world, x, mob.y - 1, stalker)) {
        mob.x = x;
      }
    }
    if (!mob.awakened) return;
    mob.windup = 0;
    mob.airborne = true;
    mob.dy = 154;
    mob.attackTimer = .65;
    mob.shockHit = false;
  }
  mob.biteTimer = Math.max(0, (mob.biteTimer ?? 0) - dt);
  stepCaveEnemyBase(world, player, mob, stalker, dt, effects, {
    windupDuration: .3,
    attackCooldown: 1.13,
    stepActive(ctx) {
      if (!mob.airborne) return;
      if (Math.abs(ctx.deltaX) <= 16 && Math.abs(ctx.deltaY) < 18) strike(ctx, '#beb1d4');
      if (mob.grounded) {
        mob.airborne = false;
        mob.attackTimer = .45;
        sparks(effects, mob, -2, '#beb1d4', 4);
      }
      return 0;
    },
    onWindupComplete(ctx) {
      mob.biteTimer = .2;
      mob.shockHit = false;
      if (ctx.distance <= 26 && ctx.deltaX * mob.facing >= -5) strike(ctx, '#beb1d4');
    },
  });
}

// Unlike the armoured skeleton's short swing, the knight casts a straight
// grapnel. The target can jump over the cast or step inside the returning hook.
function stepKnight(world, player, mob, dt, effects) {
  stepCaveEnemyBase(world, player, mob, knight, dt, effects, {
    sightRange: 208,
    chaseDistance: 60,
    attackCooldown: 2.21,
    startAttack({ deltaX, deltaY, distance }) {
      mob.windup = .62;
      const length = Math.min(distance + 18, knight.reach);
      const scale = length / (distance || 1);
      mob.dashDx = deltaX * scale;
      mob.dashDy = deltaY * scale;
    },
    onWindupComplete() {
      mob.dash = chainDuration;
      mob.shockHit = false;
    },
    stepActive(ctx) {
      if (!(mob.dash > 0)) return;
      mob.dash = Math.max(0, mob.dash - dt);
      const extension = Math.sin(Math.PI * mob.dash / chainDuration);
      const x = mob.dashDx * extension, y = mob.dashDy * extension;
      if (!clearPath(world, mob.x, mob.y + knight.centerY, mob.x + x, mob.y + knight.centerY + y)) {
        mob.dash = 0;
      } else if (Math.abs(ctx.deltaX - x) < 14 && Math.abs(ctx.deltaY - y) < 18) {
        strike(ctx, '#ecbf91', -mob.facing);
      }
      return 0;
    },
  });
}

function stepKing(world, player, mob, dt, effects) {
  if (!mob.awakened) {
    if (!canWake(world, player, mob, king, 105) && onFloor(world, mob.x, mob.y, king)) return;
    mob.awakened = true;
    mob.attackTimer = .68;
    sparks(effects, mob, -36, '#ffcc7d', 15);
  }
  const enraged = mob.health <= mob.maxHealth / 2;
  stepCaveEnemyBase(world, player, mob, king, dt, effects, {
    sightRange: 248,
    leashRange: 190,
    jumpSpeed: 200,
    attackCooldown: enraged ? 1.18 : 1.63,
    startAttack({ distance }) {
      mob.pendingBurst = distance <= 98 && !(mob.burstCount % 2);
      mob.windup = enraged ? .52 : .68;
    },
    onWindupComplete() {
      mob.shockHit = false;
      if (mob.pendingBurst) {
        mob.shock = waveDuration;
        mob.burstCount = 1;
        sparks(effects, mob, -3, '#ffc079', 16);
      } else {
        mob.dash = .36;
        mob.burstCount = 0;
      }
    },
    stepActive(ctx) {
      if (mob.shock > 0) {
        mob.shock = Math.max(0, mob.shock - dt);
        const radius = waveRadius * (1 - mob.shock / waveDuration);
        const lift = mob.y - (player.y + player.height);
        if (Math.abs(Math.abs(ctx.deltaX) - radius) < 12 && lift >= -6 && lift <= 10 &&
            clearPath(world, mob.x, mob.y - 5, player.x, mob.y - 5)) {
          strike(ctx, '#ffc079', Math.sign(ctx.deltaX) || mob.facing);
        }
        return 0;
      }
      if (mob.dash > 0) {
        mob.dash = Math.max(0, mob.dash - dt);
        const forward = ctx.deltaX * mob.facing;
        if (forward >= -6 && forward < 36 && Math.abs(ctx.deltaY) < 25) strike(ctx, '#ffba73');
        return mob.facing * (enraged ? 272 : 227);
      }
    },
  });
}

export const undergroundEnemies = {
  'crystal-mimic': { spec: crystal, step: stepCrystal },
  'lantern-keeper': { spec: keeper, step: stepKeeper },
  'ceiling-stalker': { spec: stalker, step: stepStalker },
  'chained-knight': { spec: knight, step: stepKnight },
  'hollow-king': { spec: king, step: stepKing },
};
