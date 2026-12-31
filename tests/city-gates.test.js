import { MATERIAL } from '../src/content.js';
import { CITY_LIFTS } from '../src/world/city-tram.js';
import { CITY_WALKS } from '../src/world/city-walks.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { CITY_GATES, cityExposure, inMarbleCity } from '../src/gameplay/city-gates.js';
import { areaDepth, createGame, nearestItem, planTileAction, stepGame, transitionZone, useCityLift } from '../src/gameplay/simulation.js';
import { collides, movePlayer, spawn, toggleGodMode } from '../src/gameplay/player.js';
import { encodeSave, decodeSave } from '../src/save.js';
import { TILE } from '../src/world/generation.js';
import { CITY_EXITS, SILK_EXCHANGE, CITY_SHOPS, MARBLE_CITY_ZONE, cityStreetY } from '../src/world/marble-city.js';
import { OVERWORLD_ZONE } from '../src/world/water-temple-interior.js';
import { stepStormLightning } from '../src/gameplay/storm-lightning.js';
import { buildCellFree, solidAt, editTile } from '../src/world.js';

function arrive(game, gate) {
  Object.assign(game.player, { x: gate.x, y: gate.y - game.player.height });
}

for (const [i, gate] of CITY_GATES.entries()) {
  test('gate ' + gate.side + ' stays sealed outdoors and leads to its own city entrance', () => {
    const game = createGame();
    const { world, player } = game;
    arrive(game, { ...gate, x: gate.x + gate.side * 2 * TILE });
    for (const row of [-50,0,7,8,50]) assert.equal(solidAt(world, gate.tx, row), true);
    assert.equal(buildCellFree(world, gate.tx, 6), false);
    assert.equal(planTileAction(game, { tx: gate.tx, ty: 8, reachable: true }, false), undefined);
    for (let n = 0; n < 60; n++) stepGame(game, { left: gate.side === 1, right: gate.side === -1 }, 1/60);
    assert.ok(!inMarbleCity(player.x));
    assert.ok(!collides(world, player.x, player.y));
    assert.equal(game.world, world);
    assert.equal(nearestItem(game).prompt, 'Enter marble city');
    const reload = createGame(decodeSave(encodeSave(game)));
    assert.equal(reload.zone, OVERWORLD_ZONE);
    assert.equal(nearestItem(reload).gate, gate);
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
    assert.equal(gate.y - highest, 20 * TILE);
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
  const chest = game.world.items.find(i => i.id === 'sun-market');
  arrive(game, {x:chest.x,y:chest.y + 8});
  assert.ok(!inMarbleCity(chest.x));
  assert.equal(nearestItem(game), chest);
  assert.ok(!game.world.items.some(item => item.kind === 'merchant'));
  const gateway = CITY_GATES[1].x + 2 * TILE;
  arrive(game, {x:gateway,y:CITY_GATES[1].y});
  const outer = createGame(decodeSave(encodeSave(game)));
  assert.equal(outer.player.x, gateway);
  transitionZone(outer, nearestItem(outer).targetZone);
  arrive(outer, {x:SILK_EXCHANGE.x,y:SILK_EXCHANGE.floor*TILE});
  assert.equal(nearestItem(outer).id, SILK_EXCHANGE.id);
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
  assert.equal(copy.overworldReturn.x, gateway);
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

test('old outdoor market saves reach the palace, and balconies survive reloads', () => {
  const game = createGame();
  arrive(game, {x:(CITY_GATES[0].x+CITY_GATES[1].x)/2,y:CITY_GATES[0].y});
  const restored = createGame(decodeSave(encodeSave(game)));
  assert.equal(restored.zone, MARBLE_CITY_ZONE);
  assert.equal(nearestItem(restored)?.kind, 'palace-chime');
  for (const walk of CITY_WALKS.filter(w => w.kind==='roof')) {
    arrive(restored, {x:(walk.left+walk.right)/2, y:walk.y});
    const copy = createGame(decodeSave(encodeSave(restored)));
    assert.equal(copy.player.y + copy.player.height, walk.y);
    assert.equal(copy.player.x, restored.player.x);
  }
});

test('legacy buildings and tents near a gate never trap a visitor or cost health on reload', () => {
  const game = createGame();
  const gate = CITY_GATES[1];
  const { world, player } = game;
  editTile(world,gate.tx+2,7,MATERIAL.wood);
  world.tent = {tx:gate.tx-4,ty:7};
  const atTent = spawn(world,32);
  assert.ok(atTent.x > gate.x && !collides(world,atTent.x,atTent.y));
  arrive(game, {x:gate.x - TILE, y:gate.y});
  player.health = 27;
  const migrated = createGame(decodeSave(encodeSave(game)));
  assert.equal(migrated.zone, MARBLE_CITY_ZONE);
  assert.equal(migrated.player.health, 27);
  assert.equal(migrated.overworldReturn.x, gate.x + TILE);
  transitionZone(migrated,OVERWORLD_ZONE);
  for (let frame=0; frame<60; frame++) stepGame(migrated,{down:true},1/60);
  transitionZone(migrated,MARBLE_CITY_ZONE);
  const copy = createGame(decodeSave(encodeSave(migrated)));
  assert.equal(copy.player.health,27);
  assert.equal(copy.overworldReturn.x,gate.x + TILE);
});

test('the exterior landing skips holes dug before the arch was protected', () => {
  const game = createGame();
  const gate = CITY_GATES[0];
  for (const n of [1, 2, 3]) editTile(game.world, gate.tx - n, 8, MATERIAL.air);
  transitionZone(game, MARBLE_CITY_ZONE);
  arrive(game, CITY_EXITS[0]);
  transitionZone(game, OVERWORLD_ZONE);
  assert.equal(game.player.x, gate.x - TILE*4);
  assert.ok(!collides(game.world,game.player.x,game.player.y));
  assert.ok(collides(game.world,game.player.x,game.player.y+1));
});

test('free flight can approach each arch but cannot bypass the city', () => {
  const game = createGame();
  const {world,player} = game;
  for (const gate of CITY_GATES) {
    arrive(game,{x:gate.x+gate.side*TILE*2,y:gate.y-200});
    toggleGodMode(world,player);
    for (let n=0;n<60;n++) movePlayer(world,player,{left:gate.side>0,right:gate.side<0},1/30);
    assert.ok((player.x-gate.x)*gate.side>0);
    toggleGodMode(world,player);
  }
});
