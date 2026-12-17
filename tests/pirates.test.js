import assert from 'node:assert/strict';
import test from 'node:test';
import { RAFT_HELM, RAFT_LOG } from '../src/content.js';
import { damageMob, targetMobAt } from '../src/gameplay/mobs.js';
import { PIRATE_TUNING, shipRects, shipLengthPx } from '../src/gameplay/pirate-body.js';
import {
  cannonExplosion, cannonSplash, clearPirates, pirateEncounterActive, pirateSpawnChance, pirateState, spawnPirateShip, stepPirates,
} from '../src/gameplay/pirates.js';
import { decodeSave, encodeSave } from '../src/save.js';
import { placeOnRaft, toggleRaftHelm } from '../src/gameplay/raft.js';
import { createGame, stepGame } from '../src/gameplay/simulation.js';
import { solidAt, waterTileAt } from '../src/world.js';
import { COLS, TILE, WATER_ROW } from '../src/world/generation.js';

// Open sea with room for a raft and a ship on both sides of it.
function openSea(world, fromTx, reach = 48) {
  for (let tx = fromTx; tx < COLS - reach - 2; tx++) {
    let open = true;
    for (let c = -reach; c <= reach && open; c++) {
      open = waterTileAt(world, tx + c, WATER_ROW) && !solidAt(world, tx + c, WATER_ROW - 1) && waterTileAt(world, tx + c, WATER_ROW + 1);
    }
    if (open) return tx;
  }
  throw new Error('no open sea');
}

function raftAtSea(logs = 6) {
  const game = createGame();
  const tx = openSea(game.world, Math.floor(game.player.x / TILE) + 20);
  game.inventory.hotbar[0] = { id: RAFT_LOG.id, count: 40 };
  const hover = (x) => Object.assign(game.player, { x, y: WATER_ROW * TILE - 60, dx: 0, dy: 0 });
  hover(tx * TILE);
  assert.equal(placeOnRaft(game, 0, (tx + 0.5) * TILE, WATER_ROW * TILE + 4).ok, true);
  const raft = game.world.rafts.at(-1);
  for (let i = 1; i < logs; i++) {
    hover(raft.x + i * TILE);
    assert.equal(placeOnRaft(game, 0, raft.x + (i + 0.5) * TILE, raft.y + 8).ok, true);
  }
  Object.assign(game.player, { x: raft.x + 2.5 * TILE, y: raft.y - game.player.height - 4, dx: 0, dy: 0 });
  for (let i = 0; i < 30; i++) stepGame(game, {}, 1 / 60);
  assert.equal(game.player.onRaft, true);
  return { game, raft };
}

function addHelm(game, raft, c = 0) {
  game.inventory.hotbar[1] = { id: RAFT_HELM.id, count: 1 };
  assert.equal(placeOnRaft(game, 1, raft.x + (c + 0.5) * TILE, raft.y - 8).ok, true);
}

function overlapsRaft(ship, raft) {
  return shipRects(ship).some((r) => raft.cells.some((cell) => {
    const cx = raft.x + cell.c * TILE;
    const cy = raft.y + cell.r * TILE;
    return cx + TILE > r.left + 0.01 && cx < r.right - 0.01 && cy + TILE > r.top + 0.01 && cy < r.bottom - 0.01;
  }));
}

function withRandom(value, run) {
  const original = Math.random;
  Math.random = () => value;
  try { return run(); } finally { Math.random = original; }
}

test('pirate ships never spawn while the player is off a raft', () => {
  const { game, raft } = raftAtSea();
  // Swim beside the raft with a spawn roll that would always succeed.
  Object.assign(game.player, { x: raft.x - 3 * TILE, y: WATER_ROW * TILE + 2 * TILE, dx: 0, dy: 0 });
  withRandom(0, () => {
    for (let i = 0; i < 60 * (PIRATE_TUNING.minAboardSeconds + 10); i++) {
      stepGame(game, {}, 1 / 60);
      assert.ok(!game.player.onRaft);
    }
  });
  assert.equal(pirateState(game.world).ship, null);
  assert.equal(spawnPirateShip(game), 'Board a raft first: pirates only hunt sailors.');
});

