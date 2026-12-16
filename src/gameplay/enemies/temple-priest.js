import { TILE } from '../../world/generation.js';
import { canStand, clearPath, hurtPlayer, makeCaveEnemySpec, stepCaveEnemyBase } from './cave-shared.js';
import { FROG_PROXIMITY_RANGE, aggroJungleCult, idolFacing } from './frog-cultist.js';

export const templePriestSpec = {
  ...makeCaveEnemySpec('temple-priest', 'idol high priest', 20, 34, 60, 28, 44),
  color: '#78f5ae',
  noKnockback: true,
};

function spawnPriestOrbs(world, mob, deltaX, deltaY, count) {
  const baseAngle = Math.atan2(deltaY, deltaX);
  const half = Math.floor(count / 2);
  world.projectiles ??= [];
  for (let i = -half; i <= half; i++) {
    const angle = baseAngle + i * 0.22;
    world.projectiles.push({
      kind: 'temple-orb',
      x: mob.x + mob.facing * 8,
      y: mob.y - 20,
      dx: Math.cos(angle) * 172,
      dy: Math.sin(angle) * 172,
      life: 2.5,
      damage: 26,
    });
  }
}

export function stepTemplePriest(world, player, mob, dt, effects) {
  if (mob.attackIndex == null) {
    mob.praying = !mob.testSpawn && !world.jungleCultAggro;
    mob.cultAggro = Boolean(mob.testSpawn || world.jungleCultAggro);
    mob.attackIndex = 0;
    mob.waveWindup = 0;
    mob.orbWindup = 0;
    mob.blinkFlash = 0;
    mob.facing = mob.testSpawn ? (mob.facing ?? 1) : idolFacing(mob.x);
  }

  mob.blinkFlash = Math.max(0, (mob.blinkFlash ?? 0) - dt);
  mob.enraged = mob.health <= templePriestSpec.maxHealth * 0.5;

  const playerCenterY = player.y + player.height / 2;
  const distToPlayer = Math.hypot(player.x - mob.x, playerCenterY - (mob.y + templePriestSpec.centerY));

  if (!mob.testSpawn) {
    if (!world.jungleCultAggro && (
      mob.hurt > 0 ||
      mob.health < templePriestSpec.maxHealth ||
      (!player.flightOrigin && distToPlayer <= FROG_PROXIMITY_RANGE &&
        clearPath(world, mob.x, mob.y + templePriestSpec.centerY, player.x, playerCenterY))
    )) {
      aggroJungleCult(world);
    }
    if (world.jungleCultAggro) {
      mob.cultAggro = true;
      mob.praying = false;
    }
  } else {
    mob.cultAggro = true;
    mob.praying = false;
  }

  if (!mob.cultAggro) {
    mob.dx = 0;
    mob.windup = 0;
    mob.orbWindup = 0;
    mob.waveWindup = 0;
    stepCaveEnemyBase(world, player, mob, templePriestSpec, dt, effects, {
      sightRange: 0,
      leashRange: 0,
      stepActive: () => 0,
    });
    mob.facing = idolFacing(mob.x);
    return;
  }

  const leashRange = mob.testSpawn ? 320 : 680;
  const cooldown = mob.enraged ? 1.15 : 1.65;

  stepCaveEnemyBase(world, player, mob, templePriestSpec, dt, effects, {
    sightRange: mob.testSpawn ? 320 : 720,
    leashRange,
    chaseDistance: 84,
    jumpSpeed: 195,
    stepActive({ active, distance, deltaX, deltaY }) {
      if (mob.orbWindup > 0) {
        mob.facing = deltaX >= 0 ? 1 : -1;
        mob.orbWindup = Math.max(0, mob.orbWindup - dt);
        if (mob.orbWindup === 0) {
          spawnPriestOrbs(world, mob, deltaX, deltaY, mob.enraged ? 5 : 3);
          mob.attackTimer = cooldown;
        }
        return 0;
      }
      if (mob.waveWindup > 0) {
        mob.facing = deltaX >= 0 ? 1 : -1;
        mob.waveWindup = Math.max(0, mob.waveWindup - dt);
        if (mob.waveWindup === 0) {
          world.projectiles ??= [];
          for (const dir of [-1, 1]) {
            world.projectiles.push({
              kind: 'temple-wave',
              x: mob.x + dir * 10,
              y: mob.y,
              dx: dir * 175,
              dy: 0,
              life: 1.6,
              damage: 28,
            });
          }
          effects?.push({
            x: mob.x,
            y: mob.y - 6,
            color: '#6ef4b2',
            count: 14,
            spread: 76,
            shake: { intensity: 5, duration: 0.25 },
          });
          mob.attackTimer = cooldown;
        }
        return 0;
      }

      if (!active) return undefined;
      mob.facing = deltaX >= 0 ? 1 : -1;

      if (distance <= 36 && mob.attackTimer === 0) {
        mob.attackTimer = 1.05;
        hurtPlayer(player, templePriestSpec.damage, mob.facing, 'Struck by the Idol High Priest!', '#78f5ae', effects);
        return 0;
      }

      if (mob.attackTimer === 0 && distance <= 300) {
        const pattern = mob.attackIndex % 3;
        mob.attackIndex = (mob.attackIndex + 1) % 3;
        if (pattern === 0) {
          mob.orbWindup = mob.enraged ? 0.34 : 0.44;
          return 0;
        }
        if (pattern === 1) {
          mob.waveWindup = mob.enraged ? 0.45 : 0.56;
          return 0;
        }
        // Pattern 2: Idol Blink across the sanctum if clear, followed by twin orbs.
        const blinkX = mob.homeX + (player.x >= mob.homeX ? -12 : 12) * TILE;
        if (Math.abs(blinkX - mob.x) > 40 && canStand(world, blinkX, mob.homeY, templePriestSpec)) {
          effects?.push({ x: mob.x, y: mob.y - 16, color: '#6ef4b2', count: 12, spread: 56 });
          mob.x = blinkX;
          mob.y = mob.homeY;
          mob.blinkFlash = 0.35;
          effects?.push({ x: mob.x, y: mob.y - 16, color: '#a8ffcb', count: 12, spread: 56 });
          spawnPriestOrbs(world, mob, player.x - mob.x, player.y + player.height / 2 - (mob.y - 20), 2);
          mob.attackTimer = cooldown;
          return 0;
        }
        mob.orbWindup = 0.38;
        return 0;
      }
      return undefined;
    },
    startAttack() {
      mob.orbWindup = 0.38;
    },
  });
}
