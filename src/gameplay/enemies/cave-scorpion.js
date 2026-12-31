import { TILE } from '../../world/generation.js';
import { dryCell, hurtPlayer, makeCaveEnemySpec, onFloor, stepCaveDasherActive, stepCaveEnemyBase } from './cave-shared.js';

export const caveScorpionSpec = makeCaveEnemySpec('scorpion', 'cave scorpion', 20, 13, 37, 18, 94);

export function stepCaveScorpion(world, player, mob, dt, effects) {
  // End an abandoned rush if the target has left the encounter entirely.
  // Keep the direction locked for jumps and sidesteps within the arena.
  if (mob.dash > 0 && Math.abs(player.x - mob.x) > 12 * TILE) mob.dash = 0;
  const startX = mob.x;
  const rushing = mob.dash > 0;
  stepCaveEnemyBase(world, player, mob, caveScorpionSpec, dt, effects, {
    jumpSpeed: 210,
    stepActive: stepCaveDasherActive,
    onWindupComplete() {
      mob.dash = .55;
      mob.venomIn = 0;
    },
    onPostMove() {
      if (rushing && mob.dash > 0 && mob.grounded && mob.x === startX) {
        // A missed charge against a wall exposes the shell. Never stack
        // several pools of venom under the same stationary scorpion.
        mob.dash = 0;
        mob.flee = .46;
        mob.dx = -mob.facing * 68;
        effects?.push({ x:mob.x, y:mob.y-6, color:'#b4e57f', count:5, spread:48 });
      } else if (mob.dash > 0 && mob.grounded) {
        mob.venomIn -= dt;
        if (mob.venomIn <= 0) {
          world.projectiles.push({ kind: 'venom', x: mob.x, y: mob.y - 1, life: 4.5 });
          mob.venomIn = .13;
        }
      }
    },
  });
}

export function stepScorpionVenom(world, player, hazard, dt, effects) {
  hazard.life -= dt;
  if (hazard.life <= 0) return false;
  if (!dryCell(world, hazard.x, hazard.y) || !onFloor(world, hazard.x, hazard.y)) return false;
  const feet = player.y + player.height;
  if (Math.abs(player.x - hazard.x) < 10 && Math.abs(feet - hazard.y) < 4 && player.grounded) {
    hurtPlayer(player, 8, Math.sign(player.x - hazard.x), 'Stepped in scorpion venom!', '#a6c968', effects);
  }
  return true;
}