test('natural pirate spawns require 60 seconds of sailing, not idle time aboard', () => {
  const { game, raft } = raftAtSea();
  const state = pirateState(game.world);
  assert.equal(PIRATE_TUNING.minAboardSeconds, 60);
  const advance = (seconds) => {
    for (let i = 0; i < seconds * 4; i++) stepPirates(game, 0.25, () => 0);
  };
  advance(70);
  assert.equal(state.ship, null);
  assert.equal(state.aboardTime, 0);
  raft.windRun = 5;
  advance(30);
  assert.equal(state.ship, null);
  raft.anchor = { lowered: true };
  advance(70);
  assert.equal(state.aboardTime, 30);
  assert.equal(state.ship, null);
  raft.anchor.lowered = false;
  advance(29.75);
  assert.equal(state.ship, null);
  advance(0.25);
  assert.ok(pirateSpawnChance(state) > 0);
  advance(0.75);
  const ship = pirateState(game.world).ship;
  assert.ok(ship, 'ship spawned');
  assert.equal(pirateEncounterActive(game.world), true);
  const crew = game.world.mobs.filter((mob) => mob.pirateShipId === ship.id);
  assert.equal(crew.filter((mob) => mob.kind === 'pirate-captain').length, 1);
  assert.equal(crew.filter((mob) => mob.kind === 'pirate-skeleton').length, PIRATE_TUNING.crewSize);
});

test('the ship chases a fleeing raft and never clips through it, even when rammed', () => {
  const { game, raft } = raftAtSea();
  addHelm(game, raft, 0);
  assert.equal(spawnPirateShip(game, () => 0.9, 20), null);
  const ship = pirateState(game.world).ship;
  const shipIsWest = ship.x < raft.x;
  const flee = shipIsWest ? { right: true } : { left: true };
  Object.assign(game.player, { x: raft.x + 0.5 * TILE + 9, y: raft.y - game.player.height });
  assert.ok(toggleRaftHelm(game).startsWith('Sailing'));
  let worstGap = 0;
  for (let i = 0; i < 60 * 15; i++) {
    stepGame(game, flee, 1 / 60);
    game.player.health = 100;
    worstGap = Math.max(worstGap, ship.gap);
    assert.equal(overlapsRaft(ship, raft), false);
  }
  assert.equal(pirateState(game.world).ship, ship, 'still hunting');
  assert.ok(worstGap < (PIRATE_TUNING.catchUpDistance + 6) * TILE, 'gap stays bounded: ' + worstGap / TILE);
  // Turn around and ram the ship: the raft stops at its hull.
  const ram = shipIsWest ? { left: true } : { right: true };
  for (let i = 0; i < 60 * 12; i++) {
    stepGame(game, ram, 1 / 60);
    game.player.health = 100;
    assert.equal(overlapsRaft(ship, raft), false);
  }
});

test('alongside the raft the skeletons leap aboard and attack in melee', () => {
  const { game, raft } = raftAtSea(8);
  assert.equal(spawnPirateShip(game, () => 0.9, 6), null);
  const ship = pirateState(game.world).ship;
  ship.cannonTimer = 999; // isolate the melee boarding
  let boarded = 0;
  let slashed = false;
  let alongside = false;
  for (let i = 0; i < 60 * 14; i++) {
    const before = game.player.health;
    stepGame(game, {}, 1 / 60);
    if (game.player.health < before) slashed = true;
    alongside ||= ship.boarding;
    game.player.health = 100;
    boarded = Math.max(boarded, game.world.mobs.filter((mob) => mob.kind === 'pirate-skeleton' && mob.platform === raft.id).length);
    assert.equal(overlapsRaft(ship, raft), false);
  }
  assert.ok(alongside, 'ship pulled alongside');
  assert.ok(boarded >= 2, 'skeletons boarded: ' + boarded);
  assert.ok(slashed, 'a boarder hit the player');
  // Boarders are ordinary targets for the player's weapons and die for good.
  const boarder = game.world.mobs.find((mob) => mob.kind === 'pirate-skeleton');
  if (boarder) {
    damageMob(game.world, boarder, 99, 0, 0, game.effects);
    assert.equal(game.world.mobs.includes(boarder), false);
  }
});

