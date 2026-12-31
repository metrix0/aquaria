import { clearPath, hurtPlayer, onFloor, inSlamPath, makeCaveEnemySpec, stepCaveEnemyBase } from './cave-shared.js';

export const HAMMER_WINDUP_SECONDS = 0.65;
export const HAMMER_SLAM_SECONDS = 0.34;
export const HAMMER_REACH = 60;
export const hammerCrest = remaining => HAMMER_REACH + 40 * (1 - remaining / HAMMER_SLAM_SECONDS);

export const hammerSkeletonSpec = {
  ...makeCaveEnemySpec('hammer', 'hammer skeleton', 29, 41, 34, 26, 56),
  bracedWindup: .48,
};

export function stepHammerSkeleton(world, player, mob, dt, effects) {
  stepCaveEnemyBase(world, player, mob, hammerSkeletonSpec, dt, effects, {
    jumpSpeed: 215,
    windupDuration: HAMMER_WINDUP_SECONDS,
    attackCooldown: 1.78,
    stepActive({ active, deltaX }) {
      if (!(mob.hammerSlam > 0)) return;
      mob.hammerSlam = Math.max(0, mob.hammerSlam - dt);
      // A retreating player can clear the slower travelling crest with a hop.
      // Stop at a wall or broken floor, even when the target is on the far side.
      const crest = hammerCrest(mob.hammerSlam);
      const x = mob.x + mob.facing * crest;
      if (!mob.crestStopped && (!onFloor(world, x, mob.y) ||
          !clearPath(world, mob.x, mob.y - 3, x, mob.y - 3))) mob.crestStopped = true;
      if (!mob.crestStopped && !mob.crestHit && active && player.grounded &&
          deltaX * mob.facing > HAMMER_REACH && Math.abs(player.x - x) <= 7 &&
          Math.abs(player.y + player.height - mob.y) < 5) {
        mob.crestHit = true;
        hurtPlayer(player, 13, mob.facing, 'Caught in the hammer shockwave!', '#ffc574', effects);
      }
      return 0;
    },
    onWindupComplete({ mob: activeMob, player: target, active, effects: fx }) {
      activeMob.hammerSlam = HAMMER_SLAM_SECONDS;
      activeMob.crestStopped = !activeMob.grounded;
      for (let x = 8; x < HAMMER_REACH && !activeMob.crestStopped; x += 8) {
        activeMob.crestStopped = !onFloor(world, activeMob.x + activeMob.facing * x, activeMob.y);
      }
      activeMob.crestHit = false;
      fx?.push({
        x: activeMob.x + activeMob.facing * 36,
        y: activeMob.y - 2,
        color: '#b7b5be',
        count: 12,
        spread: 72,
        shake: { intensity: 4.5, duration: 0.22 },
      });
      if (active && inSlamPath(activeMob, target, HAMMER_REACH)) {
        activeMob.crestHit = true;
        hurtPlayer(target, hammerSkeletonSpec.damage, activeMob.facing, 'Struck by a ' + hammerSkeletonSpec.name + '!', '#d88e6d', fx);
      }
    },
  });
}
