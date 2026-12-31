import { aimChampionBeam, championBeamHitDistance, HORIZON_SHOT } from './false-champion-beam.js';
import { TILE, WEST_EXTENSION } from '../../world/generation.js';
import { WATER_TEMPLE_ZONE } from '../../world/water-temple-interior.js';
import { isCaveRefuge } from '../../world/island-cave.js';
import { canStand, clearPath, hurtPlayer, makeCaveEnemySpec, onFloor, stepCaveEnemyBase } from './cave-shared.js';
import { parabolicArrowVelocity } from './skeleton-archer.js';

export const FALSE_WAYFARER_BASE_ARROW_SPEED = 275;
export const FALSE_WAYFARER_QUICKDRAW_SPEED = 1.25;
export const FALSE_WAYFARER_QUICKDRAW_RELOAD = 1.15;
export const FALSE_WAYFARER_WEAPON_MASTERY = 1.1;
export const FALSE_WAYFARER_OVERDRAW_HOLD = 1.0;
export const FALSE_WAYFARER_OVERDRAW_SPEED = 1.25;
export const FALSE_WAYFARER_OVERDRAW_COOLDOWN = 9;
export const FALSE_WAYFARER_HEAT_WINDOW = 5;
export const FALSE_WAYFARER_HEAT_MAX = 0.3;

export const FALSE_WAYFARER_SPAWN_DURATION = 1.15;
export const FALSE_WAYFARER_SPAWN_HOVER = 0.45;
export const FALSE_WAYFARER_SLASH_WINDUP = 0.36;
export const FALSE_WAYFARER_SLASH_DURATION = 0.26;
export const FALSE_WAYFARER_BOW_WINDUP = 0.5;
export const FALSE_WAYFARER_HORIZON_WINDUP = HORIZON_SHOT.windup;
export const FALSE_WAYFARER_HORIZON_DURATION = 0.32;
export const FALSE_WAYFARER_HORIZON_RANGE = HORIZON_SHOT.range;
export const FALSE_WAYFARER_HORIZON_COOLDOWN = 20;
export const FALSE_WAYFARER_COUNTER_DURATION = 3;
export const FALSE_WAYFARER_COUNTER_COOLDOWN = 20;
export const FALSE_WAYFARER_COUNTER_FLASH = 0.45;
export const FALSE_WAYFARER_MARK_DURATION = 12;
export const FALSE_WAYFARER_MARK_COOLDOWN = 25;

export const FALSE_WAYFARER_COOLDOWN = 1.25;
export const FALSE_WAYFARER_BOW_MIN_RANGE = 64;
export const FALSE_WAYFARER_BOW_MAX_RANGE = 270;
const BACKSTEP_DURATION = 0.38;
const BACKSTEP_SPEED = 210;

export const falseWayfarerSpec = Object.freeze({
  ...makeCaveEnemySpec('false-wayfarer', 'False Wayfarer', 26, 48, 62, 12, 56),
  color: '#b4dda1',
  noKnockback: true,
});

/** Return False Wayfarer's arrow speed with Quickdraw (+25%) and optional Overdraw (+25%). */
export function falseWayfarerArrowSpeed(overdraw = false) {
  return FALSE_WAYFARER_BASE_ARROW_SPEED * FALSE_WAYFARER_QUICKDRAW_SPEED * (overdraw ? FALSE_WAYFARER_OVERDRAW_SPEED : 1);
}

/** Return False Wayfarer's melee multiplier combining Weapon Mastery (+10%) and Heat (up to +30%). */
export function falseWayfarerMeleeDamageMultiplier(mob) {
  return FALSE_WAYFARER_WEAPON_MASTERY * (1 + Math.min(FALSE_WAYFARER_HEAT_MAX, mob?.heatBonus ?? 0));
}

