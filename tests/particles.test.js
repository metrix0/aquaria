import test from 'node:test';
import assert from 'node:assert/strict';
import { MATERIAL } from '../src/content.js';
import { drawParticles, emitBreath, emitBurst, emitStride, updateParticles } from '../src/particles.js';

const player = { x: 64, y: 64, height: 24, facing: 1, dx: 92, dy: 0 };
const burst = { x: 64, y: 72, spread: 86, color: '#aef5ff', count: 16 };

test('contact fragments follow the blow and underwater sparks slow and rise', () => {
  const bits = [];
  emitBurst(bits, { ...burst, contact: { angle: Math.PI } }, false, false);
  assert.equal(bits.length, 8);
  assert.ok(bits.every(b => b.dx < 0));
  const wet = bits.map(b => ({ ...b, wet: true }));
  updateParticles(bits, null, .1);
  updateParticles(wet, null, .1);
  assert.ok(wet.every((b, i) => Math.abs(b.dx) < Math.abs(bits[i].dx)));
  const rising = wet[0];
  rising.dy = 0;
  updateParticles(wet, null, .1);
  assert.ok(rising.dy < 0);
});

test('footfalls disturb loose ground, hard landings scatter debris to both sides', () => {
  const bits = [];
  emitStride(bits, player, 'stone');
  assert.equal(bits.length, 0);
  emitStride(bits, player, 'sand');
  assert.ok(bits.length && bits.every(b => b.material === MATERIAL.sand && b.dx < 0));
  emitStride(bits, player, 'stone', 280);
  const dust = bits.filter(b => b.material === MATERIAL.stone);
  assert.ok(dust.some(b => b.dx > 0) && dust.some(b => b.dx < 0));
});

test('swim foam and warning bubbles stay in water and clear on surfacing', () => {
  const bits = [];
  const world = { cols: 10, rows: 10, grid: new Uint8Array(100), flooded: new Uint8Array(100).fill(1) };
  emitStride(bits, player, 'swim');
  emitBreath(bits, player, 3);
  updateParticles(bits, world, .1);
  assert.ok(bits.some(b => b.kind === 'foam' && b.x < player.x && b.dy < 0));
  assert.ok(bits.some(b => b.bubbleRadius && b.y < b.startY));
  world.flooded.fill(0);
  updateParticles(bits, world, .1);
  assert.equal(bits.length, 0);
});

test('crowded scenes reserve warning bubbles, expire cleanly and reduce motion', () => {
  const bits = [];
  for (let i = 0; i < 100; i++) emitBurst(bits, burst, false, false);
  for (let i = 0; i < 4; i++) emitBreath(bits, player, 5);
  assert.ok(bits.length <= 192);
  assert.equal(bits.filter(b => b.bubbleRadius).length, 20);
  updateParticles(bits, null, 1);
  assert.equal(bits.length, 0);
  emitBurst(bits, burst, false, true);
  emitBreath(bits, player, 1);
  assert.equal(bits.length, 3);
  const ctx = { globalAlpha: .8 };
  const marks = [];
  drawParticles(ctx, (...args) => marks.push(args), bits, {}, [], true);
  assert.equal(marks.length, 2);
  assert.ok(marks.every(([, , w, h, color]) => w === 2 && h === 2 && color === burst.color));
  assert.equal(ctx.globalAlpha, .8);
});

test('ore fragments glint and fade while preserving the canvas opacity', () => {
  const bits = [];
  emitBurst(bits, { ...burst, color: undefined, mining: true, material: MATERIAL.cobalt }, false, false);
  assert.ok(bits.every(b => b.dy < 0));
  const ctx = { globalAlpha: .7 };
  const palette = { [MATERIAL.cobalt]: ['base', 'body', 'shadow', 'rim'] };
  const marks = [];
  const paint = () => drawParticles(ctx, (x, y, w, h, color) => marks.push({ color, alpha: ctx.globalAlpha }),
    bits, palette, [], false);
  paint();
  assert.ok(marks.some(m => m.color === 'rim'));
  assert.ok(marks.some(m => m.color === '#fffde5'));
  marks.length = 0;
  for (const b of bits) b.life = b.duration * .1;
  paint();
  assert.ok(marks.every(m => m.alpha > 0 && m.alpha < .2));
  assert.equal(ctx.globalAlpha, .7);
});
