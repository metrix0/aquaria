import assert from 'node:assert/strict';
import test from 'node:test';
import { normalizeAppearance } from '../src/content.js';
import { createCharacterRenderer } from '../src/character.js';
import { CRAWL_HEIGHT } from '../src/gameplay/player.js';

test('normalizing a saved or shared outfit preserves the original clothes and rejects unknown silks', () => {
  const base = normalizeAppearance({ hair: 2, shirt: 3, pants: 4 });
  for (const outfit of [1, 2, 3, 4]) {
    const dressed = normalizeAppearance({ ...base, outfit });
    assert.deepEqual(dressed, { ...base, outfit });
    assert.deepEqual(normalizeAppearance({ ...dressed, outfit: 0 }), base);
  }
  for (const outfit of [5, -1, 2.5, '1', null]) assert.deepEqual(normalizeAppearance({ ...base, outfit }), base);
});

test('tailored portraits, walking, diving and crawling keep distinct trim on every body', () => {
  const colors = new Set();
  const draw = createCharacterRenderer({
    save(){}, restore(){}, translate(){}, scale(){}, rotate(){},
    fillRect(x, y, w, h) {
      assert.ok([x, y, w, h].every(Number.isFinite) && w > 0 && h > 0);
      colors.add(this.fillStyle);
    },
  });
  for (const [outfit, trim] of [[1, '#ffdb76'], [2, '#fff4cf'], [3, '#b3f1ff'], [4, '#ffcf60']]) {
    for (const body of [0, 1, 2]) {
      for (const mode of ['portrait', 'walk', 'dive', 'crawl']) {
        colors.clear();
        const player = { x: 16, y: 5, height: mode === 'crawl' ? CRAWL_HEIGHT : 23,
          dx: mode === 'portrait' ? 0 : 100, dy: 0, grounded: mode !== 'dive', walkPhase: .5, facing: 1 };
        draw(player, normalizeAppearance({ outfit, body }), {
          time: .25, swimming: mode === 'dive', reducedMotion: mode === 'portrait',
        });
        assert.ok(colors.has(trim));
      }
    }
  }
});
