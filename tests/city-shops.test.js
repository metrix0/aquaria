import { createGame, nearestItem, transitionZone } from '../src/gameplay/simulation.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { buyCityOffer } from '../src/city-shops.js';
import { CITY_OUTFITS } from '../src/city-outfits.js';
import { MARBLE_CITY_ZONE, createMarbleCityWorld } from '../src/world/marble-city.js';
import { Inventory } from '../src/inventory.js';
import { APPEARANCE, normalizeAppearance, stewRecipe } from '../src/content.js';
import { CITY_ACCESSORIES } from '../src/city-accessories.js';

function visit(shop, coins = 20) {
  const world = createMarbleCityWorld();
  const vendor = world.items.find(v => v.shop === shop);
  const inventory = new Inventory({ 'ancient-coins': coins });
  const player = { appearance: normalizeAppearance({ shirt: 2, hair: 1 }),
    x: vendor.x, y: vendor.y - 11, height: 23, health: 80 };
  const game = { inventory, world, zone: world.zone, player, progress: {} };
  return { game, vendor, player, inventory, buy: id => buyCityOffer(game, vendor, id) };
}

test('supplies use the existing prices and a real nearby shop in this zone', () => {
  const { game, inventory, vendor, buy } = visit('trader', 8);
  assert.ok(buy('sun-tea'));
  assert.ok(buyCityOffer(game, { ...vendor }, 'treasure-map'));
  game.player.x += 40;
  assert.ok(buy('treasure-map'));
  game.player.x = vendor.x;
  game.zone = 'overworld';
  assert.ok(buy('treasure-map'));
  assert.equal(inventory.count('ancient-coins'), 8);
  game.zone = game.world.zone;
  assert.equal(buy('treasure-map'), null);
  assert.ok(buy('treasure-map'));
  assert.equal(inventory.count('treasure-map'), 1);
  assert.equal(inventory.count('ancient-coins'), 1);
  assert.ok(game.dirty);
});

test('an unsuccessful sale never spends coins and an exact payment can free the last slot', () => {
  const { inventory, buy } = visit('trader', 8);
  for (const slots of [inventory.hotbar, inventory.backpack]) {
    for (let i = 0; i < slots.length; i++) slots[i] ??= { id: 'wood', count: 1 };
  }
  assert.ok(buy('treasure-map'));
  assert.equal(inventory.count('ancient-coins'), 8);
  inventory.spend('ancient-coins', 1);
  assert.equal(buy('treasure-map'), null);
  assert.equal(inventory.count('ancient-coins'), 0);
  assert.equal(inventory.count('treasure-map'), 1);
});

test('a tavern serves drinks immediately and packs separate, safe stew recipes', () => {
  const { player, inventory, buy } = visit('tavern');
  assert.equal(buy('palm-nectar'), null);
  assert.equal(player.health, 100);
  assert.ok(buy('palm-nectar'));
  assert.equal(buy('sun-tea'), null);
  assert.equal(player.glowSeconds, 90);
  assert.ok(buy('sun-tea'));
  assert.equal(buy('sailors-stew'), null);
  assert.equal(buy('reef-stew'), null);
  const recipes = inventory.backpack.filter(s => s?.id === 'stew').map(s => stewRecipe(s.ingredients));
  assert.deepEqual(recipes.map(r => [r.heal, r.oxygen, r.poisonIngredients]), [[30,15,[]],[15,30,[]]]);
  assert.equal(inventory.count('ancient-coins'), 14);
});

test('the tailor charges once per outfit, preserves appearance and allows switching without coins', () => {
  const { game, player, inventory, buy } = visit('tailor', 12);
  const original = { ...player.appearance };
  assert.equal(buy('sun-court'), null);
  assert.equal(buy('oasis'), null);
  assert.ok(buy('midnight'));
  assert.deepEqual(game.progress.cityOutfits, [1, 2]);
  assert.equal(inventory.count('ancient-coins'), 0);
  assert.equal(buy('sun-court'), null);
  assert.deepEqual(player.appearance, { ...original, outfit: 1 });
  assert.equal(buy('remove-outfit'), null);
  assert.deepEqual(player.appearance, { ...original, outfit: 0 });
});

