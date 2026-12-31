import { CITY_GATES, cityGateSolidAt } from './city-gates.js';
import { MARBLE_CITY_ZONE, cityStreetY } from '../world/marble-city.js';
import { stepCityLift } from '../world/city-tram.js';
import { cityWalkY } from '../world/city-walks.js';
import { runeValue, SKYFIN_JUMP_FACTOR } from './runes.js';
import { guardReady, stepMomentum } from './starter-passives.js';
import { combatSound } from './combat-audio.js';
import { MAX_LIVES } from '../lives.js';
import { playSound } from '../audio/engine.js';
import { CORAL_LUNG_REFILL, coralLungBreath, coralLungContains, coralLungIntact } from '../world/coral-lungs.js';
import { beneficial, harmful } from './effect-potency.js';
import { MONOLITH_SLOW_FACTOR } from './jungle-monolith.js';
import { ARMOR, FEET_GEAR, MATERIAL, normalizeAppearance, WALK_CYCLE_DISTANCE } from '../content.js';
import { stepGrapplingHook } from './hook.js';
import { raftCollides } from './raft-body.js';
import { krakenDeckAt } from './kraken-rafts.js';
import { shipCollides } from './pirate-body.js';
import { mineDecks } from '../world/island-cave.js';
import { activeTent, groveGrassDensityAt, hasExposedCaveFloor, doorAt, inWater, solidAt, tileAt, worldCols, worldRows, worldTopRow } from '../world.js';
import { seaWeight } from '../world/western-reaches.js';
import { SPAWN, TILE, WATER, WEST_EXTENSION, clamp } from '../world/generation.js';

const jumpSpeed = 217;
const shortHopSpeed = 115;
export const PARROT_FLUTTER_DURATION = .34;
const parrotFlutterSpeed = 52;
const ledgeJumpGrace = 0.1;
const maxFallSpeed = 480;
const maxWaterEntrySpeed = 245;
const safeFallTiles = 8;
const fallDamagePerTile = 4;
const swimSpeed = 94;
const flightSpeed = 240;
const GROVE_GRASS_SPEED_REDUCTION = .4;

export const PLAYER_SIZE = { width: 12, height: 23 };
export const CRAWL_HEIGHT = TILE;
export const MAX_HEALTH = 100;
export const CONFUSED_GRACE_DURATION = 1;

export function playerImmobilized(player) {
  return Boolean(player.downed) || Boolean(player.webbed) || (player.stun ?? 0) > 0 || ((player.confused ?? 0) > 0 && player.confusedStyle === 'stars');
}

/**
 * Clears all active negative status effects (debuffs) from the player without affecting buffs.
 */
export function clearPlayerDebuffs(player) {
  if (!player) return;
  player.bleed = 0;
  player.bleedTick = 0;
  player.poison = 0;
  player.poisonTick = 0;
  player.blindness = 0;
  player.stun = 0;
  player.confused = 0;
  player.confusedStyle = null;
  player.neurotoxin = 0;
  player.monolithSlow = 0;
  player.monolithTether = null;
  player.markedTime = 0;
  player.webbed = false;
  player.webStruggle = 0;
  player.webIdleTimer = 0;
  player.webShake = 0;
  if (Array.isArray(player.inkSplats)) player.inkSplats.length = 0;
}

/**
 * Applies confusion unless the player is immune or within post-confusion invincibility frames.
 */
export function applyConfusion(player, duration, style = null) {
  if (player.noDebuff || (player.confusedGrace ?? 0) > 0) return false;
  player.confused = Math.max(player.confused ?? 0, harmful(player,duration));
  if (style) player.confusedStyle = style;
  return true;
}

/**
 * Returns active timed status effects on the player for HUD display.
 */
export function playerStatusEffects(player) {
  if (!player || player.flightOrigin) return [];
  const effects = [];
  if ((player.bleed ?? 0) > 0) {
    effects.push({
      id: 'bleeding',
      title: 'Bleeding',
      seconds: Math.ceil(player.bleed),
      detail: 'Losing health over time.',
    });
  }
  if ((player.markedTime ?? 0) > 0) {
    effects.push({
      id: 'hunter-mark',
      title: 'Hunter Mark',
      seconds: Math.ceil(player.markedTime),
      detail: 'Marked by a hunter: take 10% more damage from all sources.',
    });
  }
  if ((player.blindness ?? 0) > 0) {
    effects.push({
      id: 'blindness',
      title: 'Blindness',
      seconds: Math.ceil(player.blindness),
      detail: 'Vision is reduced to a small circle around you.',
    });
  }
  if (player.webbed) {
    const pct = Math.min(99, Math.round((player.webStruggle ?? 0) * 100));
    effects.push({
      id: 'webbed',
      title: 'Webbed',
      seconds: pct,
      labelText: pct + '%',
      detail: 'Trapped in spider silk! Press movement keys continuously to break free.',
    });
  }
  if ((player.stun ?? 0) > 0) {
    effects.push({
      id: 'shock',
      title: 'Shocked',
      seconds: Math.ceil(player.stun),
      detail: 'Paralyzed by electric lightning and unable to move.',
    });
  }
  if ((player.confused ?? 0) > 0) {
    if (player.confusedStyle === 'stars') {
      effects.push({
        id: 'confusion',
        title: 'Confusion',
        seconds: Math.ceil(player.confused),
        detail: 'Dazed by spinning stars and unable to move.',
      });
    } else {
      effects.push({
        id: 'cursed',
        title: 'Cursed',
        seconds: Math.ceil(player.confused),
        detail: 'Controls are inverted by the shaman’s curse.',
      });
    }
  }
  if ((player.confusedGrace ?? 0) > 0) {
    effects.push({
      id: 'confused-grace',
      title: 'Steadied',
      seconds: Math.ceil(player.confusedGrace),
      detail: 'Immune to being confused again.',
    });
  }
  if (player.inkSplats?.length) {
    const remaining = Math.max(0, ...player.inkSplats.map((splat) => splat.time ?? 0));
    if (remaining > 0) {
      effects.push({
        id: 'inked',
        title: 'Inked',
        seconds: Math.ceil(remaining),
        detail: 'Squid ink clouds your vision.',
      });
    }
  }
  if ((player.neurotoxin ?? 0) > 0) {
    effects.push({
      id: 'neurotoxin',
      title: 'Neurotoxin',
      seconds: Math.ceil(player.neurotoxin),
      detail: 'Thick venom drastically slows swimming speed.',
    });
  }
  if ((player.monolithSlow ?? 0) > 0) {
    effects.push({
      id: 'monolith-slow',
      title: 'Monolith Mire',
      seconds: Math.ceil(player.monolithSlow),
      detail: 'Ancient jungle monolith energy weighs down your movement.',
    });
  }
  if ((player.poison ?? 0) > 0) {
    effects.push({
      id: 'poisoned',
      title: 'Poisoned',
      seconds: Math.ceil(player.poison),
      detail: 'Venom or raw food toxin drains health over time.',
    });
  }
  if ((player.catalystSeconds || 0) > 0) {
    effects.push({
      id: 'catalyzed', title: 'Catalyzed', seconds: Math.ceil(player.catalystSeconds),
      detail: 'An invigorating tonic increases movement and weapon damage.',
    });
  }
  for (const [key,title,detail] of [['beastTime','Beast','Triple damage and 40% damage resistance.'],['spinachTime','Spinach','20% more damage.'],['carrotTime','Carrot','15% faster movement and triple jump height.']]) {
    if (player[key] > 0) effects.push({id:key,title,seconds:Math.ceil(player[key]),detail});
  }
  return effects;
}

