import { KRAKEN_CHEST_ID, MATERIAL } from '../../content.js';
import { KRAKEN_CHEST_LOOT } from '../../loot.js';
import { solidAt } from '../../world.js';
import { COLS, MOB_HEALTH, ROWS, TILE, WATER, clamp, groundAt } from '../../world/generation.js';
import { playerWaterborne, takeDamage } from '../player.js';

export const KRAKEN_BARRIER_OFFSET = 38;
export const KRAKEN_MOUTH = Object.freeze({ x: -8, y: -96 });
export const KRAKEN_DEATH_DURATION = 1.9;
const KRAKEN_TACKLE_RANGE = 190;
const KRAKEN_GRAB_RANGE = 410;
export const KRAKEN_ENGAGE_RANGE = 420;
// Waterline posture heights: surfaced towers above the ocean; submerged patrols the deep.
export const KRAKEN_SURFACE_Y = WATER + 112;
export const KRAKEN_SUBMERGED_Y = WATER + 22 * TILE;
const KRAKEN_WATERLINE_Y = WATER + 176;
const KRAKEN_MAX_Y = WATER + 28 * TILE;
const KRAKEN_MIN_Y = KRAKEN_SURFACE_Y - 10;

// Balance knobs for the Kraken's territory. Distances are in blocks, times in seconds.
export const KRAKEN_TERRITORY = Object.freeze({
  radius: 20,
  warningBlocks: 8,
  warningCooldown: 6,
  warningMessage: "You feel like you shouldn't go this way...",
});
// Capture stages: the tentacle lashes out, wraps the player, drags them to the beak, then bites.
export const KRAKEN_DEVOUR = Object.freeze({ lash: 0.35, wrap: 0.3, pull: 1.05, bite: 0.35 });
export const KRAKEN_DEVOUR_DURATION = KRAKEN_DEVOUR.lash + KRAKEN_DEVOUR.wrap + KRAKEN_DEVOUR.pull + KRAKEN_DEVOUR.bite;
// How far (in blocks) the Kraken may drift from its lair: forward toward intruders, back, and up/down.
export const KRAKEN_ROAM = Object.freeze({ forward: 5, back: 3, vertical: 4, speed: 78 });
// Where attack tentacles leave the head (relative to the Kraken), how far up/down they can reach,
// and how long the grab is telegraphed before it lashes out.
export const KRAKEN_TENTACLE_ROOT = Object.freeze({ x: -8, y: -96 });
export const KRAKEN_VERTICAL_REACH = 560;
export const KRAKEN_GRAB_WINDUP = 0.75;

// Any hit on the Kraken or its gripping arm makes it let go and recoil.
export function releaseKrakenGrab(mob, effects) {
  if (!mob.grabbing) return false;
  const tip = mob.tentacleTarget;
  Object.assign(mob, {
    grabbing: false, actionTime: 0, attackMode: 'idle', tentacleReach: 0, tacklePhase: 0,
    segments: null, retreat: 1.2, freedPush: true, attackTimer: Math.max(mob.attackTimer ?? 0, 2.6),
  });
  effects?.push({ x: tip?.x ?? mob.x, y: tip?.y ?? mob.y, color: '#f8dca5', count: 16, spread: 70,
    message: 'You broke free from the Kraken!', shake: { intensity: 3, duration: .2, frequency: 30 } });
  return true;
}

// Below this share of health the Kraken attacks faster.
export const KRAKEN_ENRAGE_AT = 0.5;
const ENRAGED_TEMPO = 0.72;

export function krakenTerritoryX(mob) {
  return krakenBarrierX(mob) + KRAKEN_TERRITORY.radius * TILE;
}

export function krakenDevourPhase(grab) {
  const { lash, wrap, pull, bite } = KRAKEN_DEVOUR;
  const t = grab?.elapsed ?? 0;
  if (t < lash) return { phase: 'lash', progress: t / lash };
  if (t < lash + wrap) return { phase: 'wrap', progress: (t - lash) / wrap };
  if (t < lash + wrap + pull) return { phase: 'pull', progress: (t - lash - wrap) / pull };
  return { phase: 'bite', progress: clamp((t - lash - wrap - pull) / bite, 0, 1) };
}

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

