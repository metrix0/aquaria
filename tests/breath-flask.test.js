import test from 'node:test';
import assert from 'node:assert/strict';
import { BREATH_FLASK, EMPTY_BREATH_FLASK, BREATH_FLASK_REFILL, BREATH_FLASK_CHEST, breathFlaskCooldown } from '../src/breath-flask.js';
import { createGame, grantItem, useUtilityItem, oxygenCapacity, canCraftItem, craftItem } from '../src/gameplay/simulation.js';
import { encodeSave, decodeSave } from '../src/save.js';
import { KELP_REGROW_SECONDS, scheduleKelpRegrowth, stepKelpRegrowth, tileAt, waterTileAt } from '../src/world.js';
import { MATERIAL } from '../src/content.js';

test('shipwreck flask empties on use, is refilled by crafting and preserves cooldown', () => {
  const game = createGame();
  assert.ok(game.chests.get(BREATH_FLASK_CHEST).some(s => s?.id === BREATH_FLASK.id));
  assert.ok(grantItem(game, BREATH_FLASK.id, 1));
  const slot = game.inventory.hotbar.findIndex(s => s?.id === BREATH_FLASK.id);
  assert.ok(slot >= 0);
  game.player.oxygen = oxygenCapacity(game);
  assert.match(useUtilityItem(game, slot).message, /already full/i);
  game.player.oxygen = 2;
  assert.equal(useUtilityItem(game, slot).inventoryChanged, true);
  assert.equal(game.player.oxygen, oxygenCapacity(game));
  assert.equal(game.inventory.count('kelp'), 0);
  assert.equal(game.inventory.count(BREATH_FLASK.id), 0);
  assert.equal(game.inventory.hotbar[slot].id, EMPTY_BREATH_FLASK.id);
  assert.match(useUtilityItem(game, slot).message, /Crafting/);
  assert.equal(canCraftItem(game, BREATH_FLASK_REFILL), false);
  grantItem(game, 'kelp', 2);
  assert.ok(craftItem(game, BREATH_FLASK_REFILL));
  assert.equal(game.inventory.count('kelp'), 1);
  assert.equal(game.inventory.hotbar[slot].id, BREATH_FLASK.id);
  assert.equal(game.inventory.count(EMPTY_BREATH_FLASK.id), 0);
  game.elapsed = 60;
  const restored = createGame(decodeSave(encodeSave(game)));
  assert.equal(breathFlaskCooldown(restored), 540);
  restored.player.oxygen = 2;
  assert.match(useUtilityItem(restored, slot).message, /recharging/i);
  assert.equal(restored.inventory.count('kelp'), 1);
  restored.elapsed = 540;
  assert.equal(useUtilityItem(restored, slot).inventoryChanged, true);
  assert.equal(restored.inventory.hotbar[slot].id, EMPTY_BREATH_FLASK.id);
  assert.equal(restored.inventory.count('kelp'), 1);
  const emptySaved = createGame(decodeSave(encodeSave(restored)));
  assert.equal(emptySaved.inventory.hotbar[slot].id, EMPTY_BREATH_FLASK.id);
  assert.equal(breathFlaskCooldown(emptySaved), 600);
});

test('harvested kelp regrows only after delay on submerged sand or reef', () => {
  const {world} = createGame();
  const plant = world.items.find(p => p.kind === 'kelp' && tileAt(world,p.tx,p.ty) === MATERIAL.sand &&
    waterTileAt(world,p.tx,p.ty-1) && waterTileAt(world,p.tx,p.ty-2));
  assert.ok(plant);
  world.harvested.add(plant.id);
  scheduleKelpRegrowth(world,plant.id,0);
  stepKelpRegrowth(world,KELP_REGROW_SECONDS-1);
  assert.ok(world.harvested.has(plant.id));
  stepKelpRegrowth(world,KELP_REGROW_SECONDS);
  assert.ok(!world.harvested.has(plant.id));
});
