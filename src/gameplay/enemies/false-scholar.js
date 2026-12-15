import { TILE, WEST_EXTENSION, clamp } from '../../world/generation.js';
import { WATER_TEMPLE_ZONE } from '../../world/water-temple-interior.js';
import { isCaveRefuge } from '../../world/island-cave.js';
import { solidAt } from '../../world.js';
import { clearPath, hurtPlayer, makeCaveEnemySpec, stepCaveEnemyBase } from './cave-shared.js';

export const BEAST_DRINK_SECONDS = 0.7;
export const FEAST_DURATION = 12;
export const FEAST_FOODS = ['spinach', 'garlic', 'carrot'];

export const FALSE_SCHOLAR_SPAWN_DURATION = 1.15;
export const FALSE_SCHOLAR_STRIKE_WINDUP = 0.4;
export const FALSE_SCHOLAR_STRIKE_DURATION = 0.26;
export const FALSE_SCHOLAR_SCEPTER_WINDUP = 0.48;
export const FALSE_SCHOLAR_CODEX_WINDUP = 0.56;
export const FALSE_SCHOLAR_HYPER_BEAM_WINDUP = 0.72;
export const FALSE_SCHOLAR_HYPER_BEAM_DURATION = 0.65;
export const FALSE_SCHOLAR_HYPER_BEAM_RANGE = 360;
export const FALSE_SCHOLAR_HYPER_BEAM_COOLDOWN = 11;
export const FALSE_SCHOLAR_BEAST_DURATION = 10;
export const FALSE_SCHOLAR_BEAST_COOLDOWN = 40;
export const FALSE_SCHOLAR_FEAST_COOLDOWN = 30;
export const FALSE_SCHOLAR_FEAST_CYCLE_SECONDS = 0.45;
export const FALSE_SCHOLAR_COOLDOWN = 1.4;
export const FALSE_SCHOLAR_CAST_MIN_RANGE = 58;
export const FALSE_SCHOLAR_CAST_MAX_RANGE = 290;

export const falseScholarSpec = Object.freeze({
  ...makeCaveEnemySpec('false-scholar', 'False Scholar', 28, 50, 48, 12, 60),
  color: '#ceaff2',
  noKnockback: true,
});

export function falseScholarDamageMultiplier(mob) {
  return ((mob?.beastTime ?? 0) > 0 ? 3 : 1) * ((mob?.spinachTime ?? 0) > 0 ? 1.2 : 1);
}

export function falseScholarSpeedMultiplier(mob) {
  const feastMove = (mob?.carrotTime ?? 0) > 0 ? 0.15 : 0;
  const beastMove = (mob?.beastTime ?? 0) > 0 ? 0.25 : 0;
  return 1 + feastMove + beastMove;
}

export function falseScholarDamageResistance(mob) {
  return (mob?.beastTime ?? 0) > 0 ? 0.4 : 0;
}

export function falseScholarFeastChoice(mob) {
  return FEAST_FOODS[Math.floor((mob?.feastCycle ?? 0) / FALSE_SCHOLAR_FEAST_CYCLE_SECONDS) % FEAST_FOODS.length];
}

/** Create a False Scholar instance anchored at foot position `(x, y)` under the Coliseum Scholar symbol. */
export function createFalseScholar(x, y, options = {}) {
  const maxHealth = options.maxHealth ?? falseScholarSpec.maxHealth;
  return {
    id: options.id ?? 'coliseum-false-scholar',
    kind: 'false-scholar',
    x,
    y,
    homeX: x,
    homeY: y,
    dx: 0,
    dy: 0,
    facing: options.facing ?? 1,
    grounded: options.grounded ?? true,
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
    phase: options.phase ?? 0.5,
    scholarSpawn: options.spawnAnim ?? FALSE_SCHOLAR_SPAWN_DURATION,
    falseScholarAttack: null,
    scholarCycle: 0,
    hyperBeamCooldown: options.hyperBeamCooldown ?? 5.5,
    hyperBeamTime: 0,
    hyperBeam: null,
    beastCooldown: options.beastCooldown ?? 0,
    beastDrinkTime: 0,
    beastTime: 0,
    feastCooldown: options.feastCooldown ?? 4.5,
    feastSelecting: 0,
    feastCycle: 0,
    feastTarget: null,
    feastPulse: null,
    spinachTime: 0,
    carrotTime: 0,
  };
}