// Drags the player along a sagging curve into the Kraken's beak.
function devourPosition(mob, grab, progress) {
  const mouthX = mob.x + KRAKEN_MOUTH.x;
  const mouthY = mob.y + KRAKEN_MOUTH.y;
  const t = easeInOutCubic(progress);
  const ctrlX = (grab.x + mouthX) / 2;
  const ctrlY = Math.max(grab.y, mouthY) + 70;
  const mt = 1 - t;
  return {
    x: mt * mt * grab.x + 2 * mt * t * ctrlX + t * t * mouthX,
    y: mt * mt * grab.y + 2 * mt * t * ctrlY + t * t * mouthY,
  };
}

function stepDevour(mob, player, dt, effects) {
  const grab = mob.devour;
  const before = krakenDevourPhase(grab).phase;
  grab.elapsed += dt;
  const { phase, progress } = krakenDevourPhase(grab);
  grab.phase = phase;
  grab.progress = progress;
  const pos = phase === 'lash' || phase === 'wrap' ? { x: grab.x, y: grab.y }
    : devourPosition(mob, grab, phase === 'pull' ? progress : 1);
  player.x = pos.x;
  player.y = pos.y - player.height / 2;
  player.dx = player.dy = 0;
  if (phase === 'wrap' && before === 'lash') {
    effects.push({ x: pos.x, y: pos.y, color: '#7e4268', count: 12, spread: 50,
      message: 'A tentacle coils around you!', shake: { intensity: 4, duration: .25, frequency: 30 } });
  }
  if (phase === 'bite' && before !== 'bite') {
    effects.push({ x: pos.x, y: pos.y, color: '#140e1c', count: 18, spread: 70,
      shake: { intensity: 7, duration: .35, frequency: 34 } });
  }
  if (phase === 'bite' && progress >= 1) {
    player.health = 0;
    mob.devour = null;
    effects.push({ x: player.x, y: player.y, color: '#a8475c', count: 24, spread: 95,
      message: 'Swallowed by the Kraken!', shake: { intensity: 9, duration: .45, frequency: 38 } });
  }
}

function stepTerritoryWarning(mob, player, px, py, time, effects) {
  const edge = krakenTerritoryX(mob);
  const start = edge - KRAKEN_TERRITORY.warningBlocks * TILE;
  if (player.godMode || player.flightOrigin || px <= (mob.homeX ?? mob.x) || px < start || px > edge) {
    mob.territoryWarning = 0;
    return;
  }
  mob.territoryWarning = clamp((px - start) / (edge - start), 0, 1);
  if (time - (mob.warnedAt ?? -Infinity) >= KRAKEN_TERRITORY.warningCooldown) {
    mob.warnedAt = time;
    effects.push({ x: px, y: py, color: '#2d1429', count: 6, spread: 30, message: KRAKEN_TERRITORY.warningMessage });
  }
}

export const krakenSpec = {
  name: 'kraken',
  width: 220,
  height: 340,
  radius: 185,
  centerY: -120,
  damage: 5,
  healthDamage: 24,
  message: 'Crushed by the Kraken!',
  material: MATERIAL.bedrock,
  maxHealth: MOB_HEALTH.kraken,
  color: '#ea683b',
};

// Anchored to the lair, so the territory edge stays put while the Kraken moves.
export function krakenBarrierX(mob) {
  return (mob.homeX ?? mob.x) - KRAKEN_BARRIER_OFFSET;
}

function computeSubmergeProgress(y) {
  return clamp((y - KRAKEN_SURFACE_Y) / (KRAKEN_SUBMERGED_Y - KRAKEN_SURFACE_Y), 0, 1);
}

