import { takeDamage } from '../player.js';
import { fishCollides } from '../friends/fish.js';
import { COLS, TILE, WATER, clamp } from '../../world/generation.js';

export function stepSeaEnemy(world, player, mob, spec, dt, effects, ctx, behavior) {
  const { px, py, dist, playerInWater } = ctx;
  mob.cooldown = Math.max(0, (mob.cooldown ?? 0) - dt);
  mob.attackTimer = mob.attackTimer ?? 1.8;
  mob.windup = mob.windup ?? 0;
  const toPlayerX = px - mob.x;
  const toPlayerY = py - mob.y;

  let targetDx = 0;
  let targetDy = 0;
  let accel = 5;
  let dashingShark = false;

  if (mob.flee > 0) {
    mob.windup = 0;
    mob.dash = 0;
    mob.shock = 0;
    targetDx = -(toPlayerX / dist) * (mob.speed * 1.6 + 24);
    targetDy = -(toPlayerY / dist) * (mob.speed * 1.2 + 16);
  } else {
    ({ targetDx, targetDy, accel = 5, dashingShark = false } = behavior({
      ...ctx,
      toPlayerX,
      toPlayerY,
    }));
  }

  if (mob.wardenTaunt > 0 && playerInWater && dist > spec.radius + 7 && !mob.dash && !mob.windup) {
    targetDx = toPlayerX / dist * mob.speed;
    targetDy = toPlayerY / dist * mob.speed;
  }
  mob.dx += (targetDx - mob.dx) * Math.min(1, dt * accel);
  mob.dy += (targetDy - mob.dy) * Math.min(1, dt * accel);
  if (Math.abs(mob.dx) > 1.5 && mob.kind !== 'jellyfish' && mob.windup <= 0) {
    mob.facing = mob.dx < 0 ? -1 : 1;
  }

  const nextX = clamp(mob.x + mob.dx * dt, TILE, (COLS - 1) * TILE);
  if (!fishCollides(world, player, nextX, mob.y, spec.width, spec.height, mob)) {
    mob.x = nextX;
  } else {
    mob.dx *= -0.75;
    mob.facing = -mob.facing;
    mob.dash = 0;
  }

  const nextY = Math.max(WATER + 12, mob.y + mob.dy * dt);
  if (!fishCollides(world, player, mob.x, nextY, spec.width, spec.height, mob)) {
    mob.y = nextY;
  } else {
    mob.dy *= -0.75;
    mob.dash = 0;
  }

  if (spec.noContact) return;
  let hitX = toPlayerX, hitY = toPlayerY, hitDist = dist;
  if (mob.kind === 'shark') {
    if (mob.windup > 0) return;
    if (dashingShark && !mob.dash) {
      mob.cooldown = .5;
      return;
    }
    hitX = px - mob.x;
    hitY = py - mob.y;
    hitDist = Math.hypot(hitX, hitY) || 1;
    if (dashingShark) {
      // Test against the forward lane of the rotated shark, even on vertical dives.
      const speed = Math.hypot(mob.dashDx, mob.dashDy) || 1;
      const ux = mob.dashDx / speed, uy = mob.dashDy / speed;
      const across = Math.abs(hitX * uy - hitY * ux);
      const span = Math.abs(ux) * player.height + Math.abs(uy) * player.width;
      if (hitX * ux + hitY * uy < 0 || across > (spec.height + span) / 2 + 2) return;
    } else if (Math.abs(hitY) > (spec.height + player.height) / 2 + 2) return;
  }
  const hitRadius = dashingShark ? spec.radius + 9 : spec.radius + 7;
  if (
    !player.flightOrigin &&
    playerInWater &&
    (player.hurt ?? 0) <= 0 &&
    mob.flee <= 0 &&
    mob.cooldown <= 0 &&
    hitDist < hitRadius
  ) {
    player.hurt = 1.15;
    mob.cooldown = dashingShark ? 2.0 : 1.6;
    if (mob.kind === 'squid') mob.flee = 1.8;
    const dmg = dashingShark ? 42 : spec.healthDamage;
    const air = dashingShark ? 6 : spec.damage;
    const knock = dashingShark ? 175 : 135;
    mob.dash = 0;
    player.dx = (hitX / hitDist) * knock;
    player.dy = (hitY / hitDist) * 105 - 18;
    const loss = takeDamage(player, dmg);
    player.oxygen = Math.max(0, player.oxygen - air);
    effects.push({
      x: mob.x,
      y: mob.y,
      material: spec.material,
      count: mob.kind === 'squid' ? 14 : 9,
      spread: 68,
      message: (dashingShark ? 'Shark dash bite!' : spec.message) + ' −' + loss + ' health',
    });
  }
}
