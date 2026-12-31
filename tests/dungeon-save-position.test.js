import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame } from '../src/gameplay/simulation.js';
import { collides, playerInWater } from '../src/gameplay/player.js';
import { encodeSave, decodeSave } from '../src/save.js';
import { TILE, WEST_EXTENSION } from '../src/world/generation.js';
import { editedTiles } from '../src/world.js';

test('saves inside retired dungeon rooms recover on nearby dry ground without changing progress', () => {
  const game = createGame({ world: { gatekeeperDefeated: true } });
  game.inventory.add('copper', 3);
  for (const [column, floor] of [[61,435], [73,585], [33,583]]) {
    const x = (column + WEST_EXTENSION + .5) * TILE;
    const y = floor * TILE - game.player.height;
    assert.ok(collides(game.world, x, y));
    Object.assign(game.player, { x, y, health: 51, oxygen: 7, lives: 2 });
    const restored = createGame(decodeSave(encodeSave(game)));
    const { world, player } = restored;
    assert.ok(Math.hypot(player.x - x, player.y - y) < 40 * TILE);
    assert.ok(!collides(world, player.x, player.y) && collides(world, player.x, player.y + 1));
    assert.ok(!playerInWater(world, player));
    assert.deepEqual([player.health, player.oxygen, player.lives], [51, 7, 2]);
    assert.equal(restored.inventory.count('copper'), 3);
    assert.deepEqual([...editedTiles(world)], [...editedTiles(game.world)]);
  }
});

test('valid dungeon positions retain exact sub-tile coordinates on reload', () => {
  const game = createGame({ world: { gatekeeperDefeated: true } });
  const x = (WEST_EXTENSION + 34) * TILE + 5.5, y = 399 * TILE - game.player.height - 1.25;
  Object.assign(game.player, {x, y});
  const {player} = createGame(decodeSave(encodeSave(game)));
  assert.deepEqual([player.x,player.y], [x,y]);
});
