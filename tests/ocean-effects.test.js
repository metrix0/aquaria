import test from 'node:test';
import assert from 'node:assert/strict';
import { createOceanEffects, createSwimmerWake, oceanLight, sunlitClips } from '../src/ocean-effects.js';
import { worldConditions } from '../src/environment.js';
import { editTile } from '../src/world.js';
import { WATER, WATER_ROW, TILE, WEST_EXTENSION } from '../src/world/generation.js';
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
  assert.deepEqual(floor[0].clip.rects[0], [0, 0, 2 * TILE, TILE]);
  const full = sunlitClips(world, { x: TILE, width: 2 * TILE, height: 160 }, -2 * TILE, false);
  assert.deepEqual(full.floor[0].clip.rects.filter(r => r[3] === TILE),
    [[0, 0, TILE, TILE], [TILE, 0, TILE, TILE]]);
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

function opticsPass() {
  const copies = [], strips = [], clips = [], glints = [];
  const ctx = {
    save() {}, restore() {}, translate() {}, scale() {},
    clip(path) { clips.push(path); },
    fillRect(...args) { glints.push(args); },
    drawImage(...args) { strips.push(args); },
  };
  const canvas = {
    width: 128, height: 128,
    ownerDocument: { createElement: () => ({ getContext: () => ({ drawImage(...args) { copies.push(args); } }) }) },
  };
  return { canvas, copies, strips, clips, glints, draw: createOceanEffects(canvas, ctx) };
}

function surfacePass(t) {
  mockPaths(t);
  const layer = {};
  const frame = {
    world: basin(), player: { x: 48, y: WATER + 8, height: 23, dx: 0 },
    enabled: true, camera: { x: 0, y: WATER - 32, width: 64, height: 64 }, surface: 32,
    water: {}, conditions: worldConditions(360, 0, 'day'), shake: { x: 0, y: 0 },
    playerArrows: [], time: 1, elapsed: 1, economy: true, reflection: { layer, x: -12, y: -32 },
  };
  return { ...opticsPass(), layer, frame };
}

test('cached reflections follow a panning sky in camera pixels without copying the scene', t => {
  const { canvas, copies, strips, glints, draw, layer, frame } = surfacePass(t);
  frame.shake = { x: 1, y: -2 };
  canvas.width = canvas.height = 96;
  draw(frame);
  assert.equal(copies.length, 0);
  assert.ok(strips.length > 1 && strips.every(([source]) => source === layer));
  assert.deepEqual(strips[0].slice(1, 5), [12, 60, 64, 4]);
  assert.deepEqual(strips[0].slice(-2), [64, 2]);
  assert.ok(glints.length);
  strips.length = glints.length = 0;
  frame.conditions = worldConditions(360, 0, 'storm');
  frame.camera.x += 16;
  frame.camera.y -= 5;
  frame.surface += 5;
  frame.water = {};
  frame.reflection = { layer, x: -15, y: -27 };
  draw(frame);
  assert.equal(copies.length, 0);
  assert.equal(glints.length, 0);
  assert.deepEqual(strips[0].slice(1, 5), [15, 60, 64, 4]);
  strips.length = 0;
  draw({ ...frame, economy: false });
  assert.equal(copies.length, 1);
  assert.equal(copies[0][0], canvas);
  assert.ok(strips.length && strips.every(([source]) => source !== layer));
});

test('a visible surface still reflects and refracts impacts at zoom levels without a sky layer', t => {
  const { canvas, copies, strips, draw, frame } = surfacePass(t);
  delete frame.reflection;
  draw(frame);
  assert.equal(copies.length, 1);
  assert.equal(copies[0][0], canvas);
  assert.deepEqual(strips[0].slice(1, 5), [0, 56, 128, 8]);
  assert.deepEqual(strips[0].slice(-3), [-2, 64, 2]);
  copies.length = strips.length = 0;
  frame.playerArrows.push({ spellFx: 'firebolt', x: 48, y: WATER + 8, life: .3, duration: .52, radius: 44 });
  draw(frame);
  assert.equal(copies.length, 1);
  assert.ok(strips.some(([, , , , , , , w, h]) => w === 8 && h === 3));
});

test('dry, distant and expired impacts preserve the cached sky without a scene copy', t => {
  const { copies, strips, draw, frame, layer } = surfacePass(t);
  const dry = { x: 48, y: WATER - 8 };
  const distant = { x: 48, y: WATER + 120 };
  const near = { x: 48, y: WATER + 8 };
  frame.playerArrows = [dry, distant, near].map(point => ({
    ...point, spellFx: 'tidal-pulse', life: point === near ? 0 : .3, duration: .55, radius: 44,
  }));
  frame.world.pirates = { blasts: [dry, distant, near].map(point => ({
    ...point, age: point === near ? 1 : .1, life: 1,
  })) };
  draw(frame);
  assert.equal(copies.length, 0);
  assert.ok(strips.length && strips.every(([source]) => source === layer));
  // A blast centered just below the viewport can still ripple across its edge.
  frame.world.pirates.blasts.push({ x: 48, y: WATER + 36, age: .5, life: 1 });
  draw(frame);
  assert.equal(copies.length, 1);
});