function triggerWaterlineSplash(mob, breaching, effects) {
  mob.splashTimer = 0.9;
  effects?.push({
    x: mob.x,
    y: WATER + 6,
    color: breaching ? '#e6f7ff' : '#8bdfd0',
    count: breaching ? 34 : 26,
    spread: breaching ? 150 : 120,
    shake: { intensity: breaching ? 7.5 : 5.5, duration: breaching ? 0.45 : 0.32, frequency: 32 },
  });
}

function nextStanceDuration(stance, time, engaged, enraged) {
  if (stance === 'surfaced') {
    if (engaged) return enraged ? 5 : 6.5;
    return 12 + Math.sin(time * 0.7) * 2;
  }
  if (engaged) return enraged ? 6 : 8;
  return 10 + Math.cos(time * 0.7) * 2;
}

// Advances the surface/breach/dive/submerged stance machine without blocking combat timers.
function stepKrakenStance(mob, playerInWater, py, dt, time, engaged) {
  if (mob.stance === undefined) {
    mob.stance = mob.y <= KRAKEN_WATERLINE_Y ? 'surfaced' : 'submerged';
  }
  mob.stanceTimer ??= nextStanceDuration(mob.stance === 'surfaced' ? 'surfaced' : 'submerged', time, engaged, mob.enraged);
  mob.splashTimer = Math.max(0, (mob.splashTimer ?? 0) - dt);

  const surfacePlayer = engaged && (!playerInWater || py <= WATER + 6 * TILE);
  const deepPlayer = engaged && playerInWater && py > WATER + 10 * TILE;

  if (surfacePlayer) {
    if (mob.stance === 'submerged' || mob.stance === 'diving') {
      mob.stance = 'breaching';
    } else if (mob.stance === 'surfaced') {
      mob.stanceTimer = Math.max(mob.stanceTimer, 4);
    }
    return { surfacePlayer, deepPlayer };
  }

  if (mob.stance === 'surfaced' || mob.stance === 'submerged') {
    mob.stanceTimer = Math.max(0, mob.stanceTimer - dt);
    if (mob.stanceTimer === 0) {
      mob.stance = mob.stance === 'surfaced' ? 'diving' : 'breaching';
    }
  }
  return { surfacePlayer, deepPlayer };
}

