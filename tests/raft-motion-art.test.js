import test from 'node:test';
import assert from 'node:assert/strict';
import { oceanWave, raftVisualMotion, raftSailRow } from '../src/raft-motion-art.js';

const motion = (options = {}) => raftVisualMotion({ span: 48, phaseX: 250, time: 3, ...options });

test('sail is anchored, flexes with speed and responds to weather wind', () => {
  const east = motion({ vx: 180 }), west = motion({ vx: -180 });
  assert.ok(east.wind < 0 && west.wind > 0);
  assert.deepEqual(raftSailRow(east, 0), { offset: 0, halfWidth: 9, y: 0 });
  assert.ok(raftSailRow(east, 1).offset < -1);
  assert.ok(raftSailRow(west, 1).offset > 1);
  const rain = motion({ prevailingWind: 1, conditions: { rain: 1 } });
  assert.ok(rain.wind > motion().wind && rain.flutter > motion().flutter);
});

test('rocking follows the ocean phase and remains subtle even on long rafts', () => {
  for (const span of [16, 48, 240]) {
    const angles = [];
    for (let time = 0; time < 10; time += 0.1) {
      const m = motion({ span, time });
      assert.ok(Math.abs(m.angle) <= 0.045 && Math.abs(m.angle) * span / 2 <= 1.60001);
      assert.equal(m.lift, oceanWave(250, time) * 0.32);
      angles.push(m.angle);
    }
    assert.ok(angles.some(a => a < 0) && angles.some(a => a > 0));
  }
});

test('reduced motion freezes both animations regardless of wind and speed', () => {
  const a = motion({ reducedMotion: true, vx: 200 });
  const b = motion({ reducedMotion: true, time: 9, vx: -200, conditions: { rain: 1, rainSlope: 0.5 } });
  assert.deepEqual(a, b);
  assert.equal(a.angle, 0);
  assert.equal(a.lift, 0);
  assert.equal(raftSailRow(a, 1).offset, 0);
});
