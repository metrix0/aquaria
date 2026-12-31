import { KRAKEN_TENTACLE_ROOT, KRAKEN_RELEASE_TIME, KRAKEN_STRIKES, NOVA_RADIUS, SURGE_DURATION, SURGE_IMPACT, inkVolley, strikeArms } from './kraken-pose.js';
import { breakKrakenDeck, krakenDeckAt, KRAKEN_RAFTS } from '../kraken-rafts.js';
import { KRAKEN_CHEST_ID, MATERIAL } from '../../content.js';
import { KRAKEN_CHEST_LOOT } from '../../loot.js';
import { solidAt } from '../../world.js';
import { COLS, MOB_HEALTH, ROWS, TILE, WATER, clamp, groundAt } from '../../world/generation.js';
import { playerWaterborne, takeDamage } from '../player.js';

export const KRAKEN_BARRIER_OFFSET = 38;
export const KRAKEN_MOUTH = Object.freeze({ x: -8, y: -96 });
export const KRAKEN_DEATH_DURATION = 1.9;
export const GEYSER_OFFSETS = [-192, -96, 0, 96, 192];
export const GEYSER_RADIUS = 18;
export const GEYSER_TIME = .62;
const KRAKEN_TACKLE_RANGE = 190;
const KRAKEN_DIVE_AT = .30;
const GRIP_TIME = 1.45;

function finalPhase(mob) {
  return mob.health <= mob.maxHealth * KRAKEN_DIVE_AT;
}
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
  pullDamage: 24,
  warningMessage: "You feel like you shouldn't go this way...",
});
// Keep the existing capture state on the wire, ending the pull with a normal hit.
export const KRAKEN_DEVOUR = Object.freeze({ lash: .84, wrap: .28, pull: 1.28 });
export const KRAKEN_DEVOUR_DURATION = KRAKEN_DEVOUR.lash + KRAKEN_DEVOUR.wrap + KRAKEN_DEVOUR.pull;
// How far (in blocks) the Kraken may drift from its lair: forward toward intruders, back, and up/down.
export const KRAKEN_ROAM = Object.freeze({ forward: 5, back: 3, vertical: 4, speed: 94 });
// Central aiming reference, vertical reach and time to dodge the grab.
export { KRAKEN_TENTACLE_ROOT };
export const KRAKEN_VERTICAL_REACH = 560;
export const KRAKEN_GRAB_WINDUP = KRAKEN_STRIKES.grab.windup;

// Any hit on the Kraken or its gripping arm makes it let go and recoil.
export function releaseKrakenGrab(mob, effects) {
  if (!mob.grabbing) return false;
  const tip = mob.tentacleTarget;
  Object.assign(mob, {
    grabbing: false, actionTime: 0, attackMode: 'idle', tentacleReach: 0, armRecovering: false,
    segments: null, gripOffset: null, armRelease: KRAKEN_RELEASE_TIME, retreat: 1.2, freedPush: true, attackTimer: Math.max(mob.attackTimer ?? 0, 2.6),
  });
  effects?.push({ x: tip?.x ?? mob.x, y: tip?.y ?? mob.y, color: '#f8dca5', count: 16, spread: 70,
    message: 'You broke free from the Kraken!', shake: { intensity: 3, duration: .2, frequency: 30 } });
  return true;
}

// Below this share of health the Kraken attacks faster.
export const KRAKEN_ENRAGE_AT = 0.5;
const ENRAGED_TEMPO = .79;

export function krakenTerritoryX(mob) {
  return krakenBarrierX(mob) + KRAKEN_TERRITORY.radius * TILE;
}