function refugeProtected(world, player, playerMidY) {
  if (world.zone === WATER_TEMPLE_ZONE) return false;
  return isCaveRefuge(Math.floor(player.x / TILE) - WEST_EXTENSION, Math.floor(playerMidY / TILE));
}

export function cleanseFalseScholar(mob) {
  for (const key of ['poison', 'poisonTick', 'rooted', 'rootLift', 'blind', 'scholarConfused', 'scholarAttack', 'markedTime']) {
    mob[key] = 0;
  }
  mob.frostRoot = false;
}

/** Start False Scholar's Feast food cycle (press 1); calling selectFalseScholarFeast selects the active food (press 2). */
export function activateFalseScholarFeast(mob, targetFood = null) {
  if (!mob || (mob.feastCooldown ?? 0) > 0 || mob.feastSelecting) return false;
  mob.feastSelecting = 1;
  mob.feastCycle = 0;
  mob.feastTarget = targetFood && FEAST_FOODS.includes(targetFood) ? targetFood : null;
  return true;
}

/** Complete False Scholar's Feast by selecting the currently highlighted food (spinach, garlic, or carrot). */
export function selectFalseScholarFeast(world, mob, effects) {
  if (!mob || !mob.feastSelecting) return null;
  const food = falseScholarFeastChoice(mob);
  mob.feastSelecting = 0;
  mob.feastTarget = null;
  mob.feastCooldown = FALSE_SCHOLAR_FEAST_COOLDOWN;
  if (food === 'garlic') {
    cleanseFalseScholar(mob);
  } else if (food === 'spinach') {
    mob.spinachTime = Math.max(mob.spinachTime ?? 0, FEAST_DURATION);
  } else if (food === 'carrot') {
    mob.carrotTime = Math.max(mob.carrotTime ?? 0, FEAST_DURATION);
  }
  mob.feastPulse = {
    food,
    x: mob.x,
    y: mob.y + falseScholarSpec.centerY,
    remaining: 1.5,
  };
  effects?.push({
    x: mob.x,
    y: mob.y - 24,
    color: food === 'spinach' ? '#63a85c' : food === 'garlic' ? '#f5ebc6' : '#e08b43',
    count: 14,
    spread: 64,
    message: `False Scholar casts Feast: ${food[0].toUpperCase() + food.slice(1)}!`,
  });
  return food;
}

function fireScholarBolts(world, mob, player, kind, dir) {
  const playerMidY = player.y + player.height / 2;
  const originX = mob.x + dir * (kind === 'scepter' ? 17 : 14);
  const originY = mob.y - (kind === 'scepter' ? 40 : 28);
  const baseAngle = Math.atan2(playerMidY - originY, player.x - originX);
  const mult = falseScholarDamageMultiplier(mob);

  if (kind === 'scepter') {
    const speed = 242;
    world.projectiles.push({
      kind: 'scholar-bolt',
      x: originX,
      y: originY,
      dx: Math.cos(baseAngle) * speed,
      dy: Math.sin(baseAngle) * speed,
      life: 2.0,
      damage: Math.round(12 * mult),
      radius: 5,
      facing: dir,
      angle: baseAngle,
      color: '#ceaff2',
      message: "Struck by False Scholar's crystal lance!",
    });
    return;
  }

  const speed = 176;
  for (const offset of [-0.22, 0, 0.22]) {
    const angle = baseAngle + offset;
    world.projectiles.push({
      kind: 'scholar-orb',
      x: originX,
      y: originY,
      dx: Math.cos(angle) * speed,
      dy: Math.sin(angle) * speed,
      life: 2.1,
      damage: Math.round(9 * mult),
      radius: 5,
      facing: dir,
      angle,
      color: '#ceaff2',
      message: "Blasted by False Scholar's codex runes!",
    });
  }
}