// Older worlds may have walls or tents on what is now a sealed threshold.
// Keep every player-built tile, looking first beside the door, then above it.
export function cityLanding(world, gate, height = PLAYER_SIZE.height) {
  for (let y = gate.y - height; y >= worldTopRow(world)*TILE; y -= TILE) {
    for (const offset of [2, 1, 3, 4, 5]) {
      const x = gate.x + offset * gate.side * TILE;
      if (collides(world, x, y + 1, height) && !collides(world, x, y, height)) return { x, y };
    }
  }
  return { x: SPAWN.x, y: SPAWN.y };
}

export function respawnPoint(world) {
  const tent = activeTent(world);
  if (tent?.placed) {
    if (cityGateSolidAt(world, tent.tx)) {
      const gate = CITY_GATES[Number(tent.tx > (CITY_GATES[0].tx + CITY_GATES[1].tx) / 2)];
      return { ...cityLanding(world, gate), atTent: true };
    }
    return { x: (tent.tx + 0.5) * TILE, y: (tent.ty + 1) * TILE - PLAYER_SIZE.height, atTent: true };
  }
  return { x: SPAWN.x, y: SPAWN.y, atTent: false };
}

export function spawn(world, oxygen, appearance, armor = null, feet = null) {
  const point = respawnPoint(world);
  let y = point.y;
  const minY = worldTopRow(world) * TILE;
  while (y > minY && collides(world, point.x, y)) y = Math.max(minY, y - TILE);
  return { x: point.x, y, ...PLAYER_SIZE, dx: 0, dy: 0, fallDistance: 0, grounded: false, jumpGrace: 0, canShortenJump: false, parrotFlutterReady: false, parrotFlutterTime: 0, parrotFlutterUsed: false, facing: 1, walkPhase: 0, health: MAX_HEALTH, lives: MAX_LIVES, oxygen, armor, feet, hurt: 0, stun: 0, confused: 0, confusedStyle: null, confusedGrace: 0, bleed: 0, bleedTick: 0, blindness: 0, poison: 0, poisonTick: 0, neurotoxin: 0, monolithSlow: 0, monolithTether: null, webbed: false, webStruggle: 0, webIdleTimer: 0, webLastMask: 0, webGrace: 0, webShake: 0, hook: null, dancing: 0, emoji: null, appearance: normalizeAppearance(appearance) };
}

// Direct enemy hits and outgoing contacts share the same music signal.
export function takeDamage(player, damage, fractional = false) {
  const loss = applyDamage(player, damage, fractional);
  if (loss > 0 && !fractional && !player.remoteCombat) {
    player.audioCombatSerial = (player.audioCombatSerial ?? 0) + 1;
    if (runeValue(player.runes,'riposte')) player.runeRiposteReady = true;
  }
  return loss;
}

// Environmental damage still applies armor, shields and hit feedback.
export function applyDamage(player, damage, fractional = false) {
  if (player.downed || player.rushTime > 0 || player.infinityHealth) {
    if (player.rushTime > 0 && damage > 0 && !fractional && !player.remoteCombat && !player.downed) combatSound('shield.block');
    return 0;
  }
  player.recordRemoteDamage?.(damage, fractional);
  const protection = (ARMOR[player.armor]?.protection ?? 0) + (player.armor && player.perfectArmor ? .05 : 0);
  const bonuses = player.skillBonuses || {};
  const standingGuard = player.grounded && Math.abs(player.dx || 0) < 10 ? bonuses.guard || 0 : 0;
  const desperate = player.health < MAX_HEALTH * .5 ? bonuses.desperateResist || 0 : 0;
  const brace = player.bracing && player.braceTime >= 1.5 ? .5 : 0;
  const guard = !fractional && damage > 0 && guardReady(player);
  const rawLoss = damage * (guard ? .5 : 1) * (1 - runeValue(player.runes,'shell')) * (1 - protection) * (1 - Math.min(.9, (bonuses.resist || 0) + standingGuard + desperate)) * (1 - brace) * (player.allyAegis ? .7 : 1) * (player.beastTime > 0 ? 1-beneficial(player,.4) : 1) * ((player.markedTime ?? 0) > 0 ? 1.1 : 1);
  let loss = Math.max(0, fractional ? rawLoss : Math.round(rawLoss));
  if (loss > 0) {
    const shield = Math.min(loss, player.wardShield || 0);
    player.wardShield = Math.max(0, (player.wardShield || 0) - shield);
    player.wardCooldown = 6;
    loss -= shield;
    if (shield > 0 && damage >= 1 && !fractional && !player.remoteCombat && !player.godMode) combatSound('ward');
  }
  if (!fractional && damage >= 1 && rawLoss <= damage - .5 && !player.remoteCombat && !player.godMode) {
    if (guard || brace || player.allyAegis) combatSound('shield.block');
    else if (protection) combatSound('impact.armor');
    else combatSound('resist');
  }
  if (guard) player.guardFlash = .3;
  if (guard || (loss > 0 && bonuses.passive === 'unbreakable')) player.guardTime = 0;
  if (loss > 0) player.damageSequence = (player.damageSequence ?? 0) + 1;
  player.health = Math.max(0, player.health - loss);
  return loss;
}