/** Create a False Wayfarer instance anchored at foot position `(x, y)`. */
export function createFalseWayfarer(x, y, options = {}) {
  const maxHealth = options.maxHealth ?? falseWayfarerSpec.maxHealth;
  return {
    id: options.id ?? 'coliseum-false-wayfarer',
    kind: 'false-wayfarer',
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
    attackTimer: options.attackTimer ?? 0.65,
    windup: 0,
    jumpCooldown: 0,
    dash: 0,
    dashDx: 0,
    dashDy: 0,
    phase: options.phase ?? 0.3,
    combatElapsed: 0,
    wayfarerSpawn: options.wayfarerSpawn ?? 0,
    spawnAnchorY: y,
    landFlash: 0,
    wasGrounded: options.grounded ?? true,
    wayfarerAttack: null,
    heatHits: [],
    heatBonus: 0,
    overdrawCooldown: options.overdrawCooldown ?? 3,
    horizonCooldown: options.horizonCooldown ?? 5,
    beamTime: 0,
    horizonBeam: null,
    counterCooldown: options.counterCooldown ?? 6,
    counterTime: 0,
    counterHealth: maxHealth,
    counterFlash: 0,
    hunterMarkCooldown: options.hunterMarkCooldown ?? 2.5,
    markArmed: options.markArmed ?? 0,
  };
}

function refugeProtected(world, player, playerMidY) {
  if (world.zone === WATER_TEMPLE_ZONE) return false;
  return isCaveRefuge(Math.floor(player.x / TILE) - WEST_EXTENSION, Math.floor(playerMidY / TILE));
}

function recordHeatHit(mob, damage) {
  if (damage <= 0) return;
  const hits = mob.heatHits ??= [];
  hits.push({ time: mob.combatElapsed ?? 0, damage });
  mob.heatBonus = Math.min(FALSE_WAYFARER_HEAT_MAX, hits.reduce((sum, hit) => sum + hit.damage, 0) * 0.01);
}

function applyArmedHunterMark(mob, player, effects) {
  if (!(mob.markArmed > 0) || player.health <= 0) return;
  mob.markArmed = 0;
  player.markedTime = FALSE_WAYFARER_MARK_DURATION;
  effects?.push({
    x: player.x,
    y: player.y + 8,
    color: '#c5ed99',
    count: 10,
    spread: 32,
    message: 'Marked by False Wayfarer!',
  });
}

function strikePlayerWithWayfarer(mob, player, damage, direction, message, color, effects, melee = false) {
  const prevHealth = player.health;
  hurtPlayer(player, damage, direction, message, color, effects);
  const dealt = Math.max(0, prevHealth - player.health);
  if (dealt > 0) {
    if (melee) recordHeatHit(mob, dealt);
    applyArmedHunterMark(mob, player, effects);
  }
  return dealt;
}

function tickWayfarerAbilities(mob, dt) {
  mob.combatElapsed = (mob.combatElapsed ?? 0) + dt;
  for (const key of ['overdrawCooldown', 'horizonCooldown', 'counterCooldown', 'hunterMarkCooldown', 'beamTime', 'counterFlash', 'landFlash']) {
    mob[key] = Math.max(0, (mob[key] ?? 0) - dt);
  }
  if ((mob.beamTime ?? 0) === 0) mob.horizonBeam = null;
  if (mob.heatHits?.length) {
    mob.heatHits = mob.heatHits.filter((hit) => mob.combatElapsed - hit.time < FALSE_WAYFARER_HEAT_WINDOW);
    mob.heatBonus = Math.min(FALSE_WAYFARER_HEAT_MAX, mob.heatHits.reduce((sum, hit) => sum + hit.damage, 0) * 0.01);
  } else {
    mob.heatBonus = 0;
  }
}

function fireHorizonShot(world, mob, player, atk, effects) {
  mob.beamTime = FALSE_WAYFARER_HORIZON_DURATION;
  mob.horizonCooldown = FALSE_WAYFARER_HORIZON_COOLDOWN;
  mob.horizonBeam = atk.beam;
  const along = championBeamHitDistance(world, player, atk, HORIZON_SHOT);
  if (along != null && !refugeProtected(world, player, player.y + player.height / 2)) {
    const distanceFactor = 1 + 1.2 * Math.min(1, along / FALSE_WAYFARER_HORIZON_RANGE);
    const damage = Math.round(10 * distanceFactor);
    strikePlayerWithWayfarer(
      mob,
      player,
      damage,
      atk.facing,
      "Pierced by False Wayfarer's Horizon Shot!",
      '#b4dda1',
      effects,
      false,
    );
  }
  effects?.push({
    x: atk.beam.x,
    y: atk.beam.y,
    color: '#b4dda1',
    count: 18,
    spread: 64,
    shake: { intensity: 5.5, duration: 0.35, frequency: 24 },
  });
}

