import test from 'node:test';
import assert from 'node:assert/strict';
import { CITY_GATES, cityExposure, cityGateLift, inMarbleCity, openCityGate, visibleCityGateLift } from '../src/gameplay/city-gates.js';
import { areaDepth, createGame, nearestItem, planTileAction, stepGame, transitionZone, useCityLift } from '../src/gameplay/simulation.js';
import { collides, movePlayer } from '../src/gameplay/player.js';
import { encodeSave, decodeSave } from '../src/save.js';
import { TILE } from '../src/world/generation.js';
import { CITY_EXITS, CITY_LIFTS, CITY_SHOPS, MARBLE_CITY_ZONE, cityStreetY } from '../src/world/marble-city.js';
import { OVERWORLD_ZONE } from '../src/world/water-temple-interior.js';
import { stepStormLightning } from '../src/gameplay/storm-lightning.js';
import { buildCellFree, canCacheTerrainCollision, solidAt } from '../src/world.js';

function arrive(game, gate) {
  Object.assign(game.player, { x: gate.x, y: gate.y - game.player.height });
}

function walk(game, frames, direction = 0) {
  const input = { left: direction < 0, right: direction > 0 };
  for (let i = 0; i < frames; i++) stepGame(game, input, 1 / 60);
}

for (const gate of CITY_GATES) {
  test('city gate ' + gate.side + ' stops walkers, opens and closes for travel in either direction', () => {
    const game = createGame();
    const { world, player } = game;
    assert.equal(openCityGate(world, player), false);
    Object.assign(player, { x: gate.x + gate.side * 3 * TILE, y: gate.y - player.height });
    for (const entering of [true, false]) {
      walk(game, 54, entering ? -gate.side : gate.side);
      assert.equal(inMarbleCity(player.x), !entering);
      assert.ok(Math.abs(player.x - gate.x) >= 13.9);
      const restored = createGame(decodeSave(encodeSave(game)));
      assert.equal(cityGateLift(restored.world, gate), 0);
      assert.ok(Math.abs(restored.player.x - player.x) < .001);
      assert.equal(nearestItem(game).prompt, entering ? 'Enter marble city' : 'Leave marble city');
      assert.ok(openCityGate(world, player));
      assert.equal(openCityGate(world, player), false);
      walk(game, 15);
      assert.equal(cityGateLift(world, gate), 1);
      assert.equal(solidAt(world, gate.tx, 7), false);
      walk(game, 78);
      assert.equal(inMarbleCity(player.x), entering);
      assert.equal(cityGateLift(world, gate), 0);
      assert.equal(solidAt(world, gate.tx, 7), true);
      assert.equal(player.health, 100);
    }
  });
}

test('saving beneath a raised gate resumes in place, and an empty gate closes behind the player', () => {
  const game = createGame();
  const gate = CITY_GATES[1];
  Object.assign(game.player, { x: gate.x, y: gate.y - game.player.height });
  const copy = createGame(decodeSave(encodeSave(game)));
  assert.equal(copy.player.x, gate.x);
  walk(copy, 120);
  assert.equal(cityGateLift(copy.world, gate), 1);
  walk(copy, 70, -1);
  assert.ok(inMarbleCity(copy.player.x));
  assert.equal(cityGateLift(copy.world, gate), 0);
});

test('gate foundations stay intact and a closed gate never blocks the market or the caravan chest', () => {
  const game = createGame();
  const [gate] = CITY_GATES;
  Object.assign(game.player, { x: gate.x - TILE, y: gate.y - game.player.height });
  assert.equal(planTileAction(game, { tx: gate.tx, ty: 8, reachable: true }, false), undefined);
  for (const id of ['marble-market', 'sun-market']) {
    const item = game.world.items.find(i => i.id === id);
    Object.assign(game.player, { x: item.x, y: gate.y - game.player.height });
    assert.ok(inMarbleCity(item.x));
    assert.equal(nearestItem(game), item);
  }
});

test('a friend passing through lifts the visible grille without moving or unlocking the gate for the observer', () => {
  const game = createGame(), { world, player } = game;
  const [west, east] = CITY_GATES;
  const friend = { x: west.x - 14, y: west.y - 23, width: 12, height: 23 };
  const observed = (time) => visibleCityGateLift(world, west, [friend], time);
  const spawn = player.x;
  assert.equal(observed(0), 0); // Standing beside it
  friend.targetX = west.x + 1;
  assert.ok(observed(.1) * 5 * TILE > friend.height);
  friend.x = west.x + 1;
  assert.equal(observed(.25), 1);
  assert.equal(visibleCityGateLift(world, east, [friend], .25), 0);
  assert.equal(cityGateLift(world, west), 0);
  assert.equal(solidAt(world, west.tx, 7), true);
  assert.equal(world.cityPassage, undefined);
  walk(game, 4);
  assert.equal(player.x, spawn);
  friend.x = friend.targetX = west.x + 34;
  assert.equal(observed(.45), 1);
  assert.ok(observed(.75) > 0 && observed(.75) < 1);
  assert.equal(observed(1), 0);
  friend.x = west.x;
  friend.y = west.y + TILE; // Under the street
  assert.equal(observed(1.1), 0);
});

test('a gate crossing invalidates cached shadows and does not activate a double-tap dodge', () => {
  const game = createGame(), { player, world } = game, gate = CITY_GATES[1];
  Object.assign(player, { x: gate.x + 40, y: gate.y - player.height, addons: { legs: 'mirage-cloak' } });
  assert.equal(buildCellFree(world, gate.tx, 6), false);
  walk(game, 4, -1);
  assert.ok(player.mirageTap > 0);
  assert.ok(openCityGate(world, player));
  assert.equal(canCacheTerrainCollision(world), false);
  walk(game, 100);
  assert.ok(inMarbleCity(player.x));
  assert.equal(canCacheTerrainCollision(world), true);
  assert.equal(player.mirageCooldown, 0);
});