export function collides(world, x, y, height = PLAYER_SIZE.height) {
  return collidesTerrain(world, x, y, height) || raftCollides(world, x, y, height, PLAYER_SIZE.width) ||
    shipCollides(world, x, y, height, PLAYER_SIZE.width);
}

// World tiles and doors only, ignoring the raft the player may be riding.
export function collidesTerrain(world, x, y, height = PLAYER_SIZE.height) {
  if (world.zone === MARBLE_CITY_ZONE) {
    const radius = PLAYER_SIZE.width / 2;
    return x < radius || x > world.cols * TILE - radius || y < 0 || y + height > cityStreetY(x) + .01;
  }
  const left = Math.floor((x - PLAYER_SIZE.width / 2) / TILE);
  const right = Math.floor((x + PLAYER_SIZE.width / 2 - 0.01) / TILE);
  const top = Math.floor(y / TILE);
  const bottom = Math.floor((y + height - 0.01) / TILE);
  const viewer = { x, y, height };
  for (let ty = top; ty <= bottom; ty++) {
    for (let tx = left; tx <= right; tx++) {
      if (solidAt(world, tx, ty, viewer)) return true;
    }
  }
  return false;
}

function moveAxis(world, player, axis, amount) {
  if (world.zone === MARBLE_CITY_ZONE) {
    const floor = cityStreetY(player.x) - player.height;
    if (axis === 'x' && player.grounded && Math.abs(player.y - floor) < 1) {
      // Horizontal motion precedes the jump. Follow the rising tread on
      // takeoff so it doesn't act as a wall and cancel the player's run.
      const wanted = player.x + amount;
      player.x = clamp(wanted, player.width / 2, world.cols * TILE - player.width / 2);
      const nextFloor = cityStreetY(player.x) - player.height;
      player.y = player.dy < 0 ? Math.min(player.y, nextFloor) : nextFloor;
      return wanted !== player.x;
    }
    // At high frame rates gravity can move less than the terrain epsilon.
    if (axis === 'y' && amount >= 0 && player.y + amount >= floor) {
      player.y = floor;
      return true;
    }
  }
  let remaining = amount;
  while (Math.abs(remaining) > 0.001) {
    const delta = clamp(remaining, -3, 3);
    const x = player.x + (axis === 'x' ? delta : 0);
    const y = player.y + (axis === 'y' ? delta : 0);
    if (!collides(world, x, y, player.height)) {
      player[axis] += delta;
      remaining -= delta;
      continue;
    }
    let allowed = 0;
    let blocked = 1;
    for (let iteration = 0; iteration < 8; iteration++) {
      const fraction = (allowed + blocked) / 2;
      const x = player.x + (axis === 'x' ? delta * fraction : 0);
      const y = player.y + (axis === 'y' ? delta * fraction : 0);
      if (collides(world, x, y, player.height)) blocked = fraction;
      else allowed = fraction;
    }
    player[axis] += delta * allowed;
    return true;
  }
  return false;
}

function canJumpAshore(world, player, direction, maxSwimSpeed = swimSpeed) {
  if (!direction || player.height === CRAWL_HEIGHT || player.dy < -maxSwimSpeed || playerHeadInWater(world, player)
    || !inWater(world, player.x, player.y + player.height - 0.01)) return false;
  const shoreX = player.x + direction * player.width;
  const clearanceY = player.y - 2 * TILE;
  if (collides(world, shoreX, player.y) && !collides(world, player.x, clearanceY) && !collides(world, shoreX, clearanceY)) {
    return true;
  }
  const stepY = Math.floor((player.y - TILE) / TILE) * TILE - player.height;
  return collides(world, shoreX, player.y - TILE)
    && !collides(world, player.x, player.y - TILE)
    && !collides(world, player.x, stepY)
    && !collides(world, shoreX, stepY);
}

function waterSensorOffset(player) {
  return player.height - PLAYER_SIZE.height * 0.35;
}

export function playerInWater(world, player) {
  return inWater(world, player.x, player.y + waterSensorOffset(player));
}

export function playerWaterborne(world, player) {
  return playerInWater(world, player) || Boolean(player.waterJump);
}

export function playerHeadInWater(world, player) {
  return inWater(world, player.x, player.y + 5);
}

export function toggleGodMode(world, player) {
  const { flightOrigin, x, y, height } = player;
  player.dx = 0;
  player.dy = 0;
  player.fallDistance = 0;
  player.grounded = false;
  player.jumpGrace = 0;
  player.canShortenJump = false;
  player.waterJump = false;
  player.parrotFlutterReady = false;
  player.parrotFlutterTime = 0;
  player.parrotFlutterUsed = false;
  player.climb = null;
  player.climbJump = false;
  player.hook = null;
  if (!flightOrigin) {
    player.flightOrigin = { x, y, height };
    player.y = Math.max(worldTopRow(world) * TILE, y + height - PLAYER_SIZE.height);
    player.height = PLAYER_SIZE.height;
    player.hurt = 0;
    player.stun = 0;
    player.confused = 0;
    player.confusedStyle = null;
    player.confusedGrace = 0;
    player.bleed = 0;
    player.bleedTick = 0;
    player.blindness = 0;
    player.poison = 0;
    player.poisonTick = 0;
    player.neurotoxin = 0;
    player.monolithSlow = 0;
    player.monolithTether = null;
    player.webbed = false;
    player.webStruggle = 0;
    player.webIdleTimer = 0;
    player.webGrace = 0;
    player.webShake = 0;
    player.inkCooldown = 0;
    player.inkSplats = [];
    return true;
  }
  if (collides(world, x, y, height)) {
    const safe = collides(world, flightOrigin.x, flightOrigin.y, flightOrigin.height)
      ? spawn(world, player.oxygen)
      : flightOrigin;
    Object.assign(player, { x: safe.x, y: safe.y, height: safe.height });
  }
  player.flightOrigin = null;
  return false;
}

function fly(world, player, { left, right, up, down, flightSpeedMultiplier = 1 }, dt) {
  const horizontal = Number(Boolean(right)) - Number(Boolean(left));
  const vertical = Number(Boolean(down)) - Number(Boolean(up));
  const speed = flightSpeed * flightSpeedMultiplier * (horizontal && vertical ? Math.SQRT1_2 : 1);
  player.dx = horizontal * speed;
  player.dy = vertical * speed;
  if (horizontal) player.facing = horizontal;
  let x = clamp(player.x + player.dx * dt, player.width, worldCols(world) * TILE - player.width);
  if (!world.grid) {
    // Free flight still respects the boundary between the two scenes.
    const pad = (TILE + player.width) / 2;
    x = player.x < CITY_GATES[0].x
      ? Math.min(x, CITY_GATES[0].x - pad)
      : Math.max(x, CITY_GATES[1].x + pad);
  }
  player.x = x;
  player.y = clamp(player.y + player.dy * dt, worldTopRow(world) * TILE, worldRows(world) * TILE - player.height);
}

