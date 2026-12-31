import { harmful } from '../effect-potency.js';
import { isCaveRefuge } from '../../world/island-cave.js';
import { clamp, TILE, WEST_EXTENSION } from '../../world/generation.js';
import { clearPath, dryCell, hurtPlayer, makeCaveEnemySpec } from './cave-shared.js';

export const BLOOD_BAT_BLIND_DURATION = 10;
export const BLOOD_BAT_BLEED_DURATION = 5;
const DIVE_WINDUP = .24;
const DIVE_SECONDS = .3;

export const bloodBatSpec = {
  ...makeCaveEnemySpec('blood-bat', 'blood bat', 14, 10, 86, 11, 14),
  centerY: 0,
  radius: 10,
  color: '#7d1826',
};

function canFlyAt(world, x, y) {
  return (
    dryCell(world, x - 5, y - 3) &&
    dryCell(world, x + 5, y - 3) &&
    dryCell(world, x - 5, y + 3) &&
    dryCell(world, x + 5, y + 3) &&
    !isCaveRefuge(Math.floor(x / TILE) - WEST_EXTENSION, Math.floor(y / TILE))
  );
}

export function stepBloodBat(world, player, mob, dt, effects) {
  mob.attackTimer = Math.max(0, (mob.attackTimer ?? 0) - dt);
  mob.flyTime = (mob.flyTime ?? 0) + dt;
  const playerY = player.y + player.height / 2;
  const deltaX = player.x - mob.x;
  const deltaY = playerY - mob.y;
  const distance = Math.hypot(deltaX, deltaY);
  const active =
    !player.flightOrigin && !player.downed && !player.godMode &&
    distance < 220 &&
    !isCaveRefuge(Math.floor(player.x / TILE) - WEST_EXTENSION, Math.floor(playerY / TILE)) &&
    clearPath(world, mob.x, mob.y, player.x, playerY);

  let targetDx = 0;
  let targetDy = 0;

  if (mob.flee > 0) {
    mob.windup = mob.dash = 0;
    targetDx = mob.dx * 0.85;
    targetDy = mob.dy * 0.85 - 12;
  } else if (mob.dash > 0) {
    // Once the wings fold, the bat cannot turn to follow a dodge.
    mob.dash = Math.max(0, mob.dash - dt);
    if (active && distance <= 13) {
      if ((player.hurt ?? 0) <= 0) {
        const roll = mob.statusRoll ?? Math.random();
        let message = 'Bitten by a blood bat!';
        let color = '#9e2030';
        if (roll < 0.30) {
          player.blindness = Math.max(player.blindness ?? 0, harmful(player,BLOOD_BAT_BLIND_DURATION));
          message = 'Struck by a blood bat! Blinded!';
          color = '#5d121d';
        } else if (roll < 0.70) {
          player.bleed = Math.max(player.bleed ?? 0, harmful(player,BLOOD_BAT_BLEED_DURATION));
          if (!(player.bleedTick > 0)) player.bleedTick = 1;
          message = 'Bitten by a blood bat! Bleeding!';
          color = '#c4313d';
        }
        hurtPlayer(player, bloodBatSpec.damage, mob.facing, message, color, effects);
      }
      mob.dash = 0;
    }
    if (mob.dash > 0) {
      mob.dx = targetDx = mob.dashDx;
      mob.dy = targetDy = mob.dashDy;
    } else {
      mob.attackTimer = 1.15;
      mob.dx = targetDx = -mob.facing * 55;
      mob.dy = targetDy = -72;
    }
  } else if (active) {
    const len = distance || 1;
    if (mob.windup > 0) {
      mob.windup = Math.max(0, mob.windup - dt);
      if (!mob.windup) mob.dash = DIVE_SECONDS;
    } else if (mob.attackTimer === 0 && distance <= 42) {
      if (Math.abs(deltaX) > 1) mob.facing = Math.sign(deltaX);
      mob.windup = DIVE_WINDUP;
      mob.dashDx = 176 * (distance > 1 ? deltaX / len : mob.facing);
      mob.dashDy = 176 * deltaY / len;
      mob.dx *= .1;
      mob.dy *= .1;
    } else if (mob.attackTimer > .55 && distance < 55 && (mob.dashDx || mob.dashDy)) {
      // Peel away after a pass instead of hovering inside the player's head.
      targetDx = -mob.facing * 64;
      targetDy = -55;
    } else {
      if (Math.abs(deltaX) > 2) mob.facing = Math.sign(deltaX);
      targetDx = (deltaX / len) * bloodBatSpec.speed;
      targetDy = (deltaY / len) * bloodBatSpec.speed + Math.sin(mob.flyTime * 9 + mob.phase) * 14;
    }
  } else {
    mob.windup = 0;
    const hoverX = mob.homeX + Math.sin(mob.flyTime * 1.4 + mob.phase) * 26;
    const hoverY = mob.homeY + Math.cos(mob.flyTime * 2.1 + mob.phase) * 10;
    const hx = hoverX - mob.x;
    const hy = hoverY - mob.y;
    const hDist = Math.hypot(hx, hy) || 1;
    const patrolSpeed = Math.min(34, hDist * 2.2);
    targetDx = (hx / hDist) * patrolSpeed;
    targetDy = (hy / hDist) * patrolSpeed;
    if (Math.abs(targetDx) > 2) mob.facing = Math.sign(targetDx);
  }

  const blend = clamp(dt * 6.5, 0, 1);
  mob.dx += (targetDx - mob.dx) * blend;
  mob.dy += (targetDy - mob.dy) * blend;

  const nextX = mob.x + mob.dx * dt;
  if (canFlyAt(world, nextX, mob.y)) {
    mob.x = nextX;
  } else {
    mob.dx = -mob.dx * 0.4;
    if (mob.dash > 0) mob.dash = dt;
  }

  const nextY = mob.y + mob.dy * dt;
  if (canFlyAt(world, mob.x, nextY)) {
    mob.y = nextY;
  } else {
    mob.dy = -mob.dy * 0.4;
    if (mob.dash > 0) mob.dash = dt;
  }
}
