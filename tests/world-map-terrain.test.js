import test from 'node:test';
import assert from 'node:assert/strict';
import { MATERIAL } from '../src/content.js';
import { createWorld, editTile, SKY_TOP_ROW } from '../src/world.js';
import { COLS, ROWS, SPAWN, TILE, WATER_ROW, WEST_EXTENSION, groundAt } from '../src/world/generation.js';
import { createWaterTempleWorld } from '../src/world/water-temple-interior.js';
import { DESERT, GREEN_WATER_START, ISLETS, abyssWeight } from '../src/world/western-reaches.js';
import { mapTerrain } from '../src/world-map-terrain.js';

test('the world map covers both coasts and the full seabed without loading chunks or exposing caches', () => {
  const world = createWorld();
  const map = mapTerrain(world);
  const { surface, cols, rows, topRow, tile, waterRow, origin, regions } = map;
  assert.deepEqual([cols, rows, topRow, tile, waterRow, origin],
    [COLS, ROWS, SKY_TOP_ROW, TILE, WATER_ROW, WEST_EXTENSION]);
  assert.ok(surface instanceof Int16Array);
  assert.equal(surface.length, COLS);
  for (let x = 0; x < cols; x++) assert.equal(surface[x], groundAt(x));
  assert.equal(regions.desert.left, origin + DESERT.west);
  assert.equal(regions.desert.right, origin + DESERT.east);
  assert.equal(regions.green.left, origin + GREEN_WATER_START);
  assert.ok(abyssWeight(regions.abyss.center - origin) > .5);
  for (const x of ISLETS) assert.ok(surface[origin + x] > waterRow);
  assert.ok(SPAWN.x / tile > regions.home.left && SPAWN.x / tile < regions.home.right);
  for (const { left, right } of [regions.home, regions.jungle]) {
    assert.ok(surface[left - 1] >= waterRow && surface[left] < waterRow);
    assert.ok(surface[right] < waterRow && surface[right + 1] >= waterRow);
  }
  assert.equal(mapTerrain(world), map);
  assert.equal(world.chunks.size, 0);
  assert.equal(world.recentChunk, null);
  assert.equal(map.items, undefined);
});

test('the map tracks out-of-order mining, rebuilding and sky placement per world', () => {
  const world = createWorld();
  const x = WEST_EXTENSION + DESERT.city, floor = groundAt(x);
  const original = mapTerrain(world);
  editTile(world, x, floor + 1, MATERIAL.air);
  assert.equal(mapTerrain(world).surface[x], floor);
  editTile(world, x, floor, MATERIAL.air);
  const mined = mapTerrain(world);
  assert.equal(mined.surface[x], floor + 2);
  assert.equal(original.surface[x], floor);
  editTile(world, x, floor + 1, MATERIAL.wood);
  assert.equal(mapTerrain(world).surface[x], floor + 1);
  editTile(world, x, SKY_TOP_ROW, MATERIAL.wood);
  assert.equal(mapTerrain(world).surface[x], SKY_TOP_ROW);
  editTile(world, x, SKY_TOP_ROW, MATERIAL.air);
  assert.equal(mapTerrain(world).surface[x], floor + 1);
  assert.equal(world.chunks.size, 0);
  assert.equal(mapTerrain(createWorld()).surface[x], floor);
});

test('the temple uses its local tile grid without shifting overworld coordinates', () => {
  const temple = createWaterTempleWorld();
  const map = mapTerrain(temple);
  assert.equal(map.grid, temple.grid);
  assert.deepEqual([map.origin, map.topRow, map.cols, map.rows, map.waterRow],
    [0, 0, temple.cols, temple.rows, temple.waterRow]);
  assert.equal(map.surface.length, temple.cols);
  assert.equal(map.regions, null);
});