test('players with a saved terrace visit can still leave through either exit', () => {
  for (const [i, exit] of CITY_EXITS.entries()) {
    const game = createGame();
    transitionZone(game,MARBLE_CITY_ZONE);
    arrive(game,exit);
    const loaded = createGame(decodeSave(encodeSave(game)));
    const door = nearestItem(loaded);
    assert.equal(door?.targetZone,OVERWORLD_ZONE);
    assert.ok(transitionZone(loaded,door.targetZone));
    assert.equal(nearestItem(loaded)?.gate,CITY_GATES[i]);
    assert.ok(!collides(loaded.world,loaded.player.x,loaded.player.y));
  }
});

test('all stairs can be walked without jumping, sticking or falling in both directions', () => {
  const game = createGame();
  transitionZone(game, MARBLE_CITY_ZONE);
  const { player, world } = game;
  for (const gate of CITY_EXITS) {
    arrive(game, gate);
    let highest = Infinity;
    for (let n = 0; n < 2700; n++) {
      const damage = movePlayer(world, player, { left: gate.side === 1, right: gate.side === -1 }, 1/30);
      assert.equal(damage, undefined);
      assert.equal(player.grounded, true);
      assert.ok(Math.abs(player.y + player.height - cityStreetY(player.x)) < .02);
      highest = Math.min(highest, player.y + player.height);
      if (nearestItem(game)?.gate?.side === -gate.side) break;
    }
    assert.ok(gate.y - highest > 95 * TILE);
    assert.equal(nearestItem(game)?.gate?.side, -gate.side);
  }
});

test('lifts shuttle each way, clear every stair and never trigger a second stop while moving', () => {
  const game = createGame();
  transitionZone(game, MARBLE_CITY_ZONE);
  const { player, world } = game;
  for (const route of CITY_LIFTS) {
    arrive(game, route.lower);
    for (const destination of [route.upper,route.lower]) {
      assert.equal(nearestItem(game).kind, 'city-lift');
      assert.ok(useCityLift(game));
      assert.equal(useCityLift(game), false);
      assert.equal(nearestItem(game), undefined);
      for (let n=0;n<245 && player.cityLift;n++) {
        movePlayer(world, player, { jump:true, right:true }, 1/30);
        assert.ok(!collides(world, player.x, player.y));
      }
      assert.equal(player.x, destination.x);
      assert.equal(player.y + player.height, destination.y);
      assert.ok(player.grounded);
    }
  }
});

test('legacy street saves, caravan and stalls remain accessible, interior saves restore the city', () => {
  const game = createGame();
  for (const id of ['marble-market', 'sun-market']) {
    const item = game.world.items.find(i => i.id === id);
    Object.assign(game.player, { x: item.x, y: CITY_GATES[0].y - game.player.height });
    assert.ok(inMarbleCity(item.x));
    assert.equal(nearestItem(game), item);
  }
  arrive(game, CITY_GATES[1]);
  const outer = createGame(decodeSave(encodeSave(game)));
  assert.equal(outer.player.x, CITY_GATES[1].x);
  transitionZone(outer, MARBLE_CITY_ZONE);
  for (const shop of CITY_SHOPS) {
    arrive(outer, { x: shop.x, y: shop.floor*TILE });
    stepGame(outer, {}, 1/60);
    assert.equal(nearestItem(outer)?.shop, shop.shop);
    assert.equal(planTileAction(outer, { tx: shop.tx, ty: shop.floor, reachable: true }, false), undefined);
    assert.equal(planTileAction(outer, { tx: shop.tx, ty: shop.floor-1, reachable: true }, true, 0), undefined);
  }
  outer.progress.cityOutfits = [1,3];
  const copy = createGame(decodeSave(encodeSave(outer)));
  assert.equal(copy.zone, MARBLE_CITY_ZONE);
  assert.equal(copy.player.x, outer.player.x);
  assert.equal(nearestItem(copy)?.shop, 'tailor');
  assert.deepEqual(copy.progress.cityOutfits, [1,3]);
  assert.equal(copy.overworldReturn.x, CITY_GATES[1].x);
  assert.equal(copy.world.mobs.length, 0);
});

test('storm exposure falls to zero at both gates and lightning cannot target a sheltered visitor', () => {
  const game = createGame();
  game.weatherSeed = 2;
  const storm = { conditions: { rain: 1, darkness: 1 }, worldTime: 9.59124667343218 };
  for (const gate of CITY_GATES) {
    assert.equal(cityExposure(gate.x + 64 * gate.side), 1);
    assert.equal(cityExposure(gate.x + 24 * gate.side), .5);
    assert.equal(cityExposure(gate.x - 1 * gate.side), 0);
  }
  Object.assign(game.player, { x: CITY_GATES[1].x - 600, y: 105 });
  game.stormStrike = { surfaceStrike: true };
  stepStormLightning(game, storm);
  assert.equal(game.stormStrike, null);
  assert.equal(game.player.health, 100);
});

test('indoor lightning and landing damage stay off, even above the road', () => {
  const game = createGame();
  transitionZone(game, MARBLE_CITY_ZONE);
  const {player} = game;
  const health = player.health;
  Object.assign(player, {x: 120, y: 480, dy: 200, grounded:false});
  const conditions = { rain:1, darkness:1 };
  game.weatherSeed = 2;
  for (let n = 0; n < 540 && !player.grounded; n++) {
    stepGame(game, { conditions, worldTime: 9.59124667343218 }, 1/60);
    assert.equal(game.stormStrike, null);
  }
  assert.equal(player.health, health);
  assert.ok(player.grounded);
});
