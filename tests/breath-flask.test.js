import test from 'node:test';
import assert from 'node:assert/strict';
import { BREATH_FLASK, BREATH_FLASK_CHEST, breathFlaskCooldown } from '../src/breath-flask.js';
import { createGame, grantItem, useUtilityItem, oxygenCapacity } from '../src/gameplay/simulation.js';
import { encodeSave, decodeSave } from '../src/save.js';
import { KELP_REGROW_SECONDS, scheduleKelpRegrowth, stepKelpRegrowth, tileAt, waterTileAt } from '../src/world.js';
import { MATERIAL } from '../src/content.js';

test('shipwreck reward is reusable, uses kelp and preserves cooldown across reload', () => {
  const game = createGame();
  assert.ok(game.chests.get(BREATH_FLASK_CHEST).some(s => s?.id === BREATH_FLASK.id));
  assert.ok(grantItem(game, BREATH_FLASK.id, 1));
  const slot = game.inventory.hotbar.findIndex(s => s?.id === BREATH_FLASK.id);
  assert.ok(slot >= 0);
  game.player.oxygen = 2;
  assert.match(useUtilityItem(game, slot).message, /kelp/i);
  grantItem(game, 'kelp', 2);
  assert.equal(useUtilityItem(game, slot).inventoryChanged, true);
  assert.equal(game.player.oxygen, oxygenCapacity(game));
  assert.equal(game.inventory.count('kelp'), 1);
  assert.equal(game.inventory.count(BREATH_FLASK.id), 1);
  game.elapsed = 60;
  const restored = createGame(decodeSave(encodeSave(game)));
  assert.equal(breathFlaskCooldown(restored), 540);
  restored.player.oxygen = 2;
  assert.match(useUtilityItem(restored, slot).message, /recharging/i);
  assert.equal(restored.inventory.count('kelp'), 1);
  restored.elapsed = 540;
  assert.equal(useUtilityItem(restored, slot).inventoryChanged, true);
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
