import test from 'node:test';
import assert from 'node:assert/strict';
import { createOceanEffects, createSwimmerWake, oceanLight, sunlitClips } from '../src/ocean-effects.js';
import { worldConditions } from '../src/environment.js';
import { WATER, WATER_ROW, TILE } from '../src/world/generation.js';
import { MATERIAL } from '../src/content.js';

function basin() {
  const cols = 4, rows = WATER_ROW + 30;
  const grid = new Uint8Array(cols * rows);
  const flooded = new Uint8Array(grid.length);
  flooded.fill(1, cols * WATER_ROW);
  grid[cols * WATER_ROW] = MATERIAL.sand;
  grid[cols * (WATER_ROW + 2) + 1] = MATERIAL.stone;
  flooded[cols * (WATER_ROW + 3) + 2] = 0;
  return { cols, rows, grid, flooded };
}

test('sunlight fades in cloudy weather, rain and darkness', () => {
  const brightness = mood => oceanLight(worldConditions(360, 0, mood));
  assert.ok(brightness('sunny') > brightness('day'));
  assert.ok(brightness('day') > brightness('cloudy'));
  assert.ok(brightness('cloudy') > brightness('rain'));
  assert.ok(brightness('rain') > brightness('night'));
  assert.ok(brightness('night') > brightness('storm'));
});

function mockPaths(t) {
  const original = globalThis.Path2D;
  t.after(() => {
    if (original) globalThis.Path2D = original;
    else delete globalThis.Path2D;
  });
  globalThis.Path2D = class {
    rects = [];
    rect(...args) { this.rects.push(args); }
  };
}

test('caustics stop at dry pockets and the first submerged block, even below an offscreen roof', t => {
  mockPaths(t);
  const world = basin();
  const camera = { x: 0, width: 3 * TILE, height: 160 };
  const { open, floor } = sunlitClips(world, camera, 10);
  assert.deepEqual(open.rects, [[TILE, 10, TILE, 2 * TILE], [2 * TILE, 10, TILE, 3 * TILE]]);
  assert.deepEqual(floor[0].clip.rects[0], [TILE, 10 + 2 * TILE, TILE, TILE]);
  for (const { clip } of floor) {
    for (const [x, y, w, h] of clip.rects) {
      assert.ok(x >= TILE && x + w <= 2 * TILE && y === 10 + 2 * TILE && h <= TILE);
    }
  }
  assert.equal(sunlitClips(world, camera, -60).open, undefined);
  world.grid[world.cols * (WATER_ROW + 2) + 1] = MATERIAL.air;
  assert.deepEqual(sunlitClips(world, camera, -60).open.rects, [[TILE, -60, TILE, 224]]);
});

test('floor caustics fade down and into steps without dimming flat seams', t => {
  mockPaths(t);
  const world = basin();
  world.grid[world.cols * (WATER_ROW + 1)] = MATERIAL.sand;
  world.grid[world.cols * (WATER_ROW + 2) + 2] = MATERIAL.sand;
  const { floor } = sunlitClips(world, { x: TILE, width: 2 * TILE, height: 160 }, -2 * TILE);
  function opacityAt(x, y) {
    const hits = floor.filter(({ clip }) => clip.rects.filter(([l, top, w, h]) =>
      x >= l && x < l + w && y >= top && y < top + h).length % 2);
    assert.equal(hits.length, 1);
    return hits[0].opacity;
  }
  const peak = opacityAt(TILE - 1, 0);
  assert.ok(peak > 0 && peak < .3);
  assert.equal(opacityAt(TILE, 0), peak);
  assert.ok(peak > opacityAt(TILE, TILE / 2) && opacityAt(TILE, TILE / 2) > 0);
  assert.equal(opacityAt(TILE, TILE - 1), 0);
  assert.ok(peak > opacityAt(3, 0) && opacityAt(3, 0) > 0);
  assert.equal(opacityAt(0, 0), 0);
});

test('swimmer wakes scale with entry speed, stay in world space and reset without a false splash', () => {
  const world = basin();
  const wake = createSwimmerWake();
  const player = { x: 48, y: WATER - 24, height: 23, dx: 0 };
  assert.deepEqual(wake(world, player, 0, true), []);
  player.y += 2;
  const [slow] = wake(world, player, .05, true);
  player.y -= 8;
  const [, fast] = wake(world, player, .1, true);
  assert.ok(fast.strength > slow.strength);
  player.x = 18;
  assert.equal(wake(world, player, .2, true)[0].x, 48);
  assert.deepEqual(wake(world, player, .3, false), []);
  player.y += 8;
  assert.deepEqual(wake(world, player, .4, true), []);
  player.dx = 60;
  assert.equal(wake(world, player, .45, true)[0].crossed, false);
  assert.deepEqual(wake(world, player, .2, true), []);
  player.x = 4;
  player.y -= 8;
  assert.deepEqual(wake(world, player, .25, true), []);
});

test('deep water skips scene copies except for submerged impacts, and reduced motion suppresses distortion', () => {
  const world = basin();
  const copies = [], strips = [];
  const ctx = {
    save() {}, restore() {}, clip() {}, fillRect() {},
    drawImage(...args) { strips.push(args); },
  };
  const canvas = {
    width: 128, height: 128,
    ownerDocument: { createElement: () => ({ getContext: () => ({ drawImage(...args) { copies.push(args); } }) }) },
  };
  const draw = createOceanEffects(canvas, ctx);
  const frame = {
    world, player: { x: 48, y: WATER + 360, height: 23, dx: 0, dy: 0 },
    enabled: true, camera: { x: 0, y: WATER + 340, width: 64, height: 64 }, surface: -340,
    shake: { x: 0, y: 0 }, water: {}, conditions: {}, playerArrows: [], time: 1, elapsed: 1,
  };
  draw(frame);
  assert.equal(copies.length, 0);
  frame.playerArrows.push({ spellFx: 'firebolt', x: 48, y: WATER + 360, life: .3, duration: .52, radius: 44 });
  draw({ ...frame, reducedMotion: true });
  assert.equal(copies.length, 0);
  draw(frame);
  assert.equal(copies.length, 1);
  assert.ok(strips.length > 1);
  assert.ok(strips.every(([, , , w, h, , , dw, dh]) => w === 2 * dw && h === 2 * dh));
});

test('caustics fill newly visible columns during a pan in the same animation frame', t => {
  mockPaths(t);
  const writes = [];
  const brush = {
    createImageData: (w, h) => ({ data: new Uint8ClampedArray(w*h*4) }),
    putImageData(pixels, x, y, left, top, width) { writes.push([left, width]); },
    drawImage() {},
  };
  const ctx = { save() {}, restore() {}, clip() {}, drawImage() {} };
  const canvas = { width: TILE, height: TILE, ownerDocument: { createElement: () => ({ getContext: () => brush }) } };
  const draw = createOceanEffects(canvas, ctx);
  const world = basin();
  const frame = { world, player: { x: TILE, y: WATER, height: 23 }, enabled: true,
    camera: { x: TILE, y: WATER, width: TILE, height: TILE },
    shake: { x: 0, y: 0 }, surface: 0, water: {}, conditions: {}, time: 1, elapsed: 1, playerArrows: [] };
  draw(frame);
  draw(frame);
  frame.camera.x = 2 * TILE;
  frame.water = {};
  draw(frame);
  draw({ ...frame, time: 1.1 });
  assert.deepEqual(writes, [[TILE,TILE], [2*TILE,TILE], [2*TILE,TILE]]);
});
