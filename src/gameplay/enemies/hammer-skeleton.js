import { hurtPlayer, makeCaveEnemySpec, stepCaveEnemyBase } from './cave-shared.js';

export const HAMMER_WINDUP_SECONDS = 0.65;
export const HAMMER_SLAM_SECONDS = 0.34;
export const hammerSkeletonSpec = makeCaveEnemySpec('hammer', 'hammer skeleton', 29, 41, 26, 26, 56);

export function stepHammerSkeleton(world, player, mob, dt, effects) {
  stepCaveEnemyBase(world, player, mob, hammerSkeletonSpec, dt, effects, {
    jumpSpeed: 215,
    windupDuration: HAMMER_WINDUP_SECONDS,
    attackCooldown: 2,
    stepActive({ mob: activeMob, dt: stepDt }) {
      if ((activeMob.hammerSlam ?? 0) > 0) {
        activeMob.hammerSlam = Math.max(0, activeMob.hammerSlam - stepDt);
        return 0;
      }
      return undefined;
    },
    onWindupComplete({ mob: activeMob, player: target, active, deltaX, deltaY, distance, effects: fx }) {
      activeMob.hammerSlam = HAMMER_SLAM_SECONDS;
      fx?.push({
        x: activeMob.x + activeMob.facing * 36,
        y: activeMob.y - 2,
        color: '#b7b5be',
        count: 12,
        spread: 72,
        shake: { intensity: 4.5, duration: 0.22 },
      });
      if (active && (distance <= hammerSkeletonSpec.reach || (Math.abs(deltaX) <= 60 && Math.abs(deltaY) <= 44))) {
        hurtPlayer(target, hammerSkeletonSpec.damage, activeMob.facing, 'Struck by a ' + hammerSkeletonSpec.name + '!', '#d88e6d', fx);
      }
    },
  });
}