function landingDeck(world, player, nextFeet) {
  const feet = player.y + player.height;
  if (world.zone === MARBLE_CITY_ZONE) return cityWalkY(player.x, feet, nextFeet, player.width / 2);
  let landing = Infinity;
  const raft = krakenDeckAt(world, player.x, player.width);
  if (raft && feet <= raft.top && nextFeet >= raft.top) landing = raft.top;
  for (const structure of world.mineDecks ?? []) {
    const { tx, floor, kind } = structure;
    const distance = Math.abs(player.x - (tx + .5) * TILE);
    if (distance >= mineDecks[kind].at(-1).halfWidth + player.width / 2 || !hasExposedCaveFloor(world, structure)) continue;
    for (const { rise, halfWidth } of mineDecks[kind]) {
      const deck = floor * TILE - rise;
      if (feet <= deck && nextFeet >= deck && distance < halfWidth + player.width / 2) {
        landing = Math.min(landing, deck);
      }
    }
  }
  return landing;
}

export function settleDowned(world, player, dt) {
  if (player.grounded) {
    const deck = landingDeck(world, player, player.y + player.height + 1);
    if (collides(world, player.x, player.y + 1, player.height) || Number.isFinite(deck)) return;
    player.grounded = false;
  }
  player.dy = Math.min(playerInWater(world, player) ? 35 : 240, Math.max(0, player.dy) + 420 * dt);
  const deck = landingDeck(world, player, player.y + player.height + player.dy * dt);
  player.grounded = moveAxis(world, player, 'y', Math.min(player.dy * dt, deck - player.y - player.height)) || Number.isFinite(deck);
  if (player.grounded) player.dy = 0;
}

// Local, transient audio state follows the player and world without entering saves or network snapshots.
const movementAudio = new WeakMap();

// Grapple releases can set waterJump without playing the takeoff splash.
export function soundedWaterJump(player) {
  return player.waterJump && movementAudio.get(player)?.jumpSplash;
}

function movementAudioState(world, player) {
  let state = movementAudio.get(player);
  if (!state || state.world !== world) {
    state = { world, mode: null, distance: 0, effortDistance: 0, strokes: 0, oxygenBand: null, oxygenTimer: 0, refillTimer: 0 };
    movementAudio.set(player, state);
  }
  return state;
}

function movementMaterial(material) {
  switch (material) {
    case MATERIAL.sand: return 'sand';
    case MATERIAL.soil: return 'soil';
    case MATERIAL.reef: return 'reef';
    case MATERIAL.deepstone:
    case MATERIAL.bedrock:
    case MATERIAL.cobalt:
    case MATERIAL.yellowGem:
    case MATERIAL.orangeGem: return 'deepstone';
    case MATERIAL.wood:
    case MATERIAL.door:
    case MATERIAL.workbench: return 'wood';
    default: return 'stone';
  }
}

function footMaterial(world, player) {
  const feet = player.y + player.height;
  const foot = feet + 1;
  const offsets = [0, player.facing * (player.width / 2 - 1), -player.facing * (player.width / 2 - 1)];
  for (const offset of offsets) {
    const tx = Math.floor((player.x + offset) / TILE), ty = Math.floor(foot / TILE);
    const material = tileAt(world, tx, ty);
    if (material) return movementMaterial(material);
    if (doorAt(world, tx, ty) && solidAt(world, tx, ty, player)) return 'wood';
  }
  for (const raft of world.rafts ?? []) {
    for (const cell of raft.cells) {
      const x = raft.x + cell.c * TILE;
      const y = raft.y + cell.r * TILE;
      if (foot >= y && foot < y + TILE && offsets.some(offset => player.x + offset >= x && player.x + offset < x + TILE)) {
        return cell.deck ? 'wood' : movementMaterial(cell.m);
      }
    }
  }
  if (Number.isFinite(landingDeck(world, player, foot)) ||
      shipCollides(world, player.x, player.y + 1, player.height, player.width)) return 'wood';
  return 'stone';
}

function groveWalkMultiplier(world, player) {
  if (!player.grounded) return 1;
  const row = Math.floor((player.y + player.height + 1) / TILE);
  const left = Math.floor((player.x - player.width / 2 + 1) / TILE);
  const right = Math.floor((player.x + player.width / 2 - 1) / TILE);
  const density = Math.max(groveGrassDensityAt(world, left, row), groveGrassDensityAt(world, right, row));
  return 1 - GROVE_GRASS_SPEED_REDUCTION * density;
}

function resetStride(state) {
  state.mode = null;
  state.distance = 0;
  state.effortDistance = 0;
  state.strokes = 0;
}

// A step/stroke corresponds to distance travelled, never to simulation ticks.
function movementStride(state, mode, distance, stride) {
  if (state.mode !== mode) {
    resetStride(state);
    state.mode = mode;
    state.distance = stride * .35;
  }
  state.distance += distance;
  if (distance <= 0 || state.distance < stride) return false;
  state.distance %= stride;
  return true;
}

function playClimbStride(player, state, previousY, kind) {
  if (playerImmobilized(player)) return resetStride(state);
  const distance = Math.abs(player.y - previousY);
  if (distance > .001 && movementStride(state, 'climb', distance, 26)) {
    playSound(kind === 'rope' || kind === 'vine' ? 'sfx.movement.climb.rope' : 'sfx.movement.climb.ladder');
  }
}