test('cannonballs explode in fire on the raft and burst into a geyser on the water', () => {
  const { game, raft } = raftAtSea();
  assert.equal(spawnPirateShip(game, () => 0.9, 20), null);
  const state = pirateState(game.world);
  const { player } = game;
  const health = player.health;
  cannonExplosion(game, player.x - 6, player.y + player.height);
  assert.equal(state.blasts.at(-1).kind, 'fire');
  assert.ok(player.health < health, 'blast hurts');
  assert.ok(player.dx > 0 && player.dy < 0, 'blast knocks back and up');

  player.hurt = 0;
  const after = player.health;
  cannonSplash(game, raft.x - 8 * TILE, WATER_ROW * TILE + 6);
  assert.equal(state.blasts.at(-1).kind, 'splash');
  assert.equal(state.blasts.at(-1).y, WATER_ROW * TILE, 'geyser rises from the surface');
  assert.equal(player.health, after, 'a splash far away does no damage');

  // A real shot from the captain ends in one of the two blasts.
  const ship = state.ship;
  ship.cannonTimer = 0;
  player.hurt = 0;
  state.blasts.length = 0;
  for (let i = 0; i < 60 * 4 && !state.blasts.length; i++) {
    stepGame(game, {}, 1 / 60);
    game.player.health = 100;
  }
  assert.ok(state.blasts.length, 'the cannon fired and the ball landed');
});

test('killing the captain sinks the ship and ends the encounter', () => {
  const { game } = raftAtSea();
  assert.equal(spawnPirateShip(game, () => 0.9, 14), null);
  const state = pirateState(game.world);
  const ship = state.ship;
  const captain = game.world.mobs.find((mob) => mob.kind === 'pirate-captain');
  assert.equal(targetMobAt(game, captain.x, captain.y - 15), null, 'out of reach from the raft');
  damageMob(game.world, captain, 999, 0, 0, game.effects);
  stepGame(game, {}, 1 / 60);
  assert.ok(ship.sinking > 0);
  assert.equal(game.world.mobs.some((mob) => mob.pirateCrew), false, 'the crew crumbles');
  assert.equal(shipRects(ship).length, 0, 'a sinking hull no longer blocks anyone');
  for (let i = 0; i < 60 * 5; i++) stepGame(game, {}, 1 / 60);
  assert.equal(state.ship, null);
  assert.equal(state.cooldown > 0, true);
  assert.equal(spawnPirateShip(game, () => 0.9) === null, true, 'a forced spawn ignores the cooldown');
  clearPirates(game.world);
  assert.equal(state.ship, null);
  assert.equal(game.world.mobs.some((mob) => mob.pirateCrew), false);
  assert.ok(shipLengthPx() > 0);
});