test('underwater spells and cannon blasts use a live pressure wave, then resume cached reflections', t => {
  const { canvas, copies, strips, draw, layer, frame } = surfacePass(t);
  const { world } = frame;
  const impact = { x: 48, y: WATER + 8, life: .3, duration: .52, radius: 44 };
  for (const kind of ['firebolt', 'tidal-pulse', 'cannon']) {
    world.pirates = { blasts: kind === 'cannon' ? [{ ...impact, age: .1 }] : [] };
    frame.playerArrows = kind === 'cannon' ? [] : [{ ...impact, spellFx: kind }];
    copies.length = strips.length = 0;
    draw(frame);
    assert.equal(copies.length, 1, kind);
    assert.deepEqual(copies[0], [canvas, 0, 0, 128, 128, 0, 0, 128, 128]);
    assert.ok(strips.every(([source]) => source !== layer));
    assert.ok(strips.some(([, , , w, h, , , dw, dh]) => w === 16 && h === 6 && dw === 8 && dh === 3), kind);
    copies.length = strips.length = 0;
    draw({ ...frame, reducedMotion: true });
    assert.equal(copies.length, 0);
    assert.ok(strips.length && strips.every(([source]) => source === layer));
    world.pirates.blasts = [];
    frame.playerArrows = [];
    strips.length = 0;
    draw(frame);
    assert.equal(copies.length, 0);
    assert.ok(strips.length && strips.every(([source]) => source === layer));
  }
});

test('deep water skips scene copies except for submerged impacts, and reduced motion suppresses distortion', () => {
  const world = basin();
  const { copies, strips, clips, draw } = opticsPass();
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
  assert.equal(clips.length, 0);
  draw(frame);
  assert.equal(copies.length, 1);
  assert.deepEqual(clips, [frame.water]);
  assert.ok(strips.length > 1);
  assert.ok(strips.every(([, , , w, h, , , dw, dh]) => w === 2 * dw && h === 2 * dh));
});

test('sub-tile pans reuse sunlight masks and keep floor edges aligned until an edit', t => {
  mockPaths(t);
  const brush = {
    createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
    putImageData() {},
  };
  const canvas = { width: 40, height: 64, ownerDocument: { createElement: () => ({ getContext: () => brush }) } };
  const tx = WEST_EXTENSION + 140;
  for (const width of [40, 40.25]) {
    const world = { chunks: new Map(), edits: new Map(), harvested: new Set() };
    editTile(world, tx, WATER_ROW + 2, MATERIAL.stone);
    const clips = [], shifts = [], draws = [];
    const draw = createOceanEffects(canvas, {
      save() {}, restore() {}, clip(path) { clips.push(path); },
      translate(x, y) { shifts.push([x, y]); },
      drawImage(tile, x, y) { draws.push([x, y]); },
    });
    function sample(pan) {
      clips.length = shifts.length = draws.length = 0;
      const camera = { x: tx * TILE + pan + .25, y: WATER + pan, width, height: 64 };
      draw({ world, camera, surface: -pan, water: {}, player: { x: 0, y: 0, height: 23 },
        shake: { x: 0, y: 0 }, enabled: true, reducedMotion: true, economy: true, conditions: {} });
    }
    sample(2);
    const [open, floor] = clips;
    assert.ok(open && floor);
    const first = draws.slice();
    world.recentChunk = null;
    sample(5);
    assert.equal(world.recentChunk, null);
    assert.equal(clips[0], open);
    assert.equal(clips[1], floor);
    assert.deepEqual(shifts, clips.map(() => [-3, -3]));
    assert.deepEqual(draws, first);
    editTile(world, tx, WATER_ROW + 1, MATERIAL.stone);
    sample(5);
    assert.notEqual(clips[0], open);
    assert.notEqual(clips[1], floor);
    assert.equal(clips[1].rects[0][1], TILE - 5);
  }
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

test('vertical pans upload only exposed caustic rows, matching the full texture at both resolutions', t => {
  mockPaths(t);
  const world = basin();
  const ctx = { save() {}, restore() {}, clip() {}, drawImage() {} };
  for (const step of [1, 2]) {
    const writes = [];
    const brush = {
      createImageData: (width, height) => ({ width, data: new Uint8ClampedArray(width * height * 4) }),
      putImageData({ width, data }, x, y, left, top, w, h) {
        const alpha = [];
        for (let j = top; j < top + h; j++) {
          for (let i = left; i < left + w; i++) alpha.push(data[(j * width + i) * 4 + 3]);
        }
        writes.push({ top, h, alpha });
      },
      drawImage() {},
    };
    const canvas = { width: TILE, height: TILE, ownerDocument: { createElement: () => ({ getContext: () => brush }) } };
    const draw = createOceanEffects(canvas, ctx);
    function sample(depth, height = TILE, render = draw) {
      canvas.height = height;
      render({ world, player: { x: 48, y: WATER, height: 23 }, enabled: true, economy: step === 2,
        camera: { x: 3 * TILE, y: WATER + depth, width: TILE, height },
        surface: -depth, water: {}, shake: { x: 0, y: 0 }, conditions: {}, time: 3, elapsed: 3, playerArrows: [] });
    }
    for (const depth of [0, 16, 0, 240, 304]) sample(depth);
    const strips = writes.splice(0);
    assert.deepEqual(strips.map(({ top, h }) => [top * step, h * step]), [[0,16],[16,16],[240,16],[304,16]]);
    sample(0, 320, createOceanEffects(canvas, ctx));
    const [full] = writes;
    for (const { top, h, alpha } of strips) {
      const index = (top - full.top) * TILE / step;
      assert.deepEqual(alpha, full.alpha.slice(index, index + h * TILE / step));
    }
  }
});
