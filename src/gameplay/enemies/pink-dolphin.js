import { MATERIAL } from '../../content.js';
import { solidAt } from '../../world.js';
import { fishCollides } from '../friends/fish.js';
import { takeDamage } from '../player.js';
import { COLS, MOB_HEALTH, TILE, WATER, WATER_ROW, clamp, groundAt } from '../../world/generation.js';

export const PINK_DOLPHIN_SIGHT_RANGE = 240;
export const PINK_DOLPHIN_DASH_SPEED = 245;
export const PINK_DOLPHIN_DASH_DURATION = 0.58;
export const PINK_DOLPHIN_WINDUP_DURATION = 0.4;
export const PINK_DOLPHIN_KNOCKBACK = 285;
export const PINK_DOLPHIN_LEAP_GRAVITY = 420;

export const pinkDolphinSpec = {
  name: 'pink dolphin',
  width: 34,
  height: 15,
  radius: 17,
  centerY: 0,
  damage: 5,
  healthDamage: 26,
  message: 'Rammed by a pink dolphin!',
  material: MATERIAL.stone,
  color: '#f29bb8',
  maxHealth: MOB_HEALTH['pink-dolphin'],
};

function canTargetOverOcean(world, player, playerInWater) {
  if (playerInWater) return true;
  if (player.onRaft) return true;
  const col = Math.floor(player.x / TILE);
  const footY = player.y + (player.height ?? 22);
  return footY >= WATER - 8 * TILE && groundAt(col) > WATER_ROW + 2;
}

function emitSplash(effects, x, y, count = 7, color = '#9ee6d4', spread = 46) {
  effects?.push({ x, y, color, count, spread });
}

function airCollides(world, player, x, y, width, height) {
  if (y - height / 2 < TILE) return true;
  const left = Math.floor((x - width / 2) / TILE);
  const right = Math.floor((x + width / 2 - 0.01) / TILE);
  const top = Math.floor((y - height / 2) / TILE);
  const bottom = Math.floor((y + height / 2 - 0.01) / TILE);
  for (let ty = top; ty <= bottom; ty++) {
    for (let tx = left; tx <= right; tx++) {
      if (solidAt(world, tx, ty, player)) return true;
    }
  }
  return false;
}

