import { RAFT_LOG, RAFT_HELM, RAFT_SAIL } from './content.js';
import { CORAL_OPEN_ID } from './world/ocean-layout.js';
import { playSound } from './audio/engine.js';
import { itemCue } from './audio/packs/items.js';

// Register future discoverable recipes here; ordinary recipes remain available.
export const RECIPE_SCROLLS = Object.freeze(Object.fromEntries([
  [RAFT_LOG, 'Defeat the Kraken', world => world.krakenDefeated],
  [RAFT_HELM, 'Defeat the Gatekeeper', world => world.gatekeeperDefeated],
  [RAFT_SAIL, 'Solve the western mermaid puzzle', world => world.harvested.has(CORAL_OPEN_ID)],
].map(([recipe, source, completed]) => {
  const id = recipe.id + '-recipe';
  return [id, Object.freeze({ id, name: 'Recipe: ' + recipe.name, type: 'recipe',
    recipeId: recipe.id, recipeName: recipe.name, source, completed,
    description: 'Use from the hotbar to permanently learn how to craft ' + recipe.name + '.' })];
})));

const locked = new Set(Object.values(RECIPE_SCROLLS).map(scroll => scroll.recipeId));
export function normalizeLearnedRecipes(value) {
  return Array.isArray(value) ? [...new Set(value.filter(id => locked.has(id)))] : [];
}
export function normalizeRecipeRewards(value) {
  return Array.isArray(value) ? [...new Set(value.filter(id => Object.hasOwn(RECIPE_SCROLLS, id)))] : [];
}
export function recipeKnown(game, recipe) {
  return !locked.has(recipe.id) || Boolean(game.progress?.learnedRecipes?.includes(recipe.id));
}
export function claimRecipeRewards(game, world) {
  const progress = game.progress;
  progress.learnedRecipes ??= [];
  progress.recipeRewards ??= [];
  const received = [];
  for (const scroll of Object.values(RECIPE_SCROLLS)) {
    if (!scroll.completed(world) || progress.learnedRecipes.includes(scroll.recipeId) ||
        progress.recipeRewards.includes(scroll.id)) continue;
    if (!game.inventory.count(scroll.id)) {
      if (!game.inventory.add(scroll.id, 1)) continue;
      playSound(itemCue('pickup', scroll.id));
    }
    progress.recipeRewards.push(scroll.id);
    game.dirty = true;
    received.push(scroll);
  }
  return received;
}
export function learnRecipeScroll(game, slot) {
  const inventory = game.inventory;
  const scroll = RECIPE_SCROLLS[inventory.hotbar[slot]?.id];
  if (!scroll) return null;
  game.progress.learnedRecipes ??= [];
  if (game.progress.learnedRecipes.includes(scroll.recipeId)) return { message: 'Recipe already learned: ' + scroll.recipeName };
  inventory.consume(inventory.hotbar, slot, 1);
  game.progress.learnedRecipes.push(scroll.recipeId);
  game.dirty = true;
  playSound(itemCue('learn', scroll.id));
  return { inventoryChanged: true, message: 'Learned recipe: ' + scroll.recipeName };
}