test('boarding the ship draws the captain from the helm to fight, without turning the ship around', () => {
  const { game, raft } = raftAtSea();
  assert.equal(spawnPirateShip(game, () => 0.9, 6), null);
  const ship = pirateState(game.world).ship;
  ship.cannonTimer = 999;
  for (const mob of game.world.mobs.filter((m) => m.kind === 'pirate-skeleton')) game.world.mobs.splice(game.world.mobs.indexOf(mob), 1);
  for (let i = 0; i < 240; i++) stepGame(game, {}, 1 / 60);
  const facing = ship.facing;
  const captain = game.world.mobs.find((mob) => mob.kind === 'pirate-captain');
  assert.equal(captain.atHelm, true);
  // Board the main deck near the bow, then jump and pace both ways.
  const deckX = ship.facing > 0 ? ship.x + shipLengthPx() - 2 * TILE : ship.x + 2 * TILE;
  Object.assign(game.player, { x: deckX, y: ship.y - game.player.height, dx: 0, dy: 0 });
  let left = false;
  let cut = false;
  for (let i = 0; i < 60 * 10; i++) {
    // Jump and pace about for four seconds, then stand and fight.
    const pace = i >= 240 ? {} : Math.floor(i / 50) % 2 ? { left: true } : { right: true };
    const before = game.player.health;
    stepGame(game, { jump: i < 240 && i % 30 < 4, ...pace }, 1 / 60);
    if (game.player.health < before) cut = true;
    game.player.health = 100;
    game.player.hurt = 0;
    if (game.player.x < ship.x + 4 * TILE) game.player.x = ship.x + 5 * TILE;
    if (game.player.x > ship.x + shipLengthPx() - TILE) game.player.x = ship.x + shipLengthPx() - 2 * TILE;
    if (game.player.y + game.player.height > ship.y + 2) Object.assign(game.player, { y: ship.y - game.player.height, dy: 0 });
    left ||= !captain.atHelm;
    assert.equal(ship.facing, facing, 'ship came about at frame ' + i);
    assert.equal(game.world.mobs.includes(captain), true);
    const inHull = shipRects(ship).find((r) => captain.x + 7 > r.left && captain.x - 7 < r.right && captain.y > r.top + 0.5 && captain.y - 30 < r.bottom);
    assert.equal(inHull, undefined, 'captain never inside the hull: ' + JSON.stringify({ frame: i,
      x: captain.x - inHull?.left, right: inHull?.right - captain.x, y: captain.y - inHull?.top, atHelm: captain.atHelm, grounded: captain.grounded, dy: captain.dy }));
  }
  assert.ok(left, 'the captain left the helm');
  assert.ok(cut, 'the captain attacked in melee');
  assert.equal(ship.fuse, 0, 'no cannon fire while he is away from the helm');

  // Flee back to the raft: he climbs back to the helm and the cannon fires again.
  Object.assign(game.player, { x: raft.x + 2.5 * TILE, y: raft.y - game.player.height - 2, dx: 0, dy: 0 });
  ship.cannonTimer = 0;
  let back = false;
  let fired = false;
  for (let i = 0; i < 60 * 12 && !fired; i++) {
    stepGame(game, {}, 1 / 60);
    game.player.health = 100;
    back ||= captain.atHelm;
    fired = back && pirateState(game.world).cannonballs.length > 0;
  }
  assert.ok(back, 'back at the helm');
  assert.ok(fired, 'firing again');
});

test('the ship follows a swimmer and a cannonball landing on them in the sea hurts', () => {
  const { game, raft } = raftAtSea();
  assert.equal(spawnPirateShip(game, () => 0.9, 20), null);
  const ship = pirateState(game.world).ship;
  ship.cannonTimer = 999;
  // Swim away from the raft, away from the ship.
  const away = ship.x < raft.x ? 1 : -1;
  Object.assign(game.player, { x: raft.x + (away > 0 ? 12 : -6) * TILE, y: WATER_ROW * TILE + 2, dx: 0, dy: 0 });
  const start = ship.x;
  for (let i = 0; i < 60 * (PIRATE_TUNING.giveUpSeconds + 5); i++) {
    stepGame(game, {}, 1 / 60);
    game.player.health = 100;
    game.player.oxygen = 999;
    if (game.player.y > WATER_ROW * TILE + 4) game.player.y = WATER_ROW * TILE + 2;
  }
  assert.equal(pirateState(game.world).ship, ship, 'still hunting a swimmer');
  assert.equal(ship.leaving, false);
  assert.ok((ship.x - start) * away > 6 * TILE, 'sailed after the swimmer');

  const health = game.player.health;
  game.player.hurt = 0;
  cannonSplash(game, game.player.x + 4, WATER_ROW * TILE + 3);
  assert.ok(game.player.health < health, 'a ball landing on a swimmer hurts');
  assert.equal(pirateState(game.world).blasts.at(-1).kind, 'splash', 'still a water burst, not fire');
});