function fireHyperBeam(world, mob, player, angle, dir, effects) {
  const bx = mob.x + dir * 20;
  const by = mob.y - 31;
  const dx = Math.cos(angle);
  const dy = Math.sin(angle);
  let reach = FALSE_SCHOLAR_HYPER_BEAM_RANGE;
  for (let d = 4; d < reach; d += 4) {
    if (solidAt(world, Math.floor((bx + dx * d) / TILE), Math.floor((by + dy * d) / TILE))) {
      reach = d;
      break;
    }
  }
  mob.hyperBeamTime = FALSE_SCHOLAR_HYPER_BEAM_DURATION;
  mob.hyperBeamCooldown = FALSE_SCHOLAR_HYPER_BEAM_COOLDOWN;
  mob.hyperBeam = { x: bx, y: by, endX: bx + dx * reach, endY: by + dy * reach };

  const playerMidX = player.x;
  const playerMidY = player.y + player.height / 2;
  const vx = playerMidX - bx;
  const vy = playerMidY - by;
  const along = vx * dx + vy * dy;
  const perp = Math.abs(vx * dy - vy * dx);
  const hitRadius = 14 + player.width / 2;
  const blockedByWall = along > 0 && !clearPath(world, bx, by, playerMidX, playerMidY);
  if (
    !player.flightOrigin &&
    !refugeProtected(world, player, playerMidY) &&
    along >= 0 &&
    along <= reach &&
    perp <= hitRadius &&
    !blockedByWall
  ) {
    const damage = Math.round(18 * falseScholarDamageMultiplier(mob));
    hurtPlayer(player, damage, dx >= 0 ? 1 : -1, "Blasted by False Scholar's Hyper Beam!", '#ceaff2', effects);
  }
  effects?.push({
    x: bx,
    y: by,
    color: '#ceaff2',
    count: 24,
    spread: 84,
    shake: { intensity: 7, duration: 0.45, frequency: 24 },
  });
}

function pickFeastTarget(mob, deltaY, distance) {
  if ((mob.poison ?? 0) > 0 || (mob.markedTime ?? 0) > 0) return 'garlic';
  if (deltaY < -36 || distance > 170) return 'carrot';
  return 'spinach';
}

function tickAbilityTimers(mob, dt) {
  mob.hyperBeamCooldown = Math.max(0, (mob.hyperBeamCooldown ?? 0) - dt);
  mob.beastCooldown = Math.max(0, (mob.beastCooldown ?? 0) - dt);
  mob.feastCooldown = Math.max(0, (mob.feastCooldown ?? 0) - dt);
  for (const key of ['beastTime', 'hyperBeamTime', 'spinachTime', 'carrotTime']) {
    mob[key] = Math.max(0, (mob[key] ?? 0) - dt);
  }
  if ((mob.hyperBeamTime ?? 0) === 0) mob.hyperBeam = null;
  if (mob.feastPulse) {
    mob.feastPulse.remaining -= dt;
    if (mob.feastPulse.remaining <= 0) mob.feastPulse = null;
  }
}

