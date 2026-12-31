import test from 'node:test';
import assert from 'node:assert/strict';
import { movePlayer, settleDowned, spawn } from '../src/gameplay/player.js';
import { stepWardenBefore } from '../src/gameplay/warden.js';
import { CITY_WALKS, cityWalkY } from '../src/world/city-walks.js';
import { cityStreetY, createMarbleCityWorld } from '../src/world/marble-city.js';
import { TILE } from '../src/world/generation.js';

function walker(world, x) {
  const player = spawn(world, 100);
  return Object.assign(player, { x, y: cityStreetY(x) - player.height, grounded: true });
}

for (const road of [0, 2, 6, 7, 8]) {
  test('ordinary jumps reach the rooftop above street ' + road + ' and down returns to street level', () => {
    const world = createMarbleCityWorld();
    const path = CITY_WALKS.filter(walk => walk.road === road);
    const [first, second] = path;
    const roof = path.at(-1);
    const right = second.left > first.left;
    assert.equal(roof.kind, 'roof');
    assert.ok(roof.rise >= 6 * TILE);
    for (const fps of [30, 60, 144]) {
      const p = walker(world, right ? first.left - 12 : first.right + 12);
      for (const walk of path) {
        // Hold the direction and press jump on each landing, without gear.
        for (let frame = 0; frame < fps; frame++) {
          movePlayer(world, p, { right, left: !right, up: true, jump: frame === 0 }, 1 / fps);
          if (p.grounded) break;
        }
        assert.ok(p.grounded);
        assert.equal(p.y + p.height, walk.y);
        assert.equal(cityWalkY(p.x, walk.y, walk.y, p.width / 2), walk.y);
      }
      for (let frame = 0; frame < fps; frame++) {
        movePlayer(world, p, { down: true }, 1 / fps);
      }
      assert.ok(p.grounded);
      assert.equal(p.y + p.height, cityStreetY(p.x));
    }
  });
}

test('falling through overlapping ledges lands on the higher one, including when downed', () => {
  const world = createMarbleCityWorld();
  const [first, second] = CITY_WALKS;
  const x = Math.max(first.left, second.left) + TILE;
  assert.equal(cityWalkY(x, second.y - TILE, first.y + TILE), second.y);
  const p = walker(world, x);
  Object.assign(p, { grounded: false, downed: true, y: second.y - p.height - TILE });
  for (let i = 0; i < 60; i++) settleDowned(world, p, 1 / 60);
  assert.ok(p.grounded);
  assert.equal(p.y + p.height, second.y);
});

test('a Warden can drop from a balcony even with the brace passive', () => {
  const world = createMarbleCityWorld();
  const roof = CITY_WALKS.at(-1);
  const player = walker(world, (roof.left + roof.right) / 2);
  player.y = roof.y - player.height;
  player.skillBonuses = { brace: true };
  const input = { down: true };
  for (let frame = 0; frame < 60; frame++) {
    stepWardenBefore({ player, world }, input, 1 / 60);
    movePlayer(world, player, input, 1 / 60);
  }
  assert.equal(player.y + player.height, cityStreetY(player.x));
  assert.ok(player.bracing);
});

test('running uphill keeps players grounded at 240 Hz and preserves momentum on takeoff', () => {
  const world = createMarbleCityWorld();
  const p = walker(world, 60 * TILE);
  for (let i = 0; i < 240; i++) {
    movePlayer(world, p, { right: true }, 1 / 240);
    assert.ok(p.grounded);
  }
  assert.ok(p.x > 66 * TILE);
  const speed = p.dx;
  movePlayer(world, p, { right: true, up: true, jump: true }, 1 / 60);
  assert.ok(p.dy < 0 && p.dx >= speed);
});
