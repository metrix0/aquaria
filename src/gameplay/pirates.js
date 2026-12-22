import { solidAt, waterTileAt } from '../world.js';
import { COLS, ROWS, TILE, clamp } from '../world/generation.js';
import { hurtPlayer } from './enemies/cave-shared.js';
import { queueCreatureSound } from './enemies/creature-audio.js';
import { collides, collidesTerrain, playerWaterborne, takeDamage } from './player.js';
import { raftAt, raftCollides, raftList } from './raft-body.js';
import {
  PIRATE_TUNING, activeShip, bowX, castleLeft, pirateCaptainSpec, pirateSkeletonSpec, raftManned,
  shipDeckY, shipHitsBox, shipLengthPx, shipRects,
} from './pirate-body.js';

export { PIRATE_TUNING, activeShip };

const T = PIRATE_TUNING;
const GRAVITY = 900; // crew bodies
const SINK_SECONDS = 4;
const TURN_SECONDS = 1.2; // the target must stay behind the stern this long before the ship comes about

// The encounter lives on the world, next to its rafts. It is never saved: a reload ends it.
export function pirateState(world) {
  world.pirates ??= {
    ship: null, cannonballs: [], blasts: [], rollTimer: T.spawnCheckSeconds,
    // A saved game carries the time left before the next encounter may start.
    cooldown: Math.max(0, Math.min(T.encounterCooldown, world.pirateCooldown ?? 0)), aboardTime: 0, serial: 0,
  };
  return world.pirates;
}

/** Seconds of play left before another encounter can start; an encounter in progress counts as just ended. */
export function pirateCooldownRemaining(world) {
  const state = world?.pirates;
  if (!state) return Math.max(0, world?.pirateCooldown ?? 0);
  return state.ship ? T.encounterCooldown : state.cooldown;
}

/** Chance per roll: zero before the minimum sailing time or while cooling down, then rising with sailing time. */
export function pirateSpawnChance(state) {
  if (state.cooldown > 0 || state.aboardTime < T.minAboardSeconds) return 0;
  const ramp = Math.min(1, (state.aboardTime - T.minAboardSeconds) / T.spawnRampSeconds);
  return T.spawnChanceStart + (T.spawnChanceMax - T.spawnChanceStart) * ramp;
}

// --- Geometry shared by the crew, the ship and the cannonballs ---

function raftSpan(raft) {
  let min = Infinity;
  let max = -Infinity;
  for (const cell of raft.cells) {
    min = Math.min(min, cell.c);
    max = Math.max(max, cell.c);
  }
  return { left: raft.x + min * TILE, right: raft.x + (max + 1) * TILE };
}

function hasCell(raft, c, r) {
  return raft.cells.some((cell) => cell.c === c && cell.r === r);
}

function mainDeck(ship) {
  const castle = T.castleLength * TILE;
  return ship.facing > 0
    ? { left: ship.x + castle, right: ship.x + shipLengthPx() }
    : { left: ship.x, right: ship.x + shipLengthPx() - castle };
}

/** Walkable tops under x: ship deck and stern castle, and the top of every raft column. */
function surfacesAt(world, x) {
  const list = [];
  const ship = activeShip(world);
  if (ship && !ship.sinking && x >= ship.x && x < ship.x + shipLengthPx()) {
    const left = castleLeft(ship);
    const onCastle = x >= left && x < left + T.castleLength * TILE;
    list.push({ y: onCastle ? ship.y - 2 * TILE : ship.y, platform: ship });
  }
  for (const raft of raftList(world)) {
    const c = Math.floor((x - raft.x) / TILE);
    for (const cell of raft.cells) {
      if (cell.c === c && !hasCell(raft, c, cell.r - 1)) list.push({ y: raft.y + cell.r * TILE, platform: raft });
    }
  }
  const tx = Math.floor(x / TILE);
  for (let ty = 1; ty < ROWS; ty++) {
    if (solidAt(world, tx, ty) && !solidAt(world, tx, ty - 1) && !waterTileAt(world, tx, ty - 1)) {
      list.push({ y: ty * TILE, platform: null });
    }
  }
  return list;
}

function supportAt(world, x, feet, tolerance = 2) {
  let best = null;
  for (const surface of surfacesAt(world, x)) {
    const gap = Math.abs(surface.y - feet);
    if (gap <= tolerance && (!best || gap < Math.abs(best.y - feet))) best = surface;
  }
  return best;
}

function rectHitsTerrain(world, left, top, right, bottom) {
  for (let ty = Math.floor(top / TILE); ty <= Math.floor((bottom - 0.01) / TILE); ty++) {
    for (let tx = Math.floor(left / TILE); tx <= Math.floor((right - 0.01) / TILE); tx++) {
      if (solidAt(world, tx, ty)) return true;
    }
  }
  return false;
}

function bodyBlocked(world, x, feet, spec) {
  const top = feet - spec.height;
  const left = x - spec.width / 2;
  const right = x + spec.width / 2;
  return raftCollides(world, x, top, spec.height, spec.width) ||
    shipHitsBox(world, left, top, right, feet) ||
    rectHitsTerrain(world, left, top, right, feet);
}

