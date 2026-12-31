import test from 'node:test';
import assert from 'node:assert/strict';
import { DROPS, MATERIAL } from '../src/content.js';
import { awardTileAction, createGame } from '../src/gameplay/simulation.js';
import { HOTBAR_SIZE, Inventory } from '../src/inventory.js';
import { TILE } from '../src/world/generation.js';

test('the hotbar has six selectable slots, including migrated four-slot saves', () => {
  assert.equal(HOTBAR_SIZE, 6);
  const saved = {
    hotbar: [null, { id: 'sand', count: 2 }, { id: 'stone', count: 3 }, { id: 'wood', count: 4 }],
    backpack: Array.from({ length: 24 }, () => null),
  };
  const inventory = new Inventory(saved);
  assert.equal(inventory.hotbar.length, 6);
  assert.deepEqual(inventory.hotbar.slice(0, 4), saved.hotbar);
  assert.deepEqual(inventory.hotbar.slice(4), [null, null]);
  assert.equal(inventory.add('kelp', 1, { preferHotbar: true }), true);
  assert.equal(inventory.hotbar[0].id, 'kelp');
});

test('new inventories have six slots', () => {
  const inventory = new Inventory();
  assert.equal(inventory.hotbar.length, HOTBAR_SIZE);
  assert.equal(inventory.hotbar[5], null);
});

test('item counts include the sixth slot and follow changes in both containers', () => {
  const inventory = new Inventory({
    hotbar: [null, null, null, null, null, { id: 'kelp', count: 3 }],
    backpack: [{ id: 'wood', count: 1 }, null, { id: 'kelp', count: 2 }],
  });
  assert.equal(inventory.count('kelp'), 5);
  inventory.spend('kelp', 4);
  assert.equal(inventory.count('kelp'), 1);
  inventory.consume(inventory.hotbar, 5, 1);
  assert.equal(inventory.count('kelp'), 0);
  assert.equal(inventory.count('wood'), 1);
});

test('automatic additions skip an empty sixth slot but manual moves still work', () => {
  const inventory = new Inventory({
    hotbar: ['sand', 'stone', 'wood', 'copper', 'iron'].map(id => ({ id, count: 1 })),
    backpack: [],
  });
  assert.equal(inventory.add('kelp', 2, { preferHotbar: true }), true);
  assert.equal(inventory.hotbar[5], null);
  assert.deepEqual(inventory.backpack[0], { id: 'kelp', count: 2 });
  assert.equal(inventory.move({ group: 'backpack', index: 0 }, { group: 'hotbar', index: 5 }), true);
  assert.deepEqual(inventory.hotbar[5], { id: 'kelp', count: 2 });
  assert.equal(new Inventory(inventory).hotbar[5].id, 'kelp');
  assert.equal(inventory.add('kelp', 1), true);
  assert.equal(inventory.hotbar[5].count, 3);
});

test('a full backpack does not cause automatic placement into slot six', () => {
  const inventory = new Inventory({
    hotbar: ['sand', 'stone', 'wood', 'copper', 'iron'].map(id => ({ id, count: 1 })),
    backpack: Array.from({ length: 24 }, () => ({ id: 'wood', count: 1 })),
  });
  assert.equal(inventory.canAdd('kelp', 1), false);
  assert.equal(inventory.add('kelp', 1), false);
  assert.equal(inventory.add('kelp', 1, { preferHotbar: true }), false);
  assert.equal(inventory.hotbar[5], null);
});

test('breaking blocks and fixtures puts their drops in available hotbar slots', () => {
  const game = createGame();
  const drops = [...Object.entries(DROPS), [MATERIAL.wood, 'door'], [MATERIAL.wood, 'tent'], [MATERIAL.air, 'kelp']];
  for (const [before, item] of drops) {
    game.inventory = new Inventory({ hotbar: [], backpack: [] });
    awardTileAction(game, { tx: 1, ty: 1, before: Number(before), item, amount: 1 });
    assert.ok(game.inventory.hotbar.some(stack => stack?.id === item), item);
    assert.ok(game.inventory.backpack.every(stack => stack === null), item);
  }
});

test('breaking supporting blocks also puts recovered objects and resources in the hotbar', () => {
  const game = createGame();
  const drops = [
    [{ supportedDoor: true }, 'door', 1],
    [{ supportedKelp: { id: 'kelp-test', amount: 3 } }, 'kelp', 3],
    [{ supportedGem: { gem: 'yellow-gem', amount: 2 } }, 'yellow-gem', 2],
    [{ supportedTree: { height: 3 * TILE } }, 'wood', 3],
    [{ seedAmount: 2 }, 'seed', 2],
    [{ supportedTent: true }, 'tent', 1],
  ];
  for (const [support, id, count] of drops) {
    game.inventory = new Inventory({ hotbar: [], backpack: [] });
    awardTileAction(game, { tx: 1, ty: 1, before: MATERIAL.stone, item: 'stone', amount: 1, ...support });
    assert.deepEqual(game.inventory.hotbar.find(stack => stack?.id === id), { id, count });
    assert.ok(game.inventory.backpack.every(stack => stack === null), id);
  }
});

test('breaking blocks stacks fresh drops in the hotbar and uses the backpack when it runs out of room', () => {
  const game = createGame();
  const inventory = game.inventory;
  inventory.backpack[0] = { id: 'copper', count: 2 };
  const copper = { tx: 1, ty: 1, before: MATERIAL.copper, item: 'copper', amount: 1 };
  awardTileAction(game, copper);
  awardTileAction(game, copper);
  assert.deepEqual(inventory.hotbar.find(stack => stack?.id === 'copper'), { id: 'copper', count: 2 });
  assert.equal(inventory.backpack[0].count, 2);
  for (let i = 0; i < HOTBAR_SIZE - 1; i++) {
    if (!inventory.hotbar[i]) inventory.hotbar[i] = { id: 'stone', count: 1 };
  }
  awardTileAction(game, { ...copper, before: MATERIAL.iron, item: 'iron' });
  assert.deepEqual(inventory.backpack[1], { id: 'iron', count: 1 });
  assert.equal(inventory.hotbar[HOTBAR_SIZE - 1], null);
});
