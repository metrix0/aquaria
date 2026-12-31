import test from 'node:test';
import assert from 'node:assert/strict';
import { CITY_GATES, cityExposure, inMarbleCity, visibleCityGateLift } from '../src/gameplay/city-gates.js';
import { areaDepth, createGame, nearestItem, planTileAction, stepGame, transitionZone, useCityLift } from '../src/gameplay/simulation.js';
import { collides, movePlayer } from '../src/gameplay/player.js';
import { encodeSave, decodeSave } from '../src/save.js';
import { TILE } from '../src/world/generation.js';
import { CITY_EXITS, CITY_LIFTS, CITY_SHOPS, MARBLE_CITY_ZONE, cityStreetY } from '../src/world/marble-city.js';
import { OVERWORLD_ZONE } from '../src/world/water-temple-interior.js';
import { stepStormLightning } from '../src/gameplay/storm-lightning.js';
import { buildCellFree, solidAt } from '../src/world.js';

function arrive(game, gate) {
  Object.assign(game.player, { x: gate.x, y: gate.y - game.player.height });
}

for (const [i, gate] of CITY_GATES.entries()) {
  test('gate ' + gate.side + ' is passable outdoors and leads to its own city entrance', () => {
    const game = createGame();
    const { world, player } = game;
    arrive(game, gate);
    assert.equal(solidAt(world, gate.tx, 7), false);
    assert.equal(buildCellFree(world, gate.tx, 6), false);
    assert.equal(planTileAction(game, { tx: gate.tx, ty: 8, reachable: true }, false), undefined);
    assert.equal(visibleCityGateLift(world, gate, [player]), 1);
    for (let n = 0; n < 16; n++) stepGame(game, { left: gate.side === 1, right: gate.side === -1 }, 1/60);
    assert.ok(inMarbleCity(player.x));
    assert.equal(game.world, world);
    assert.equal(nearestItem(game).prompt, 'Enter marble city');
    assert.ok(transitionZone(game, nearestItem(game).targetZone));
    assert.equal(game.zone, MARBLE_CITY_ZONE);
    assert.notEqual(game.world, world);
    assert.equal(nearestItem(game).gate, CITY_EXITS[i]);
    assert.equal(nearestItem(game).prompt, 'Leave marble city');
    assert.equal(player.facing, -gate.side);
    assert.equal(areaDepth(game), 0);
    assert.equal(player.mirageTap, 0);
    assert.ok(!collides(game.world, player.x, player.y));
    arrive(game, CITY_EXITS[1-i]);
    assert.ok(transitionZone(game, nearestItem(game).targetZone));
    assert.equal(game.zone, OVERWORLD_ZONE);
    assert.equal(game.world, world);
    assert.equal(nearestItem(game).gate, CITY_GATES[1-i]);
    assert.ok(!collides(world, player.x, player.y));
  });
}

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
  transitionZone(outer, nearestItem(outer).targetZone);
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
