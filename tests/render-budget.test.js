import assert from 'node:assert/strict';
import test from 'node:test';
import { createRenderBudget, createSceneryLayer } from '../src/render-budget.js';

function frames(sample, count, interval = 1000 / 60, work = 6, playing = true) {
  let result;
  for (let i = 0; i < count; i++) result = sample(interval, work, playing);
  return result;
}

test('render load ignores individual stalls, pausing, and returning from a background tab', () => {
  const sample = createRenderBudget();
  for (let i = 0; i < 12; i++) {
    assert.equal(sample(83, 70, true), 0);
    assert.equal(frames(sample, 60), 0);
  }
  assert.equal(frames(sample, 3, 33), 0);
  assert.equal(frames(sample, 20, 100, 45, false), 0);
  assert.equal(frames(sample, 3, 33), 0);
  assert.equal(sample(5000, 1000, true), 0);
  assert.equal(frames(sample, 3, 33), 0);
});

test('sustained missed presentations or high CPU cost trigger buffering, then cheaper effects', () => {
  for (const [interval, work] of [[33, 5], [16.7, 21]]) {
    const sample = createRenderBudget();
    assert.equal(frames(sample, 4, interval, work), 1);
    assert.equal(frames(sample, 4, interval, work), 2);
    assert.equal(frames(sample, 100, interval, work), 2);
    assert.equal(frames(sample, 240, 16.7, 14), 2);
    assert.equal(frames(sample, 179), 2);
    assert.equal(frames(sample, 1), 1);
    // An occasional hitch delays recovery without losing three seconds of progress.
    assert.equal(frames(sample, 90), 1);
    assert.equal(sample(33, 18, true), 1);
    assert.equal(frames(sample, 102), 0);
  }
});

test('recurring dropped frames reduce the budget even when most frames arrive on time', () => {
  const sample = createRenderBudget();
  let level = 0;
  for (let i = 0; i < 12; i++) {
    sample(33, 7, true);
    level = frames(sample, 9);
  }
  assert.equal(level, 1);
});

test('scenery moves and clips every frame, repainting on time, overscan, resize and world change', () => {
  const clips = [], draws = [], paints = [];
  const brush = { clearRect() {} };
  const layer = { getContext: () => brush };
  const canvas = { ownerDocument: { createElement: () => layer } };
  const draw = createSceneryLayer(canvas, .5);
  const ctx = {
    save() {}, restore() {}, beginPath() {}, rect() {},
    clip(path) { clips.push(path); }, drawImage(...args) { draws.push(args); },
  };
  const camera = { x: 100, y: 10, width: 200, height: 100 };
  const paint = (target, view, horizon) => {
    assert.equal(target, brush);
    assert.equal(view.y + horizon, 90);
    paints.push(view);
  };
  let world = {};
  const show = (stamp, path) => draw(ctx, world, camera, 90 - camera.y, path, stamp, paint);
  const first = {}, edited = {};
  const a = show(0, first);
  camera.x += 6;
  camera.y += 2;
  const b = show(0, edited);
  assert.deepEqual(clips, [first, edited]);
  assert.deepEqual(draws, [[layer, a.x, a.y], [layer, a.x - 3, a.y - 2]]);
  assert.equal(b.layer, a.layer);
  assert.equal(paints.length, 1);
  show(1);
  assert.equal(paints.length, 2);
  camera.x += 100;
  show(1);
  camera.y += 50;
  show(1);
  assert.equal(paints.length, 4);
  camera.width += 20;
  show(1);
  world = {};
  show(1);
  assert.equal(paints.length, 6);
});

test('expensive scenery refreshes yield only one draw without deferring the camera or terrain', () => {
  const layer = { getContext: () => ({ clearRect() {} }) };
  const draw = createSceneryLayer({ ownerDocument: { createElement: () => layer } }, 1);
  const camera = { x: 0, y: 0, width: 300, height: 200 };
  const world = {}, clips = [];
  const ctx = { save() {}, restore() {}, clip(path) { clips.push(path); }, drawImage() {} };
  let paints = 0;
  const show = (stamp, busy = true) => {
    const budget = { busy };
    const image = draw(ctx, world, camera, 90, clips.length + 1, stamp, () => paints++, budget);
    assert.ok(budget.busy);
    return image.x;
  };
  const x = show(0, false);
  camera.x += 3;
  assert.equal(show(1), x - 3);
  assert.equal(paints, 1);
  show(1);
  assert.equal(paints, 2);
  camera.x += 30;
  show(2);
  camera.height += 16;
  show(3);
  show(19);
  assert.equal(paints, 5);
  assert.deepEqual(clips, [1, 2, 3, 4, 5, 6]);
});