test('skeletons swept by the hull climb onto its deck instead of sticking inside it', () => {
  const { game, raft } = raftAtSea(6);
  assert.equal(spawnPirateShip(game, () => 0.1, 6), null);
  const ship = pirateState(game.world).ship;
  ship.cannonTimer = 999;
  for (let i = 0; i < 60 * 6; i++) { stepGame(game, {}, 1 / 60); game.player.health = 100; }
  const boarders = game.world.mobs.filter((m) => m.kind === 'pirate-skeleton' && m.platform === raft.id);
  assert.ok(boarders.length >= 1, 'skeletons boarded');
  // The player swims off; the empty raft no longer stops the hull, which sails over it.
  Object.assign(game.player, { x: raft.x + 20 * TILE * (ship.x < raft.x ? 1 : -1), y: WATER_ROW * TILE + 2, dx: 0, dy: 0 });
  pirateState(game.world).ship.targetRaftId = null;
  for (let i = 0; i < 60 * 8; i++) {
    stepGame(game, {}, 1 / 60);
    game.player.health = 100;
    game.player.oxygen = 999;
    if (game.player.y > WATER_ROW * TILE + 4) game.player.y = WATER_ROW * TILE + 2;
    for (const mob of game.world.mobs.filter((m) => m.kind === 'pirate-skeleton')) {
      const stuck = shipRects(ship).find((r) => mob.x + 5 > r.left + 0.01 && mob.x - 5 < r.right - 0.01 && mob.y > r.top + 0.5 && mob.y - 24 < r.bottom);
      assert.equal(stuck, undefined, 'skeleton inside the hull at frame ' + i + ': ' + JSON.stringify({
        x: mob.x - stuck?.left, right: stuck?.right - mob.x, y: mob.y - stuck?.top, grounded: mob.grounded, onShip: mob.platform === ship.id, dy: mob.dy, flee: mob.flee }));
    }
  }
});

test('the ship sails through empty rafts but never through a raft with someone aboard', () => {
  const { game, raft } = raftAtSea(5);
  // An empty raft between the ship and the player's raft.
  game.inventory.hotbar[0] = { id: RAFT_LOG.id, count: 10 };
  const emptyTx = Math.floor(raft.x / TILE) - 14;
  const keep = { x: game.player.x, y: game.player.y };
  Object.assign(game.player, { x: emptyTx * TILE, y: WATER_ROW * TILE - 60 });
  assert.equal(placeOnRaft(game, 0, (emptyTx + 0.5) * TILE, WATER_ROW * TILE + 4).ok, true);
  const empty = game.world.rafts.at(-1);
  for (let i = 1; i < 4; i++) {
    Object.assign(game.player, { x: empty.x + i * TILE, y: WATER_ROW * TILE - 60 });
    assert.equal(placeOnRaft(game, 0, empty.x + (i + 0.5) * TILE, empty.y + 8).ok, true);
  }
  Object.assign(game.player, { ...keep, dx: 0, dy: 0 });
  for (let i = 0; i < 30; i++) stepGame(game, {}, 1 / 60);
  assert.equal(game.player.raftId, raft.id);
  assert.equal(spawnPirateShip(game, () => 0.1, 26), null);
  const ship = pirateState(game.world).ship;
  assert.ok(ship.x + shipLengthPx() < empty.x, 'ship starts beyond the empty raft');
  ship.cannonTimer = 999;
  let closest = Infinity;
  for (let i = 0; i < 60 * 15; i++) {
    stepGame(game, {}, 1 / 60);
    game.player.health = 100;
    closest = Math.min(closest, ship.gap);
    assert.equal(overlapsRaft(ship, raft), false, 'never inside the manned raft');
  }
  assert.ok(ship.x + shipLengthPx() > empty.x + 4 * TILE, 'passed the empty raft');
  assert.ok(closest <= PIRATE_TUNING.boardingDistance * TILE, 'reached the player');
});