function platformById(world, ship, id) {
  if (!id) return null;
  if (ship && id === ship.id) return ship;
  return raftList(world).find((raft) => raft.id === id) ?? null;
}

function crewOf(world, ship) {
  return world.mobs.filter((mob) => mob.pirateShipId === ship.id);
}

// --- Spawning ---

let crewSerial = 0;

function crewMob(kind, spec, ship, x, y) {
  const index = ++crewSerial;
  return {
    id: 'pirate-' + kind + '-' + index,
    kind,
    pirateCrew: true,
    pirateShipId: ship.id,
    x, y, homeX: x, homeY: y,
    dx: 0, dy: 0,
    health: spec.maxHealth, maxHealth: spec.maxHealth,
    respawn: 0, hurt: 0, flee: 0, cooldown: 0, windup: 0,
    facing: ship.facing,
    phase: index * 0.83,
    grounded: true,
    platform: ship.id,
    localX: x - ship.x,
    localY: y - ship.y,
    homeLocal: x - ship.x,
  };
}

function shipBlocked(world, ship, x) {
  const rects = shipRects(ship, x);
  const waterRow = Math.floor(ship.waterY / TILE);
  for (const r of rects) {
    if (r.left < TILE || r.right > (COLS - 1) * TILE) return true;
    if (rectHitsTerrain(world, r.left, r.top, r.right, r.bottom)) return true;
  }
  for (let tx = Math.floor(x / TILE); tx <= Math.floor((x + shipLengthPx() - 0.01) / TILE); tx++) {
    if (!waterTileAt(world, tx, waterRow)) return true;
  }
  // The hull never clips into a raft with someone aboard: it stops a hair short instead.
  // Empty rafts are no obstacle, and a manned raft it already overlaps never pins it in place.
  const current = shipRects(ship);
  const hits = (list, raft) => raft.cells.some((cell) => {
    const cx = raft.x + cell.c * TILE;
    const cy = raft.y + cell.r * TILE;
    return list.some((r) => cx + TILE > r.left - 1 && cx < r.right + 1 && cy + TILE > r.top && cy < r.bottom);
  });
  for (const raft of raftList(world)) {
    if (raftManned(world, raft) && hits(rects, raft) && !hits(current, raft)) return true;
  }
  return false;
}

function standsOnRaft(raft, body) {
  const feet = body.y + (body.height ?? 23);
  const half = (body.width ?? 12) / 2;
  return raft.cells.some((cell) => {
    const cx = raft.x + cell.c * TILE;
    const top = raft.y + cell.r * TILE;
    return Math.abs(feet - top) <= 3 && body.x + half > cx && body.x - half < cx + TILE;
  });
}

/** Rafts someone is on right now: this player, anyone at a wheel, and other players standing on deck. */
function mannedRafts(game) {
  const { world, player } = game;
  const manned = new Set();
  if (player.onRaft && player.raftId) manned.add(player.raftId);
  for (const raft of raftList(world)) {
    if (raft.driver || (game.wayfarerPeers ?? []).some((peer) => !peer.downed && standsOnRaft(raft, peer))) manned.add(raft.id);
  }
  return manned;
}

function createShip(state, x, waterY, facing) {
  state.serial += 1;
  return {
    id: 'pirate-ship-' + state.serial + '-' + Math.floor(x),
    x, y: shipDeckY(waterY), waterY, facing,
    vx: 0, moveX: 0,
    boarding: false, leaving: false, sinking: 0,
    cannonTimer: T.cannonCooldown * 0.6, fuse: 0, recoil: 0,
    leapTimer: 0, offRaftTime: 0, targetRaftId: null, age: 0,
  };
}

/** Puts a pirate ship on the water `distance` tiles from the player's raft. Returns an error message or null. */
export function spawnPirateShip(game, random = Math.random, distance = T.spawnDistance) {
  const { world, player } = game;
  const state = pirateState(world);
  if (state.ship) return 'A pirate ship is already hunting you.';
  const raft = player.onRaft ? raftList(world).find((r) => r.id === player.raftId) : null;
  if (!raft) return 'Board a raft first: pirates only hunt sailors.';
  const span = raftSpan(raft);
  const length = shipLengthPx();
  const behind = raft.vx > 1 ? -1 : raft.vx < -1 ? 1 : random() < 0.5 ? -1 : 1;
  for (const side of [behind, -behind]) {
    for (const tiles of [distance, distance * 0.75, distance * 0.5]) {
      const x = Math.round((side < 0 ? span.left - tiles * TILE - length : span.right + tiles * TILE) / TILE) * TILE;
      const ship = createShip(state, x, raft.waterY, -side);
      if (shipBlocked(world, ship, x)) continue;
      ship.targetRaftId = raft.id;
      state.ship = ship;
      const castle = castleLeft(ship) + (T.castleLength * TILE) / 2;
      world.mobs.push(crewMob('pirate-captain', pirateCaptainSpec, ship, castle, ship.y - 2 * TILE));
      const deck = mainDeck(ship);
      for (let i = 0; i < T.crewSize; i++) {
        const sx = deck.left + TILE + ((deck.right - deck.left - 2 * TILE) * (i + 0.5)) / T.crewSize;
        world.mobs.push(crewMob('pirate-skeleton', pirateSkeletonSpec, ship, sx, ship.y));
      }
      game.effects?.push({ x: player.x, y: player.y - 10, color: '#9ee0c9', count: 0, spread: 0,
        message: 'A cursed pirate ship is giving chase!' });
      return null;
    }
  }
  return 'No open water around your raft for a pirate ship.';
}