// Spring toward a target inside the lair box: horizontally bounded to homeX, vertically able to
// breach high above the ocean surface or dive deep underwater.
function stepKrakenRoam(mob, px, py, playerInWater, dt, time, engaged, effects) {
  const { forward, back, speed } = KRAKEN_ROAM;
  const minX = mob.homeX - forward * TILE;
  const maxX = mob.homeX + back * TILE;
  const minY = KRAKEN_MIN_Y;
  const maxY = KRAKEN_MAX_Y;
  mob.roamVx ??= 0;
  mob.roamVy ??= 0;
  mob.retreat = Math.max(0, (mob.retreat ?? 0) - dt);

  const { surfacePlayer, deepPlayer } = stepKrakenStance(mob, playerInWater, py, dt, time, engaged);
  const prevY = mob.y;
  const diveTargetY = engaged && deepPlayer
    ? clamp(py - 40, KRAKEN_SUBMERGED_Y - 3 * TILE, maxY)
    : KRAKEN_SUBMERGED_Y;

  if ((mob.actionTime ?? 0) > 0) {
    mob.roamVx *= Math.max(0, 1 - dt * 10);
    mob.roamVy *= Math.max(0, 1 - dt * 10);
  } else {
    let tx = mob.homeX + Math.sin(time * 0.37 + 1.3) * TILE * 0.8;
    if (engaged) {
      const press = mob.enraged ? 1 : 0.75;
      tx = px >= mob.x - 24
        ? Math.min(maxX, px + 3 * TILE)
        : minX + (1 - press) * forward * TILE + Math.sin(time * 0.9) * TILE * 0.5;
    }
    if ((mob.windup ?? 0) > 0) tx = Math.min(maxX, mob.x + TILE * 0.8);
    if (mob.retreat > 0) tx = maxX;

    let ty = KRAKEN_SUBMERGED_Y;
    let maxVy = speed * (mob.enraged ? 1.35 : 1) * 0.6;
    if (mob.stance === 'breaching') {
      ty = KRAKEN_MIN_Y;
      maxVy = mob.enraged ? 185 : 145;
    } else if (mob.stance === 'surfaced') {
      ty = clamp(KRAKEN_SURFACE_Y + Math.sin(time * 1.1) * 8 - (mob.enraged ? 6 : 0), minY, KRAKEN_SURFACE_Y + 12);
      maxVy = speed * 0.55;
    } else if (mob.stance === 'diving') {
      ty = diveTargetY;
      maxVy = mob.enraged ? 160 : 125;
    } else {
      ty = engaged && !surfacePlayer
        ? clamp(py - 40, KRAKEN_WATERLINE_Y + 2 * TILE, maxY)
        : clamp(KRAKEN_SUBMERGED_Y + Math.sin(time * 0.52) * TILE * 1.4, KRAKEN_WATERLINE_Y + 4 * TILE, maxY);
      maxVy = speed * (mob.enraged ? 1.35 : 1) * 0.6;
    }

    const pace = speed * (mob.enraged ? 1.35 : 1);
    mob.roamVx += ((tx - mob.x) * 5 - mob.roamVx * 3.6) * dt;
    mob.roamVy += ((ty - mob.y) * 4.5 - mob.roamVy * 3.6) * dt;
    mob.roamVx = clamp(mob.roamVx, -pace, pace);
    mob.roamVy = clamp(mob.roamVy, -maxVy, maxVy);
  }

  mob.x = clamp(mob.x + mob.roamVx * dt, minX, maxX);
  mob.y = clamp(mob.y + mob.roamVy * dt, minY, maxY);

  if (mob.stance === 'breaching' && mob.y <= KRAKEN_SURFACE_Y + 6) {
    mob.stance = 'surfaced';
    mob.stanceTimer = nextStanceDuration('surfaced', time, engaged, mob.enraged);
  } else if (mob.stance === 'diving' && mob.y >= diveTargetY - 10) {
    mob.stance = 'submerged';
    mob.stanceTimer = nextStanceDuration('submerged', time, engaged, mob.enraged);
  }

  const breachedLine = prevY > KRAKEN_WATERLINE_Y && mob.y <= KRAKEN_WATERLINE_Y;
  const plungedLine = prevY <= KRAKEN_WATERLINE_Y && mob.y > KRAKEN_WATERLINE_Y;
  if ((breachedLine || plungedLine) && mob.splashTimer <= 0.3) {
    triggerWaterlineSplash(mob, breachedLine, effects);
  }

  mob.submergeProgress = computeSubmergeProgress(mob.y);
}

function chestRestY(world, x, startY) {
  const leftTx = clamp(Math.floor((x - 10) / TILE), 0, COLS - 1);
  const rightTx = clamp(Math.floor((x + 10) / TILE), 0, COLS - 1);
  const startTy = Math.max(0, Math.floor((startY + 8) / TILE));
  for (let ty = startTy; ty <= ROWS - 2; ty++) {
    for (let tx = leftTx; tx <= rightTx; tx++) {
      if (solidAt(world, tx, ty)) return ty * TILE - 8;
    }
  }
  return (ROWS - 2) * TILE - 8;
}

export function stepKrakenDeath(world, mob, dt, effects) {
  mob.engaged = false;
  if (!((mob.deathTime ?? 0) > 0)) return;
  mob.deathTime = Math.max(0, mob.deathTime - dt);
  const progress = 1 - mob.deathTime / KRAKEN_DEATH_DURATION;
  if (progress >= 0.42 && !mob.deathImploded) {
    mob.deathImploded = true;
    effects?.push({
      x: mob.x,
      y: mob.y - 45,
      color: '#da9292',
      count: 34,
      spread: 140,
      shake: { intensity: 11, duration: 0.75, frequency: 46 },
    });
    if (world && !world.items.some((item) => item.id === KRAKEN_CHEST_ID)) {
      const dropX = clamp(mob.x - 24, TILE * 2, COLS * TILE - TILE * 2);
      const startY = Math.max(WATER, mob.y - 24);
      const restY = chestRestY(world, dropX, startY);
      world.items.push({
        id: KRAKEN_CHEST_ID,
        name: 'Kraken chest',
        kind: 'chest',
        loot: { ...KRAKEN_CHEST_LOOT },
        x: dropX,
        y: startY,
        dy: 0,
        restY,
        falling: startY < restY,
      });
      effects?.push({
        x: dropX,
        y: startY,
        color: '#8bdfd0',
        count: 14,
        spread: 60,
        message: 'The Kraken dropped a chest!',
      });
    }
  }
}