/** Advance False Scholar: ground emergence, Hyper Beam, Beast Flask at <=50% HP, Feast, scepter, and codex. */
export function stepFalseScholar(world, player, mob, dt, effects) {
  tickAbilityTimers(mob, dt);
  const spec = {
    ...falseScholarSpec,
    speed: falseScholarSpec.speed * falseScholarSpeedMultiplier(mob),
  };
  const jumpSpeed = 215 * ((mob.carrotTime ?? 0) > 0 ? Math.sqrt(3) : 1);
  const inColiseum = world.zone === WATER_TEMPLE_ZONE;

  stepCaveEnemyBase(world, player, mob, spec, dt, effects, {
    sightRange: inColiseum ? 920 : 290,
    leashRange: inColiseum ? 960 : 330,
    chaseDistance: 86,
    jumpSpeed,
    windupDuration: FALSE_SCHOLAR_STRIKE_WINDUP,
    attackCooldown: FALSE_SCHOLAR_COOLDOWN,
    stepActive({ deltaX, deltaY, distance, active }) {
      if ((mob.scholarSpawn ?? 0) > 0) {
        mob.scholarSpawn = Math.max(0, mob.scholarSpawn - dt);
        mob.windup = 0;
        mob.falseScholarAttack = null;
        if (mob.scholarSpawn === 0) {
          effects?.push({
            x: mob.x,
            y: mob.y - 24,
            color: '#ceaff2',
            count: 22,
            spread: 86,
          });
        }
        return 0;
      }

      // Beast Flask: automatically drinks a flask when dropping to <=50% HP (40s cooldown)
      if (
        mob.health > 0 &&
        mob.health <= mob.maxHealth * 0.5 &&
        (mob.beastCooldown ?? 0) <= 0 &&
        (mob.beastDrinkTime ?? 0) <= 0 &&
        (mob.beastTime ?? 0) <= 0
      ) {
        mob.beastDrinkTime = BEAST_DRINK_SECONDS;
        mob.beastCooldown = FALSE_SCHOLAR_BEAST_COOLDOWN;
        mob.falseScholarAttack = null;
        mob.windup = 0;
        mob.feastSelecting = 0;
        mob.feastTarget = null;
      }

      if ((mob.beastDrinkTime ?? 0) > 0) {
        mob.beastDrinkTime = Math.max(0, mob.beastDrinkTime - dt);
        mob.windup = 0;
        if (mob.beastDrinkTime === 0) {
          mob.beastTime = FALSE_SCHOLAR_BEAST_DURATION;
          effects?.push({
            x: mob.x,
            y: mob.y - 24,
            color: '#b7d78b',
            count: 22,
            spread: 74,
            shake: { intensity: 4.5, duration: 0.35, frequency: 22 },
            message: 'False Scholar drinks a Beast Flask!',
          });
        }
        return 0;
      }

      if (mob.feastSelecting) {
        mob.feastCycle = (mob.feastCycle ?? 0) + dt;
        const currentFood = falseScholarFeastChoice(mob);
        if ((mob.feastTarget && currentFood === mob.feastTarget && mob.feastCycle >= 0.05) || mob.feastCycle >= 12) {
          selectFalseScholarFeast(world, mob, effects);
        }
      }

      const atk = mob.falseScholarAttack;
      if (atk) {
        mob.facing = atk.facing;
        if (atk.windup > 0) {
          atk.windup = Math.max(0, atk.windup - dt);
          mob.windup = atk.windup;
          if (atk.kind === 'hyper-beam') {
            if (atk.windup > 0.28) {
              const bx = mob.x + atk.facing * 20;
              const by = mob.y - 31;
              const playerMidY = player.y + player.height / 2;
              atk.angle = Math.atan2(playerMidY - by, player.x - bx);
            }
            if (atk.windup === 0) {
              fireHyperBeam(world, mob, player, atk.angle ?? (atk.facing < 0 ? Math.PI : 0), atk.facing, effects);
              mob.falseScholarAttack = null;
              mob.attackTimer = FALSE_SCHOLAR_COOLDOWN * 1.15;
            }
            return 0;
          }
          if (atk.windup === 0 && (atk.kind === 'scepter' || atk.kind === 'codex')) {
            fireScholarBolts(world, mob, player, atk.kind, atk.facing);
            effects?.push({
              x: mob.x + atk.facing * 15,
              y: mob.y - (atk.kind === 'scepter' ? 40 : 28),
              color: '#ceaff2',
              count: atk.kind === 'codex' ? 12 : 8,
              spread: 46,
            });
            mob.falseScholarAttack = null;
            mob.attackTimer = FALSE_SCHOLAR_COOLDOWN;
          }
          return 0;
        }

        mob.windup = 0;
        atk.elapsed += dt;
        const playerMidY = player.y + player.height / 2;
        if (atk.kind === 'scepter-strike') {
          if (!atk.hit && atk.elapsed / FALSE_SCHOLAR_STRIKE_DURATION >= 0.34) {
            atk.hit = true;
            const onSide = (player.x - mob.x) * atk.facing >= -6;
            const inReach = Math.abs(player.x - mob.x) <= spec.reach + 4 && Math.abs(deltaY) <= 34;
            if (!player.flightOrigin &&
                !refugeProtected(world, player, playerMidY) &&
                onSide && inReach &&
                clearPath(world, mob.x, mob.y + spec.centerY, player.x, playerMidY)) {
              const damage = Math.round(spec.damage * falseScholarDamageMultiplier(mob));
              hurtPlayer(player, damage, atk.facing, "Swept by False Scholar's crescent scepter!", '#ceaff2', effects);
              if (!player.downed) player.dx = atk.facing * 145;
            }
            effects?.push({
              x: mob.x + atk.facing * 28,
              y: mob.y - 24,
              color: '#ceaff2',
              count: 10,
              spread: 44,
            });
          }
          if (atk.elapsed >= FALSE_SCHOLAR_STRIKE_DURATION) {
            mob.falseScholarAttack = null;
            mob.attackTimer = FALSE_SCHOLAR_COOLDOWN * 0.9;
          }
          return 0;
        }
      }

      // Feast trigger: cleanse debuffs with garlic or cycle spinach/carrot buff
      const needsCleanse = (mob.poison ?? 0) > 0 || (mob.markedTime ?? 0) > 0;
      const unbuffed = (mob.spinachTime ?? 0) <= 0 && (mob.carrotTime ?? 0) <= 0;
      if (!mob.feastSelecting && (mob.feastCooldown ?? 0) <= 0 && (needsCleanse || (active && unbuffed))) {
        activateFalseScholarFeast(mob, pickFeastTarget(mob, deltaY, distance));
      }

      if (active && mob.attackTimer === 0) {
        const dir = deltaX >= 0 ? 1 : -1;
        mob.facing = dir;
        if (
          (mob.hyperBeamCooldown ?? 0) <= 0 &&
          distance >= FALSE_SCHOLAR_CAST_MIN_RANGE &&
          distance <= FALSE_SCHOLAR_HYPER_BEAM_RANGE - 24
        ) {
          const bx = mob.x + dir * 20;
          const by = mob.y - 31;
          const playerMidY = player.y + player.height / 2;
          mob.falseScholarAttack = {
            kind: 'hyper-beam',
            facing: dir,
            windup: FALSE_SCHOLAR_HYPER_BEAM_WINDUP,
            elapsed: 0,
            hit: false,
            angle: Math.atan2(playerMidY - by, player.x - bx),
          };
          mob.windup = FALSE_SCHOLAR_HYPER_BEAM_WINDUP;
          return 0;
        }
        if (distance <= spec.reach) {
          mob.falseScholarAttack = {
            kind: 'scepter-strike',
            facing: dir,
            windup: FALSE_SCHOLAR_STRIKE_WINDUP,
            elapsed: 0,
            hit: false,
          };
          mob.windup = FALSE_SCHOLAR_STRIKE_WINDUP;
          return 0;
        }
        if (distance >= FALSE_SCHOLAR_CAST_MIN_RANGE && distance <= FALSE_SCHOLAR_CAST_MAX_RANGE) {
          const cycle = mob.scholarCycle ?? 0;
          const kind = cycle % 2 === 0 ? 'scepter' : 'codex';
          mob.scholarCycle = cycle + 1;
          const windup = kind === 'scepter' ? FALSE_SCHOLAR_SCEPTER_WINDUP : FALSE_SCHOLAR_CODEX_WINDUP;
          mob.falseScholarAttack = {
            kind,
            facing: dir,
            windup,
            elapsed: 0,
            hit: false,
          };
          mob.windup = windup;
          return 0;
        }
      }

      return undefined;
    },
  });
}

export function stepScholarProjectile(world, player, hazard, dt, effects) {
  const oldX = hazard.x;
  const oldY = hazard.y;
  hazard.life -= dt;
  if (hazard.life <= 0) return false;
  hazard.x += hazard.dx * dt;
  hazard.y += hazard.dy * dt;
  if (!clearPath(world, oldX, oldY, hazard.x, hazard.y)) return false;
  const radius = hazard.radius ?? 5;
  if (
    !player.flightOrigin &&
    Math.abs(player.x - hazard.x) < player.width / 2 + radius &&
    hazard.y + radius >= player.y &&
    hazard.y - radius < player.y + player.height
  ) {
    hurtPlayer(
      player,
      hazard.damage ?? 10,
      Math.sign(hazard.dx) || 1,
      hazard.message ?? "Struck by False Scholar's magic!",
      hazard.color ?? '#ceaff2',
      effects,
    );
    return false;
  }
  return true;
}