function rollSpawn(game, state, dt, random) {
  const { player, world } = game;
  const raft = player.onRaft ? raftList(world).find(r => r.id === player.raftId) : null;
  state.cooldown = Math.max(0, state.cooldown - dt);
  // Strict rule: the chance is exactly zero unless the player stands on or steers a raft.
  if (!raft || player.downed || player.health <= 0 || player.flightOrigin) {
    state.sailingRaftId = null;
    state.aboardTime = 0;
    state.rollTimer = T.spawnCheckSeconds;
    return;
  }
  if (state.sailingRaftId !== raft.id) {
    state.sailingRaftId = raft.id;
    state.aboardTime = 0;
    state.rollTimer = T.spawnCheckSeconds;
  }
  // Sailing time only builds up once the 20-minute break after the last encounter is over.
  if (state.cooldown > 0 || state.ship) {
    state.aboardTime = 0;
    return;
  }
  // The raft wind system already distinguishes real sailing from passive drift.
  // Stops pause the clock; switching rafts or disembarking resets it.
  if (raft.anchor?.lowered || !(raft.windRun > 0)) return;
  state.aboardTime += dt;
  if (state.aboardTime < T.minAboardSeconds) return;
  state.rollTimer -= dt;
  if (state.rollTimer > 0) return;
  state.rollTimer += T.spawnCheckSeconds;
  if (random() < pirateSpawnChance(state)) spawnPirateShip(game, random);
}

// --- Ending ---

function removeCrew(world, ship, effects, dust) {
  for (let i = world.mobs.length - 1; i >= 0; i--) {
    const mob = world.mobs[i];
    if (mob.pirateShipId !== ship.id) continue;
    if (dust && mob.health > 0) effects?.push({ x: mob.x, y: mob.y - 12, color: '#d9c9a6', count: 10, spread: 46 });
    world.mobs.splice(i, 1);
  }
}

function endEncounter(world, state) {
  if (state.ship) removeCrew(world, state.ship, null, false);
  state.ship = null;
  state.cooldown = T.encounterCooldown;
  state.aboardTime = 0;
}

/** Removes the ship, its crew and every cannonball (used when the player respawns). */
export function clearPirates(world) {
  const state = world?.pirates;
  if (!state) return;
  endEncounter(world, state);
  state.cannonballs.length = 0;
  state.blasts.length = 0;
}

function startSinking(game, state, ship) {
  ship.sinking = 0.0001;
  ship.boarding = false;
  ship.fuse = 0;
  removeCrew(game.world, ship, game.effects, true);
  game.effects?.push({ x: bowX(ship), y: ship.y, color: '#9ee0c9', count: 24, spread: 120,
    shake: { intensity: 5, duration: 0.6 },
    message: 'The captain falls! The cursed ship sinks and its crew crumbles to dust.' });
}

// --- Ship ---

function playerOnShip(world, ship, player) {
  if (!ship || ship.sinking) return false;
  const feet = player.y + player.height;
  return surfacesAt(world, player.x).some((s) => s.platform === ship && Math.abs(s.y - feet) <= 2);
}

// On the deck, jumping above it, or swimming right beside the hull to climb back up:
// the player is fighting the ship, not fleeing it.
function playerAboveShip(ship, player) {
  return player.x > ship.x - 3 * TILE && player.x < ship.x + shipLengthPx() + 3 * TILE &&
    player.y + player.height <= ship.waterY + 3 * TILE;
}

function pursuitTarget(world, ship, player, aboard) {
  const raftId = player.onRaft ? player.raftId : aboard ? ship.targetRaftId : null;
  const raft = raftId ? raftList(world).find((r) => r.id === raftId) : null;
  if (raft) {
    ship.targetRaftId = raft.id;
    return { ...raftSpan(raft), vx: raft.vx ?? 0, raft };
  }
  // Aboard with no raft to keep station by: hold course instead of chasing the player across the deck.
  if (aboard) return null;
  return { left: player.x - player.width / 2, right: player.x + player.width / 2, vx: player.dx ?? 0, raft: null };
}

// Coming about swaps bow and stern; the crew on deck keep their place relative to the hull.
function comeAbout(world, ship) {
  ship.facing = -ship.facing;
  const length = shipLengthPx();
  for (const mob of crewOf(world, ship)) {
    if (!mob.grounded || mob.platform !== ship.id || mob.atHelm) continue;
    mob.localX = length - mob.localX;
    if (mob.homeLocal !== undefined) mob.homeLocal = length - mob.homeLocal;
    mob.x = ship.x + mob.localX;
  }
}