function travelFeedback(world, player, state, { previousX, previousY, wasGrounded, bodyInWater, crawling, horizontal, vertical, impact, dt, onStride }) {
  if (playerImmobilized(player)) return resetStride(state);
  const dx = Math.abs(player.x - previousX);
  const dy = Math.abs(player.y - previousY);
  if (bodyInWater && playerInWater(world, player) && !player.waterJump && (horizontal || vertical)) {
    const submerged = playerHeadInWater(world, player);
    const distance = Math.hypot(dx, dy);
    if (movementStride(state, 'swim', distance, submerged ? 49 : 48)) {
      playSound(submerged ? 'sfx.movement.swim.stroke' : 'sfx.movement.swim.surface');
      if (submerged) onStride?.(player, 'swim');
      if (submerged && ++state.strokes % 3 === 0) playSound('sfx.movement.bubbles');
    }
    return;
  }
  if (!bodyInWater && !playerInWater(world, player) && player.grounded) {
    if (!wasGrounded && impact >= 40) {
      resetStride(state);
      playSound(impact >= 260 ? 'sfx.movement.land.heavy' : impact >= 135 ? 'sfx.movement.land.medium' : 'sfx.movement.land.light');
      const surface = footMaterial(world, player);
      playSound('sfx.movement.footstep.' + surface, { gain: .65 });
      onStride?.(player, surface, impact);
      return;
    }
    const running = !crawling && dt > 0 && dx / dt >= 120;
    if (movementStride(state, 'ground', dx, crawling ? 25 : running ? 33 : 30)) {
      const pace = crawling ? 'crawl' : running ? 'run' : 'footstep';
      const surface = footMaterial(world, player);
      playSound('sfx.movement.' + pace + '.' + surface);
      if (!crawling) onStride?.(player, surface);
    }
    if (running) {
      state.effortDistance += dx;
      if (state.effortDistance >= 1100) {
        state.effortDistance %= 1100;
        playSound('sfx.movement.breath.exertion');
      }
    } else state.effortDistance = 0;
    return;
  }
  resetStride(state);
}

// The coliseum piston resolves its rider support after ordinary player collision.
export function playPistonMovement(world, player, { supported, previousX, previousY, wasGrounded, impact, dt }) {
  const state = movementAudioState(world, player);
  if (!supported || player.flightOrigin || playerImmobilized(player)) {
    state.pistonStride = null;
    return;
  }
  state.pistonStride ??= { mode: null, distance: 0, effortDistance: 0, strokes: 0 };
  travelFeedback(world, player, state.pistonStride, {
    previousX, previousY, wasGrounded, impact, dt,
    bodyInWater: playerInWater(world, player),
    crawling: player.height === CRAWL_HEIGHT,
    horizontal: 0,
    vertical: 0,
  });
}

function playOxygenSounds(world, player, dt, maxOxygen, headInWater, previousOxygen, refilling) {
  const state = movementAudioState(world, player);
  state.oxygenTimer = Math.max(0, state.oxygenTimer - dt);
  state.refillTimer = Math.max(0, state.refillTimer - dt);
  const fraction = maxOxygen > 0 ? player.oxygen / maxOxygen : 1;
  const previousFraction = maxOxygen > 0 ? previousOxygen / maxOxygen : 1;
  if (player.downed || player.health <= 0 || player.oxygen <= 0) {
    state.oxygenBand = null;
    state.wasLowUnderwater = false;
    state.hadLatchedHook = false;
    resetStride(state);
    return;
  }
  if (headInWater && refilling && player.oxygen > previousOxygen && state.refillTimer === 0) {
    playSound('sfx.movement.bubbles', { gain: .8 });
    state.refillTimer = 2.2;
  }
  if (!headInWater) {
    if (state.wasLowUnderwater && previousFraction < .35) playSound('sfx.movement.breath.recovery');
    state.wasLowUnderwater = false;
  } else if (fraction <= .25) state.wasLowUnderwater = true;
  else if (fraction > .35) state.wasLowUnderwater = false;

  const band = headInWater && !refilling && fraction <= .25
    ? (fraction <= .10 ? 'critical' : 'low') : null;
  if (band && (band !== state.oxygenBand || state.oxygenTimer === 0)) {
    playSound('sfx.movement.oxygen.' + band);
    state.oxygenTimer = band === 'critical' ? 1.4 : 3.2;
  }
  state.oxygenBand = band;
}

function stepMirage(player, input, dt) {
  player.mirageCooldown = Math.max(0, (player.mirageCooldown ?? 0) - dt);
  player.mirageTap = Math.max(0, (player.mirageTap ?? 0) - dt);
  if (player.mirage && (player.mirage.life -= dt) <= 0) player.mirage = null;
  const axis = Number(Boolean(input.right)) - Number(Boolean(input.left));
  const pressed = axis && !player.mirageAxis;
  player.mirageAxis = axis;
  if (player.addons?.legs !== 'mirage-cloak' || player.isSailingOnRaft || player.flightOrigin ||
      playerImmobilized(player) || player.hook || player.climb || player.bracing || player.rushTime > 0) {
    player.mirageTap = 0;
    player.dodgeTime = 0;
    return;
  }
  if (!pressed || player.mirageCooldown) return;
  if (player.mirageTap && axis === player.mirageDirection) {
    player.mirage = { x: player.x, y: player.y, life: 3, facing: player.facing };
    player.mirageCooldown = 8;
    player.dodgeTime = .14;
    player.hurt = Math.max(player.hurt || 0, .22);
  }
  player.mirageDirection = axis;
  player.mirageTap = .28;
}