export function krakenDevourPhase(grab) {
  const { lash, wrap, pull } = KRAKEN_DEVOUR;
  const t = grab?.elapsed ?? 0;
  if (t < lash) return { phase: 'lash', progress: t / lash };
  if (t < lash + wrap) return { phase: 'wrap', progress: (t - lash) / wrap };
  return { phase: 'pull', progress: clamp((t - lash - wrap) / pull, 0, 1) };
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
  const before = grab.phase;
  grab.elapsed += dt;
  const { phase, progress } = krakenDevourPhase(grab);
  grab.phase = phase;
  grab.progress = progress;
  // Follow the swimmer until contact. Only the wrap and tow control their position.
  if (before === 'lash') {
    grab.x = player.x;
    grab.y = player.y + player.height / 2;
  }
  const pos = phase === 'pull' ? devourPosition(mob, grab, progress) : { x: grab.x, y: grab.y };
  mob.tentacleTarget = { ...pos, ox: mob.x + KRAKEN_TENTACLE_ROOT.x, oy: mob.y + KRAKEN_TENTACLE_ROOT.y };
  if (phase === 'lash') return;
  player.hook = null;
  player.climb = null;
  player.x = pos.x;
  player.y = pos.y - player.height / 2;
  player.dx = player.dy = 0;
  if (before === 'lash') {
    effects.push({ x: pos.x, y: pos.y, color: '#a18bfa', count: 12, spread: 50,
      shake: { intensity: 3, duration: .22, frequency: 24 } });
  }
  if (grab.elapsed >= KRAKEN_DEVOUR_DURATION) {
    const loss = takeDamage(player, KRAKEN_TERRITORY.pullDamage);
    player.hurt = Math.max(player.hurt ?? 0, 1);
    player.dx = -155;
    player.dy = -115;
    mob.devour = null;
    mob.armRelease = KRAKEN_RELEASE_TIME;
    mob.attackTimer = 2.6;
    mob.lastPlayerX = pos.x;
    mob.territoryWarning = 0;
    effects.push({ x: pos.x, y: pos.y, color: '#8bdfd0', count: 24, spread: 95,
      message: 'Pulled back by the Kraken! −' + loss + ' health', shake: { intensity: 5, duration: .32, frequency: 26 } });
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
  color: '#6942b5',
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

function beginSurge(world, mob) {
  Object.assign(mob, {
    surgeTime: SURGE_DURATION, surgeStartY: mob.y, stance: 'diving',
    grabbing: false, gripOffset: null, attackMode: 'idle', attackTimer: .5, attackIndex: 1,
    actionTime: 0, windup: 0, aim: null, breakTarget: null, tentacleTarget: null,
    tentacleReach: 0, armRelease: 0, armRecovering: false, sonarTime: 0,
    splashTimer: 0, roamVx: 0, roamVy: 0, retreat: 0,
  });
  // Give the player a clean beat to move to new footing.
  for (const squid of world.mobs) {
    if (squid.krakenMinion && squid.bossId === mob.id) {
      squid.flee = 1;
      squid.remainingLife = .8;
    }
  }
  for (let i = (world.projectiles?.length ?? 0) - 1; i >= 0; i--) {
    if (world.projectiles[i].krakenId === mob.id) world.projectiles.splice(i, 1);
  }
}

function stepSurge(world, mob, player, dt, effects) {
  const before = SURGE_DURATION - mob.surgeTime;
  mob.surgeTime = Math.max(0, mob.surgeTime - dt);
  const age = SURGE_DURATION - mob.surgeTime;
  const low = Math.max(mob.surgeStartY, WATER + 310);
  const high = KRAKEN_SURFACE_Y - 56;
  if (age < .94) {
    mob.y = mob.surgeStartY + (low - mob.surgeStartY) * easeInOutCubic(age / .94);
  } else if (age < 1.7) {
    if (age < SURGE_IMPACT) mob.stance = 'breaching';
    mob.y = low + (high - low) * easeInOutCubic((age - .94) / .76);
  } else {
    mob.y = high + (KRAKEN_SURFACE_Y - high) * easeInOutCubic((age - 1.7) / (SURGE_DURATION - 1.7));
  }
  mob.submergeProgress = computeSubmergeProgress(mob.y);
  mob.splashTimer = Math.max(0, mob.splashTimer - dt);
  if (before < SURGE_IMPACT && age >= SURGE_IMPACT) {
    mob.stance = 'surfaced';
    mob.stanceTimer = 5;
    triggerWaterlineSplash(mob, true, effects);
    // The shock wave tears out the inner decks, sparing occupied ones.
    for (const raft of KRAKEN_RAFTS) {
      if (Math.abs(raft.x - mob.homeX) > 110) continue;
      const occupied = (world.combatTargets ?? [player]).some(p => Math.abs(p.x - raft.x) < raft.width / 2 + 12);
      if (!occupied) breakKrakenDeck(mob, raft, effects);
    }
  }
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

  // In the last phase even a swimmer at the surface cannot bait a breach.
  if (finalPhase(mob)) {
    if (mob.stance !== 'submerged' || mob.y < KRAKEN_SUBMERGED_Y - 10) mob.stance = 'diving';
    return;
  }

  const surfacePlayer = engaged && (!playerInWater || py <= WATER + 6 * TILE);

  if (surfacePlayer) {
    if (mob.stance === 'submerged' || mob.stance === 'diving') {
      mob.stance = 'breaching';
    } else if (mob.stance === 'surfaced') {
      mob.stanceTimer = Math.max(mob.stanceTimer, 4);
    }
    return;
  }

  if (mob.stance === 'surfaced' || mob.stance === 'submerged') {
    mob.stanceTimer = Math.max(0, mob.stanceTimer - dt);
    if (mob.stanceTimer === 0) {
      mob.stance = mob.stance === 'surfaced' ? 'diving' : 'breaching';
    }
  }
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

  stepKrakenStance(mob, playerInWater, py, dt, time, engaged);
  const prevY = mob.y;
  // Aim for the same depth through the dive and patrol so we don't immediately double back.
  // During a tow the player follows our depth. Chasing that same player
  // would drive the Kraken toward the seabed instead of its patrol depth.
  const finalDive = finalPhase(mob);
  const diveTargetY = finalDive
    ? clamp(engaged && !mob.devour ? py - krakenSpec.centerY : KRAKEN_SUBMERGED_Y, KRAKEN_SUBMERGED_Y, maxY)
    : engaged
      ? clamp(py - krakenSpec.centerY, KRAKEN_SUBMERGED_Y - 3 * TILE, maxY)
      : KRAKEN_SUBMERGED_Y + Math.sin(time * 0.52) * TILE * 1.4;

  if (mob.attackMode === 'ink-burst' && mob.windup > 0) {
    // The marked circle must stay put while the swimmer escapes it.
    mob.roamVx = 0;
    mob.roamVy = 0;
  } else if ((mob.actionTime ?? 0) > 0 && !(finalDive && mob.stance === 'diving')) {
    const coast = Math.exp(-5 * dt);
    const strike = KRAKEN_STRIKES[mob.attackMode];
    const travel = (mob.actionTime - strike.hold - strike.recover) / strike.drive;
    const push = !mob.grabbing && travel > 0 ? Math.sin(Math.PI * travel) * (mob.strikeSide || -1) * 48 : 0;
    mob.roamVx = mob.roamVx * coast + push * (1 - coast);
    mob.roamVy *= coast;
  } else {
    let tx = mob.homeX + Math.sin(time * 0.37 + 1.3) * TILE * 0.8;
    if (engaged) {
      const press = mob.enraged ? 1 : 0.75;
      // A fixed stand-off from the player avoids flipping targets as the head passes them.
      const front = Math.max(minX, mob.homeX - press * forward * TILE + Math.sin(time * 0.9) * TILE * 0.5);
      tx = clamp(px + 3 * TILE, front, maxX);
    }
    if (mob.windup > 0) {
      const brace = mob.windup / (mob.windupTotal || mob.windup);
      tx = clamp(mob.x - (mob.strikeSide || -1) * TILE * brace, minX, maxX);
    }
    if (mob.retreat > 0) tx = maxX;

    let ty = diveTargetY;
    let maxVy = speed * (mob.enraged ? 1.35 : 1) * 0.6;
    if (mob.stance === 'breaching') {
      ty = KRAKEN_SURFACE_Y;
      maxVy = mob.enraged ? 185 : 145;
    } else if (mob.stance === 'surfaced') {
      ty = clamp(KRAKEN_SURFACE_Y + Math.sin(time * 1.1) * 8 - (mob.enraged ? 6 : 0), minY, KRAKEN_SURFACE_Y + 12);
      maxVy = speed * 0.55;
    } else if (mob.stance === 'diving') {
      maxVy = mob.enraged ? 160 : 125;
    }

    const pace = speed * (mob.enraged ? 1.35 : 1);
    // Ease into the speed limit and brake before reaching the destination.
    const response = 1 - Math.exp(-6 * dt);
    mob.roamVx += (clamp((tx - mob.x) * 1.6, -pace, pace) - mob.roamVx) * response;
    mob.roamVy += (clamp((ty - mob.y) * 1.8, -maxVy, maxVy) - mob.roamVy) * response;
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
      color: '#bd9dff',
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
      remainingLife: 11,
      attackTimer: .65 + i * .63,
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
  });
}

function eruptGeysers(world, mob, player, effects) {
  const x = mob.aim.x;
  mob.geysers = { x, time: mob.poseTime };
  for (const offset of GEYSER_OFFSETS) {
    effects.push({ x: x + offset, y: WATER, color: '#bafcff', count: 10, spread: 88 });
  }
  for (const p of world.combatTargets ?? [player]) {
    if (p.hurt || p.godMode || p.flightOrigin || p.downed) continue;
    const y = p.y + p.height / 2 - WATER;
    if (y < -95 || y > 68 || !GEYSER_OFFSETS.some(dx => Math.abs(p.x - x - dx) <= GEYSER_RADIUS)) continue;
    p.dy = -175;
    p.hurt = .9;
    takeDamage(p, 15);
  }
}

function unleashInkBurst(world, mob, player, effects) {
  const projectiles = world.projectiles ?? (world.projectiles = []);
  const { x: ox, y: oy, count, angle: baseAngle, interval } = inkVolley(mob);
  const colors = ['#07080d', '#141821', '#261435'];
  for (let i = 0; i < count; i++) {
    const angle = baseAngle + i * interval;
    const speed = i % 2 === 0 ? 190 : 162;
    projectiles.push({
      kind: 'paint-bubble',
      krakenId: mob.id,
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
  for (const p of world.combatTargets ?? [player]) {
    if (p.flightOrigin || p.godMode || p.hurt || p.downed || !(p.health > 0)) continue;
    const cy = p.y + p.height / 2;
    if (Math.hypot(p.x - mob.x, cy - (mob.y + KRAKEN_TENTACLE_ROOT.y)) > NOVA_RADIUS) continue;
    p.hurt = .9;
    p.dx = (p.x >= mob.x ? 1 : -1) * 195;
    p.dy = -65;
    const loss = takeDamage(p, 18);
    if (playerWaterborne(world, p)) p.oxygen = Math.max(0, p.oxygen - 4);
    effects.push({
      x: p.x, y: cy, color: '#261435', count: 16, spread: 72,
      message: p.remoteCombat ? null : `Hit by the Kraken! −${loss} health`,
    });
  }
  effects.push({
    x: ox, y: oy, color: '#141821', count: 28, spread: 130,
    shake: { intensity: 6.5, duration: 0.4, frequency: 32 },
  });
}

function strikeContact(mob, px, py) {
  for (const { points } of strikeArms(mob)) {
    // Only the tip can close around a swimmer. A tackle hits along both arms.
    const contacts = mob.attackMode === 'grab' ? [points.at(-1)] : points;
    const point = contacts.find(p => Math.hypot(mob.x + p.x - px, mob.y + p.y - py) <= p.radius + 14);
    if (point) return point;
  }
}

function launchStrike(mob, aim, ox, oy) {
  const spec = KRAKEN_STRIKES[mob.attackMode];
  const dx = aim.x - ox, dy = aim.y - oy;
  const length = Math.hypot(dx, dy) || 1;
  const reach = Math.min(spec.range, length + (mob.attackMode === 'tackle' ? 18 : 0));
  mob.tentacleTarget = { x: ox + dx * reach / length, y: oy + dy * reach / length, ox, oy };
  mob.actionTime = spec.drive + spec.hold + spec.recover;
  mob.tentacleReach = 0;
  mob.attackHit = false;
  mob.strikeImpact = false;
  mob.armRecovering = false;
  mob.grabbing = false;
}

function smashDeck(world, mob, player, effects) {
  const deck = KRAKEN_RAFTS[mob.breakTarget];
  breakKrakenDeck(mob, deck, effects);
  for (const p of world.combatTargets ?? [player]) {
    if (p.hurt || p.godMode || p.flightOrigin || p.downed) continue;
    if (Math.abs(p.x - deck.x) > deck.width / 2 + 5 || Math.abs(p.y + p.height / 2 - deck.top) > 28) continue;
    p.hurt = 1.1;
    p.dx = (p.x >= mob.x ? 1 : -1) * 185;
    p.dy = -48;
    const loss = takeDamage(p, 24);
    mob.attackHit = true;
    effects.push({ x: p.x, y: deck.top, color: '#a18bfa', count: 12, spread: 56,
      message: 'Hit by the Kraken! −' + loss + ' health' });
  }
}

function stepStrike(world, mob, player, px, py, inWater, dt, effects) {
  const smash = mob.attackMode === 'smash';
  const tackle = mob.attackMode === 'tackle' || smash;
  const { drive, hold, recover, liveAt } = KRAKEN_STRIKES[mob.attackMode];
  const target = mob.tentacleTarget;
  mob.actionTime = Math.max(0, mob.actionTime - dt);
  if (!mob.grabbing) {
    const elapsed = drive + hold + recover - mob.actionTime;
    mob.armRecovering = mob.actionTime < recover;
    const t = clamp(mob.armRecovering ? mob.actionTime / recover : elapsed / drive, 0, 1);
    const ease = t * t * (3 - 2 * t);
    mob.tentacleReach = mob.armRecovering ? ease : .4 * t + .6 * ease;
    const live = !smash && !mob.armRecovering && !player.flightOrigin && !player.godMode && !player.downed &&
      !mob.attackHit && t >= liveAt;
    const hit = live && !player.hurt && (tackle || inWater) && strikeContact(mob, px, py);
    if (!mob.strikeImpact && (hit || elapsed >= drive)) {
      const x = hit ? px : target.x, y = hit ? py : target.y;
      mob.strikeImpact = true;
      if (smash) smashDeck(world, mob, player, effects);
      if (Math.abs(y - WATER) < 62) mob.surfaceHit = { x, time: mob.poseTime };
      effects.push({ x, y, color: '#d9faff', count: tackle ? 26 : 16, spread: tackle ? 100 : 66,
        shake: { intensity: tackle ? 5 : 2.5, duration: tackle ? .33 : .2, frequency: 22 } });
    }
    if (hit) {
      mob.attackHit = true;
      player.hurt = tackle ? 1.1 : .8;
      const loss = takeDamage(player, tackle ? 24 : 12);
      if (tackle) {
        player.dx = (px >= mob.x ? 1 : -1) * 185;
        player.dy = -48;
        if (inWater) player.oxygen = Math.max(0, player.oxygen - 4);
      } else {
        mob.grabbing = true;
        mob.actionTime = GRIP_TIME;
        mob.gripOffset = { x: mob.x + hit.x - px, y: mob.y + hit.y - py };
      }
      effects.push({ x: px, y: py, color: '#a18bfa', count: 12, spread: 56,
        message: tackle ? 'Hit by the Kraken! −' + loss + ' health' : null });
    }
  }
  if (mob.grabbing) {
    if (player.flightOrigin || !inWater || player.downed) {
      mob.actionTime = 0;
    } else {
      const seabedY = (groundAt(Math.floor(px / TILE)) - 1) * TILE - player.height;
      const tension = Math.min(1, (GRIP_TIME - mob.actionTime) / .32);
      if (player.y < seabedY) {
        player.dy += (155 - player.dy) * tension;
        player.dx = clamp((mob.x + (mob.strikeSide || -1) * 95 - px) * 1.8, -55, 65) * tension;
      } else {
        player.dy = Math.max(player.dy, 40);
      }
      player.oxygen = Math.max(0, player.oxygen - 2.5 * dt);
      mob.tentacleReach = 1;
      const slack = Math.max(0, 1 - tension * 2);
      target.x = px + (mob.gripOffset?.x ?? 0) * slack;
      target.y = py + (mob.gripOffset?.y ?? 0) * slack;
    }
  }
  if (mob.actionTime === 0) {
    if (mob.grabbing) mob.armRelease = KRAKEN_RELEASE_TIME;
    mob.attackMode = 'idle';
    mob.grabbing = false;
    mob.armRecovering = false;
    mob.segments = null;
    mob.tentacleReach = 0;
    mob.gripOffset = null;
    mob.breakTarget = null;
    mob.attackTimer = mob.enraged ? .58 : 1.05;
    mob.retreat = .9;
  }
}

export function stepKraken(world, player, mob, dt, time, effects) {
  mob.poseTime = time;
  if (mob.geysers && time - mob.geysers.time >= GEYSER_TIME) mob.geysers = null;
  if (mob.surfaceHit && time - mob.surfaceHit.time > .6) mob.surfaceHit = null;
  mob.armRelease = Math.max(0, (mob.armRelease || 0) - dt);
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
  const enraged = mob.health <= mob.maxHealth * KRAKEN_ENRAGE_AT;
  if (enraged && !mob.enraged) {
    mob.enraged = true;
    if (mob.engaged || mob.hurt > 0) {
      beginSurge(world, mob);
      effects.push({ x: mob.x, y: mob.y - 112, color: '#ffdc86', count: 18, spread: 86,
        message: 'The Kraken is enraged!', bossCueFor: mob.kind });
    }
  }
  const tempo = mob.enraged ? ENRAGED_TEMPO : 1;

  // Arms are attached to the body, so the Kraken engages intruders in a 360° radius (no blind spot behind it).
  const inRange = !player.flightOrigin && Math.abs(mob.x - px) <= KRAKEN_ENGAGE_RANGE &&
    Math.abs(py - mob.y) <= KRAKEN_VERTICAL_REACH;
  mob.engaged = inRange;
  const boundary = krakenTerritoryX(mob);
  if (mob.devour && mob.devour.peer !== player.netPeerId) mob.devour = null;
  const crossed = px > boundary && (world.combatTargets || (mob.lastPlayerX ?? px) <= boundary);
  mob.lastPlayerX = px;
  if (mob.id === 'kraken-east' && !player.godMode && !player.flightOrigin && !player.downed && player.health > 0 &&
      (mob.devour || crossed)) {
    mob.territoryWarning = 1;
    if (!mob.devour) {
      mob.devour = { x: px, y: py, elapsed: 0, phase: 'lash', progress: 0, peer: player.netPeerId };
      mob.strikeSide = 1;
      mob.armRelease = 0;
      mob.aim = null;
      mob.breakTarget = null;
      mob.windup = 0;
      mob.actionTime = 0;
      mob.attackMode = 'idle';
      mob.tentacleReach = 0;
      mob.grabbing = false;
      effects.push({ x: mob.x, y: mob.y - 96, color: '#8bdfd0', count: 14, spread: 72 });
    }
    if (finalPhase(mob)) stepKrakenRoam(mob, px, py, playerInWater, dt, time, inRange, effects);
    stepDevour(mob, player, dt, effects);
    return;
  }
  mob.devour = null;
  if (mob.id === 'kraken-east') stepTerritoryWarning(mob, player, px, py, time, effects);

  if (mob.surgeTime > 0) {
    stepSurge(world, mob, player, dt, effects);
    return;
  }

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
    mob.tentacleReach = 0;
    // The strike stays locked to the original position so the player can dodge.
    const aim = mob.aim ?? { x: px, y: py };
    mob.tentacleTarget = { x: aim.x, y: aim.y, ox: originX, oy: originY };
    if (mob.windup === 0) {
      if (mob.attackMode === 'geysers') {
        eruptGeysers(world, mob, player, effects);
        mob.attackMode = 'idle';
        mob.attackTimer = .8;
      } else if (mob.attackMode === 'summon') {
        spawnKrakenSquids(world, mob, px, py, effects);
        mob.attackMode = 'idle';
        mob.tentacleReach = 0;
        mob.attackTimer = 1.9 * tempo;
      } else if (mob.attackMode === 'ink-burst') {
        unleashInkBurst(world, mob, player, effects);
        mob.attackMode = 'idle';
        mob.tentacleReach = 0;
        mob.attackTimer = 1.5 * tempo;
      } else if (KRAKEN_STRIKES[mob.attackMode]) {
        launchStrike(mob, aim, originX, originY);
      }
      mob.aim = null;
    }
    return;
  }

  if (mob.actionTime > 0) {
    stepStrike(world, mob, player, px, py, playerInWater, dt, effects);
    return;
  }

  mob.tentacleReach = 0;
  mob.grabbing = false;
  mob.segments = null;
  if (!inRange || (mob.stance === 'diving' && finalPhase(mob))) return;

  mob.attackTimer = Math.max(0, mob.attackTimer - dt);
  if (mob.attackTimer <= 0) {
    const activeSquids = world.mobs.filter((m) => m.krakenMinion && m.health > 0).length;
    const behindOrFlanking = px >= mob.x - 16;
    const horizDist = Math.abs(mob.x - 24 - px);
    let mode;
    const deck = mob.id === 'kraken-east' && !playerInWater && Math.abs(py - WATER) < 78
      ? krakenDeckAt(world, px, player.width) : null;
    if (mob.enraged && Math.abs(py - WATER) <= 64 && mob.attackIndex % 2 === 1) {
      mode = 'geysers';
      mob.attackIndex++;
    } else if (deck && !activeSquids && mob.attackIndex % 3 === 2) {
      mode = 'summon';
      mob.attackIndex++;
    } else if (deck) {
      mode = 'smash';
      mob.breakTarget = deck.index;
      mob.attackIndex++;
    } else if (behindOrFlanking) {
      // Punish camping behind or on top of the Kraken with a 360° Abyssal Ink Nova or rear tackle.
      mode = mob.attackIndex % 2 === 0 ? 'ink-burst' : 'tackle';
      mob.attackIndex++;
    } else if (horizDist > KRAKEN_TACKLE_RANGE && playerInWater) {
      const longRange = mob.enraged ? ['grab', 'ink-burst', 'grab', 'summon'] : ['grab', 'grab', 'summon'];
      mode = longRange[mob.attackIndex++ % longRange.length];
      if (mode === 'summon' && activeSquids) mode = 'ink-burst';
    } else {
      const depth = Math.max(0, Math.floor((player.y + 5 - WATER) / TILE));
      const cycle = mob.enraged
        ? ['tackle', 'ink-burst', 'summon', 'grab']
        : depth <= 4 && playerInWater
          ? ['grab', 'tackle', 'grab', 'summon', 'grab']
          : ['tackle', 'summon', 'grab', 'ink-burst'];
      mode = cycle[mob.attackIndex % cycle.length];
      mob.attackIndex++;
      if (mode === 'summon' && (activeSquids || !playerInWater)) {
        mode = playerInWater ? 'grab' : 'tackle';
      }
      if (mode === 'grab' && !playerInWater) {
        mode = 'tackle';
      }
    }
    // After the dive a close swimmer can still be well above tackle range.
    if (mode === 'tackle' && playerInWater && Math.hypot(px - originX, py - originY) > KRAKEN_STRIKES.tackle.range) mode = 'grab';
    mob.attackMode = mode;
    mob.strikeSide = px < originX ? -1 : 1;
    mob.aim = mode === 'smash' ? { x: deck.x, y: deck.top } : { x: px, y: py };
    mob.strikeImpact = false;
    mob.windup = mode === 'geysers' ? .98 : (KRAKEN_STRIKES[mode]?.windup ?? .9) * tempo;
    if (mode === 'ink-burst') {
      // A close swimmer needs time to accelerate and clear the blast at
      // base swim speed. The volley still pressures distant players immediately.
      for (const p of world.combatTargets ?? [player]) {
        if (p.flightOrigin || p.godMode || p.downed || !(p.health > 0)) continue;
        const escape = NOVA_RADIUS - Math.hypot(p.x - mob.x, p.y + p.height/2 - originY);
        mob.windup = Math.max(mob.windup, .45 + escape / 102);
      }
    }
    mob.windupTotal = mob.windup;
    if (mode === 'summon') mob.sonarTime = 1.2;
  }
}