function stepShip(game, state, ship, dt) {
  const { world, player } = game;
  const length = shipLengthPx();
  ship.age += dt;
  ship.recoil = Math.max(0, ship.recoil - dt);
  ship.leapTimer = Math.max(0, ship.leapTimer - dt);
  if (ship.sinking) {
    ship.sinking += dt;
    ship.y += 12 * dt;
    ship.vx *= Math.max(0, 1 - dt);
    ship.x += ship.vx * dt;
    if (ship.sinking >= SINK_SECONDS) endEncounter(world, state);
    return;
  }
  const onShip = playerOnShip(world, ship, player);
  const aboard = onShip || playerAboveShip(ship, player);
  const target = pursuitTarget(world, ship, player, aboard) ?? {
    left: ship.x - T.holdGap * TILE, right: ship.x - T.holdGap * TILE, vx: 0, raft: null, hold: true,
  };
  const side = target.hold ? -ship.facing : ship.x + length / 2 < (target.left + target.right) / 2 ? -1 : 1;
  const gap = target.hold ? 0 : side < 0 ? target.left - (ship.x + length) : ship.x - target.right;
  ship.gap = gap;

  // Give up once the player has left the sea for long enough, or is far out of reach.
  const engaged = player.onRaft || aboard || playerWaterborne(world, player);
  ship.offRaftTime = engaged ? 0 : ship.offRaftTime + dt;
  if (!ship.leaving && (ship.offRaftTime > T.giveUpSeconds || gap > T.despawnDistance * TILE || player.downed || player.health <= 0)) {
    ship.leaving = true;
    game.effects?.push({ x: player.x, y: player.y - 10, color: '#9ee0c9', count: 0, spread: 0,
      message: 'The pirate ship turns away into the mist.' });
  }
  if (ship.leaving && gap > (T.spawnDistance + 8) * TILE) {
    endEncounter(world, state);
    return;
  }

  // Bow toward the target, stern castle (and captain) at the far end. The ship never comes about
  // while the player is aboard or leaping around its deck, and only once the target has stayed
  // behind the stern for a moment, so the captain cannot jump from one end to the other mid-fight.
  const behind = !ship.leaving && !aboard && ship.facing !== -side;
  ship.turnTimer = behind ? (ship.turnTimer ?? 0) + dt : 0;
  if (ship.turnTimer >= TURN_SECONDS) {
    ship.turnTimer = 0;
    comeAbout(world, ship);
    if (shipBlocked(world, ship, ship.x)) comeAbout(world, ship);
  }
  const cap = gap > T.catchUpDistance * TILE ? T.catchUpSpeed : T.pursuitSpeed;
  const desiredX = side < 0 ? target.left - T.holdGap * TILE - length : target.right + T.holdGap * TILE;
  // With the captain away from the helm the ship drifts to a stop; he resumes the chase once back at the wheel.
  const captain = world.mobs.find((mob) => mob.pirateShipId === ship.id && mob.kind === 'pirate-captain');
  const helmed = captain?.atHelm !== false;
  const want = ship.leaving ? side * cap : target.hold || !helmed ? 0 : clamp(target.vx + (desiredX - ship.x) * 1.5, -cap, cap);
  const braking = Math.sign(want - ship.vx) !== Math.sign(ship.vx);
  const accel = T.shipAcceleration * (braking ? 2 : 1) * dt;
  ship.vx += clamp(want - ship.vx, -accel, accel);

  const startX = ship.x;
  const nextX = ship.x + ship.vx * dt;
  if (shipBlocked(world, ship, nextX)) ship.vx = 0;
  else ship.x = nextX;
  ship.moveX = ship.x - startX;
  ship.boarding = !ship.leaving && Boolean(target.raft) && gap <= T.boardingDistance * TILE;

  // Whoever stands on deck sails with the ship; a swimmer in its path is pushed aside, never trapped.
  if (onShip && !collidesTerrain(world, player.x + ship.moveX, player.y, player.height)) player.x += ship.moveX;
  if (shipRects(ship).length && collides(world, player.x, player.y, player.height) &&
      !collidesTerrain(world, player.x, player.y, player.height)) {
    const dir = Math.sign(ship.moveX) || (player.x < ship.x + length / 2 ? -1 : 1);
    for (let d = 1; d <= 4 * TILE; d++) {
      if (!collides(world, player.x + dir * d, player.y, player.height)) { player.x += dir * d; break; }
      if (!collides(world, player.x, player.y - d, player.height)) { player.y -= d; break; }
    }
  }
}

// --- Captain: stays at the helm and works the cannons ---

function cannonMuzzle(ship) {
  return { x: bowX(ship) + ship.facing * 4, y: ship.y - 7 };
}

function fireCannon(game, state, ship, random) {
  const { player } = game;
  const muzzle = cannonMuzzle(ship);
  const raft = player.onRaft ? raftList(game.world).find((r) => r.id === player.raftId) : null;
  let tx = player.x;
  const ty = player.y + player.height / 2;
  const flight = clamp(Math.abs(tx - muzzle.x) / T.cannonballSpeed, 0.55, 2.2);
  tx += (raft?.vx ?? player.dx ?? 0) * flight + (random() * 2 - 1) * T.cannonSpread;
  state.cannonballs.push({
    x: muzzle.x, y: muzzle.y, age: 0,
    vx: (tx - muzzle.x) / flight,
    vy: (ty - muzzle.y - 0.5 * T.cannonGravity * flight * flight) / flight,
  });
  ship.recoil = 0.35;
  game.effects?.push({ x: muzzle.x, y: muzzle.y, color: '#d8d2c6', count: 10, spread: 40, shake: { intensity: 2.5, duration: 0.2 } });
}

