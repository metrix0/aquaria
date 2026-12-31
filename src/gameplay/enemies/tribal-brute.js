import { hurtPlayer, inSlamPath, makeCaveEnemySpec, stepCaveEnemyBase } from './cave-shared.js';

export const tribalBruteSpec = {
  ...makeCaveEnemySpec('tribal-brute', 'tribal brute', 18, 30, 64, 30, 42),
  color: '#c8503c',
  bracedWindup: .32,
};

export function stepTribalBrute(world, player, mob, dt, effects) {
  mob.slamFlash = Math.max(0, (mob.slamFlash ?? 0) - dt);
  stepCaveEnemyBase(world, player, mob, tribalBruteSpec, dt, effects, {
    sightRange: 240,
    leashRange: 280,
    chaseDistance: 26,
    windupDuration: 0.48,
    attackCooldown: 1.85,
    jumpSpeed: 205,
    hopSpeed: 148,
    battleHop: true,
    stepActive() {
      if (mob.slamFlash > 0) return 0;
      return undefined;
    },
    onWindupComplete({ active }) {
      mob.slamFlash = 0.28;
      effects?.push({
        x: mob.x + mob.facing * 14,
        y: mob.y - 4,
        color: '#b88c58',
        count: 12,
        spread: 64,
        shake: { intensity: 4, duration: 0.22 },
      });
      if (active && !(player.hurt > 0) && inSlamPath(mob, player, 44)) {
        hurtPlayer(
          player,
          tribalBruteSpec.damage,
          mob.facing,
          'Crushed by a tribal brute war-club!',
          '#d95c48',
          effects,
        );
        player.dx = mob.facing * 145;
        player.dy = -85;
      }
    },
  });
}
