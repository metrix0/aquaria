import assert from 'node:assert/strict';
import test from 'node:test';
import { MATERIAL } from '../src/content.js';
import { TILE, WEST_EXTENSION } from '../src/world/generation.js';
import { SKY_TOP_ROW, worldTopRow, createWorld, tileAt, editTile, editedTiles, isEditableTile, buildCellFree, waterTileAt } from '../src/world.js';
import { createGame } from '../src/gameplay/simulation.js';
import { collides, movePlayer, toggleGodMode } from '../src/gameplay/player.js';
import { createSurfaceLight } from '../src/world/lighting.js';
import { encodeSave, decodeSave } from '../src/save.js';

test('overworld sky gains 100 buildable rows while temple keeps its old ceiling', () => {
  const world = createWorld(), x = WEST_EXTENSION + 10;
  assert.equal(SKY_TOP_ROW, -100);
  assert.equal(worldTopRow({ grid: new Uint8Array(1) }), 0);
  assert.equal(tileAt(world, x, -100), MATERIAL.air);
  assert.equal(tileAt(world, x, -101), MATERIAL.bedrock);
  assert.equal(waterTileAt(world, x, -100), false);
  assert.equal(buildCellFree(world, x, -100), true);
  assert.equal(isEditableTile(x, -101), false);
  assert.equal(editTile(world, x, -101, MATERIAL.wood), false);
  for (const y of [-100, -96, -33, -32, -1, 0]) {
    assert.equal(editTile(world, x, y, MATERIAL.wood), true);
    assert.equal(tileAt(world, x, y), MATERIAL.wood);
  }
  assert.deepEqual([...editedTiles(world)].map(([,y]) => y).sort((a,b)=>a-b), [-100,-96,-33,-32,-1,0]);
});

test('players can fly to the new ceiling; saves and daylight support negative rows', () => {
  const game = createGame(), { world, player } = game;
  player.x = (WEST_EXTENSION + 10.5) * TILE;
  toggleGodMode(world, player);
  for (let i=0;i<180;i++) movePlayer(world, player, {up:true, flightSpeedMultiplier:8}, 1/60);
  assert.equal(player.y, SKY_TOP_ROW * TILE);
  assert.equal(collides(world, player.x, player.y), false);
  assert.equal(collides(world, player.x, player.y - 1), true);
  toggleGodMode(world, player);
  const tx = Math.floor(player.x / TILE);
  editTile(world, tx+2, -97, MATERIAL.wood);
  const saved = decodeSave(encodeSave(game));
  assert.equal(saved.player.y, SKY_TOP_ROW * TILE);
  assert.ok(saved.world.edits.some(([x,y,m])=>x===tx+2 && y===-97 && m===MATERIAL.wood));
  const lighting = createSurfaceLight();
  lighting.update(world, player, {left:tx-4, right:tx+5, top:-100, bottom:-80});
  assert.equal(lighting.at(tx,-99), 1);
});