export function helmSpot(ship) {
  return { x: castleLeft(ship) + (T.castleLength * TILE) / 2, y: ship.y - 2 * TILE };
}

/** The player stands on the pirate deck, or is jumping above it, rather than on a raft or in the sea. */
export function playerBoardedShip(world, ship, player) {
  if (!ship || ship.sinking || player.onRaft) return false;
  return playerOnShip(world, ship, player) ||
    (player.x > ship.x && player.x < ship.x + shipLengthPx() && player.y + player.height <= ship.y + 2);
}

function pinToHelm(ship, captain) {
  const helm = helmSpot(ship);
  Object.assign(captain, {
    x: helm.x, y: helm.y, dx: 0, dy: 0, facing: ship.facing, grounded: true, platform: ship.id,
    localX: helm.x - ship.x, localY: helm.y - ship.y,
  });
}

// The captain works the cannons from the helm. Once the player sets foot on his deck he draws
// his cutlass and comes for them; when they flee he climbs back to the helm and the chase resumes.
function stepCaptain(game, state, ship, captain, dt, random) {
  const { world, player } = game;
  const spec = pirateCaptainSpec;
  captain.atHelm ??= true;
  captain.cooldown = Math.max(0, (captain.cooldown ?? 0) - dt);
  const targetable = !player.downed && player.health > 0 && !player.flightOrigin;
  const boarded = targetable && playerBoardedShip(world, ship, player);
  const stunned = captain.blind > 0 || captain.rooted > 0;

  if (captain.atHelm && boarded && !stunned) {
    captain.atHelm = false;
    captain.windup = 0;
    ship.fuse = 0;
    game.effects?.push({ x: captain.x, y: captain.y - 30, color: '#9ee0c9', count: 0, spread: 0,
      message: 'The captain leaves the helm and draws his cutlass!' });
  }

  if (captain.atHelm) {
    pinToHelm(ship, captain);
    if (ship.leaving || stunned) {
      ship.fuse = 0;
      captain.windup = 0;
      return;
    }
    ship.cannonTimer = Math.max(0, ship.cannonTimer - dt);
    if (ship.fuse > 0) {
      ship.fuse = Math.max(0, ship.fuse - dt);
      captain.windup = ship.fuse;
      if (ship.fuse === 0) {
        fireCannon(game, state, ship, random);
        ship.cannonTimer = T.cannonCooldown * (0.8 + random() * 0.4);
      }
      return;
    }
    const ahead = (player.x - bowX(ship)) * ship.facing > 0;
    if (targetable && ahead && ship.cannonTimer === 0 && Math.abs(player.x - bowX(ship)) <= T.cannonRange * TILE) {
      ship.fuse = T.cannonWindup;
      captain.windup = ship.fuse;
    }
    return;
  }

  let walk = 0;
  if (captain.grounded && !stunned) {
    if (boarded || captain.windup > 0) {
      walk = meleeIntent(game, captain, spec, T.captainWindup, T.captainCooldown, 'Cut down by the squid-faced captain!', dt, T.captainHitReach);
    } else {
      // Back to the helm: once there, he takes the wheel again.
      const helm = helmSpot(ship);
      if (Math.abs(helm.x - captain.x) <= 3 && Math.abs(helm.y - captain.y) <= 2) {
        captain.atHelm = true;
        ship.cannonTimer = Math.max(ship.cannonTimer, T.cannonWindup);
        pinToHelm(ship, captain);
        return;
      }
      walk = clamp((helm.x - captain.x) * 6, -spec.speed, spec.speed);
    }
  }
  // Cursed: if he goes overboard he is back at the helm.
  if (moveCrew(game, ship, captain, spec, walk, dt, { climb: 2 })) {
    captain.atHelm = true;
    pinToHelm(ship, captain);
  }
}

// --- Skeleton crew: man the deck, leap across when close, then fight hand to hand ---

function playerPlatformId(world, ship, player) {
  if (player.onRaft && player.raftId) return player.raftId;
  return playerOnShip(world, ship, player) ? ship.id : null;
}

function landingSpot(world, ship, platformId, fromX) {
  const platform = platformById(world, ship, platformId);
  if (!platform) return null;
  if (platform === ship) {
    const deck = mainDeck(ship);
    return { x: clamp(fromX, deck.left + 6, deck.right - 6), y: ship.y, platform };
  }
  const spots = [];
  for (const cell of platform.cells) {
    if (hasCell(platform, cell.c, cell.r - 1) || hasCell(platform, cell.c, cell.r - 2)) continue;
    spots.push({ x: platform.x + (cell.c + 0.5) * TILE, y: platform.y + cell.r * TILE, platform });
  }
  spots.sort((a, b) => Math.abs(a.x - fromX) - Math.abs(b.x - fromX) || b.y - a.y);
  return spots[0] ?? null;
}

function land(mob, surface) {
  mob.y = surface.y;
  mob.dy = 0;
  mob.grounded = true;
  mob.leaping = false;
  mob.platform = surface.platform?.id ?? null;
  if (surface.platform) {
    mob.localX = mob.x - surface.platform.x;
    mob.localY = surface.y - surface.platform.y;
  }
}