export function movePlayer(world, player, input, dt) {
  player.sandStride = false;
  if (player.cityLift && world.zone === MARBLE_CITY_ZONE) {
    stepCityLift(player, dt);
    return;
  }
  stepMirage(player, input, dt);
  if (player.flightOrigin) {
    player.momentum = 0;
    movementAudio.delete(player);
    fly(world, player, input, dt);
    return;
  }
  const soundState = movementAudioState(world, player);
  const wasGrounded = player.grounded;
  let jumpCue = null;
  let { left, right, up, down, jump } = input;
  const moveMask = (left ? 1 : 0) | (right ? 2 : 0) | (up ? 4 : 0) | (down ? 8 : 0) | (jump ? 16 : 0);
  player.webGrace = Math.max(0, (player.webGrace ?? 0) - dt);
  player.webShake = Math.max(0, (player.webShake ?? 0) - dt);
  if (player.webbed) {
    const newlyPressed = moveMask & ~(player.webLastMask ?? moveMask);
    if (newlyPressed !== 0) {
      player.webStruggle = Math.min(1, (player.webStruggle ?? 0) + 0.16);
      player.webIdleTimer = 0;
      player.webShake = 0.15;
      if (player.webStruggle >= 1) {
        player.webbed = false;
        player.webStruggle = 0;
        player.webIdleTimer = 0;
        player.webGrace = 0.35;
      }
    } else {
      player.webIdleTimer = (player.webIdleTimer ?? 0) + dt;
      if (player.webIdleTimer > 0.65) {
        player.webStruggle = Math.max(0, (player.webStruggle ?? 0) - 0.18 * dt);
      }
    }
  }
  player.webLastMask = moveMask;
  const hasParrot = player.addons?.head === 'parrot-pet';
  player.parrotFlutterTime = Math.max(0, (player.parrotFlutterTime || 0) - dt);
  if (!hasParrot) { player.parrotFlutterReady = false; player.parrotFlutterTime = 0; }
  player.hurt = Math.max(0, (player.hurt ?? 0) - dt);
  player.stun = Math.max(0, (player.stun ?? 0) - dt);
  const wasConfused = (player.confused ?? 0) > 0;
  player.confused = Math.max(0, (player.confused ?? 0) - dt);
  player.confusedGrace = Math.max(0, (player.confusedGrace ?? 0) - dt);
  if (wasConfused && player.confused === 0) {
    player.confusedStyle = null;
    player.confusedGrace = CONFUSED_GRACE_DURATION;
  }
  player.bleed = player.bleed ?? 0;
  player.blindness = Math.max(0, (player.blindness ?? 0) - dt);
  player.neurotoxin = Math.max(0, (player.neurotoxin ?? 0) - dt);
  player.dancing = (left || right || up || down || jump) ? 0 : Math.max(0, (player.dancing ?? 0) - dt);
  if (player.emoji) {
    player.emoji.timer = Math.max(0, player.emoji.timer - dt);
    if (player.emoji.timer === 0) player.emoji = null;
  }
  player.inkCooldown = Math.max(0, (player.inkCooldown ?? 0) - dt);
  if (player.inkSplats?.length) {
    for (let i = player.inkSplats.length - 1; i >= 0; i--) {
      player.inkSplats[i].time -= dt;
      if (player.inkSplats[i].time <= 0) player.inkSplats.splice(i, 1);
    }
  }
  if (playerImmobilized(player)) {
    left = false;
    right = false;
    up = false;
    down = false;
    jump = false;
  } else if (player.confused > 0) {
    [left, right] = [right, left];
    const nextDown = Boolean(jump || up);
    const nextJump = Boolean(down);
    down = nextDown;
    jump = nextJump;
    up = nextJump;
  }
  if (player.bracing || player.rushTime > 0) { up = false; down = false; jump = false; }
  // Unequipping the hook clears it before movement runs; normal releases are sounded in hook.js.
  if (soundState.hadLatchedHook && !player.hook && !playerImmobilized(player)) playSound('sfx.movement.grapple.release');
  const hookState = stepGrapplingHook(world, player, { left, right, up, down, jump }, dt, { moveAxis, jumpSpeed });
  soundState.hadLatchedHook = player.hook?.state === 'latched';
  if (hookState === 'latched' || hookState === 'jumped') {
    player.parrotFlutterReady = false;
    player.parrotFlutterTime = 0;
    player.parrotFlutterUsed = false;
  }
  if (hookState === 'latched') {
    player.momentum = 0;
    resetStride(soundState);
    return;
  }
  if (hookState === 'jumped') {
    player.waterJump = playerInWater(world, player);
    soundState.jumpSplash = false;
  }
  const climbJump = hookState !== 'jumped' && jump && Boolean(player.climb);
  // The up key also triggers jumping. Require a fresh climb input after release.
  if (!up || down) player.climbJump = false;
  if (climbJump) {
    player.climbJump = true;
    player.grounded = false;
    player.jumpGrace = 0;
    player.fallDistance = 0;
  }
  const canClimb = !player.bracing && !player.rushTime && hookState !== 'jumped' && !player.climbJump && !left && !right && !playerImmobilized(player) && (up || down || player.climb);
  const caveRoute = canClimb && world.caveClimbs?.find(({ tx, top, bottom }) => {
    const hand = player.y + 8;
    // Never grab a climb after passing its end.
    if (down && hand > (bottom - .5) * TILE) return false;
    return Math.abs(player.x - (tx + .5) * TILE) < 12 &&
      hand >= top * TILE - 12 && hand <= (bottom + 1) * TILE + 4 &&
      !solidAt(world, tx, Math.floor(hand / TILE));
  });
  const shaft = canClimb && !caveRoute && world.mineDecks?.find((structure) => {
    const { tx, floor, kind } = structure;
    if (kind === 'trestle' || Math.abs(player.x - (tx + .5) * TILE) >= 9) return false;
    const feet = player.y + player.height;
    return feet >= floor * TILE - mineDecks[kind].at(-1).rise - 1 &&
      feet <= floor * TILE + 1 && hasExposedCaveFloor(world, structure);
  });
  player.climb = caveRoute || shaft || null;
  if (player.climb) {
    player.momentum = 0;
    player.parrotFlutterReady = false;
    player.parrotFlutterTime = 0;
    player.parrotFlutterUsed = false;
    player.fallDistance = 0;
    player.jumpGrace = 0;
    const standingY = player.y + player.height - PLAYER_SIZE.height;
    if (player.height === CRAWL_HEIGHT && standingY >= 0 && !collides(world, player.x, standingY)) {
      player.y = standingY;
      player.height = PLAYER_SIZE.height;
    }
    player.dx = 0;
    player.dy = (Number(Boolean(down)) - Number(Boolean(up))) * 81;
    player.canShortenJump = false;
    player.waterJump = false;
    const climbDistance = player.dy * dt;
    const previousClimbY = player.y;
    const climbKind = player.climb.kind;
    if (shaft && climbDistance < 0) {
      const deck = shaft.floor * TILE - mineDecks[shaft.kind].at(-1).rise;
      const toDeck = deck - player.height - player.y;
      if (climbDistance <= toDeck) {
        player.grounded = !moveAxis(world, player, 'y', toDeck);
        player.dy = 0;
        if (player.grounded) player.climb = null;
        playClimbStride(player, soundState, previousClimbY, climbKind);
        return;
      }
    }
    player.grounded = moveAxis(world, player, 'y', climbDistance) && player.dy > 0;
    playClimbStride(player, soundState, previousClimbY, climbKind);
    return;
  }
  const bodyInWater = playerInWater(world, player);
  if (bodyInWater) {
    player.jumpGrace = 0;
    player.parrotFlutterReady = false;
    player.parrotFlutterTime = 0;
    player.parrotFlutterUsed = false;
  }
  else if (player.grounded) player.jumpGrace = ledgeJumpGrace;
  else player.jumpGrace = Math.max(0, player.jumpGrace - dt);
  const wantsCrawl = down && !player.skillBonuses?.brace && !bodyInWater && (player.grounded || player.height === CRAWL_HEIGHT);
  const height = wantsCrawl ? CRAWL_HEIGHT : PLAYER_SIZE.height;
  if (height !== player.height) {
    const y = player.y + player.height - height;
    if (height < player.height || (y >= worldTopRow(world) * TILE && !collides(world, player.x, y, height))) {
      player.y = y;
      player.height = height;
    }
  }
  const crawling = player.height === CRAWL_HEIGHT;
  const horizontal = player.rushTime > 0 ? player.rushFacing : player.bracing ? 0 : Number(Boolean(right)) - Number(Boolean(left));

  if (horizontal) player.facing = horizontal;
  const monolithFactor = (player.monolithSlow ?? 0) > 0 ? 1 - harmful(player, MONOLITH_SLOW_FACTOR) : 1;
  const swimMultiplier = (FEET_GEAR[player.feet]?.swimMultiplier ?? 1) * ((player.neurotoxin ?? 0) > 0 ? 1 - harmful(player,.62) : 1) * monolithFactor * (1 + (player.skillBonuses?.swim ?? 0)) * (1 + runeValue(player.runes,'current'));
  const feastMove = player.carrotTime > 0 ? beneficial(player,.15) : 0;
  const beastMove = player.beastTime > 0 ? beneficial(player,.25) : 0;
  if (player.grounded || bodyInWater) player.skyfinSpent = 0;
  const verticalSwimSpeed = swimSpeed * swimMultiplier * (1+feastMove+beastMove);
  const catalyst = (player.catalystSeconds || 0) > 0 ? player.skillBonuses?.catalystMove || 0 : 0;
  stepMomentum(player, horizontal, !bodyInWater && !crawling && !player.isSailingOnRaft, dt);
  const groundMultiplier = bodyInWater ? 1 : groveWalkMultiplier(world, player) * (1 + .2 * (player.momentum || 0));
  const speed = (bodyInWater ? 102 * swimMultiplier : crawling ? 56 : 112) * (!bodyInWater ? monolithFactor * (1 + (player.addons?.feet === 'explorers-anklet' ? 0.05 : 0) + (player.skillBonuses?.move ?? 0) + catalyst) : 1) * (1+feastMove+beastMove) * groundMultiplier * (bodyInWater ? 1 : 1+runeValue(player.runes,'fleet'));
  if (player.dodgeTime > 0) {
    player.dx = player.mirageDirection * 260;
    player.dodgeTime = Math.max(0, player.dodgeTime - dt);
  } else if (player.rushTime > 0) player.dx = horizontal * 260;
  else if (player.bracing || player.webbed) player.dx = 0;
  else player.dx += (horizontal * speed - player.dx) * Math.min(1, dt * (bodyInWater ? 5 : 13));
  const headInWater = playerHeadInWater(world, player);
  // Holding swim-up boards a raft from below. Down drops through the same
  // one-way deck via the ordinary landing check.
  const boardRaft = bodyInWater && !headInWater && !player.waterJump && krakenDeckAt(world, player.x);
  const shoreJump = (up || jump) && !down && (boardRaft || canJumpAshore(world, player, horizontal, verticalSwimSpeed));
  const surfaceJump = jump && !down && !crawling && bodyInWater && !headInWater;
  const risingFromWaterJump = Boolean(player.waterJump) && player.dy < 0 && !down;
  if (bodyInWater && !climbJump && !shoreJump && !surfaceJump && !risingFromWaterJump) {
    player.canShortenJump = false;
    player.waterJump = false;
    const vertical = Number(Boolean(down)) - Number(Boolean(up));
    let targetDy = vertical ? vertical * verticalSwimSpeed : 10;
    let surfaceRestY = null;
    if (up && !down && !headInWater) {
      const waterOffset = waterSensorOffset(player);
      const surfaceTileY = Math.floor((player.y + waterOffset) / TILE) * TILE;
      if (!inWater(world, player.x, surfaceTileY - 1)) {
        surfaceRestY = surfaceTileY - waterOffset + 1.5;
        targetDy = clamp((surfaceRestY - player.y) * 8, -verticalSwimSpeed, verticalSwimSpeed);
      }
    }
    player.dy = Math.min(player.dy, maxWaterEntrySpeed);
    player.dy += (targetDy - player.dy) * Math.min(1, 7 * dt);
    if (surfaceRestY !== null && player.dy < 0 && player.y + player.dy * dt < surfaceRestY) {
      player.dy = Math.min(0, (surfaceRestY - player.y) / dt);
    }
  } else {
    if (climbJump || shoreJump || surfaceJump || (jump && !crawling && (player.grounded || player.jumpGrace > 0))) {
      player.jumpGrace = 0;
      player.dy = -jumpSpeed * (1 + runeValue(player.runes,'springheel')) * (player.carrotTime > 0 ? Math.sqrt(1+beneficial(player,2)) : 1);
      player.canShortenJump = !shoreJump;
      player.waterJump = bodyInWater;
      player.parrotFlutterReady = hasParrot && !bodyInWater && !climbJump;
      player.parrotFlutterUsed = false;
      player.parrotFlutterTime = 0;
      jumpCue = bodyInWater ? 'sfx.movement.jump.water' : 'sfx.movement.jump';
    } else if (jump && !down && !crawling && !bodyInWater && !player.waterJump &&
               !player.grounded && hookState !== 'jumped' && hasParrot && player.parrotFlutterReady &&
               !(player.confused > 0)) {
      // One tiny aerial lift per normal jump. Holding the key cannot retrigger it.
      player.parrotFlutterReady = false;
      player.parrotFlutterUsed = true;
      player.parrotFlutterTime = PARROT_FLUTTER_DURATION;
      player.dy = -parrotFlutterSpeed;
      player.canShortenJump = false;
      jumpCue = 'sfx.movement.flutter';
    } else if (jump && !down && !crawling && !bodyInWater && hookState !== 'jumped' && !player.confused &&
               (player.skyfinSpent ?? 0) < player.skyfinLevel) {
      player.skyfinSpent = (player.skyfinSpent ?? 0) + 1;
      player.dy = -jumpSpeed * SKYFIN_JUMP_FACTOR * (1+runeValue(player.runes,'springheel'));
      player.fallDistance = 0;
      player.canShortenJump = true;
      jumpCue = 'sfx.movement.flutter';
    }
    if (player.canShortenJump && !up) {
      player.dy = Math.max(player.dy, -shortHopSpeed * (1 + runeValue(player.runes,'springheel')) * (player.carrotTime > 0 ? Math.sqrt(1+beneficial(player,2)) : 1));
      player.canShortenJump = false;
    }
    const flutterGravity = player.parrotFlutterTime > .12 ? .45 : 1;
    player.dy = Math.min(player.dy + 510 * flutterGravity * dt, maxFallSpeed);
  }

  const previousX = player.x;
  if (moveAxis(world, player, 'x', player.dx * dt)) {
    player.dx = 0;
    player.momentum = 0;
  }
  const previousY = player.y;
  const falling = player.dy >= 0;
  const impact = player.dy;
  const dy = player.dy * dt;
  const feet = player.y + player.height;
  // A Warden's grounded brace consumes Down before the deck check. Let
  // them descend from a balcony with the same control as everyone else.
  const drop = down || (world.zone === MARBLE_CITY_ZONE && player.bracing && input.down);
  let deck = falling && !drop && !bodyInWater ? landingDeck(world, player, feet + dy) : Infinity;
  if (player.addons?.feet === 'sandwalkers-boots' && !world.grid && !down && horizontal * player.dx >= 90 &&
      feet <= WATER && feet + dy >= WATER && WATER < deck && inWater(world, player.x, WATER) &&
      !(input.conditions?.rain > .6) && seaWeight(player.x / TILE - WEST_EXTENSION) < .55) {
    deck = WATER;
    player.sandStride = true;
    player.fallDistance = 0;
  }
  const yCollision = moveAxis(world, player, 'y', Math.min(dy, deck - player.y - player.height)) || Number.isFinite(deck);
  player.grounded = yCollision && falling;
  if (player.grounded) player.waterJump = false;
  if (yCollision) player.dy = 0;
  if (player.dy >= 0) player.canShortenJump = false;
  if (player.y < worldTopRow(world) * TILE) player.y = worldTopRow(world) * TILE;
  if (player.grounded && !bodyInWater) {
    player.walkPhase = (player.walkPhase + Math.abs(player.x - previousX) / WALK_CYCLE_DISTANCE) % 1;
  }

  if (jumpCue && player.y < previousY && !playerImmobilized(player)) {
    playSound(jumpCue);
    soundState.jumpSplash = jumpCue === 'sfx.movement.jump.water';
  }
  travelFeedback(world, player, soundState, {
    previousX, previousY, wasGrounded, bodyInWater, crawling, horizontal, onStride: input.onStride,
    vertical: Number(Boolean(down)) - Number(Boolean(up)), impact, dt,
  });

  // A small flutter is not a full fall-damage reset.
  if (falling && !bodyInWater) player.fallDistance += player.y - previousY;
  else if (bodyInWater || !player.parrotFlutterUsed) player.fallDistance = 0;
  if (player.grounded) {
    player.parrotFlutterReady = false;
    player.parrotFlutterTime = 0;
    player.parrotFlutterUsed = false;
    const damage = Math.round((player.fallDistance / TILE - safeFallTiles) * fallDamagePerTile);
    player.fallDistance = 0;
    if (damage > 0 && world.zone !== MARBLE_CITY_ZONE && !playerInWater(world, player)) return damage;
  }
}

