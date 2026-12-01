import test from 'node:test';
import assert from 'node:assert/strict';
import { CLOTH, STRING, TENT } from '../src/content.js';
import { canCraftItem, craftItem, createGame } from '../src/gameplay/simulation.js';
import { ITEMS } from '../src/inventory.js';

test('cloth recipe requires two spider strings', () => {
  assert.equal(CLOTH.id, 'cloth');
  assert.deepEqual(CLOTH.cost, { [STRING.id]: 2 });
  assert.equal(CLOTH.amount, 1);
  assert.equal(ITEMS[CLOTH.id].name, 'Cloth');

  const game = createGame();
  game.inventory.hotbar.fill(null);
  game.inventory.backpack.fill(null);

  // Without materials, cannot craft cloth
  assert.equal(canCraftItem(game, CLOTH), false);

  // With 1 string, still cannot craft
  game.inventory.add(STRING.id, 1);
  assert.equal(canCraftItem(game, CLOTH), false);

  // With 2 strings, can craft
  game.inventory.add(STRING.id, 1);
  assert.equal(canCraftItem(game, CLOTH), true);

  // Crafting consumes 2 strings and yields 1 cloth
  const craftAction = craftItem(game, CLOTH);
  assert.equal(craftAction, true);
  assert.equal(game.inventory.count(STRING.id), 0);
  assert.equal(game.inventory.count(CLOTH.id), 1);
});

test('tent recipe combines cloth and wood', () => {
  assert.equal(TENT.id, 'tent');
  assert.deepEqual(TENT.cost, { [CLOTH.id]: 2, wood: 4 });
  assert.equal(TENT.amount, 1);

  const game = createGame();
  game.inventory.hotbar.fill(null);
  game.inventory.backpack.fill(null);

  // Without materials
  assert.equal(canCraftItem(game, TENT), false);

  // Partial materials: 2 cloth but no wood
  game.inventory.add(CLOTH.id, 2);
  assert.equal(canCraftItem(game, TENT), false);

  // Add 4 wood
  game.inventory.add('wood', 4);
  assert.equal(canCraftItem(game, TENT), true);

  // Crafting consumes cloth and wood and adds 1 tent
  const craftAction = craftItem(game, TENT);
  assert.equal(craftAction, true);
  assert.equal(game.inventory.count(CLOTH.id), 0);
  assert.equal(game.inventory.count('wood'), 0);
  assert.equal(game.inventory.count(TENT.id), 1);
});
