import { TILE, WEST_EXTENSION } from '../../world/generation.js';
import { solidAt } from '../../world.js';
import { WATER_TEMPLE_ZONE } from '../../world/water-temple-interior.js';
import { isCaveRefuge } from '../../world/island-cave.js';
import { clearPath, hurtPlayer, makeCaveEnemySpec, stepCaveEnemyBase } from './cave-shared.js';

export const FALSE_WARDEN_CLEAVE_WINDUP = 0.52;
export const FALSE_WARDEN_SPAWN_DURATION = 1.25;
export const FALSE_WARDEN_CLEAVE_DURATION = 0.28;
export const FALSE_WARDEN_SLAM_DURATION = 0.28;
export const FALSE_WARDEN_SLAM_AXE_OFFSET = 28;
export const FALSE_WARDEN_SLAM_AXE_HALF_WIDTH = 14;
export const FALSE_WARDEN_SLAM_WAVE_SPEED = 235;
export const FALSE_WARDEN_SLAM_WAVE_RANGE = 175;
export const FALSE_WARDEN_SLAM_WAVE_DAMAGE = 9;
export const FALSE_WARDEN_BASH_WINDUP = 0.46;
export const FALSE_WARDEN_BASH_DURATION = 0.44;
export const FALSE_WARDEN_BASH_SPEED = 225;
export const FALSE_WARDEN_BASH_PEAK_BOOST = 90;
export const FALSE_WARDEN_BASH_END_MOMENTUM = 175;
export const FALSE_WARDEN_LEAP_SPEED = 148;
export const FALSE_WARDEN_LEAP_MIN_RANGE = 165;
export const FALSE_WARDEN_LEAP_MAX_RANGE = 420;
export const FALSE_WARDEN_LEAP_COOLDOWN = 3.6;
export const FALSE_WARDEN_AIR_DRAG = 48;
export const FALSE_WARDEN_GROUND_DECEL = 520;
export const FALSE_WARDEN_COOLDOWN = 1.45;
export const FALSE_WARDEN_BASH_MIN_RANGE = 68;
export const FALSE_WARDEN_BASH_MAX_RANGE = 135;
export const FALSE_WARDEN_BATTLE_TEMPER_RESIST = 0.20;
export const FALSE_WARDEN_RAGE_DURATION = 8;
export const FALSE_WARDEN_RAGE_COOLDOWN = 25;
export const FALSE_WARDEN_RAGE_LIFESTEAL = 0.30;
export const FALSE_WARDEN_RAGE_TRIGGER_RATIO = 0.75;
export const FALSE_WARDEN_RAGE_CAST_DURATION = 0.55;

export const falseWardenSpec = Object.freeze({
  ...makeCaveEnemySpec('false-warden', 'False Warden', 32, 52, 54, 14, 62),
  color: '#e8ae88',
  noKnockback: true,
});

/** Create a False Warden instance anchored at foot position `(x, y)`. */
export function createFalseWarden(x, y, options = {}) {
  const maxHealth = options.maxHealth ?? falseWardenSpec.maxHealth;
  return {
    id: options.id ?? 'coliseum-false-warden',
    kind: 'false-warden',
    x,
    y,
    homeX: x,
    homeY: y,
    dx: 0,
    dy: 0,
    facing: options.facing ?? 1,
    grounded: true,
    awakened: true,
    flee: 0,
    cooldown: 0,
    hurt: 0,
    respawn: 0,
    respawnDelay: 0,
    health: maxHealth,
    maxHealth,
    attackTimer: options.attackTimer ?? 0.75,
    windup: 0,
    jumpCooldown: 0,
    dash: 0,
    dashDx: 0,
    dashDy: 0,
    phase: options.phase ?? 0.4,
    momentumDx: options.momentumDx ?? 0,
    leaping: false,
    wardenSpawn: options.wardenSpawn ?? 0,
    battleTemper: false,
    rageTime: 0,
    rageCooldown: 0,
    rageCast: 0,
    rageHealFlash: 0,
    slamWave: null,
    wardenAttack: null,
    wardenCycle: 0,
  };
}

function approachZero(value, amount) {
  if (Math.abs(value) <= amount) return 0;
  return value - Math.sign(value) * amount;
}

