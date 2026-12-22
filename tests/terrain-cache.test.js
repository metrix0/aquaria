import test from 'node:test';
import assert from 'node:assert/strict';
import { createTerrainCache, staticTerrain } from '../src/world/terrain-cache.js';
import { createWorld, editTile } from '../src/world.js';
import { MATERIAL } from '../src/content.js';
import { CORAL_OPEN_ID } from '../src/world/ocean-layout.js';
import { TILE } from '../src/world/generation.js';

test('terrain cache reuses a pan, invalidates edits and follows world changes', () => {
  const copies = [], painted = [];
  const brush = {
    setTransform() {}, clearRect() {},
    drawImage(source, x, y) { copies.push([x, y]); },
  };
  const canvas = {ownerDocument:{createElement:() => ({getContext:() => brush})}};
  const draw = createTerrainCache(canvas, (_, x, y) => painted.push([x,y]));
  const world = createWorld(), ctx = {drawImage() {}};
  const bounds = {left:50, right:70, top:20, bottom:40};
  editTile(world, 62, 30, MATERIAL.stone);
  draw(ctx, world, bounds);
  assert.ok(painted.some(([x,y]) => x === 62 && y === 30));
  painted.length = 0;
  draw(ctx, world, bounds);
  assert.equal(painted.length, 0);
  const moved = {...bounds, left:55, right:75};
  draw(ctx, world, moved);
  assert.deepEqual(copies, [[-5*TILE,0]]);
  assert.ok(painted.every(([x]) => x >= 74));
  editTile(world, 63, 30, MATERIAL.soil);
  draw(ctx, world, moved);
  assert.ok(painted.some(([x,y]) => x === 63 && y === 30));
  painted.length = 0;
  world.harvested.add(CORAL_OPEN_ID);
  draw(ctx, world, moved);
  assert.ok(painted.length);
  painted.length = 0;
  const next = createWorld();
  editTile(next, 65, 30, MATERIAL.reef);
  editTile(next, 66, 30, MATERIAL.reef);
  next.harvested.add(CORAL_OPEN_ID);
  draw(ctx, next, moved);
  assert.ok(painted.some(([x,y]) => x === 65 && y === 30));
  for (const m of [MATERIAL.air, MATERIAL.fireplace, MATERIAL.iron, MATERIAL.wood]) {
    assert.equal(staticTerrain(m), false);
  }
});
