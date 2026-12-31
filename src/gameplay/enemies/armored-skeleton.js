import { clearPath, hurtPlayer, makeCaveEnemySpec, stepCaveEnemyBase } from './cave-shared.js';

export const MORNINGSTAR_WINDUP = 0.55;
export const MORNINGSTAR_FLAIL_DURATION = 0.55;
export const MORNINGSTAR_MAX_RANGE = 72;
export const MORNINGSTAR_COOLDOWN = 1.65;
export const MORNINGSTAR_LOCK = .23;

// Keep the casting animation and collision on the same arc. The ball drops
// below the outbound line on the way back, leaving room for a late jump.
export function flailOffset({ progress, angle }) {
  const t = Math.min(1, progress);
  const reach = Math.sin(Math.PI * t) * MORNINGSTAR_MAX_RANGE;
  return {
    x: Math.cos(angle) * reach,
    y: Math.sin(angle) * reach - 6 * Math.sin(2 * Math.PI * t),
  };
}

export const armoredSkeletonSpec = {
  ...makeCaveEnemySpec('armored-skeleton', 'armoured skeleton', 29, 41, 31, 28, MORNINGSTAR_MAX_RANGE),
  noKnockback: true,
};

/** Advance the dungeon armored skeleton: unknockable tank that swings and throws a chained spiked morningstar. */
export function stepArmoredSkeleton(world, player, mob, dt, effects) {
  stepCaveEnemyBase(world, player, mob, armoredSkeletonSpec, dt, effects, {
    jumpSpeed: 215,
    windupDuration: MORNINGSTAR_WINDUP,
    attackCooldown: MORNINGSTAR_COOLDOWN,
    stepActive({ deltaX, deltaY, distance, active }) {
      if (mob.flail) {
        mob.flail.progress += dt / MORNINGSTAR_FLAIL_DURATION;
        mob.facing = mob.flail.facing;
        const t = Math.min(1, mob.flail.progress);
        const tip = flailOffset(mob.flail);
        const flailX = mob.x + tip.x * mob.facing;
        const flailY = mob.y + armoredSkeletonSpec.centerY + tip.y;
        if (!clearPath(world, mob.x, mob.y + armoredSkeletonSpec.centerY, flailX, flailY)) {
          effects?.push({ x: flailX, y: flailY, color: '#f9c581', count: 6, spread: 40 });
          mob.flail = null;
          mob.attackTimer = MORNINGSTAR_COOLDOWN;
          return 0;
        }
        if (active && !mob.flail.hit && t >= .08 && t <= .92) {
          // Circle against the player's body instead of an oversized radial hit.
          const dx = Math.max(0, Math.abs(player.x - flailX) - player.width / 2);
          const dy = Math.max(0, player.y - flailY, flailY - player.y - player.height);
          if (dx * dx + dy * dy <= 8 * 8) {
            hurtPlayer(player, armoredSkeletonSpec.damage, mob.facing, 'Crushed by an ' + armoredSkeletonSpec.name + ' flail!', '#d88e6d', effects);
            mob.flail.hit = true;
          }
        }

        if (mob.flail.progress >= 1) {
          mob.flail = null;
          mob.attackTimer = MORNINGSTAR_COOLDOWN;
        }
        return 0;
      }

      if (mob.morningstarWindup != null) {
        mob.morningstarWindup += dt;
        mob.windup = Math.max(0, MORNINGSTAR_WINDUP - mob.morningstarWindup);
        if (mob.morningstarWindup < MORNINGSTAR_LOCK || mob.castAngle == null) {
          // A distant cast lands just above the floor, without clipping it.
          const aim = Math.atan2(deltaY, Math.abs(deltaX) || 1);
          mob.castAngle = Math.max(-.65, Math.min(.18, aim));
        }
        if (mob.morningstarWindup >= MORNINGSTAR_WINDUP) {
          mob.morningstarWindup = null;
          mob.windup = 0;
          mob.flail = {
            progress: 0,
            angle: mob.castAngle,
            facing: mob.facing,
            hit: false,
          };
        }
        return 0;
      }

      if (active && distance <= MORNINGSTAR_MAX_RANGE && mob.attackTimer === 0) {
        mob.facing = deltaX >= 0 ? 1 : -1;
        mob.castAngle = null;
        mob.morningstarWindup = 0;
        mob.windup = MORNINGSTAR_WINDUP;
        return 0;
      }

      return undefined;
    },
  });
}
