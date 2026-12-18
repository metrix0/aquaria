import { MATERIAL } from '../../content.js';
import { solidAt } from '../../world.js';
import { COLS, MOB_HEALTH, ROWS, TILE, WEST_EXTENSION, clamp } from '../../world/generation.js';
import { JUNGLE_CAVE } from '../../world/jungle-cave.js';
import { clearPath, hurtPlayer } from './cave-shared.js';

export const GIANT_SPIDER_RADIUS = 14;
export const GIANT_SPIDER_WEB_SPEED = 245;
export const GIANT_SPIDER_WEB_DAMAGE = 14;
export const GIANT_SPIDER_WEB_COOLDOWN = 2.15;
export const GIANT_SPIDER_WEB_WINDUP = 0.22;
export const GIANT_SPIDER_STRUGGLE_PER_PRESS = 0.16;
const MIN_WORLD_Y = 23 * TILE;

export const giantSpiderSpec = {
  name: 'giant spider',
  width: 28,
  height: 22,
  radius: GIANT_SPIDER_RADIUS,
  centerY: 0,
  damage: 18,
  reach: 16,
  maxHealth: MOB_HEALTH['giant-spider'],
  material: MATERIAL.deepstone,
  color: '#6b8764',
};

export function lockPlayerInWeb(player, moveMask = 0, effects, x = player.x, y = player.y) {
  if (!player || player.downed || player.flightOrigin || player.noDebuff || (player.webGrace ?? 0) > 0) return false;
  player.webbed = true;
  player.webStruggle = 0;
  player.webIdleTimer = 0;
  player.webLastMask = moveMask;
  player.dx = 0;
  player.dy = 0;
  effects?.push({
    x,
    y,
    color: '#e8f2e4',
    count: 10,
    spread: 48,
    message: 'Trapped in giant spider web! Press movement keys continuously to break free!',
  });
  return true;
}

