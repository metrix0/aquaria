import test from 'node:test';
import assert from 'node:assert/strict';
import { createTerrainCache, staticTerrain } from '../src/world/terrain-cache.js';
import { createWorld, editTile, tileAt } from '../src/world.js';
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

test('cached wall flags follow strips through pans, resizes and tile edits', () => {
  const brush = { setTransform() {}, clearRect() {}, drawImage() {} };
  const canvas = { ownerDocument: { createElement: () => ({ getContext: () => brush }) } };
  const world = createWorld();
  let painted = 0;
  const draw = createTerrainCache(canvas, () => {}, (_, x, y) => {
    painted++;
    return (x + y) % 3 === 0;
  });
  const check = (left, top, width = 18) => {
    const wall = draw(brush, world, { left, top, right: left + width, bottom: top + 12 });
    for (let x = left; x < left + width; x++) {
      for (let y = top; y < top + 12; y++) {
        assert.equal(wall(x, y), !tileAt(world, x, y) && (x + y) % 3 === 0);
      }
    }
  };
  check(50, 20);
  assert.ok(painted > 0);
  painted = 0;
  check(52, 21);
  assert.equal(painted, 0);
  check(56, 29);
  check(45, 19);
  check(50, 20, 33);
  editTile(world, 62, 22, MATERIAL.stone);
  check(50, 20, 33);
  editTile(world, 62, 22, MATERIAL.air);
  check(50, 20, 33);
});

test('a one-tile rounding change during a pan keeps overlapping terrain and wall pixels', () => {
  let copies = 0;
  const brush = { setTransform() {}, clearRect() {}, drawImage() { copies++; } };
  const canvas = { ownerDocument: { createElement: () => ({ getContext: () => brush }) } };
  const world = createWorld();
  const repainted = [];
  const record = (_, x, y) => repainted.push([x, y]);
  const draw = createTerrainCache(canvas, record, record);
  const ctx = { drawImage() {} };
  draw(ctx, world, { left: 50, top: 10, right: 90, bottom: 36 });
  repainted.length = 0;
  draw(ctx, world, { left: 55, top: 15, right: 96, bottom: 40 });
  assert.equal(copies, 1);
  assert.ok(repainted.length > 0);
  assert.ok(repainted.every(([x, y]) => x >= 94 || y >= 40));
  draw(ctx, world, { left: 59, top: 12, right: 99, bottom: 38 });
  assert.equal(copies, 1);
});
