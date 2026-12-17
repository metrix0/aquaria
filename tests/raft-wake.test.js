import test from 'node:test';
import assert from 'node:assert/strict';
import { createRaftWakePainter } from '../src/raft-wake-art.js';

function fixture() {
  const draw = createRaftWakePainter();
  const raft = { x: 0, waterY: 100, vx: 100 };
  const pixels = [];
  const ctx = {
    globalAlpha: 1, save() { this.saved = this.globalAlpha; },
    restore() { this.globalAlpha = this.saved; },
    fillRect(x, y, w, h) { pixels.push({ x, y, w, h, color: this.fillStyle }); },
  };
  const frame = (time, x, vx, reduced = false, water = () => true) => {
    pixels.length = 0;
    Object.assign(raft, { x, vx });
    draw(ctx, raft, x, x + 48, time, reduced, water);
    assert.equal(ctx.globalAlpha, 1);
    return pixels.slice();
  };
  return frame;
}

test('raft wake remains behind in world space and dissipates after stopping', () => {
  const frame = fixture();
  frame(0, 0, 100);
  const moving = frame(0.5, 50, 100);
  assert.ok(moving.some(p => p.x < 20 && p.y >= 100));
  assert.ok(moving.some(p => p.x > 98 && p.y < 100));
  const stopped = frame(0.7, 50, 0);
  assert.ok(stopped.some(p => p.x < 20));
  assert.ok(stopped.every(p => p.x < 58));
  assert.equal(frame(2.2, 50, 0).length, 0);
});

test('wake reverses, avoids land, and honors reduced motion', () => {
  const frame = fixture();
  frame(0, 100, -100);
  const moving = frame(0.5, 50, -100);
  assert.ok(moving.some(p => p.x > 120));
  assert.ok(moving.some(p => p.x < 50 && p.y < 100));
  assert.equal(frame(0.6, 40, -100, false, () => false).length, 0);
  const reduced = frame(0.7, 30, -100, true);
  assert.ok(reduced.length > 6);
  assert.equal(frame(0.8, 30, 0, true).length, 0);
});

test('a teleport or time reset does not produce a wake across the map', () => {
  const frame = fixture();
  frame(0, 0, 100);
  frame(0.5, 50, 100);
  const teleported = frame(0.6, 1000, 100);
  assert.ok(teleported.every(p => p.x > 970));
  assert.equal(frame(0, 0, 0).length, 0);
});

test('fast movement creates taller crests and a deeper wake than slow movement', () => {
  const slow = fixture(), fast = fixture();
  slow(0, 0, 25); fast(0, 0, 180);
  const a = slow(0.5, 12.5, 25, true);
  const b = fast(0.5, 90, 180, true);
  assert.ok(Math.min(...b.map(p => p.y)) < Math.min(...a.map(p => p.y)));
  assert.ok(b.length > a.length);
  const clipped = fast(0.6, 108, 180, false, x => x >= 115 && x < 160);
  assert.ok(clipped.length > 0);
  assert.ok(clipped.every(p => p.x >= 115 && p.x + p.w <= 160));
});