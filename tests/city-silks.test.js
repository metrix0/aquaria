import assert from 'node:assert/strict';
import test from 'node:test';
import { normalizeAppearance } from '../src/content.js';
import { createCharacterRenderer } from '../src/character.js';
import { CITY_OUTFITS } from '../src/city-outfits.js';
import { drawCityHeadwear } from '../src/city-headwear.js';
import { CRAWL_HEIGHT } from '../src/gameplay/player.js';
import { createGame, transitionZone } from '../src/gameplay/simulation.js';
import { decodeSave, encodeSave } from '../src/save.js';
import { MARBLE_CITY_ZONE } from '../src/world/marble-city.js';

test('normalizing a saved or shared outfit preserves the original clothes and rejects unknown silks', () => {
  const base = normalizeAppearance({ hair: 2, shirt: 3, pants: 4 });
  for (const { outfit } of CITY_OUTFITS) {
    const dressed = normalizeAppearance({ ...base, outfit });
    assert.deepEqual(dressed, { ...base, outfit });
    assert.deepEqual(normalizeAppearance({ ...dressed, outfit: 0 }), base);
  }
  for (const outfit of [9999, -1, 2.5, '1', null]) assert.deepEqual(normalizeAppearance({ ...base, outfit }), base);
  for (const accessory of ['none', '__proto__', 'missing', 1, null]) {
    assert.deepEqual(normalizeAppearance({ ...base, accessory }), base);
  }
});

test('a city save keeps every owned outfit, hairstyle, dye and accessory through the gate', () => {
  const game = createGame();
  transitionZone(game, MARBLE_CITY_ZONE);
  const owned = CITY_OUTFITS.map(item => item.outfit);
  game.progress.cityOutfits = owned;
  game.player.appearance = { ...normalizeAppearance({ shirt: 3, pants: 4 }),
    outfit: Math.max(...owned), hair: 14, hairColor: 6, accessory: 'satchel' };
  const saved = JSON.parse(JSON.stringify(encodeSave(game)));
  saved.progress.cityOutfits.push(4, 0, '5', 2.5, -1, 9999, null);
  const copy = createGame(decodeSave(saved));
  assert.equal(copy.zone, MARBLE_CITY_ZONE);
  assert.deepEqual(copy.progress.cityOutfits, owned);
  assert.deepEqual(copy.player.appearance, game.player.appearance);
  assert.ok(transitionZone(copy, 'overworld'));
  assert.deepEqual(copy.player.appearance, game.player.appearance);
});

test('tailored portraits, walking, diving and crawling keep distinct trim on every body', () => {
  const colors = new Set();
  const draw = createCharacterRenderer({
    save(){}, restore(){}, translate(){}, scale(){}, rotate(){},
    fillRect(x, y, w, h) {
      assert.ok([x, y, w, h].every(Number.isFinite) && w > 0 && h > 0);
      assert.ok(this.fillStyle, 'every motif pixel has a palette entry');
      colors.add(this.fillStyle);
    },
  });
  for (const { outfit, trim, name } of CITY_OUTFITS) {
    for (const body of [0, 1, 2]) {
      for (const mode of ['portrait', 'walk', 'dive', 'crawl']) {
        colors.clear();
        const player = { x: 16, y: 8, height: mode === 'crawl' ? CRAWL_HEIGHT : 23,
          dx: mode === 'portrait' ? 0 : 100, dy: 0, grounded: mode !== 'dive', walkPhase: .5, facing: 1 };
        draw(player, normalizeAppearance({ outfit, body }), {
          time: .25, swimming: mode === 'dive', reducedMotion: mode === 'portrait',
        });
        assert.ok(colors.has(trim), name + ' ' + mode);
      }
    }
  }
});

test('costume silhouettes fit the portrait and keep the face visible', () => {
  const silhouettes = new Set();
  for (const item of CITY_OUTFITS.filter(item => item.cut)) {
    for (const sway of [-1, 0, 1]) {
      const pixels = [];
      drawCityHeadwear((x, y, w, h, color) => {
        assert.ok(x >= -16 && x + w <= 16 && y >= -7, item.name);
        assert.ok(y < 4 || x + w <= 0 || x >= 6, item.name);
        assert.ok(color);
        for (let i = 0; i < w; i++) pixels.push([x + i, y]);
      }, item, sway);
      assert.ok(pixels.length, item.name);
      if (!sway) {
        const key = JSON.stringify(pixels.sort());
        assert.ok(!silhouettes.has(key), item.name);
        silhouettes.add(key);
      }
    }
  }
});