test('the spawn chance grows with sailing time, and waits 20 minutes after an encounter', () => {
  const { game, raft } = raftAtSea();
  const state = pirateState(game.world);
  const chanceAfter = (seconds) => {
    state.aboardTime = 0;
    raft.windRun = 5;
    for (let i = 0; i < seconds * 4; i++) stepPirates(game, 0.25, () => 0.999);
    return pirateSpawnChance(state);
  };
  withRandom(0.999, () => {
    assert.equal(chanceAfter(PIRATE_TUNING.minAboardSeconds / 2), 0, 'nothing before the first roll');
    const early = chanceAfter(PIRATE_TUNING.minAboardSeconds + 5);
    const later = chanceAfter(PIRATE_TUNING.minAboardSeconds + 120);
    assert.ok(early > 0 && later > early, 'chance ramps up: ' + early + ' -> ' + later);
    assert.ok(later <= PIRATE_TUNING.spawnChanceMax);
  });

  // End an encounter: no new ship for 20 minutes, however long the player sails.
  assert.equal(spawnPirateShip(game, () => 0.9, 14), null);
  damageMob(game.world, game.world.mobs.find((mob) => mob.kind === 'pirate-captain'), 999, 0, 0, game.effects);
  for (let i = 0; i < 60 * 5; i++) stepGame(game, {}, 1 / 60);
  assert.equal(state.ship, null);
  assert.ok(Math.abs(state.cooldown - PIRATE_TUNING.encounterCooldown) < 2);
  assert.equal(PIRATE_TUNING.encounterCooldown, 20 * 60);
  withRandom(0, () => {
    for (let i = 0; i < 60 * 30; i++) {
      stepGame(game, {}, 1 / 60);
      game.player.health = 100;
      assert.equal(pirateSpawnChance(state), 0);
    }
  });
  assert.equal(state.ship, null, 'no ship during the break');

  // A reload keeps the remaining break.
  const left = state.cooldown;
  const reloaded = createGame(decodeSave(JSON.parse(JSON.stringify(encodeSave(game)))));
  const restored = pirateState(reloaded.world).cooldown;
  assert.ok(Math.abs(restored - left) <= 1, 'cooldown survives reload: ' + restored + ' vs ' + left);

  // Once the break is over the ramp starts again from the bottom.
  state.cooldown = 0;
  state.aboardTime = 0;
  stepGame(game, {}, 1 / 60);
  assert.equal(pirateSpawnChance(state), 0);
});

test('the captain lands his cutlass on a player pressed against him, even one slipping past', () => {
  const { game } = raftAtSea();
  assert.equal(spawnPirateShip(game, () => 0.9, 6), null);
  const ship = pirateState(game.world).ship;
  ship.cannonTimer = 999;
  for (const mob of game.world.mobs.filter((m) => m.kind === 'pirate-skeleton')) game.world.mobs.splice(game.world.mobs.indexOf(mob), 1);
  for (let i = 0; i < 240; i++) stepGame(game, {}, 1 / 60);
  const captain = game.world.mobs.find((mob) => mob.kind === 'pirate-captain');
  const deckX = ship.facing > 0 ? ship.x + 3 * TILE + 14 : ship.x + shipLengthPx() - 3 * TILE - 14;
  Object.assign(game.player, { x: deckX, y: ship.y - game.player.height, dx: 0, dy: 0 });
  let hits = 0;
  let firstHit = null;
  for (let i = 0; i < 60 * 6; i++) {
    const before = game.player.health;
    // Shuffle back and forth across him once he is down on the deck.
    const input = captain.atHelm ? {} : Math.floor(i / 20) % 2 ? { left: true } : { right: true };
    stepGame(game, input, 1 / 60);
    if (game.player.health < before) { hits++; firstHit ??= i / 60; }
    game.player.health = 100;
    if (!captain.atHelm && captain.grounded && Math.abs(game.player.x - captain.x) > 12) game.player.x = captain.x + Math.sign(game.player.x - captain.x) * 10;
  }
  assert.ok(firstHit !== null && firstHit < 2, 'first cut within 2 s: ' + firstHit);
  assert.ok(hits >= 4, 'keeps cutting: ' + hits + ' hits in 6 s');
});