function stepOverTimeDebuff(player, dt, effects, key, tickKey, color) {
  if (player.flightOrigin || player.noDebuff || !(player[key] > 0)) {
    if (player[key]) player[key] = 0;
    player[tickKey] = 0;
    return 0;
  }
  player[key] = Math.max(0, player[key] - dt*(1+runeValue(player.runes,'purifier')));
  player[tickKey] = (player[tickKey] ?? 1) - dt;
  let lost = 0;
  while (player[tickKey] <= 0 && player[key] > 0 && player.health > 0) {
    player[tickKey] += 1;
    if (player.rushTime > 0) continue;
    if (player.skillBonuses?.passive === 'unbreakable' || player.skillBonuses?.wardenResistance || player.skillBonuses?.desperateResist || player.bracing || player.allyAegis || player.perfectArmor) lost += applyDamage(player, 1, true);
    else { player.health = Math.max(0, player.health - 1); player.damageSequence = (player.damageSequence ?? 0) + 1; lost += 1; }
    effects?.push({
      x: player.x + (Math.random() - 0.5) * 8,
      y: player.y + 8 + Math.random() * 10,
      color,
      count: 4,
      spread: 36,
    });
  }
  if (player[key] === 0) player[tickKey] = 0;
  return lost;
}

export function stepBleed(player, dt, effects) {
  return stepOverTimeDebuff(player, dt, effects, 'bleed', 'bleedTick', '#c4313d');
}