function triggerCounterstrike(world, mob, player, deltaX, deltaY, effects) {
  const dir = deltaX >= 0 ? 1 : -1;
  mob.facing = dir;
  mob.counterTime = 0;
  mob.counterFlash = FALSE_WAYFARER_COUNTER_FLASH;
  mob.wayfarerAttack = null;
  mob.windup = 0;
  mob.dash = 0.22;
  mob.dashDx = dir * 210;
  mob.attackTimer = FALSE_WAYFARER_COOLDOWN * 0.75;

  const playerMidY = player.y + player.height / 2;
  const inRange = Math.hypot(deltaX, deltaY) <= 5 * TILE + player.width / 2;
  if (
    !player.flightOrigin &&
    !refugeProtected(world, player, playerMidY) &&
    inRange &&
    clearPath(world, mob.x, mob.y + falseWayfarerSpec.centerY, player.x, playerMidY)
  ) {
    const damage = Math.round(falseWayfarerSpec.damage * 2.2 * falseWayfarerMeleeDamageMultiplier(mob));
    strikePlayerWithWayfarer(
      mob,
      player,
      damage,
      dir,
      'Struck by False Wayfarer Counterstrike!',
      '#e5bb85',
      effects,
      true,
    );
    if (!player.downed) player.dx = dir * 195;
  }
  effects?.push({
    x: mob.x + dir * 14,
    y: mob.y - 24,
    color: '#e5bb85',
    count: 16,
    spread: 90,
    message: 'False Wayfarer Counterstrike!',
  });
}

