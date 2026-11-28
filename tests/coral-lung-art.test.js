import test from 'node:test';
import assert from 'node:assert/strict';
import { coralLungBubbles, drawCoralLung, drawCoralLungGlow } from '../src/coral-lung-art.js';
const lung = { x: 100, y: 200, phase: 0, variant: 0 };
test('coral exhales a plume of varied bubbles that dissipates before the next breath', () => {
  assert.equal(coralLungBubbles(lung, 1).length, 0);
  const bubbles = coralLungBubbles(lung, 3.5);
  assert.ok(bubbles.length >= 8);
  assert.ok(new Set(bubbles.map(b => b.radius)).size > 1);
  assert.ok(bubbles.every(b => b.y < lung.y && b.opacity > 0 && b.opacity <= 1));
  assert.ok(bubbles.some(b => b.x < lung.x) && bubbles.some(b => b.x > lung.x));
  assert.ok(coralLungBubbles(lung, 6).length > 0);
  assert.equal(coralLungBubbles(lung, 7.4).length, 0);
  assert.deepEqual(coralLungBubbles(lung, 11.5), bubbles);
  assert.ok(coralLungBubbles(lung, 3.5, true).length < bubbles.length);
});
test('coral artwork emits bubbles and a feathered glow with no range circle', () => {
  const fills = [], stops = [], pixels = [];
  const ctx = { save() {}, restore() {}, fillRect(...args) { fills.push(args); },
    createRadialGradient() { return { addColorStop(...args) { stops.push(args); } }; } };
  drawCoralLung(ctx, (...args) => pixels.push(args), () => {}, lung, 3.5, false);
  assert.ok(pixels.some(p => p[4] === '#edfff4'));
  drawCoralLungGlow(ctx, lung, 3.5);
  assert.equal(fills.length, 1);
  assert.equal(stops.at(-1)[0], 1);
  assert.match(stops.at(-1)[1], /,0\)$/);
});
