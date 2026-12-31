import test from 'node:test';
import assert from 'node:assert/strict';
import { desertHorizon } from '../src/western-art.js';
import { TILE, WEST_EXTENSION } from '../src/world/generation.js';
import { DESERT } from '../src/world/western-reaches.js';

test('no buildings switch on en masse when the camera pans past either desert approach', () => {
  const width = 760;
  for (const sign of [-1,1]) {
    let last;
    for (let j = -4; j <= 4; j++) {
      const x = (WEST_EXTENSION + DESERT.city + sign*210) * TILE - width/2 + j;
      const shapes = [];
      desertHorizon({
        save(){}, restore(){},
        createLinearGradient: () => ({addColorStop(){}}),
        fillRect(...args){ shapes.push(args); },
      }, {x, y:-60, width, height:380}, .6);
      if (last) {
        assert.equal(shapes.length,last.length);
        for (const [i, rect] of shapes.entries()) {
          assert.ok(rect.every((n,k) => Math.abs(last[i][k]-n)<=1));
        }
      }
      last=shapes;
    }
  }
});
