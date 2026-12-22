import test from 'node:test';
import assert from 'node:assert/strict';
import { MATERIAL } from '../src/content.js';
import { createGroundEffects, drawMotes, drawStem, plantMotion } from '../src/living-world-art.js';
import { contactShadow, spriteLight } from '../src/sprite-lighting.js';

function beach() {
  const cols = 20, rows = 10;
  const grid = new Uint8Array(cols * rows);
  grid.fill(MATERIAL.sand, cols * 8);
  return { grid, rows, cols, flooded: new Uint8Array(grid.length), mobs: [], harvested: new Set() };
}

const camera = { x: 0, y: 0, width: 320, height: 160 };
const walker = { x: 80, y: 105, height: 23, grounded: true, dx: 100, dy: 0 };

test('plants follow passing players, peers and fish, leaving distant blades and reduced motion alone', () => {
  const world = beach();
  const idle = { ...walker, dx: 0 };
  const bend = (player, peers = [], still = false) => plantMotion(world, camera, player, peers, 1, {}, still);
  const base = bend(idle);
  assert.ok(bend(walker)(75, 128, 14) > base(75, 128, 14) + 6);
  assert.equal(bend(walker)(240, 128, 14), base(240, 128, 14));
  assert.equal(bend(idle, [walker])(75, 128, 14), bend(walker)(75, 128, 14));
  world.mobs.push({ kind: 'fish', x: 70, y: 120, dx: -100, health: 2 });
  assert.ok(bend(idle)(75, 128, 14) < -5);
  assert.equal(bend(walker, [], true)(75, 128, 14), 0);
  world.mobs[0].health = 0;
  assert.equal(bend(idle)(75, 128, 14), base(75, 128, 14));
});

test('blades and hanging vines bend from a fixed root and never leave gaps in their rows', () => {
  for (const height of [-17, 17]) for (const bend of [-11, 0, 11]) {
    const rows = [];
    drawStem((x, y, w, h) => {
      for (let i = 0; i < h; i++) rows.push([x, y + i]);
    }, 5, 25, height, 2, bend, 'green');
    assert.equal(rows[0][0], 5);
    assert.equal(rows.at(-1)[0], 5 + bend);
    assert.deepEqual(rows.map(([, y]) => y).sort((a, b) => a - b),
      Array.from({ length: rows.length }, (_, i) => (height < 0 ? 25 : 25 - rows.length) + i));
  }
});

test('motes stay in world space through panning and skip solid tiles', () => {
  const world = beach();
  world.flooded.fill(1);
  function visible(x) {
    const marks = [];
    drawMotes((px, py, ...rest) => {
      if (px >= 65 && px < 300 && py >= 0) marks.push([px, py, ...rest]);
    }, world, { ...camera, x }, walker, 5, {});
    return marks;
  }
  const first = visible(0);
  assert.ok(first.length > 3 && first.every(([, y]) => y < 128));
  assert.deepEqual(first, visible(64));
});

test('tracks expire, skip mined sand, reset on teleport and disappear under reduced motion', () => {
  const world = beach();
  const effects = createGroundEffects();
  const step = (x, time, still = false) => {
    const marks = [];
    effects((...args) => marks.push(args), world, { ...walker, x }, time, null, still);
    return marks;
  };
  assert.deepEqual(step(65, 0), []);
  assert.ok(step(80, .15).some(([, y]) => y === 129));
  world.grid[8 * world.cols + 5] = MATERIAL.air;
  assert.deepEqual(step(80, .2), []);
  assert.ok(step(97, .35).length);
  assert.deepEqual(step(170, .45), []);
  assert.ok(step(190, .6).length);
  assert.deepEqual(step(190, .61, true), []);
  assert.deepEqual(step(190, .62), []);
  assert.ok(step(210, .8).length);
  for (let i = 1; i <= 6; i++) step(210, .8 + i * .4);
  assert.deepEqual(step(210, 3.3), []);
});

test('submerged landings stir sand without leaving a dry print', () => {
  const world = beach();
  world.flooded.fill(1);
  const effects = createGroundEffects();
  const marks = [];
  effects(() => {}, world, { ...walker, grounded: false }, 1, null, false);
  effects((...args) => marks.push(args), world, walker, 1.1, null, false);
  assert.equal(marks.length, 10);
  assert.ok(marks.every(([, y]) => y < 128));
});

test('each pickaxe swing releases leaves once and harvested trees stop shedding them', () => {
  const world = beach();
  world.trees = [{ id: 'palm', x: 80, y: 128, height: 60, direction: 1, trunk: [{ x: 80, y: 112, width: 4 }] }];
  const effects = createGroundEffects();
  const swing = { tx: 5, ty: 7, phase: .2 };
  function count(time, action) {
    let marks = 0;
    effects(() => marks++, world, walker, time, action, false);
    return marks;
  }
  assert.equal(count(0, swing), 0);
  swing.phase = .5;
  assert.equal(count(.1, swing), 10);
  assert.equal(count(.2, swing), 10);
  world.harvested.add('palm');
  assert.equal(count(.3, { ...swing }), 10);
});

test('rim direction follows the colored light gradient, contact shadows stop at ledges', () => {
  const world = beach();
  const surface = { at: () => 0 };
  const cave = { colorAt: x => ({ r: 245, g: 145, b: 54, strength: x / 10 }) };
  const light = spriteLight(world, walker.x, 110, {}, surface, cave);
  assert.equal(light.dx, 1);
  assert.equal(light.dy, 0);
  assert.equal(light.color, 'rgb(246,171,103)');
  world.grid[8 * world.cols + 5] = MATERIAL.air;
  const marks = [];
  contactShadow((...args) => marks.push(args), world, walker.x, 128, 12);
  const ledge = marks.filter(([, y]) => y < 144);
  assert.ok(ledge.length && ledge.every(([x, , w]) => x + w <= walker.x));
  const alpha = mark => parseInt(mark[4].slice(-2), 16);
  const lower = marks.filter(([, y]) => y >= 144);
  assert.ok(lower.length);
  assert.ok(Math.max(...lower.map(alpha)) < Math.max(...ledge.map(alpha)));
});