function leap(mob, spot, ship) {
  const distance = Math.abs(spot.x - mob.x);
  const flight = clamp(distance / 130, 0.45, 0.85);
  mob.dx = (spot.x - mob.x) / flight + (spot.platform.vx ?? 0);
  mob.dy = (spot.y - mob.y - 0.5 * GRAVITY * flight * flight) / flight;
  mob.grounded = false;
  mob.leaping = true;
  mob.platform = null;
  mob.facing = Math.sign(spot.x - mob.x) || mob.facing;
  ship.leapTimer = T.leapInterval;
}

function sinkSkeleton(world, mob, effects) {
  const index = world.mobs.indexOf(mob);
  if (index >= 0 && effects) queueCreatureSound(world, mob, 'death');
  if (index >= 0) world.mobs.splice(index, 1);
  effects?.push({ x: mob.x, y: mob.y - 6, color: '#bfe6f5', count: 10, spread: 40, message: 'A pirate skeleton sank like a stone.' });
}

// Shared deck physics for the crew and the captain: ride the raft or ship underfoot, walk, step up,
// stop at edges, fall and land. A body the hull sweeps into climbs onto the deck instead of sticking inside it.
// Returns true when the body has dropped into the sea.
function moveCrew(game, ship, mob, spec, walk, dt, { climb = 1 } = {}) {
  const { world } = game;
  if (mob.grounded && mob.dy < -1) {
    mob.grounded = false;
    mob.platform = null;
  }
  if (mob.grounded && mob.platform) {
    const platform = platformById(world, ship, mob.platform);
    if (platform) {
      const x = platform.x + mob.localX;
      const y = platform.y + mob.localY;
      if (!bodyBlocked(world, x, y, spec)) mob.x = x;
      mob.y = y;
    } else {
      mob.grounded = false;
      mob.platform = null;
    }
  }
  if (shipHitsBox(world, mob.x - spec.width / 2, mob.y - spec.height, mob.x + spec.width / 2, mob.y)) {
    const deck = surfacesAt(world, mob.x).filter((s) => s.platform === ship).sort((a, b) => a.y - b.y)[0];
    if (deck) {
      // Over the hull: climb up onto the deck (or the stern castle) right above.
      land(mob, deck);
      mob.dx = 0;
    } else {
      // Beside it, just grazed by bow or stern: step clear sideways.
      const left = ship.x;
      const right = ship.x + shipLengthPx();
      mob.x = mob.x < (left + right) / 2 ? Math.min(mob.x, left - spec.width / 2 - 0.05) : Math.max(mob.x, right + spec.width / 2 + 0.05);
      const platform = platformById(world, ship, mob.platform);
      if (mob.grounded && platform) mob.localX = mob.x - platform.x;
    }
  }

  if (mob.grounded) {
    const speed = mob.flee > 0 ? mob.dx : walk;
    if (mob.flee > 0) mob.dx *= Math.max(0, 1 - 5 * dt);
    else mob.dx = walk;
    if (speed) {
      mob.facing = mob.flee > 0 ? mob.facing : Math.sign(speed);
      const nextX = mob.x + speed * dt;
      if (bodyBlocked(world, nextX, mob.y, spec)) {
        // Step up onto a ledge up to `climb` blocks high; otherwise stop at the wall.
        const rise = climb * TILE + 2;
        if (!mob.flee && !bodyBlocked(world, mob.x, mob.y - rise, spec) && !bodyBlocked(world, nextX, mob.y - rise, spec)) {
          mob.dy = -Math.sqrt(2 * GRAVITY * (rise + 6));
          mob.grounded = false;
          mob.platform = null;
        }
      } else {
        const support = supportAt(world, nextX, mob.y);
        // Walking crew stop at the edge, but may drop to a lower floor right below (off the stern castle);
        // a staggered one can be knocked overboard.
        const drop = !support && surfacesAt(world, nextX).some((s) => s.y > mob.y && s.y <= mob.y + climb * TILE + 4);
        if (drop && !mob.flee) {
          // Walk on until the whole body is past the ledge, then drop clear of the wall below it.
          mob.x = nextX;
          const behind = supportAt(world, nextX - Math.sign(speed) * (spec.width / 2 + 0.1), mob.y);
          const platform = platformById(world, ship, mob.platform);
          if (behind && platform) mob.localX = mob.x - platform.x;
          else if (!behind) {
            mob.grounded = false;
            mob.platform = null;
            mob.dx = 0;
          }
        } else if (support || mob.flee > 0) {
          mob.x = nextX;
          if (support) land(mob, support);
          else {
            mob.grounded = false;
            mob.platform = null;
          }
        }
      }
    }
    const footing = (x) => supportAt(world, x, mob.y);
    if (mob.grounded && !footing(mob.x) && !footing(mob.x - spec.width / 2 + 0.1) && !footing(mob.x + spec.width / 2 - 0.1)) {
      mob.grounded = false;
      mob.platform = null;
    }
  }

  if (!mob.grounded) {
    // Blocked mid-jump: keep the run-up so the body clears the ledge once high enough.
    const nextX = mob.x + mob.dx * dt;
    if (!bodyBlocked(world, nextX, mob.y, spec)) mob.x = nextX;
    const prev = mob.y;
    mob.dy = Math.min(mob.dy + GRAVITY * dt, 420);
    const nextY = mob.y + mob.dy * dt;
    if (mob.dy < 0 && bodyBlocked(world, mob.x, nextY, spec)) mob.dy = 0;
    else mob.y = nextY;
    if (mob.dy > 0) {
      const crossed = surfacesAt(world, mob.x)
        .filter((s) => s.y >= prev - 3 && s.y <= mob.y)
        .sort((a, b) => a.y - b.y)[0];
      if (crossed) {
        land(mob, crossed);
        if (!mob.flee) mob.dx = 0;
      }
    }
  }
  return !mob.grounded && (waterTileAt(world, Math.floor(mob.x / TILE), Math.floor((mob.y - 4) / TILE)) || mob.y > ROWS * TILE);
}

