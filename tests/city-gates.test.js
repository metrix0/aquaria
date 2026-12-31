import test from 'node:test';
import assert from 'node:assert/strict';
import { CITY_GATES, cityExposure, cityGateLift, inMarbleCity, openCityGate, visibleCityGateLift } from '../src/gameplay/city-gates.js';
import { createGame, nearestItem, planTileAction, stepGame } from '../src/gameplay/simulation.js';
import { encodeSave, decodeSave } from '../src/save.js';
import { TILE } from '../src/world/generation.js';
import { stepStormLightning } from '../src/gameplay/storm-lightning.js';
import { buildCellFree, canCacheTerrainCollision, solidAt } from '../src/world.js';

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
