import test from 'node:test';
import assert from 'node:assert/strict';
import { movePlayer } from '../src/gameplay/player.js';
import { createGame, nearestItem, transitionZone, useCityLift } from '../src/gameplay/simulation.js';
import { TILE } from '../src/world/generation.js';
import { CITY_LIFTS, liftPoint } from '../src/world/city-tram.js';
import { CITY_WALKS } from '../src/world/city-walks.js';
import { MARBLE_CITY_ZONE, cityStreetY } from '../src/world/marble-city.js';

test('every cabin clears the street, rooftop paths and stairs without leaving the neighbourhood', () => {
  for (const route of CITY_LIFTS) {
    const length = Math.abs(route.lower.x - route.upper.x);
    for (let n = 0; n <= length; n++) {
      const { x, y } = liftPoint(route, n/length);
      const gap = cityStreetY(x) - y;
      assert.ok(gap >= 0 && gap < 18*TILE);
      for (const walk of CITY_WALKS) {
        // The lower rail is 52 pixels wide and extends below the rider's feet.
        if (walk.left < x+26 && walk.right > x-26) assert.ok(y+7 < walk.y);
      }
    }
  }
});

test('either terminus can request the neighbourhood stop, then board in either direction', () => {
  const game = createGame();
  transitionZone(game, MARBLE_CITY_ZONE);
  const { world, player } = game;
  for (const route of CITY_LIFTS) {
    const [lower, middle, upper] = route.stops;
    for (const from of [lower, upper]) {
      for (const to of [lower, upper]) {
        Object.assign(player, {x: from.x, y: from.y-player.height});
        assert.ok(useCityLift(game));
        assert.equal(useCityLift(game), false);
        movePlayer(world, player, {}, .5);
        assert.equal(nearestItem(game)?.prompt, 'Stop at the ' + route.name);
        const {x, y} = player;
        assert.ok(useCityLift(game));
        assert.deepEqual([player.x, player.y], [x, y]);
        assert.equal(nearestItem(game), undefined);
        assert.equal(useCityLift(game), false);
        for (let i=0; i<300 && player.cityLift; i++) movePlayer(world, player, {}, 1/60);
        assert.ok(player.grounded);
        assert.equal(player.x, middle.x);
        assert.equal(player.y + player.height, middle.y);

        player.facing = Math.sign(to.x-middle.x);
        assert.ok(nearestItem(game).prompt.includes(to === lower ? 'gates' : 'palace'));
        assert.ok(useCityLift(game));
        movePlayer(world, player, {}, .6);
        assert.equal(nearestItem(game), undefined);
        for (let i=0; i<300 && player.cityLift; i++) movePlayer(world, player, {}, 1/60);
        assert.ok(player.grounded);
        assert.equal(player.x, to.x);
        assert.equal(player.y + player.height, to.y);
      }
    }
  }
});
