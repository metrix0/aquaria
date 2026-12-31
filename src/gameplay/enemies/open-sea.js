import { MATERIAL } from '../../content.js';
import { solidAt } from '../../world.js';
import { MOB_HEALTH, TILE, WATER, clamp } from '../../world/generation.js';
import { takeDamage } from '../player.js';
import { stepSeaEnemy } from './sea-shared.js';

export const VOLT_RADIUS = 78;
export const SAW_WINDUP = .58;
export const VOLT_WINDUP = 1.05;

const sawfish = {
  name: 'sail sawfish', width: 58, height: 19, radius: 29, centerY: 0,
  material: MATERIAL.stone, maxHealth: MOB_HEALTH.sawfish, noContact: true,
  healthDamage: 46, message: 'Gashed by a sawfish!',
};
const angler = {
  name: 'volt angler', width: 46, height: 31, radius: 23, centerY: 0,
  material: MATERIAL.stone, maxHealth: MOB_HEALTH['volt-angler'], noContact: true,
  healthDamage: 36, message: 'Volt angler discharge!',
};

function sheltered(world, x, y) {
  // A ship with a helm provides a safe entry back into the water, even at
  // anchor. Below this short surface layer divers still need to evade attacks.
  return y < WATER + 12 * TILE && world.rafts?.some(raft =>
    raft.helm && Math.abs(x - raft.x - (raft.helm.c + .5) * TILE) < 15 * TILE);
}

function strike(world, mob, player, spec, px, py, effects) {
  const x = px - mob.x, y = py - mob.y;
  const dist = Math.hypot(x, y) || 1;
  if (player.hurt > 0 || dist > (mob.dash ? 56 : VOLT_RADIUS)) return;
  if (mob.dash) {
    const speed = Math.hypot(mob.dashDx, mob.dashDy) || 1;
    const ux = mob.dashDx / speed, uy = mob.dashDy / speed;
    const across = Math.abs(x * uy - y * ux);
    if (x * ux + y * uy < 0 || across > 10 + Math.abs(ux) * 11 + Math.abs(uy) * 5) return;
  }
  for (let i = 4; i < dist; i += 4) {
    if (solidAt(world, Math.floor((mob.x + x * i / dist) / TILE), Math.floor((mob.y + y * i / dist) / TILE))) return;
  }
  const loss = takeDamage(player, spec.healthDamage);
  if (!loss) return;
  player.hurt = 1.15;
  player.dx = x / dist * 142;
  player.dy = y / dist * 90 - 18;
  mob.dash = 0;
  mob.shockHit = true;
  mob.cooldown = 2.3;
  effects.push({ x: px, y: py, count: 10, spread: 55, material: spec.material,
    message: spec.message + ' −' + loss + ' health' });
}

function stepOpenSea(world, player, mob, dt, time, effects, ctx) {
  const saw = mob.kind === 'sawfish';
  const spec = saw ? sawfish : angler;
  const { px, py, dist } = ctx;
  if (dist > 1050 && !mob.windup && !mob.dash && !mob.shock) return;
  const exposed = ctx.playerInWater && !player.onRaft && !player.isSailingOnRaft &&
    !player.flightOrigin && !player.godMode && !player.downed && player.health > 0 &&
    !sheltered(world, px, py);
  const inRange = exposed && Math.abs(px - mob.homeX) < 29 * TILE && Math.abs(py - mob.homeY) < 22 * TILE;
  const x = px - mob.x;
  const y = Math.max(py, WATER + 9 + spec.height / 2) - mob.y;
  const length = Math.hypot(x, y) || 1;
  stepSeaEnemy(world, player, mob, spec, dt, effects, ctx, () => {
    if (mob.dash > 0) {
      mob.dash = Math.max(0, mob.dash - dt);
      if (!mob.dash) mob.cooldown = 1.8;
      return { targetDx: mob.dashDx, targetDy: mob.dashDy, accel: 32 };
    }
    if (mob.shock > 0) {
      mob.shock = Math.max(0, mob.shock - dt);
      return { targetDx: 0, targetDy: 0 };
    }
    if (mob.windup > 0) {
      mob.windup = Math.max(0, mob.windup - dt);
      if (!mob.windup) {
        if (saw) mob.dash = .58;
        else {
          mob.shock = .28;
          mob.shockHit = false;
          mob.cooldown = 2.8;
        }
        effects.push({ x: mob.x, y: mob.y, color: saw ? '#b9fff8' : '#82fcff', count: 12, spread: saw ? 55 : 140 });
      }
      return { targetDx: 0, targetDy: 0, accel: 15 };
    }
    if (inRange && dist < (saw ? 410 : 315) && !mob.cooldown) {
      if (dist < (saw ? 156 : 62)) {
        mob.windup = saw ? SAW_WINDUP : VOLT_WINDUP;
        // Commit before the windup so a last-second dive can dodge the blade.
        mob.facing = Math.sign(x) || mob.facing;
        mob.dashDx = saw ? x / length * 360 : 0;
        mob.dashDy = saw ? y / length * 360 : 0;
        return { targetDx: 0, targetDy: 0, accel: 15 };
      }
      const speed = saw ? 128 : 84;
      return { targetDx: x / length * speed, targetDy: y / length * speed };
    }
    if (mob.x > mob.homeX + mob.span) mob.facing = -1;
    if (mob.x < mob.homeX - mob.span) mob.facing = 1;
    return { targetDx: mob.facing * mob.speed,
      targetDy: clamp(mob.homeY + 24 * Math.sin(time + mob.phase) - mob.y, -48, 48) };
  });
  if (exposed && (mob.dash > 0 || mob.shock > 0 && !mob.shockHit)) {
    strike(world, mob, player, spec, px, py, effects);
  }
}

export const openSeaEnemies = {
  sawfish: { spec: sawfish, step: stepOpenSea },
  'volt-angler': { spec: angler, step: stepOpenSea },
};