// Melee for anyone on deck: close in, wind up, strike if the player is still in reach. Returns the walk speed.
// `sweep` is a wide cut that lands on either side within that many px (used by the captain), so a
// player pressed against him or slipping past during the wind-up is still hit.
function meleeIntent(game, mob, spec, windup, cooldown, message, dt, sweep = 0) {
  const { player } = game;
  const deltaX = player.x - mob.x;
  const feetGap = Math.abs(player.y + player.height - mob.y);
  if (mob.windup > 0) {
    mob.windup = Math.max(0, mob.windup - dt);
    if (mob.windup === 0) {
      mob.cooldown = cooldown;
      const inFront = Math.abs(deltaX) <= spec.reach + 4 && feetGap <= 22 && Math.sign(deltaX || mob.facing) === mob.facing;
      const swept = sweep > 0 && Math.abs(deltaX) <= sweep && feetGap <= spec.height;
      if (inFront || swept) {
        if (swept) mob.facing = deltaX >= 0 ? 1 : -1;
        hurtPlayer(player, spec.damage, mob.facing, message, '#d88e6d', game.effects);
      }
    }
    return 0;
  }
  mob.facing = deltaX >= 0 ? 1 : -1;
  if (Math.abs(deltaX) <= spec.reach && feetGap <= 22) {
    if (mob.cooldown === 0) mob.windup = windup;
    return 0;
  }
  return mob.facing * spec.speed;
}

function stepSkeleton(game, ship, mob, dt) {
  const { world, player } = game;
  const spec = pirateSkeletonSpec;
  mob.cooldown = Math.max(0, (mob.cooldown ?? 0) - dt);
  // A hit staggers briefly; a skeleton knocked off the deck falls into the sea.
  mob.flee = Math.min(mob.flee ?? 0, 0.45);

  let walk = 0;
  const stunned = mob.blind > 0 || mob.rooted > 0;
  if (mob.grounded && !stunned && mob.flee <= 0) {
    const targetable = !player.downed && player.health > 0 && !player.flightOrigin;
    const mine = mob.platform;
    const theirs = targetable ? playerPlatformId(world, ship, player) : null;
    if (mob.windup > 0 || (theirs && mine === theirs)) {
      walk = meleeIntent(game, mob, spec, T.skeletonWindup, T.skeletonCooldown, 'Slashed by a pirate skeleton!', dt);
    } else if (theirs) {
      // Chase the player across: from the ship once alongside, or from raft to raft when the player hops away.
      const spot = landingSpot(world, ship, theirs, mob.x);
      if (spot) {
        const reach = Math.abs(spot.x - mob.x);
        if (reach <= T.leapRange * TILE && ship.leapTimer === 0 && mine !== spot.platform.id) leap(mob, spot, ship);
        else if (ship.boarding || mine !== ship.id) walk = Math.sign(spot.x - mob.x) * spec.speed;
      }
    } else if (mine === ship.id) {
      // Wait at the rail facing the prey.
      mob.facing = player.x >= mob.x ? 1 : -1;
      const deck = mainDeck(ship);
      const post = clamp(ship.x + mob.homeLocal, deck.left + 8, deck.right - 8);
      if (Math.abs(post - mob.x) > 4 && !ship.boarding) walk = Math.sign(post - mob.x) * spec.speed * 0.5;
    }
  }
  // Skeletons cannot swim: off the deck and into the water they go down for good.
  if (moveCrew(game, ship, mob, spec, walk, dt)) sinkSkeleton(world, mob, mob.y > ROWS * TILE ? null : game.effects);
}

// --- Cannonballs and blasts ---

function surfaceY(world, x, y) {
  const tx = Math.floor(x / TILE);
  let ty = Math.floor(y / TILE);
  while (ty > 0 && waterTileAt(world, tx, ty - 1)) ty--;
  return ty * TILE;
}

