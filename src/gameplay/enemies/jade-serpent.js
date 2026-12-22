import { harmful } from '../effect-potency.js';
import { solidAt, waterTileAt } from '../../world.js';
import { COLS, ROWS, TILE, clamp } from '../../world/generation.js';
import { clearPath, hurtPlayer, makeCaveEnemySpec } from './cave-shared.js';

export const jadeSerpentSpec = {
  ...makeCaveEnemySpec('jade-serpent', 'jade serpent', 18, 14, 108, 24, 18),
  color: '#58d984',
};

function clearFlightSpot(world, x, y) {
  const halfW = jadeSerpentSpec.width / 2 - 1;
  const halfH = jadeSerpentSpec.height / 2 - 1;
  const left = Math.floor((x - halfW) / TILE);
  const right = Math.floor((x + halfW) / TILE);
  const top = Math.floor((y + jadeSerpentSpec.centerY - halfH) / TILE);
  const bottom = Math.floor((y + jadeSerpentSpec.centerY + halfH) / TILE);
  if (left < 1 || right >= COLS - 1 || top < 1 || bottom >= ROWS - 2) return false;
  for (let ty = top; ty <= bottom; ty++) {
    for (let tx = left; tx <= right; tx++) {
      if (solidAt(world, tx, ty) || waterTileAt(world, tx, ty)) return false;
    }
  }
  return true;
}

export function stepJadeSerpent(world, player, mob, dt, effects) {
  mob.flightClock = (mob.flightClock ?? mob.phase ?? 0) + dt;
  mob.retreatTimer = Math.max(0, (mob.retreatTimer ?? 0) - dt);
  mob.biteCooldown = Math.max(0, (mob.biteCooldown ?? 0) - dt);
  mob.biteFlash = Math.max(0, (mob.biteFlash ?? 0) - dt);

  const centerY = mob.y + jadeSerpentSpec.centerY;
  const px = player.x;
  const py = player.y + player.height / 2;
  const dist = Math.hypot(px - mob.x, py - centerY);
  const active = !player.flightOrigin && dist <= 250 && clearPath(world, mob.x, centerY, px, py);

  mob.engaged = active;
  let targetX;
  let targetY;
  let speed = jadeSerpentSpec.speed;
  if (mob.flee > 0) {
    targetX = mob.x + (mob.x >= px ? 1 : -1) * 48;
    targetY = centerY - 24;
    speed = 88;
  } else if (active && mob.retreatTimer > 0) {
    targetX = mob.homeX + (mob.x >= px ? 32 : -32);
    targetY = Math.min(py - 46, mob.homeY - 24);
    speed = 92;
  } else if (active) {
    targetX = px;
    targetY = py;
    speed = 114;
  } else {
    targetX = mob.homeX + Math.sin(mob.flightClock * 1.1) * 46;
    targetY = mob.homeY + jadeSerpentSpec.centerY + Math.cos(mob.flightClock * 2.2) * 18;
    speed = 64;
  }

  const dx = targetX - mob.x;
  const dy = targetY - centerY;
  const len = Math.hypot(dx, dy) || 1;
  const desiredDx = (dx / len) * speed;
  const desiredDy = (dy / len) * speed;
  const steer = Math.min(1, dt * 6);
  mob.dx += (desiredDx - mob.dx) * steer;
  mob.dy += (desiredDy - mob.dy) * steer;
  if (Math.abs(mob.dx) > 4) mob.facing = mob.dx >= 0 ? 1 : -1;

  const nextX = clamp(mob.x + mob.dx * dt, TILE * 2, (COLS - 2) * TILE);
  if (clearFlightSpot(world, nextX, mob.y)) mob.x = nextX;
  else mob.dx = -mob.dx * 0.5;

  const nextY = clamp(mob.y + mob.dy * dt, TILE * 2, (ROWS - 3) * TILE);
  if (clearFlightSpot(world, mob.x, nextY)) mob.y = nextY;
  else mob.dy = -mob.dy * 0.5;

  if (
    active &&
    mob.biteCooldown <= 0 &&
    mob.retreatTimer <= 0 &&
    Math.hypot(px - mob.x, py - (mob.y + jadeSerpentSpec.centerY)) <= 20
  ) {
    mob.biteCooldown = 1.25;
    mob.retreatTimer = 0.9;
    mob.biteFlash = 0.25;
    const prevHp = player.health;
    hurtPlayer(
      player,
      jadeSerpentSpec.damage,
      px >= mob.x ? 1 : -1,
      'Bitten by a jade serpent! Poisoned!',
      '#63e392',
      effects,
    );
    if (!player.flightOrigin && player.health < prevHp) {
      player.poison = Math.max(player.poison ?? 0, harmful(player, 4));
      if (!(player.poisonTick > 0)) player.poisonTick = 1;
    }
  }
}