function refugeProtected(world, player, playerMidY) {
  if (world.zone === WATER_TEMPLE_ZONE) return false;
  return isCaveRefuge(Math.floor(player.x / TILE) - WEST_EXTENSION, Math.floor(playerMidY / TILE));
}

function stepSlamWave(world, player, mob, dt, effects) {
  const wave = mob.slamWave;
  if (!wave) return;
  const prevDist = wave.dist;
  wave.dist = Math.min(wave.maxDist, wave.dist + FALSE_WARDEN_SLAM_WAVE_SPEED * dt);
  const waveX = wave.originX + wave.facing * wave.dist;
  const prevX = wave.originX + wave.facing * prevDist;
  const txFront = Math.floor((waveX + wave.facing * 8) / TILE);
  const tyWall = Math.floor((wave.y - 8) / TILE);
  if (solidAt(world, txFront, tyWall)) {
    mob.slamWave = null;
    return;
  }
  const playerMidY = player.y + player.height / 2;
  const playerFeetY = player.y + player.height;
  const halfWidth = (player.width ?? 12) / 2;
  const minSpan = Math.min(prevX, waveX) - 10 - halfWidth;
  const maxSpan = Math.max(prevX, waveX) + 10 + halfWidth;
  if (!wave.hit && !player.flightOrigin && !refugeProtected(world, player, playerMidY) &&
      player.x >= minSpan && player.x <= maxSpan &&
      playerFeetY >= wave.y - 20 && player.y <= wave.y + 4) {
    wave.hit = true;
    hurtPlayer(player, FALSE_WARDEN_SLAM_WAVE_DAMAGE, wave.facing, "Struck by False Warden's ground wave!", '#e8ae88', effects);
  }
  if (wave.dist >= wave.maxDist) {
    mob.slamWave = null;
  }
}

function applyWardenWeaponHit(mob, player, damage, direction, message, effects) {
  const beforeHp = player.health;
  hurtPlayer(player, damage, direction, message, '#e8ae88', effects);
  const dealt = Math.max(0, beforeHp - player.health);
  if (dealt > 0 && (mob.rageTime ?? 0) > 0 && mob.health > 0) {
    const healed = dealt * FALSE_WARDEN_RAGE_LIFESTEAL;
    mob.health = Math.min(mob.maxHealth, mob.health + healed);
    mob.battleTemper = mob.health < mob.maxHealth * 0.5;
    mob.rageHealFlash = 0.38;
    effects?.push({
      x: mob.x,
      y: mob.y - 30,
      color: '#ff6b57',
      count: 9,
      spread: 46,
    });
  }
}