function spawnKrakenSquids(world, mob, px, py, effects) {
  const dir = px >= mob.x ? 1 : -1;
  const offsets = [-34, 0, 34];
  const baseY = clamp(py, WATER + 54, Math.max(WATER + 54, mob.y + 72));
  for (let i = 0; i < offsets.length; i++) {
    const sy = Math.max(WATER + 20, baseY + offsets[i]);
    const sx = mob.x + dir * (48 + (i === 1 ? 10 : 0));
    world.mobs.push({
      id: `kraken-squid-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`,
      kind: 'squid',
      krakenMinion: true,
      bossId: mob.id,
      x: sx,
      y: sy,
      homeX: sx + dir * 45,
      homeY: sy,
      span: 64,
      speed: 56,
      dx: dir * 95,
      dy: offsets[i] * 0.9,
      facing: dir,
      grounded: false,
      flee: 0,
      cooldown: 0,
      maxHealth: MOB_HEALTH.squid,
      health: MOB_HEALTH.squid,
      hurt: 0,
      respawn: 0,
      remainingLife: 28,
      attackTimer: (0.7 + i * 0.35) / 1.5,
      windup: 0,
      phase: i * 1.9,
    });
  }
  effects.push({
    x: mob.x - 44,
    y: mob.y,
    color: '#0d1017',
    count: 16,
    spread: 64,
    message: 'The Kraken unleashes three squids!',
  });
}

function unleashInkBurst(world, mob, player, px, py, effects) {
  const projectiles = world.projectiles ?? (world.projectiles = []);
  const ox = mob.x + KRAKEN_TENTACLE_ROOT.x;
  const oy = Math.max(WATER + 38, mob.y + KRAKEN_TENTACLE_ROOT.y);
  const boltCount = mob.enraged ? 10 : 8;
  const baseAngle = Math.atan2(py - oy, px - ox);
  const colors = ['#07080d', '#141821', '#261435'];
  for (let i = 0; i < boltCount; i++) {
    const angle = baseAngle + (i / boltCount) * Math.PI * 2;
    const speed = i % 2 === 0 ? 155 : 132;
    projectiles.push({
      kind: 'paint-bubble',
      x: ox + Math.cos(angle) * 28,
      y: oy + Math.sin(angle) * 28,
      dx: Math.cos(angle) * speed,
      dy: Math.sin(angle) * speed,
      radius: i % 2 === 0 ? 5 : 4,
      life: 2.8,
      phase: i * 0.9,
      color: colors[i % colors.length],
    });
  }
  const dist = Math.hypot(px - mob.x, py - (mob.y + krakenSpec.centerY));
  if (!player.flightOrigin && dist <= 220) {
    const away = px >= mob.x ? 1 : -1;
    player.hurt = Math.max(player.hurt ?? 0, 0.9);
    player.dx = away * 195;
    player.dy = -65;
    const loss = takeDamage(player, 18);
    if (playerWaterborne(world, player)) player.oxygen = Math.max(0, player.oxygen - 4);
    effects.push({
      x: px, y: py, color: '#261435', count: 16, spread: 72,
      message: `Blasted by the Kraken's Abyssal Ink Nova! −${loss} health`,
    });
  }
  effects.push({
    x: ox, y: oy, color: '#141821', count: 28, spread: 130,
    shake: { intensity: 6.5, duration: 0.4, frequency: 32 },
  });
}