export function stepPoison(player, dt, effects) {
  return stepOverTimeDebuff(player, dt, effects, 'poison', 'poisonTick', '#79d956');
}

export function updateOxygen(world, player, dt, maxOxygen, _hitReady, elapsed = 0) {
  if (player.infinityBreath) {
    const state = movementAudioState(world, player);
    state.oxygenBand = null;
    state.wasLowUnderwater = false;
    player.oxygen = maxOxygen;
    return false;
  }
  if (player.flightOrigin) return false;
  const previousOxygen = player.oxygen;
  const headInWater = playerHeadInWater(world, player);
  const atVent = headInWater && world.vents.some(({ x, y }) => Math.hypot(player.x - x, player.y + 5 - (y - TILE)) < 30);
  const atCoralLung = !atVent && headInWater && (world.coralLungs ?? []).some(lung =>
    coralLungContains(lung, player.x, player.y + 5) && coralLungBreath(lung, elapsed).active &&
    coralLungIntact(lung, (x, y) => inWater(world, x, y),
      (x, y) => solidAt(world, Math.floor(x / TILE), Math.floor(y / TILE))));
  if (atVent || atCoralLung) {
    player.oxygen = Math.min(maxOxygen, player.oxygen + (atVent ? 18 : CORAL_LUNG_REFILL) * dt * (1+runeValue(player.runes,'gill')));
  } else if (headInWater) {
    player.oxygen = Math.max(0, player.oxygen - dt*(1-runeValue(player.runes,'lung')));
  } else {
    player.oxygen = Math.min(maxOxygen, player.oxygen + 14 * dt * (1+runeValue(player.runes,'gill')));
  }
  playOxygenSounds(world, player, dt, maxOxygen, headInWater, previousOxygen, atVent || atCoralLung);
  return player.oxygen === 0 || player.health === 0;
}