function stepFalseWardenTick(world, player, mob, dt, effects) {
  mob.rageTime = Math.max(0, (mob.rageTime ?? 0) - dt);
  mob.rageCooldown = Math.max(0, (mob.rageCooldown ?? 0) - dt);
  mob.rageCast = Math.max(0, (mob.rageCast ?? 0) - dt);
  mob.rageHealFlash = Math.max(0, (mob.rageHealFlash ?? 0) - dt);
  mob.battleTemper = mob.health > 0 && mob.health < mob.maxHealth * 0.5;
  stepSlamWave(world, player, mob, dt, effects);
  const inColiseum = world.zone === WATER_TEMPLE_ZONE;
  const wasGrounded = mob.grounded !== false;
  let bashJustStarted = false;
  let bashJustEnded = false;

  stepCaveEnemyBase(world, player, mob, falseWardenSpec, dt, effects, {
    sightRange: inColiseum ? 920 : 280,
    leashRange: inColiseum ? 960 : 320,
    chaseDistance: 26,
    jumpSpeed: 235,
    windupDuration: FALSE_WARDEN_CLEAVE_WINDUP,
    attackCooldown: FALSE_WARDEN_COOLDOWN,
    stepActive({ deltaX, deltaY, distance, active }) {
      if ((mob.wardenSpawn ?? 0) > 0) {
        mob.wardenSpawn = Math.max(0, mob.wardenSpawn - dt);
        mob.windup = 0;
        mob.wardenAttack = null;
        if (mob.wardenSpawn === 0) {
          effects?.push({
            x: mob.x + mob.facing * 24,
            y: mob.y - 4,
            color: '#e8ae88',
            count: 24,
            spread: 96,
            shake: { intensity: 5.5, duration: 0.35, frequency: 24 },
          });
        }
        return 0;
      }

      const atk = mob.wardenAttack;
      if ((mob.rageCast ?? 0) > 0 && !atk) {
        return mob.grounded === false ? (mob.momentumDx ?? 0) : 0;
      }
      if (atk) {
        mob.facing = atk.facing;
        if (atk.windup > 0) {
          atk.windup = Math.max(0, atk.windup - dt);
          mob.windup = atk.windup;
          if (atk.windup === 0 && atk.kind === 'bash') {
            mob.dash = FALSE_WARDEN_BASH_DURATION;
            bashJustStarted = true;
            mob.momentumDx = atk.facing * 170;
            effects?.push({
              x: mob.x + atk.facing * 12,
              y: mob.y - 24,
              color: '#e8ae88',
              count: 10,
              spread: 54,
            });
          }
          return mob.grounded === false ? (mob.momentumDx ?? 0) : 0;
        }
        mob.windup = 0;
        atk.elapsed += dt;
        const playerMidY = player.y + player.height / 2;

        if (atk.kind === 'bash') {
          const t = Math.min(1, atk.elapsed / FALSE_WARDEN_BASH_DURATION);
          const dashSpeed = atk.facing * (170 + Math.sin(t * Math.PI) * FALSE_WARDEN_BASH_PEAK_BOOST);
          mob.momentumDx = dashSpeed;
          mob.dash = Math.max(0, FALSE_WARDEN_BASH_DURATION - atk.elapsed);
          if (!atk.hit && active && !player.flightOrigin && !refugeProtected(world, player, playerMidY)) {
            const onSide = (player.x - mob.x) * atk.facing >= -8;
            const hitX = Math.abs(player.x - mob.x) <= 34;
            const hitY = Math.abs(deltaY) <= 32;
            if (onSide && hitX && hitY) {
              atk.hit = true;
              applyWardenWeaponHit(mob, player, 10, atk.facing, 'Slammed by False Warden\'s shield!', effects);
              if (!player.downed) player.dx = atk.facing * 175;
            }
          }
          if (atk.elapsed >= FALSE_WARDEN_BASH_DURATION) {
            mob.wardenAttack = null;
            mob.dash = 0;
            mob.attackTimer = FALSE_WARDEN_COOLDOWN * 0.85;
            mob.momentumDx = atk.facing * FALSE_WARDEN_BASH_END_MOMENTUM;
            bashJustEnded = true;
          }
          return dashSpeed;
        }

        if (atk.kind === 'slam') {
          if (atk.elapsed >= FALSE_WARDEN_SLAM_DURATION) {
            mob.wardenAttack = null;
            mob.attackTimer = FALSE_WARDEN_COOLDOWN;
          }
          // Brief weighted slide into the floor impact while axe is buried ahead.
          mob.momentumDx = approachZero(mob.momentumDx ?? 0, FALSE_WARDEN_GROUND_DECEL * dt);
          return mob.grounded === false ? (mob.momentumDx ?? 0) : (mob.momentumDx ?? 0) * 0.4;
        }

        // Crescent battleaxe overhead cleave (keeps airborne leap momentum if mid-air)
        if (!atk.hit && atk.elapsed / FALSE_WARDEN_CLEAVE_DURATION >= 0.34) {
          atk.hit = true;
          const onSide = (player.x - mob.x) * atk.facing >= -6;
          const inReach = Math.abs(player.x - mob.x) <= falseWardenSpec.reach + 4 && Math.abs(deltaY) <= 34;
          if (!player.flightOrigin &&
              !refugeProtected(world, player, playerMidY) &&
              onSide && inReach &&
              clearPath(world, mob.x, mob.y + falseWardenSpec.centerY, player.x, playerMidY)) {
            applyWardenWeaponHit(mob, player, falseWardenSpec.damage, atk.facing, 'Cleaved by False Warden!', effects);
          }
          effects?.push({
            x: mob.x + atk.facing * 36,
            y: mob.y - 6,
            color: '#e8ae88',
            count: 9,
            spread: 46,
          });
        }
        if (atk.elapsed >= FALSE_WARDEN_CLEAVE_DURATION) {
          mob.wardenAttack = null;
          mob.attackTimer = FALSE_WARDEN_COOLDOWN;
        }
        return mob.grounded === false ? (mob.momentumDx ?? 0) : 0;
      }

      // Rage activation rule: trigger once engaged inside striking pursuit range after taking meaningful injury (<= 75% HP) on a 25s cooldown.
      if (active && mob.grounded !== false && !mob.wardenAttack &&
          (mob.rageTime ?? 0) <= 0 && (mob.rageCooldown ?? 0) <= 0 &&
          mob.health > 0 && mob.health <= mob.maxHealth * FALSE_WARDEN_RAGE_TRIGGER_RATIO &&
          distance <= 240 && Math.abs(deltaY) <= 56) {
        mob.facing = deltaX >= 0 ? 1 : -1;
        mob.rageTime = FALSE_WARDEN_RAGE_DURATION;
        mob.rageCooldown = FALSE_WARDEN_RAGE_COOLDOWN;
        mob.rageCast = FALSE_WARDEN_RAGE_CAST_DURATION;
        mob.windup = 0;
        effects?.push({
          x: mob.x,
          y: mob.y - 28,
          color: '#ff6b57',
          count: 22,
          spread: 92,
          shake: { intensity: 4.5, duration: 0.35, frequency: 24 },
          message: 'False Warden enters Rage!',
        });
        return 0;
      }

      if (active && mob.attackTimer === 0) {
        const dir = deltaX >= 0 ? 1 : -1;
        mob.facing = dir;
        const cycle = mob.wardenCycle ?? 0;
        const bashRange = distance >= FALSE_WARDEN_BASH_MIN_RANGE &&
          distance <= FALSE_WARDEN_BASH_MAX_RANGE &&
          Math.abs(deltaY) <= 36;
        if (bashRange && (cycle % 2 === 1 || distance > falseWardenSpec.reach)) {
          mob.wardenCycle = cycle + 1;
          mob.wardenAttack = {
            kind: 'bash',
            facing: dir,
            windup: FALSE_WARDEN_BASH_WINDUP,
            elapsed: 0,
            hit: false,
          };
          mob.windup = FALSE_WARDEN_BASH_WINDUP;
          return mob.grounded === false ? (mob.momentumDx ?? 0) : 0;
        }
        if (distance <= falseWardenSpec.reach) {
          mob.wardenCycle = cycle + 1;
          mob.wardenAttack = {
            kind: 'cleave',
            facing: dir,
            windup: FALSE_WARDEN_CLEAVE_WINDUP,
            elapsed: 0,
            hit: false,
          };
          mob.windup = FALSE_WARDEN_CLEAVE_WINDUP;
          return mob.grounded === false ? (mob.momentumDx ?? 0) : 0;
        }
      }

      // At longer range past close/bash combat: launch a deliberate closing leap (long cooldown to prevent spam).
      if (active && mob.grounded !== false && (mob.jumpCooldown ?? 0) === 0 &&
          distance >= FALSE_WARDEN_LEAP_MIN_RANGE && distance <= FALSE_WARDEN_LEAP_MAX_RANGE &&
          Math.abs(deltaY) <= 48) {
        const dir = deltaX >= 0 ? 1 : -1;
        mob.facing = dir;
        mob.dy = -215;
        mob.grounded = false;
        mob.leaping = true;
        mob.jumpCooldown = FALSE_WARDEN_LEAP_COOLDOWN;
        mob.momentumDx = dir * FALSE_WARDEN_LEAP_SPEED;
        effects?.push({
          x: mob.x,
          y: mob.y - 2,
          color: '#9db1b8',
          count: 5,
          spread: 36,
        });
        return mob.momentumDx;
      }

      // Preserve horizontal inertia while leaping in mid-air or skidding after a leap/dash.
      const momentum = mob.momentumDx ?? 0;
      if (mob.grounded === false && Math.abs(momentum) > 1) {
        return momentum;
      }
      if (Math.abs(momentum) > falseWardenSpec.speed) {
        return momentum;
      }
      return undefined;
    },
    onPostMove({ active, deltaX, deltaY }) {
      const isGrounded = mob.grounded !== false;
      const momentum = mob.momentumDx ?? 0;
      if (wasGrounded && !isGrounded && mob.dy < 0) {
        // Launched into a leap: boost forward horizontal leap momentum.
        const launchSpeed = Math.max(Math.abs(momentum), Math.abs(mob.dx || 0), FALSE_WARDEN_LEAP_SPEED);
        mob.momentumDx = (active || momentum !== 0 ? mob.facing : Math.sign(mob.dx || mob.facing)) * launchSpeed;
        if (!mob.wardenAttack || mob.wardenAttack.kind !== 'bash') {
          mob.leaping = true;
        }
        effects?.push({
          x: mob.x,
          y: mob.y - 2,
          color: '#9db1b8',
          count: 5,
          spread: 36,
        });
      } else if (!isGrounded) {
        if (!mob.wardenAttack || mob.wardenAttack.kind !== 'bash') {
          mob.momentumDx = approachZero(momentum, FALSE_WARDEN_AIR_DRAG * dt);
        }
      } else if (!wasGrounded && isGrounded) {
        // Touched down from an airborne leap: slam the crescent battleaxe into the ground ahead.
        const wasLeaping = Boolean(mob.leaping);
        mob.leaping = false;
        mob.momentumDx = approachZero(momentum * 0.65, FALSE_WARDEN_GROUND_DECEL * dt);
        if (wasLeaping && (!mob.wardenAttack || mob.wardenAttack.kind !== 'bash')) {
          const slamFacing = Math.abs(deltaX) > 2 && active ? (deltaX >= 0 ? 1 : -1) : mob.facing;
          mob.facing = slamFacing;
          const impactX = mob.x + slamFacing * FALSE_WARDEN_SLAM_AXE_OFFSET;
          const playerMidY = player.y + player.height / 2;
          const playerFeetY = player.y + player.height;
          const halfWidth = (player.width ?? 12) / 2;
          const inAxeReach = Math.abs(player.x - impactX) <= FALSE_WARDEN_SLAM_AXE_HALF_WIDTH + halfWidth &&
            playerFeetY >= mob.y - 20 && player.y <= mob.y + 4;
          let hit = false;
          if (active && !player.flightOrigin &&
              !refugeProtected(world, player, playerMidY) &&
              inAxeReach &&
              clearPath(world, mob.x, mob.y + falseWardenSpec.centerY, player.x, playerMidY)) {
            hit = true;
            applyWardenWeaponHit(mob, player, falseWardenSpec.damage, slamFacing, 'Crushed by False Warden\'s axe slam!', effects);
          }
          mob.wardenAttack = {
            kind: 'slam',
            facing: slamFacing,
            windup: 0,
            elapsed: 0,
            hit,
          };
          mob.slamWave = {
            originX: impactX,
            y: mob.y,
            facing: slamFacing,
            dist: 0,
            maxDist: FALSE_WARDEN_SLAM_WAVE_RANGE,
            hit,
          };
          mob.windup = 0;
          effects?.push({
            x: impactX,
            y: mob.y - 3,
            color: '#e8ae88',
            count: 16,
            spread: 76,
            shake: { intensity: 5.5, duration: 0.3, frequency: 24 },
          });
        }
      } else if (mob.wardenAttack?.kind !== 'bash' && mob.wardenAttack?.kind !== 'slam' && !bashJustStarted && !bashJustEnded) {
        // Sliding on ground: damp momentum with armored boot friction.
        mob.momentumDx = approachZero(momentum, FALSE_WARDEN_GROUND_DECEL * dt);
      }
    },
  });
}

/** Advance False Warden: unknockable Coliseum sentinel wielding both crescent battleaxe and ward shield. */
export function stepFalseWarden(world, player, mob, dt, effects) {
  let remaining = Math.max(0, dt);
  while (remaining > 1e-6) {
    const step = Math.min(1 / 60, remaining);
    remaining -= step;
    stepFalseWardenTick(world, player, mob, step, effects);
  }
}
