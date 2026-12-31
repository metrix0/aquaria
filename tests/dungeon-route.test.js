import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, chestAt } from '../src/gameplay/simulation.js';
import { movePlayer } from '../src/gameplay/player.js';
import { useGrapplingHook } from '../src/gameplay/hook.js';
import { GRAPPLING_HOOK } from '../src/inventory.js';
import { WEST_EXTENSION, TILE } from '../src/world/generation.js';
import { MAW_ARENA } from '../src/world/island-cave.js';

const center = column => (column + WEST_EXTENSION + .5) * TILE;

function start(column, floor) {
  const game = createGame({ world: { gatekeeperDefeated: true } });
  Object.assign(game.player, { x: center(column), y: floor*TILE - game.player.height, grounded: true });
  return game;
}

// Walk to the bend, jump when blocked on a riser and swim up at the waterway.
// Use normal controls across each entire route without resetting the player.
function walk({ player, world }, column, floor) {
  const target = center(column);
  const dir = Math.sign(target - player.x);
  for (let i = 0; i < 1500 && (target-player.x)*dir > 0; i++) {
    const jump = i > 0 && player.grounded && Math.abs(player.dx) < 1.5;
    const swim = !player.grounded && player.y > (MAW_ARENA.floor-4)*TILE;
    movePlayer(world, player, { left: dir < 0, right: dir > 0,
      up: jump || swim || player.canShortenJump, jump }, 1/60);
  }
  for (let i = 0; i < 36; i++) movePlayer(world, player, {}, 1/60);
  assert.ok(Math.abs(player.x - target) < TILE, 'blocked on the way to column ' + column);
  assert.ok(player.grounded && Math.abs(player.y + player.height - floor*TILE) < 1, 'wrong level at ' + column);
  assert.equal(player.health, 100);
}

test('the western arch and eastern vault both lead to the Maw without mining or a hook', () => {
  const west = start(51,574);
  walk(west, -30,596);
  walk(west, MAW_ARENA.center, MAW_ARENA.floor);
  const east = start(128,560);
  walk(east, 178,583);
  walk(east, MAW_ARENA.center, MAW_ARENA.floor);
});

test('the natural fissure links the old upper gallery to the lower crossing through the crystal core', () => {
  const game = start(38,459);
  for (const [x,y] of [[47,464],[39,473],[67,488],[97,487],[81,505]]) walk(game,x,y);
});

test('the original vault hook reaches both patrol caches from the lower halls', () => {
  for (const [side, startX, floor, edge] of [['west',-6,602,-11],['east',144,599,149]]) {
    const game = start(startX,floor);
    const { world, player, progress } = game;
    progress.offhand = GRAPPLING_HOOK.id;
    const chest = world.items.find(item => item.id === 'underground-' + side + '-ledge');
    assert.ok(chest);
    assert.ok(useGrapplingHook(game, center(edge), (floor - 5.5)*TILE));
    for (let i = 0; i < 80; i++) movePlayer(world, player, {}, 1/60);
    assert.equal(player.hook?.state, 'latched');
    for (let i = 0; i < 60; i++) {
      movePlayer(world, player, { jump: i === 0, up: true,
        left: i < 29 && edge < startX, right: i < 29 && edge > startX }, 1/60);
    }
    assert.ok(player.grounded && Math.abs(player.y + player.height - (floor - 6)*TILE) < 1);
    assert.equal(chestAt(game, chest.x, chest.y), chest);
  }
});