export function stepGiantSpider(world, player, mob, dt, effects) {
  if (mob.spiderClock === undefined) {
    mob.spiderClock = mob.phase ?? 0;
    mob.dx = 44;
    mob.dy = -44;
    mob.angle = Math.atan2(mob.dy, mob.dx);
    mob.wasInSolid = solidAt(world, Math.floor(mob.x / TILE), Math.floor(mob.y / TILE));
    mob.burrowFxTimer = 0;
    mob.aggroTimer = 0;
    mob.webCooldown = 0.75;
    mob.windup = 0;
  }

  mob.spiderClock += dt;
  mob.burrowFxTimer = Math.max(0, (mob.burrowFxTimer ?? 0) - dt);
  mob.webCooldown = Math.max(0, (mob.webCooldown ?? 0) - dt);

  const px = player.x;
  const py = player.y + player.height / 2;
  const distToPlayer = Math.hypot(px - mob.x, py - mob.y);
  const inJungleCaveSpan = Math.abs(px - (JUNGLE_CAVE.center + WEST_EXTENSION) * TILE) <= (JUNGLE_CAVE.halfSpan + 16) * TILE && py >= MIN_WORLD_Y;
  const alerted = !player.flightOrigin && inJungleCaveSpan && (distToPlayer <= 220 || mob.hurt > 0 || mob.health < mob.maxHealth);

  if (alerted && distToPlayer <= 320) {
    mob.aggroTimer = 4.5;
  } else {
    mob.aggroTimer = Math.max(0, (mob.aggroTimer ?? 0) - dt);
  }
  const chasing = !player.flightOrigin && !player.downed && mob.aggroTimer > 0 && inJungleCaveSpan;

  const targetX = chasing
    ? px
    : mob.homeX + Math.sin(mob.spiderClock * 0.72) * 72;
  const targetY = chasing
    ? py
    : mob.homeY + Math.cos(mob.spiderClock * 1.05) * 42;

  const headTx = Math.floor(mob.x / TILE);
  const headTy = Math.floor(mob.y / TILE);
  const inSolid = solidAt(world, headTx, headTy);

  if (inSolid !== mob.wasInSolid && distToPlayer <= 260) {
    effects?.push({
      x: mob.x,
      y: mob.y,
      material: headTy >= JUNGLE_CAVE.deepstoneRow ? MATERIAL.deepstone : MATERIAL.stone,
      count: 6,
      spread: 52,
    });
  } else if (inSolid && chasing && mob.burrowFxTimer === 0 && distToPlayer <= 190) {
    mob.burrowFxTimer = 0.22;
    effects?.push({
      x: mob.x,
      y: mob.y,
      material: headTy >= JUNGLE_CAVE.deepstoneRow ? MATERIAL.deepstone : MATERIAL.stone,
      count: 2,
      spread: 34,
    });
  }
  mob.wasInSolid = inSolid;

  // Quick spider web shooting when emerging into cave air with clear sight to player
  if ((mob.windup ?? 0) > 0) {
    mob.windup = Math.max(0, mob.windup - dt);
    mob.facing = px >= mob.x ? 1 : -1;
    mob.dx *= Math.max(0, 1 - dt * 8);
    mob.dy *= Math.max(0, 1 - dt * 8);
    if (mob.windup === 0) {
      const aimAngle = Math.atan2(py - mob.y, px - mob.x);
      if (!world.projectiles) world.projectiles = [];
      world.projectiles.push({
        kind: 'spider-web',
        x: mob.x + Math.cos(aimAngle) * 12,
        y: mob.y + Math.sin(aimAngle) * 12,
        dx: Math.cos(aimAngle) * GIANT_SPIDER_WEB_SPEED,
        dy: Math.sin(aimAngle) * GIANT_SPIDER_WEB_SPEED,
        life: 1.65,
        damage: GIANT_SPIDER_WEB_DAMAGE,
        radius: 6,
        angle: aimAngle,
        color: '#e8f2e4',
      });
      mob.webCooldown = GIANT_SPIDER_WEB_COOLDOWN;
      effects?.push({
        x: mob.x + Math.cos(aimAngle) * 12,
        y: mob.y + Math.sin(aimAngle) * 12,
        color: '#e8f2e4',
        count: 5,
        spread: 36,
      });
    }
    return;
  }

  if (
    chasing &&
    !inSolid &&
    mob.webCooldown <= 0 &&
    distToPlayer >= 24 &&
    distToPlayer <= 215 &&
    clearPath(world, mob.x, mob.y, px, py)
  ) {
    mob.windup = GIANT_SPIDER_WEB_WINDUP;
    mob.facing = px >= mob.x ? 1 : -1;
    return;
  }

  const toX = targetX - mob.x;
  const toY = targetY - mob.y;
  const toLen = Math.hypot(toX, toY) || 1;
  const maxSpeed = chasing ? 116 : 64;
  const desiredDx = (toX / toLen) * maxSpeed;
  const desiredDy = (toY / toLen) * maxSpeed;

  // Move freely through both rock walls and open cave rooms like the giant worm.
  const accel = inSolid ? (chasing ? 165 : 95) : (chasing ? 140 : 85);
  const stepAxis = (vel, desired) => {
    const opposing = (vel > 0 && desired < 0) || (vel < 0 && desired > 0);
    const rate = (opposing ? accel * 1.4 : accel) * dt;
    if (vel < desired) return Math.min(desired, vel + rate);
    if (vel > desired) return Math.max(desired, vel - rate);
    return vel;
  };
  mob.dx = stepAxis(mob.dx, desiredDx);
  mob.dy = stepAxis(mob.dy, desiredDy);

  const speed = Math.hypot(mob.dx, mob.dy);
  if (speed > maxSpeed) {
    mob.dx = (mob.dx / speed) * maxSpeed;
    mob.dy = (mob.dy / speed) * maxSpeed;
  } else if (speed < maxSpeed * 0.4 && inSolid) {
    const boost = speed > 0.01 ? (maxSpeed * 0.4) / speed : 1;
    mob.dx = speed > 0.01 ? mob.dx * boost : desiredDx * 0.5;
    mob.dy = speed > 0.01 ? mob.dy * boost : desiredDy * 0.5;
  }

  mob.x = clamp(mob.x + mob.dx * dt, TILE * 2, (COLS - 2) * TILE);
  mob.y = clamp(mob.y + mob.dy * dt, MIN_WORLD_Y, (ROWS - 4) * TILE);
  if (mob.y <= MIN_WORLD_Y && mob.dy < 0) mob.dy = Math.abs(mob.dy) * 0.5 + 24;
  mob.angle = Math.atan2(mob.dy, mob.dx);
  mob.facing = mob.dx < 0 ? -1 : 1;

  if (!player.flightOrigin && (player.hurt ?? 0) <= 0 && distToPlayer < giantSpiderSpec.radius + 9) {
    const dir = px >= mob.x ? 1 : -1;
    hurtPlayer(player, giantSpiderSpec.damage, dir, 'Bitten by a giant spider!', giantSpiderSpec.color, effects);
  }
}

export function stepSpiderWeb(world, player, hazard, dt, effects) {
  const oldX = hazard.x;
  const oldY = hazard.y;
  hazard.life -= dt;
  if (hazard.life <= 0) return false;
  hazard.x += hazard.dx * dt;
  hazard.y += hazard.dy * dt;
  if (!clearPath(world, oldX, oldY, hazard.x, hazard.y)) return false;

  const radius = hazard.radius ?? 6;
  if (
    !player.flightOrigin &&
    Math.abs(player.x - hazard.x) < player.width / 2 + radius &&
    hazard.y + radius >= player.y &&
    hazard.y - radius < player.y + player.height
  ) {
    const dir = Math.sign(hazard.dx) || 1;
    if ((player.hurt ?? 0) <= 0) {
      hurtPlayer(player, hazard.damage ?? GIANT_SPIDER_WEB_DAMAGE, dir, 'Struck by giant spider web!', '#e8f2e4', effects);
    }
    lockPlayerInWeb(player, player.webLastMask ?? 0, effects, hazard.x, hazard.y);
    return false;
  }
  return true;
}