/** Fiery blast on the raft, the ship, rock or the player: damage and knockback within the radius. */
export function cannonExplosion(game, x, y) {
  const { world, player } = game;
  const state = pirateState(world);
  const ship = state.ship;
  state.blasts.push({ kind: 'fire', x, y, age: 0, life: 0.75 });
  const centerY = player.y + player.height / 2;
  const reach = T.explosionRadius + player.width / 2;
  const distance = Math.hypot(player.x - x, centerY - y);
  let message;
  if (distance <= reach && !player.flightOrigin && !player.downed) {
    const strength = 1 - 0.5 * clamp(distance / reach, 0, 1);
    const dir = Math.sign(player.x - x) || (ship?.facing ?? 1);
    if (!(player.hurt > 0)) {
      player.hurt = 1;
      const lost = takeDamage(player, Math.round(T.cannonDamage * strength));
      message = 'Blasted by a cannonball! −' + lost + ' health';
    }
    player.dx = dir * T.explosionKnockback * strength;
    player.dy = -T.explosionKnockback * 0.75 * strength;
    player.grounded = false;
  }
  // The cursed crew shrug off their own captain's shots, so a boarding party is never blown overboard.
  game.effects?.push({ x, y, color: '#ff9a3c', count: 18, spread: 96, shake: { intensity: 7, duration: 0.35 }, ...(message ? { message } : {}) });
}

/**
 * Water geyser where a cannonball lands in the sea: no fire. A swimmer the ball lands on takes the
 * full cannon damage; anyone a little further away is only lifted by the geyser.
 */
export function cannonSplash(game, x, y) {
  const { world, player } = game;
  const state = pirateState(world);
  const top = surfaceY(world, x, y);
  state.blasts.push({ kind: 'splash', x, y: top, age: 0, life: 1.1 });
  // Distance from the impact to the nearest point of the player's body.
  const nearX = clamp(x, player.x - player.width / 2, player.x + player.width / 2);
  const nearY = clamp(top, player.y, player.y + player.height);
  const distance = Math.hypot(nearX - x, nearY - top);
  let message;
  if (distance <= T.splashHitRadius && !player.flightOrigin && !player.downed && !(player.hurt > 0)) {
    player.hurt = 1;
    const lost = takeDamage(player, T.cannonDamage);
    message = 'A cannonball hit you in the water! −' + lost + ' health';
  }
  if (distance <= T.splashRadius && !player.isSailingOnRaft) {
    player.dy = Math.min(player.dy, -150);
    player.grounded = false;
  }
  game.effects?.push({ x, y: top, color: '#cdeffd', count: 14, spread: 70, ...(message ? { message } : {}) });
}

function ballHitsPlayer(player, x, y) {
  const left = player.x - player.width / 2 - 3;
  const right = player.x + player.width / 2 + 3;
  return !player.flightOrigin && !player.downed && x >= left && x <= right && y >= player.y - 3 && y <= player.y + player.height + 3;
}

function stepCannonballs(game, state, dt) {
  const { world, player } = game;
  for (let i = state.cannonballs.length - 1; i >= 0; i--) {
    const ball = state.cannonballs[i];
    ball.age += dt;
    const steps = Math.max(1, Math.ceil((Math.hypot(ball.vx, ball.vy) * dt) / 4));
    let impact = null;
    for (let s = 0; s < steps && !impact; s++) {
      const h = dt / steps;
      ball.vy += T.cannonGravity * h;
      ball.x += ball.vx * h;
      ball.y += ball.vy * h;
      const tx = Math.floor(ball.x / TILE);
      const ty = Math.floor(ball.y / TILE);
      if (ballHitsPlayer(player, ball.x, ball.y)) impact = 'fire';
      else if (raftAt(world, ball.x, ball.y - 3, 6, 6)) impact = 'fire';
      else if (ball.age > 0.3 && shipHitsBox(world, ball.x - 3, ball.y - 3, ball.x + 3, ball.y + 3)) impact = 'fire';
      else if (solidAt(world, tx, ty)) impact = 'fire';
      else if (waterTileAt(world, tx, ty)) impact = 'splash';
    }
    if (impact === 'fire') cannonExplosion(game, ball.x, ball.y);
    else if (impact === 'splash') cannonSplash(game, ball.x, ball.y);
    if (impact || ball.age > 6 || ball.y > ROWS * TILE || ball.x < 0 || ball.x > COLS * TILE) state.cannonballs.splice(i, 1);
  }
  for (let i = state.blasts.length - 1; i >= 0; i--) {
    state.blasts[i].age += dt;
    if (state.blasts[i].age >= state.blasts[i].life) state.blasts.splice(i, 1);
  }
}

// --- Frame ---

/** Rolls the raft-only spawn, then moves the ship, its crew and every cannonball. Runs after the rafts move. */
export function stepPirates(game, dt, random = Math.random) {
  const { world } = game;
  if (!world?.mobs) return;
  const state = pirateState(world);
  state.manned = mannedRafts(game);
  rollSpawn(game, state, dt, random);
  const ship = state.ship;
  if (ship) {
    stepShip(game, state, ship, dt);
    if (state.ship === ship && !ship.sinking) {
      const captain = world.mobs.find((mob) => mob.pirateShipId === ship.id && mob.kind === 'pirate-captain');
      if (!captain || captain.health <= 0) startSinking(game, state, ship);
      else {
        stepCaptain(game, state, ship, captain, dt, random);
        for (const mob of crewOf(world, ship)) {
          if (mob.kind === 'pirate-skeleton' && mob.health > 0) stepSkeleton(game, ship, mob, dt);
        }
      }
    }
  }
  stepCannonballs(game, state, dt);
}

/** Encounter flag for other systems and the HUD. */
export function pirateEncounterActive(world) {
  const ship = activeShip(world);
  return Boolean(ship && !ship.sinking && !ship.leaving);
}
