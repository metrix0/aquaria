import assert from 'node:assert/strict';
import test from 'node:test';
import { RAFT_LOG, RAFT_HELM, RAFT_SAIL, WORKBENCH } from '../src/content.js';
import { createGame, canCraftItem, craftItem, useUtilityItem } from '../src/gameplay/simulation.js';
import { claimRecipeRewards } from '../src/recipe-scrolls.js';
import { CORAL_OPEN_ID } from '../src/world/ocean-layout.js';
import { encodeSave, decodeSave } from '../src/save.js';

test('raft recipes are separately discovered, consumed, and persisted', () => {
  let game = createGame();
  game.inventory.hotbar.fill(null);
  game.inventory.backpack.fill(null);
  for (const [id, count] of [['wood', 30], ['iron', 2], ['rope-bundle', 3], ['cloth', 4]]) game.inventory.add(id, count);
  for (const recipe of [RAFT_LOG, RAFT_HELM, RAFT_SAIL]) {
    assert.equal(canCraftItem(game, recipe, recipe.station), false);
    assert.equal(craftItem(game, recipe, recipe.station), false);
  }
  assert.deepEqual(claimRecipeRewards(game, game.world), []);
  for (const [recipe, complete] of [
    [RAFT_LOG, world => world.krakenDefeated = true],
    [RAFT_HELM, world => world.gatekeeperDefeated = true],
    [RAFT_SAIL, world => world.harvested.add(CORAL_OPEN_ID)]
  ]) {
    complete(game.world);
    const scroll = recipe.id + '-recipe';
    assert.deepEqual(claimRecipeRewards(game, game.world).map(r => r.id), [scroll]);
    assert.deepEqual(claimRecipeRewards(game, game.world), []);
    assert.equal(canCraftItem(game, recipe, recipe.station), false);
    const group = game.inventory.backpack.findIndex(s => s?.id === scroll);
    if (group >= 0) {
      game.inventory.hotbar[5] = game.inventory.backpack[group];
      game.inventory.backpack[group] = null;
    }
    const slot = game.inventory.hotbar.findIndex(s => s?.id === scroll);
    assert.ok(slot >= 0);
    assert.equal(useUtilityItem(game, slot).inventoryChanged, true);
    assert.equal(game.inventory.count(scroll), 0);
    assert.equal(canCraftItem(game, recipe, recipe.station), true);
    assert.equal(craftItem(game, recipe, recipe.station), true);
    game = createGame(decodeSave(encodeSave(game)));
    assert.ok(game.progress.learnedRecipes.includes(recipe.id));
    assert.deepEqual(claimRecipeRewards(game, game.world), []);
  }
});

test('full inventory delays the scroll without losing its reward', () => {
  const game = createGame();
  for (const slots of [game.inventory.hotbar, game.inventory.backpack])
    slots.fill({ id: 'wood', count: 99 });
  game.world.krakenDefeated = true;
  assert.deepEqual(claimRecipeRewards(game, game.world), []);
  assert.equal(game.progress.recipeRewards.length, 0);
  game.inventory.backpack[0] = null;
  assert.equal(claimRecipeRewards(game, game.world)[0].id, 'raft-log-recipe');
  assert.equal(game.inventory.count('raft-log-recipe'), 1);
});
