import test from 'node:test';
import assert from 'node:assert/strict';
import { MATERIAL } from '../src/content.js';
import { createGame } from '../src/gameplay/simulation.js';
import { editTile, tileAt, waterTileAt } from '../src/world.js';
import { mineralDepth, mineralFaces, MINERAL_STEPS } from '../src/world/dungeon-stone.js';
import { WEST_EXTENSION } from '../src/world/generation.js';
import { isDryIslandCave } from '../src/world/island-cave.js';
import { createUndergroundLight } from '../src/world/underground-lighting.js';

test('both galleries transition from masonry to exposed mineral near the core', () => {
  for (const x of [-12, 32, 67, 96, 129]) {
    assert.equal(mineralDepth(x, 430), 0);
    for (let y = 436; y < 490; y++) {
      const change = mineralDepth(x, y + 1) - mineralDepth(x, y);
      assert.ok(change === 0 || change === 1);
    }
    assert.equal(mineralDepth(x, 490), MINERAL_STEPS);
    assert.equal(mineralDepth(x, 612), MINERAL_STEPS);
    assert.equal(mineralDepth(x, 625), 0);
  }
  for (const side of [-1, 1]) {
    for (const start of [440, 480, 520, 560]) {
      assert.ok(mineralFaces.some(([x, y]) =>
        (x - 67) * side > 0 && y >= start && y < start + 40), `missing vein near ${start}, side ${side}`);
    }
  }
});

test('crystal faces sit in dry openings and covered seams stop emitting light', () => {
  const { world, player } = createGame();
  const light = createUndergroundLight();
  for (const [column, y] of mineralFaces) {
    const x = WEST_EXTENSION + column;
    assert.ok(isDryIslandCave(column, y));
    assert.equal(tileAt(world, x, y), MATERIAL.air);
    assert.equal(waterTileAt(world, x, y), false);
  }
  for (const [column, y] of [[-12, 485], [67, 482], [96, 497]]) {
    const x = WEST_EXTENSION + column;
    const bounds = { left: x - 9, right: x + 10, top: y - 9, bottom: y + 10 };
    light.update(world, player, bounds);
    const { r, g, b, strength } = light.colorAt(x, y);
    assert.ok(r > g && g > b && strength > 0);
    editTile(world, x, y, MATERIAL.deepstone);
    light.update(world, player, bounds);
    assert.equal(light.colorAt(x, y).strength, 0);
  }
});