function pointToSegmentDist(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(px - x1, py - y1);
  const t = clamp(((px - x1) * dx + (py - y1) * dy) / lenSq, 0, 1);
  return Math.hypot(px - (x1 + dx * t), py - (y1 + dy * t));
}

export function stepKraken(world, player, mob, dt, time, effects) {
  mob.homeX ??= mob.x;
  mob.homeY ??= mob.y;
  mob.dx = 0;
  mob.dy = 0;
  mob.facing = -1;
  mob.flee = 0;
  mob.cooldown = Math.max(0, (mob.cooldown ?? 0) - dt);
  mob.attackMode = mob.attackMode ?? 'idle';
  mob.attackTimer = mob.attackTimer ?? 1.8;
  mob.windup = mob.windup ?? 0;
  mob.actionTime = mob.actionTime ?? 0;
  mob.attackIndex = mob.attackIndex ?? 0;
  mob.tentacleReach = mob.tentacleReach ?? 0;
  mob.sonarTime = Math.max(0, (mob.sonarTime ?? 0) - dt);
  if (mob.freedPush) {
    // Shove the freed player up and away from the beak.
    mob.freedPush = false;
    player.dx = -130;
    player.dy = -150;
  }

  const px = player.x;
  const py = player.y + player.height / 2;
  const playerInWater = playerWaterborne(world, player);
  const boundary = krakenTerritoryX(mob);
  const crossed = px > boundary && (world.combatTargets || (mob.lastPlayerX ?? px) <= boundary);
  mob.lastPlayerX = px;
  if (mob.id === 'kraken-east' && !player.godMode && !player.flightOrigin && player.health > 0 &&
      (mob.devour || crossed)) {
    mob.territoryWarning = 1;
    if (!mob.devour) {
      mob.devour = { x: px, y: py, elapsed: 0, phase: 'lash', progress: 0 };
      mob.windup = 0;
      mob.actionTime = 0;
      mob.attackMode = 'idle';
      mob.tentacleReach = 0;
      mob.grabbing = false;
      effects.push({ x: px, y: py, color: '#bc6380', count: 18, spread: 72,
        message: 'The Kraken has seized you!', shake: { intensity: 5, duration: .3, frequency: 28 } });
    }
    stepDevour(mob, player, dt, effects);
    return;
  }
  mob.devour = null;
  if (mob.id === 'kraken-east') stepTerritoryWarning(mob, player, px, py, time, effects);

  const enraged = mob.health <= mob.maxHealth * KRAKEN_ENRAGE_AT;
  if (enraged && !mob.enraged) {
    mob.enraged = true;
    mob.sonarTime = 1.2;
    if (mob.stance === 'submerged' || mob.stance === 'diving' || mob.stance === undefined) {
      mob.stance = 'breaching';
    }
    if (mob.y <= KRAKEN_WATERLINE_Y + 8 * TILE || mob.stance === 'breaching') {
      mob.splashTimer = Math.max(mob.splashTimer ?? 0, 0.9);
    }
    effects.push({ x: mob.x, y: mob.y - 60, color: '#e0516a', count: 26, spread: 120,
      message: 'The Kraken is enraged!', shake: { intensity: 6, duration: .5, frequency: 30 } });
  }
  const tempo = mob.enraged ? ENRAGED_TEMPO : 1;

  // Arms are attached to the body, so the Kraken engages intruders in a 360° radius (no blind spot behind it).
  const inRange = !player.flightOrigin && Math.abs(mob.x - px) <= KRAKEN_ENGAGE_RANGE &&
    Math.abs(py - mob.y) <= KRAKEN_VERTICAL_REACH;
  mob.engaged = inRange;
  stepKrakenRoam(mob, px, py, playerInWater, dt, time, inRange, effects);
  // Every attack tentacle grows out of the Kraken's head, wherever it has drifted to.
  const originX = mob.x + KRAKEN_TENTACLE_ROOT.x;
  const originY = mob.y + KRAKEN_TENTACLE_ROOT.y;
  if (mob.tentacleTarget) {
    mob.tentacleTarget.ox = originX;
    mob.tentacleTarget.oy = originY;
  }

  if (mob.windup > 0) {
    mob.windup = Math.max(0, mob.windup - dt);
    mob.tentacleReach = -0.22;
    // The aim was locked when the windup began: leaving the marked line dodges the strike.
    const aim = mob.aim ?? { x: px, y: py };
    mob.tentacleTarget = { x: aim.x, y: aim.y, ox: originX, oy: originY };
    if (mob.windup === 0) {
      if (mob.attackMode === 'summon') {
        spawnKrakenSquids(world, mob, px, py, effects);
        mob.attackMode = 'idle';
        mob.tentacleReach = 0;
        mob.attackTimer = 2.4 * tempo;
      } else if (mob.attackMode === 'ink-burst') {
        unleashInkBurst(world, mob, player, px, py, effects);
        mob.attackMode = 'idle';
        mob.tentacleReach = 0;
        mob.attackTimer = 1.9 * tempo;
      } else if (mob.attackMode === 'tackle') {
        mob.actionTime = 0.6;
        mob.attackHit = false;
        const dx = aim.x - originX;
        const dy = aim.y - originY;
        const len = Math.hypot(dx, dy) || 1;
        const reachLen = Math.min(280, Math.max(135, len + 26));
        mob.tentacleTarget = {
          x: originX + (dx / len) * reachLen,
          y: originY + (dy / len) * reachLen,
          ox: originX,
          oy: originY,
        };
      } else if (mob.attackMode === 'grab') {
        mob.actionTime = 1.65;
        mob.attackHit = false;
        mob.grabbing = false;
        const dx = aim.x - originX;
        const dy = aim.y - originY;
        const len = Math.hypot(dx, dy) || 1;
        const reachLen = Math.min(480, Math.max(130, len + 28));
        mob.tentacleTarget = {
          x: originX + (dx / len) * reachLen,
          y: originY + (dy / len) * reachLen,
          ox: originX,
          oy: originY,
        };
      }
      mob.aim = null;
    }
    return;
  }

  if (mob.actionTime > 0) {
    mob.actionTime = Math.max(0, mob.actionTime - dt);
    const target = mob.tentacleTarget ?? { x: px, y: py, ox: originX, oy: originY };

    if (mob.attackMode === 'tackle') {
      const progress = 1 - mob.actionTime / 0.6;
      mob.tacklePhase = progress;
      mob.tentacleReach = progress < 0.45 ? progress / 0.45 : Math.max(0, (1 - progress) / 0.55);
      const ox = originX;
      const oy = originY;
      const tipX = ox + (target.x - ox) * mob.tentacleReach;
      const tipY = oy + (target.y - oy) * mob.tentacleReach;

      if (
        !mob.attackHit &&
        !player.flightOrigin &&
        mob.tentacleReach > 0.35 &&
        pointToSegmentDist(px, py, ox, oy, tipX, tipY) <= 28
      ) {
        mob.attackHit = true;
        player.hurt = 1.1;
        player.dx = (px >= mob.x ? 1 : -1) * 185;
        player.dy = -48;
        const loss = takeDamage(player, 24);
        if (playerInWater) player.oxygen = Math.max(0, player.oxygen - 4);
        effects.push({
          x: px,
          y: py,
          color: '#a9557a',
          count: 14,
          spread: 68,
          message: "Struck by the Kraken's tentacle tackle! −" + loss + ' health',
        });
      }
    } else if (mob.attackMode === 'grab') {
      if (!mob.grabbing) {
        const extend = Math.min(1, (1.65 - mob.actionTime) / 0.35);
        mob.tentacleReach = extend;
        const ox = originX;
        const oy = originY;
        const tipX = ox + (target.x - ox) * extend;
        const tipY = oy + (target.y - oy) * extend;

        if (
          !player.flightOrigin &&
          playerInWater &&
          (Math.hypot(px - tipX, py - tipY) <= 32 ||
            pointToSegmentDist(px, py, ox, oy, tipX, tipY) <= 24)
        ) {
          mob.grabbing = true;
          mob.actionTime = Math.min(mob.actionTime, 1.25);
          if (!mob.attackHit) {
            mob.attackHit = true;
            player.hurt = 0.8;
            const loss = takeDamage(player, 12);
            effects.push({
              x: px,
              y: py,
              color: '#833c66',
              count: 10,
              spread: 48,
              message: 'Grabbed by the Kraken! −' + loss + ' health. Strike the tentacle or swim up to break free!',
            });
          }
        } else if (mob.actionTime < 1.15) {
          mob.tentacleReach = Math.max(0, mob.actionTime / 1.15);
        }
      }

      if (mob.grabbing) {
        if (player.flightOrigin || !playerInWater) {
          mob.grabbing = false;
          mob.segments = null;
          mob.actionTime = 0;
        } else {
          const seabedY = (groundAt(Math.floor(px / 16)) - 1) * 16 - player.height;
          if (player.y < seabedY) {
            player.dy = 155;
            player.dx = clamp((mob.x + (px >= mob.x ? 95 : -95) - px) * 1.8, -55, 65);
          } else {
            player.dy = Math.max(player.dy, 40);
          }
          player.oxygen = Math.max(0, player.oxygen - 2.5 * dt);
          mob.tentacleReach = 1;
          mob.tentacleTarget = { x: px, y: py, ox: originX, oy: originY };
          // The gripping arm becomes part of the Kraken's hitbox, so any strike on it lands.
          mob.segments = [
            { x: mob.x, y: mob.y + krakenSpec.centerY, radius: krakenSpec.radius },
            { x: (originX + px) / 2, y: (originY + py) / 2, radius: 16 },
            { x: px, y: py, radius: 20 },
          ];
        }
      }
    }

    if (mob.actionTime === 0) {
      mob.attackMode = 'idle';
      mob.grabbing = false;
      mob.segments = null;
      mob.tentacleReach = 0;
      mob.tacklePhase = 0;
      mob.attackTimer = 2.2 * tempo;
      mob.retreat = 0.9;
    }
    return;
  }

  mob.tentacleReach = 0;
  mob.grabbing = false;
  mob.segments = null;
  if (!inRange) return;

  mob.attackTimer = Math.max(0, mob.attackTimer - dt);
  if (mob.attackTimer <= 0) {
    const activeSquids = world.mobs.filter((m) => m.krakenMinion && m.health > 0).length;
    const behindOrFlanking = px >= mob.x - 16;
    const horizDist = Math.abs(mob.x - 24 - px);
    let mode;
    if (behindOrFlanking) {
      // Punish camping behind or on top of the Kraken with a 360° Abyssal Ink Nova or rear tackle.
      mode = mob.attackIndex % 2 === 0 ? 'ink-burst' : 'tackle';
      mob.attackIndex++;
    } else if (horizDist > KRAKEN_TACKLE_RANGE && playerInWater) {
      mode = 'grab';
    } else {
      const depth = Math.max(0, Math.floor((player.y + 5 - WATER) / TILE));
      const cycle = mob.enraged
        ? ['tackle', 'ink-burst', 'summon', 'grab']
        : depth <= 4 && playerInWater
          ? ['grab', 'tackle', 'grab', 'summon', 'grab']
          : ['tackle', 'summon', 'grab', 'ink-burst'];
      mode = cycle[mob.attackIndex % cycle.length];
      mob.attackIndex++;
      if (mode === 'summon' && (activeSquids >= 3 || !playerInWater)) {
        mode = playerInWater ? 'grab' : 'tackle';
      }
      if (mode === 'grab' && !playerInWater) {
        mode = 'tackle';
      }
    }
    mob.attackMode = mode;
    mob.aim = { x: px, y: py };
    mob.windup = (mode === 'summon' ? 0.6 : mode === 'ink-burst' ? 0.48 : mode === 'grab' ? KRAKEN_GRAB_WINDUP : 0.52) * tempo;
    mob.windupTotal = mob.windup;
    if (mode === 'summon' || mode === 'ink-burst') mob.sonarTime = 1.2;
  }
}