/** Advance False Wayfarer: agile Coliseum sentinel wielding Wayfarer class bow, sword, and skills. */
export function stepFalseWayfarer(world, player, mob, dt, effects) {
  tickWayfarerAbilities(mob, dt);
  const inColiseum = world.zone === WATER_TEMPLE_ZONE;
  stepCaveEnemyBase(world, player, mob, falseWayfarerSpec, dt, effects, {
    sightRange: inColiseum ? 920 : 280,
    leashRange: inColiseum ? 960 : 320,
    chaseDistance: 24,
    jumpSpeed: 230,
    windupDuration: FALSE_WAYFARER_SLASH_WINDUP,
    attackCooldown: FALSE_WAYFARER_COOLDOWN,
    stepActive({ deltaX, deltaY, distance, active }) {
      const playerMidY = player.y + player.height / 2;

      if ((mob.wayfarerSpawn ?? 0) > 0) {
        mob.wayfarerSpawn = Math.max(0, mob.wayfarerSpawn - dt);
        mob.facing = deltaX >= 0 ? 1 : -1;
        mob.windup = 0;
        mob.wayfarerAttack = null;
        if (mob.wayfarerSpawn === 0) {
          effects?.push({
            x: mob.x,
            y: mob.y - 24,
            color: '#b4dda1',
            count: 16,
            spread: 70,
          });
        }
        return 0;
      }

      // At half health, use the slash recovery to open up a bow shot. Keep
      // facing the player and stop short of walls and ledges.
      if (mob.backstep > 0 && dt > 0) {
        const speed = -mob.facing * BACKSTEP_SPEED;
        const step = Math.min(dt, mob.backstep);
        const x = mob.x + speed * step;
        if (mob.grounded && canStand(world, x, mob.y, falseWayfarerSpec) && onFloor(world, x, mob.y)) {
          mob.backstep -= step;
          return speed * step / dt;
        }
        mob.backstep = 0;
      }

      // Counterstance: active 3s parry window triggers a lethal counterstrike upon taking damage.
      if ((mob.counterTime ?? 0) > 0) {
        if (mob.health < (mob.counterHealth ?? mob.health)) {
          triggerCounterstrike(world, mob, player, deltaX, deltaY, effects);
          return mob.dashDx;
        }
        mob.counterTime = Math.max(0, mob.counterTime - dt);
        mob.facing = deltaX >= 0 ? 1 : -1;
        mob.windup = 0;
        return 0;
      }

      // Hunter Mark: arm when off cooldown so the next hit marks the target for 12s.
      if (active && (mob.hunterMarkCooldown ?? 0) <= 0 && !(mob.markArmed > 0)) {
        mob.markArmed = 1;
        mob.hunterMarkCooldown = FALSE_WAYFARER_MARK_COOLDOWN;
        effects?.push({
          x: mob.x,
          y: mob.y - 44,
          color: '#c5ed99',
          count: 8,
          spread: 24,
        });
      }

      const atk = mob.wayfarerAttack;
      if (atk) {
        mob.facing = atk.facing;
        if (atk.windup > 0) {
          atk.windup = Math.max(0, atk.windup - dt);
          mob.windup = atk.windup;
          if (atk.kind === 'bow' && atk.overdraw) {
            atk.extra = atk.windup <= FALSE_WAYFARER_OVERDRAW_HOLD;
          }
          if (atk.windup === 0 && atk.kind === 'bow') {
            const overdraw = Boolean(atk.overdraw);
            const originX = mob.x + atk.facing * 12;
            const originY = mob.y - 28;
            const arrowSpeed = falseWayfarerArrowSpeed(overdraw);
            const { dx, dy } = parabolicArrowVelocity(player.x - originX, playerMidY - originY, arrowSpeed);
            world.projectiles.push({
              kind: 'cave-arrow',
              x: originX,
              y: originY,
              dx,
              dy,
              life: 2.0,
              damage: overdraw ? 14 : 11,
              pierce: overdraw ? 1 : 0,
              extra: overdraw,
              color: overdraw ? '#9affcc' : '#b4dda1',
              message: overdraw ? "Skewered by False Wayfarer's Overdraw arrow!" : "Pierced by False Wayfarer's arrow!",
              onHitPlayer(targetPlayer, dealt) {
                if (dealt > 0) applyArmedHunterMark(mob, targetPlayer, effects);
              },
            });
            mob.wayfarerAttack = null;
            mob.attackTimer = FALSE_WAYFARER_COOLDOWN / FALSE_WAYFARER_QUICKDRAW_RELOAD;
          } else if (atk.kind === 'horizon') {
            aimChampionBeam(world, mob, player, atk, HORIZON_SHOT);
            if (atk.windup === 0) {
              fireHorizonShot(world, mob, player, atk, effects);
              mob.wayfarerAttack = null;
              mob.attackTimer = FALSE_WAYFARER_COOLDOWN;
            }
          }
          return 0;
        }

        mob.windup = 0;
        atk.elapsed += dt;

        if (atk.kind === 'slash') {
          if (!atk.hit && atk.elapsed / FALSE_WAYFARER_SLASH_DURATION >= 0.32) {
            atk.hit = true;
            const onSide = (player.x - mob.x) * atk.facing >= -6;
            const inReach = Math.abs(player.x - mob.x) <= falseWayfarerSpec.reach + 6 && Math.abs(deltaY) <= 32;
            if (!player.flightOrigin &&
                !refugeProtected(world, player, playerMidY) &&
                onSide && inReach &&
                clearPath(world, mob.x, mob.y + falseWayfarerSpec.centerY, player.x, playerMidY)) {
              const meleeDamage = Math.round(falseWayfarerSpec.damage * falseWayfarerMeleeDamageMultiplier(mob));
              strikePlayerWithWayfarer(
                mob,
                player,
                meleeDamage,
                atk.facing,
                'Slashed by False Wayfarer!',
                '#b4dda1',
                effects,
                true,
              );
            }
            effects?.push({
              x: mob.x + atk.facing * 30,
              y: mob.y - 24,
              color: (mob.heatBonus ?? 0) > 0 ? '#e5bb85' : '#b4dda1',
              count: 8,
              spread: 42,
            });
          }
          if (atk.elapsed >= FALSE_WAYFARER_SLASH_DURATION) {
            mob.wayfarerAttack = null;
            mob.attackTimer = FALSE_WAYFARER_COOLDOWN * 0.85;
            if (mob.health <= mob.maxHealth * 0.5 && mob.grounded && active && distance < FALSE_WAYFARER_BOW_MIN_RANGE &&
                deltaX * atk.facing > 0) {
              mob.backstep = BACKSTEP_DURATION;
              mob.jumpCooldown = Math.max(mob.jumpCooldown, BACKSTEP_DURATION + 0.05);
              mob.attackTimer = BACKSTEP_DURATION + 0.18;
              effects?.push({ x: mob.x, y: mob.y - 3, color: '#b4dda1', count: 9, spread: 40 });
            }
          }
          return 0;
        }
      }

      if (active && mob.attackTimer === 0) {
        const dir = deltaX >= 0 ? 1 : -1;
        mob.facing = dir;

        // Counterstance: brace for 3s when threatened at close/mid range or recently struck.
        if ((mob.counterCooldown ?? 0) <= 0 && (distance <= 130 || (mob.hurt ?? 0) > 0)) {
          mob.counterTime = FALSE_WAYFARER_COUNTER_DURATION;
          mob.counterCooldown = FALSE_WAYFARER_COUNTER_COOLDOWN;
          mob.counterHealth = mob.health;
          mob.windup = 0;
          effects?.push({
            x: mob.x,
            y: mob.y - 24,
            color: '#e5bb85',
            count: 10,
            spread: 44,
          });
          return 0;
        }

        // Horizon Shot: telegraphed wide high-velocity shot scaling with distance.
        if ((mob.horizonCooldown ?? 0) <= 0 && distance >= 96 && distance <= FALSE_WAYFARER_HORIZON_RANGE) {
          mob.wayfarerAttack = aimChampionBeam(world, mob, player, {
            kind: 'horizon', facing: dir, windup: FALSE_WAYFARER_HORIZON_WINDUP,
          }, HORIZON_SHOT);
          mob.windup = FALSE_WAYFARER_HORIZON_WINDUP;
          return 0;
        }

        if (distance <= falseWayfarerSpec.reach) {
          mob.wayfarerAttack = {
            kind: 'slash',
            facing: dir,
            windup: FALSE_WAYFARER_SLASH_WINDUP,
            elapsed: 0,
            hit: false,
          };
          mob.windup = FALSE_WAYFARER_SLASH_WINDUP;
          return 0;
        }

        if (distance >= FALSE_WAYFARER_BOW_MIN_RANGE && distance <= FALSE_WAYFARER_BOW_MAX_RANGE) {
          const overdraw = (mob.overdrawCooldown ?? 0) <= 0 && distance >= 90;
          if (overdraw) mob.overdrawCooldown = FALSE_WAYFARER_OVERDRAW_COOLDOWN;
          const drawDuration = FALSE_WAYFARER_BOW_WINDUP + (overdraw ? FALSE_WAYFARER_OVERDRAW_HOLD : 0);
          mob.wayfarerAttack = {
            kind: 'bow',
            facing: dir,
            windup: drawDuration,
            elapsed: 0,
            hit: false,
            overdraw,
            extra: false,
          };
          mob.windup = drawDuration;
          return 0;
        }
      }

      return undefined;
    },
    onPostMove() {
      if ((mob.wayfarerSpawn ?? 0) > FALSE_WAYFARER_SPAWN_DURATION - FALSE_WAYFARER_SPAWN_HOVER) {
        mob.y = mob.spawnAnchorY ?? mob.homeY;
        mob.dy = 0;
        mob.grounded = false;
      }
      if (!mob.wasGrounded && mob.grounded) {
        mob.landFlash = 0.35;
        effects?.push({
          x: mob.x,
          y: mob.y - 4,
          color: '#b4dda1',
          count: 18,
          spread: 76,
        });
      }
      mob.wasGrounded = Boolean(mob.grounded);
    },
  });
}
