import test from 'node:test';
import assert from 'node:assert/strict';
import { useGrapplingHook } from '../src/gameplay/hook.js';
import { movePlayer } from '../src/gameplay/player.js';
import { createGame, chestAt } from '../src/gameplay/simulation.js';
import { GRAPPLING_HOOK } from '../src/inventory.js';
import { TILE, WEST_EXTENSION } from '../src/world/generation.js';

const center = column => (WEST_EXTENSION + column + .5) * TILE;

function movement(game) {
  const { player, world } = game;
  return (input, frames = 1) => {
    for (let i = 0; i < frames; i++) movePlayer(world, player, input, 1 / 60);
  };
}

test('the prison, cathedral and cache climbs are reachable from the floor below', () => {
  const game = createGame();
  const { player, world } = game;
  const move = movement(game);
  for (const [column, floor] of [[31,435], [54,435], [61,435], [78,435], [93,435], [7,557], [60,585], [86,585]]) {
    const route = world.caveClimbs.find(r => r.tx === WEST_EXTENSION + column && r.bottom < floor && r.top > floor - 40);
    assert.ok(route, 'missing climb at ' + column);
    Object.assign(player, { x: center(column), y: floor * TILE - player.height, grounded: true,
      climb: null, dx: 0, dy: 0 });
    move({ up: true, jump: true });
    move({ up: true }, 18);
    assert.equal(player.climb, route, 'cannot reach bottom at ' + column);
    for (let i = 0; i < 500 && player.y + player.height > (route.top + 1) * TILE; i++) move({ up: true });
    assert.ok(player.y + player.height <= (route.top + 1) * TILE, 'blocked ascent at ' + column);
  }
});

test('the starter hook reaches the cathedral reliquary from the vault without mining', () => {
  const game = createGame();
  const { player } = game;
  const move = movement(game);
  game.progress.offhand = GRAPPLING_HOOK.id;
  Object.assign(player, { x: center(90), y: 560 * TILE - player.height, grounded: true });
  function walkTo(column) {
    const target = center(column);
    const direction = Math.sign(target - player.x);
    for (let i = 0; i < 140 && direction * (target - player.x) > 6; i++) move(direction > 0 ? { right: true } : { left: true });
    move({}, 30);
    assert.ok(player.grounded && Math.abs(player.x - target) < TILE, 'walk to ' + column);
  }
  // Walk to each launch point, hook the exposed edge, then jump onto its top.
  for (const [start, edge, floor] of [[80,76,557], [74,68,550], [68,72,545], [74,71,539], [67,62,534]]) {
    walkTo(start);
    assert.ok(useGrapplingHook(game, center(edge), (floor + .5) * TILE));
    move({}, 60);
    assert.equal(player.hook?.state, 'latched', 'attach at row ' + floor);
    const direction = edge > start ? { right: true } : { left: true };
    move({ ...direction, up: true, jump: true });
    move({ ...direction, up: true }, 28);
    move({}, 50);
    assert.ok(player.grounded && Math.abs(player.y + player.height - floor * TILE) < 1, 'land at row ' + floor);
  }
  for (const x of [53, 44, 37]) walkTo(x);
  const chest = game.world.items.find(item => item.id === 'underground-spire');
  assert.equal(chestAt(game, chest.x, chest.y), chest);
});
