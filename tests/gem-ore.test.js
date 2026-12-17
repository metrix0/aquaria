
import assert from 'node:assert/strict';
import test from 'node:test';
import { MATERIAL, DROPS, MINING_RULES, ORE_MATERIALS } from '../src/content.js';
import { createWorld, tileAt } from '../src/world.js';
import { WEST_EXTENSION } from '../src/world/generation.js';
import { ISLAND_DEEPSTONE_ROW, isDryIslandCave } from '../src/world/island-cave.js';
import { createGame, advanceMining, commitTileAction, targetTile } from '../src/gameplay/simulation.js';
import { encodeSave, decodeSave } from '../src/save.js';
import { editTile } from '../src/world.js';

test('gem veins populate both island cave layers, without blocking tunnels', () => {
  const world = createWorld();
  const counts = new Map();
  const bands = new Map();
  for (let y = 45; y < 673; y++) for (let x = -96; x < 180; x++) {
    const material = tileAt(world, x + WEST_EXTENSION, y);
    if (material !== MATERIAL.yellowGem && material !== MATERIAL.orangeGem) continue;
    assert.equal(material, y < ISLAND_DEEPSTONE_ROW ? MATERIAL.yellowGem : MATERIAL.orangeGem);
    assert.equal(isDryIslandCave(x, y), false);
    counts.set(material, (counts.get(material) ?? 0) + 1);
    if (!bands.has(material)) bands.set(material, new Set());
    bands.get(material).add(Math.floor(y / 60));
  }
  for (const material of [MATERIAL.yellowGem, MATERIAL.orangeGem]) {
    assert.ok(counts.get(material) >= 100);
    assert.ok(bands.get(material).size >= 5);
    assert.ok(ORE_MATERIALS.has(material));
  }
});

test('gems obey pickaxe tiers, grant resources and survive saving', () => {
  const game = createGame();
  game.inventory.add('copper-pickaxe', 1);
  const tx = Math.floor(game.player.x / 16);
  const ty = Math.floor(game.player.y / 16) + 3;
  for (const material of [MATERIAL.yellowGem, MATERIAL.orangeGem]) {
    editTile(game.world, tx, ty - 1, MATERIAL.air);
    editTile(game.world, tx, ty, material);
    const result = advanceMining(game, targetTile(game, tx * 16 + 8, ty * 16 + 8), null, 10, 0);
    assert.ok(result.progress >= 1);
    commitTileAction(game, result.action);
    assert.equal(game.inventory.count(DROPS[material]), 1);
  }
  const restored = createGame(decodeSave(encodeSave(game)));
  for (const material of [MATERIAL.yellowGem, MATERIAL.orangeGem]) assert.equal(restored.inventory.count(DROPS[material]), 1);
  assert.equal(MINING_RULES[MATERIAL.orangeGem].tier, 2);
});