test('hair, color and accessories are independent, free, and limited to the tailor', () => {
  const { game, player, inventory, buy } = visit('tailor', 2);
  assert.equal(buy('white-tee'), null);
  const dressed = { ...player.appearance };
  assert.equal(inventory.count('ancient-coins'), 0);
  for (const [hair, style] of APPEARANCE.hair.entries()) {
    assert.equal(buy('hair-' + style.id), null);
    assert.deepEqual(player.appearance, { ...dressed, hair });
  }
  assert.equal(buy('hair-braid'), null);
  assert.equal(buy('dye-2'), null);
  const styled = { ...dressed, hair: 9, hairColor: 2 };
  for (const { id } of CITY_ACCESSORIES.filter(item => item.id !== 'none')) {
    assert.equal(buy('extra-' + id), null);
    assert.deepEqual(player.appearance, { ...styled, accessory: id });
  }
  const accessory = player.appearance.accessory;
  assert.equal(buy('remove-outfit'), null);
  assert.equal(buy('dye-0'), null);
  assert.equal(buy('hair-swept'), null);
  assert.equal(buy('white-tee'), null);
  assert.equal(player.appearance.accessory, accessory);
  assert.equal(buy('extra-none'), null);
  const final = { ...dressed, hair: 0 };
  assert.deepEqual(player.appearance, final);
  assert.deepEqual(game.progress.cityOutfits, [dressed.outfit]);
  for (const id of ['hair-unknown', 'extra-unknown', 'dye-99']) assert.ok(buy(id));
  player.x += 100;
  assert.ok(buy('extra-pearls'));
  assert.ok(visit('trader').buy('hair-bun'));
  assert.deepEqual(player.appearance, final);
  assert.equal(inventory.count('ancient-coins'), 0);
});

test('the silk exchange and each terrace service are inside the gate', () => {
  const game = createGame();
  assert.ok(!game.world.items.some(item => item.kind === 'merchant'));
  transitionZone(game, MARBLE_CITY_ZONE);
  game.inventory.add('ancient-coins', 21);
  const {player, world} = game;
  for (const [shop, offer] of [['trader','treasure-map'],['tavern','sun-tea'],['tailor','sun-court']]) {
    const vendor = world.items.find(item=>item.shop === shop);
    Object.assign(player,{x:vendor.x,y:vendor.y+12-player.height});
    assert.equal(nearestItem(game),vendor);
    assert.equal(buyCityOffer(game,vendor,offer),null);
  }
  assert.equal(game.inventory.count('ancient-coins'),7);
  assert.equal(game.inventory.count('treasure-map'),1);
  assert.equal(player.glowSeconds,90);
  assert.equal(player.appearance.outfit,1);
  const exchange = world.items.find(item=>item.id==='marble-market');
  Object.assign(player,{x:exchange.x,y:exchange.y+12-player.height});
  assert.equal(nearestItem(game),exchange);
});

test('every shop outfit can be bought at its listed price and worn again with no coins', () => {
  const stock = CITY_OUTFITS.filter(offer => !offer.earned);
  let balance = stock.reduce((sum, offer) => sum + offer.price, 0);
  const { game, player, inventory, buy } = visit('tailor', balance);
  const original = { ...player.appearance };
  for (const { id, outfit, price } of stock) {
    assert.equal(buy(id), null, id);
    assert.deepEqual(player.appearance, { ...original, outfit });
    balance -= price;
    assert.equal(inventory.count('ancient-coins'), balance);
  }
  assert.equal(buy('remove-outfit'), null);
  for (const { id, outfit } of stock) {
    assert.equal(buy(id), null, id);
    assert.equal(player.appearance.outfit, outfit);
  }
  assert.deepEqual(game.progress.cityOutfits, stock.map(offer => offer.outfit));
});