export function stepPinkDolphin(world, player, mob, dt, time, effects, ctx) {
  const { px, py, dist, playerInWater } = ctx;
  mob.cooldown = Math.max(0, (mob.cooldown ?? 0) - dt);
  mob.attackTimer = Math.max(0, (mob.attackTimer ?? 1.4) - dt);
  mob.diveTime = Math.max(0, (mob.diveTime ?? 0) - dt);
  mob.windup = mob.windup ?? 0;
  if (mob.breachTimer === undefined) mob.breachTimer = 2.8 + (mob.phase % 3.2);

  const toPlayerX = px - mob.x;
  const toPlayerY = py - mob.y;
  const baseSpeed = mob.speed ?? 66;
  const locked = !player.flightOrigin &&
    !player.downed &&
    dist < PINK_DOLPHIN_SIGHT_RANGE &&
    Math.abs(px - mob.homeX) < (mob.span ?? 96) + 170 &&
    canTargetOverOcean(world, player, playerInWater);

  if (mob.flee > 0) {
    mob.windup = 0;
    mob.dash = 0;
    mob.leapPending = false;
    mob.breachingUp = false;
  }

  if (mob.airborne) {
    mob.dy += PINK_DOLPHIN_LEAP_GRAVITY * dt;
    if (Math.abs(mob.dx) > 2) mob.facing = mob.dx < 0 ? -1 : 1;

    const nextX = clamp(mob.x + mob.dx * dt, TILE, (COLS - 1) * TILE);
    if (!airCollides(world, player, nextX, mob.y, pinkDolphinSpec.width, pinkDolphinSpec.height)) {
      mob.x = nextX;
    } else {
      mob.dx *= -0.5;
    }

    const nextY = mob.y + mob.dy * dt;
    if (!airCollides(world, player, mob.x, nextY, pinkDolphinSpec.width, pinkDolphinSpec.height)) {
      mob.y = nextY;
    } else {
      mob.dy = Math.max(40, Math.abs(mob.dy) * 0.4);
    }

    if (Math.random() < 0.35) {
      emitSplash(effects, mob.x - mob.facing * 12, mob.y + 4, 1, mob.naturalBreach ? '#9ee6d4' : '#f7b2c9', 16);
    }

    // Re-enter water after the arc and dive gracefully beneath the surface.
    if (mob.dy > 0 && mob.y >= WATER + 16) {
      mob.airborne = false;
      mob.naturalBreach = false;
      mob.diveTime = 0.6;
      mob.dx *= 0.72;
      mob.dy = Math.min(135, mob.dy * 0.55);
      emitSplash(effects, mob.x, WATER + 2, 7, '#9ee6d4', 44);
    }
  } else {
    let targetDx = 0;
    let targetDy = 0;
    let accel = 5.5;

    if (mob.flee > 0) {
      const safeDist = dist || 1;
      targetDx = -(toPlayerX / safeDist) * (baseSpeed * 1.5 + 24);
      targetDy = -(toPlayerY / safeDist) * (baseSpeed * 1.2 + 16);
      accel = 8;
    } else if ((mob.dash ?? 0) > 0) {
      mob.dash = Math.max(0, mob.dash - dt);
      targetDx = mob.dashDx;
      targetDy = mob.dashDy;
      accel = 15;
      if (Math.random() < 0.45) {
        emitSplash(effects, mob.x - mob.facing * 16, mob.y, 1, '#f7b2c9', 18);
      }
    } else if (mob.windup > 0) {
      mob.windup = Math.max(0, mob.windup - dt);
      if (Math.abs(toPlayerX) > 2) mob.facing = toPlayerX < 0 ? -1 : 1;
      targetDx = -mob.facing * 24;
      targetDy = mob.leapPending ? 18 : clamp(toPlayerY * 0.35, -18, 18);
      accel = 9;
      if (mob.windup === 0) {
        if (mob.leapPending) {
          mob.leapPending = false;
          mob.airborne = true;
          mob.naturalBreach = false;
          const dirX = Math.abs(toPlayerX) > 4 ? Math.sign(toPlayerX) : mob.facing;
          mob.facing = dirX;
          const flightTime = clamp(Math.hypot(toPlayerX, toPlayerY) / 210, 0.28, 0.65);
          mob.dx = clamp(toPlayerX / flightTime, -230, 230);
          const ballisticDy = (toPlayerY - 0.5 * PINK_DOLPHIN_LEAP_GRAVITY * flightTime * flightTime) / flightTime;
          mob.dy = clamp(ballisticDy, -340, -195);
          mob.attackTimer = 2.6 + (mob.phase % 1.0);
          emitSplash(effects, mob.x, WATER + 2, 8, '#9ee6d4', 52);
        } else {
          const safeDist = dist || 1;
          mob.dashDx = (toPlayerX / safeDist) * PINK_DOLPHIN_DASH_SPEED;
          mob.dashDy = (toPlayerY / safeDist) * 205;
          mob.dash = PINK_DOLPHIN_DASH_DURATION;
          mob.attackTimer = 2.6 + (mob.phase % 1.0);
          emitSplash(effects, mob.x - mob.facing * 14, mob.y, 6, '#f7b2c9', 42);
        }
      }
    } else if (mob.diveTime > 0) {
      const diveDepth = Math.max(WATER + 4.5 * TILE, mob.homeY ?? WATER + 5 * TILE);
      targetDx = mob.facing * baseSpeed * 0.9;
      targetDy = clamp((diveDepth - mob.y) * 2.4, -40, 105);
      accel = 6;
    } else if (locked && mob.cooldown === 0) {
      mob.breachingUp = false;
      const surfaceAttack = !playerInWater || player.onRaft || py < WATER + 4;
      if (surfaceAttack) {
        const dirX = Math.abs(toPlayerX) > 4 ? Math.sign(toPlayerX) : mob.facing;
        const approachX = px - dirX * 42;
        const approachY = WATER + 18;
        const dx = approachX - mob.x;
        const dy = approachY - mob.y;
        const adist = Math.hypot(dx, dy) || 1;
        targetDx = (dx / adist) * baseSpeed * 1.35;
        targetDy = (dy / adist) * baseSpeed * 1.25;
        accel = 8;
        if (mob.attackTimer <= 0 && mob.y <= WATER + 3.5 * TILE && Math.abs(toPlayerX) <= 155) {
          mob.leapPending = true;
          mob.windup = PINK_DOLPHIN_WINDUP_DURATION;
          mob.facing = dirX;
        }
      } else {
        const safeDist = dist || 1;
        targetDx = (toPlayerX / safeDist) * baseSpeed * 1.15;
        targetDy = (toPlayerY / safeDist) * baseSpeed * 0.95;
        accel = 7;
        if (mob.attackTimer <= 0 && dist <= 165) {
          mob.leapPending = false;
          mob.windup = PINK_DOLPHIN_WINDUP_DURATION;
        }
      }
    } else if (mob.breachingUp) {
      targetDx = mob.facing * baseSpeed * 1.25;
      targetDy = -96;
      accel = 8;
      if (mob.y <= WATER + 18) {
        mob.breachingUp = false;
        mob.airborne = true;
        mob.naturalBreach = true;
        mob.dx = mob.facing * 120;
        mob.dy = -215;
        emitSplash(effects, mob.x, WATER + 2, 6, '#9ee6d4', 40);
      }
    } else {
      mob.breachTimer -= dt;
      if (mob.x > mob.homeX + mob.span) mob.facing = -1;
      else if (mob.x < mob.homeX - mob.span) mob.facing = 1;
      targetDx = mob.facing * baseSpeed;
      const targetY = mob.homeY + Math.sin(time * 1.5 + mob.phase) * 10;
      targetDy = clamp((targetY - mob.y) * 1.8, -32, 32);
      if (mob.breachTimer <= 0 && mob.y <= WATER + 8 * TILE) {
        mob.breachTimer = 5.5 + (mob.phase % 3.5);
        mob.breachingUp = true;
      }
    }

    if (!mob.airborne) {
      if (mob.wardenTaunt > 0 && playerInWater && dist > pinkDolphinSpec.radius + 7 && !mob.dash && !mob.windup) {
        const safeDist = dist || 1;
        targetDx = (toPlayerX / safeDist) * baseSpeed;
        targetDy = (toPlayerY / safeDist) * baseSpeed;
      }
      mob.dx += (targetDx - mob.dx) * Math.min(1, dt * accel);
      mob.dy += (targetDy - mob.dy) * Math.min(1, dt * accel);
      if (Math.abs(mob.dx) > 1.5 && mob.windup <= 0) {
        mob.facing = mob.dx < 0 ? -1 : 1;
      }

      const nextX = clamp(mob.x + mob.dx * dt, TILE, (COLS - 1) * TILE);
      if (!fishCollides(world, player, nextX, mob.y, pinkDolphinSpec.width, pinkDolphinSpec.height)) {
        mob.x = nextX;
      } else {
        mob.dx *= -0.75;
        mob.facing = -mob.facing;
        mob.dash = 0;
      }

      const nextY = Math.max(WATER + 10, mob.y + mob.dy * dt);
      if (!fishCollides(world, player, mob.x, nextY, pinkDolphinSpec.width, pinkDolphinSpec.height)) {
        mob.y = nextY;
      } else {
        mob.dy *= -0.75;
        mob.dash = 0;
      }
    }
  }

  const attacking = (mob.dash ?? 0) > 0 || (mob.airborne && !mob.naturalBreach);
  const hitRadius = attacking ? pinkDolphinSpec.radius + 10 : pinkDolphinSpec.radius + 7;
  const hitDist = Math.hypot(px - mob.x, py - mob.y);
  if (
    !player.flightOrigin &&
    (player.hurt ?? 0) <= 0 &&
    mob.flee <= 0 &&
    mob.cooldown <= 0 &&
    hitDist < hitRadius &&
    (playerInWater || mob.airborne)
  ) {
    player.hurt = 1.15;
    player.isSailingOnRaft = false;
    mob.cooldown = 2.4;
    mob.dash = 0;
    const dmg = attacking ? 34 : pinkDolphinSpec.healthDamage;
    const knock = attacking ? PINK_DOLPHIN_KNOCKBACK : 220;
    const dirX = Math.abs(toPlayerX) > 2 ? Math.sign(toPlayerX) : mob.facing;
    player.dx = dirX * knock;
    player.dy = -165;
    const loss = takeDamage(player, dmg);
    if (playerInWater) player.oxygen = Math.max(0, player.oxygen - pinkDolphinSpec.damage);
    effects?.push({
      x: mob.x,
      y: mob.y,
      color: '#f29bb8',
      count: 10,
      spread: 68,
      message: (mob.airborne ? 'Leaping pink dolphin strike!' : attacking ? 'Pink dolphin ram!' : pinkDolphinSpec.message) + ' −' + loss + ' health',
    });
  }
}
