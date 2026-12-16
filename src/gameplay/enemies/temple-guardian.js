import { clearPath, hurtPlayer, makeCaveEnemySpec, stepCaveEnemyBase } from './cave-shared.js';

export const templeGuardianSpec = {
  ...makeCaveEnemySpec('temple-guardian', 'jade sentinel', 20, 32, 52, 32, 40),
  color: '#5be09d',
  noKnockback: true,
};

export function stepTempleGuardian(world, player, mob, dt, effects) {
  mob.cleaveTimer = Math.max(0, (mob.cleaveTimer ?? 0) - dt);
  if (mob.awakened == null) mob.awakened = Boolean(mob.testSpawn);

  const playerY = player.y + player.height / 2;
  const dist = Math.hypot(player.x - mob.x, playerY - (mob.y + templeGuardianSpec.centerY));
  if (!mob.awakened && (
    mob.hurt > 0 ||
    mob.health < templeGuardianSpec.maxHealth ||
    (!player.flightOrigin && dist <= 185 && clearPath(world, mob.x, mob.y + templeGuardianSpec.centerY, player.x, playerY))
  )) {
    mob.awakened = true;
    mob.attackTimer = 0.35;
    effects?.push({
      x: mob.x,
      y: mob.y + templeGuardianSpec.centerY,
      color: '#6ee6a8',
      count: 10,
      spread: 52,
    });
  }

  if (!mob.awakened) {
    mob.dx = 0;
    mob.windup = 0;
    stepCaveEnemyBase(world, player, mob, templeGuardianSpec, dt, effects, {
      sightRange: 0,
      leashRange: 0,
      stepActive: () => 0,
    });
    return;
  }

  stepCaveEnemyBase(world, player, mob, templeGuardianSpec, dt, effects, {
    sightRange: 250,
    leashRange: 260,
    chaseDistance: 24,
    windupDuration: 0.42,
    attackCooldown: 1.55,
    jumpSpeed: 195,
    stepActive({ active, distance, deltaX }) {
      if (mob.cleaveTimer > 0) return 0;
      if (mob.windup > 0) {
        mob.facing = deltaX >= 0 ? 1 : -1;
        return undefined;
      }
      if (active && mob.attackTimer === 0 && distance > 55 && distance <= 210) {
        mob.facing = deltaX >= 0 ? 1 : -1;
        mob.pendingBurst = true;
        mob.windup = 0.44;
        return 0;
      }
      return undefined;
    },
    startAttack() {
      mob.pendingBurst = false;
      mob.windup = 0.38;
    },
    onWindupComplete({ active, distance, deltaX, deltaY }) {
      if (mob.pendingBurst) {
        mob.pendingBurst = false;
        if (!active || distance > 230) return;
        const baseAngle = Math.atan2(deltaY, deltaX);
        world.projectiles ??= [];
        for (const offset of [-0.18, 0, 0.18]) {
          const angle = baseAngle + offset;
          world.projectiles.push({
            kind: 'temple-bolt',
            x: mob.x + mob.facing * 9,
            y: mob.y - 18,
            dx: Math.cos(angle) * 195,
            dy: Math.sin(angle) * 195,
            life: 2.0,
            damage: 24,
          });
        }
        return;
      }
      mob.cleaveTimer = 0.26;
      if (active && distance <= 44) {
        hurtPlayer(
          player,
          templeGuardianSpec.damage,
          mob.facing,
          'Cleaved by a Jade Sentinel!',
          '#66e3a2',
          effects,
        );
      }
    },
  });
}
