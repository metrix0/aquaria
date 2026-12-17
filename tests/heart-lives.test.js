import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, stepGame, useUtilityItem } from '../src/gameplay/simulation.js';
import { SOLO_DEATH_SECONDS, REVIVE_SECONDS } from '../src/gameplay/revival.js';
import { encodeSave, decodeSave } from '../src/save.js';
import { HEART_GEMSTONE, rollHeartGemstone, chestHeartGemstone, normalizeLives } from '../src/lives.js';
import { createLootCatalog } from '../src/loot-catalog.js';

function down(game, multiplayer = false) {
  game.world.mobs = [];
  game.world.caveTraps = [];
  game.player.health = 0;
  stepGame(game, { multiplayer }, 1/60);
}
test('three hearts, two successful respawns, then game over, persisted', () => {
  let game = createGame();
  assert.equal(game.player.lives, 3);
  for (const lives of [2, 1, 0]) {
    down(game);
    assert.equal(game.player.lives, lives + 1);
    stepGame(game, {}, SOLO_DEATH_SECONDS);
    assert.equal(game.player.lives, lives);
    assert.equal(game.player.health, lives ? 100 : 0);
    game = createGame(decodeSave(encodeSave(game)));
    assert.equal(game.player.lives, lives);
  }
  assert.equal(game.player.downed.gameOver, true);
  stepGame(game, {}, 50);
  assert.equal(game.player.lives, 0);
});
test('reload while downed costs one life once; ally revival does not', () => {
  const game = createGame();
  down(game, true);
  const saved = createGame(decodeSave(encodeSave(game)));
  assert.equal(saved.player.lives, 2);
  assert.equal(createGame(decodeSave(encodeSave(saved))).player.lives, 2);
  const p = game.player;
  game.wayfarerPeers = [{id:'ally', x:p.x, y:p.y, height:p.height, reviveTarget:p.downed.id, seenAt:1000}];
  stepGame(game, { multiplayer:true, now:1000 }, REVIVE_SECONDS);
  assert.equal(p.downed, null);
  assert.equal(p.lives, 3);
});
test('heart gemstone restores exactly one life and is not wasted at maximum', () => {
  const game = createGame();
  game.inventory.hotbar[1] = {id:HEART_GEMSTONE,count:2};
  assert.equal(useUtilityItem(game,1).inventoryChanged, undefined);
  assert.equal(game.inventory.hotbar[1].count,2);
  game.player.lives = 2;
  assert.equal(useUtilityItem(game,1).inventoryChanged,true);
  assert.equal(game.player.lives,3);
  assert.equal(game.inventory.hotbar[1].count,1);
  const restored = createGame(decodeSave(encodeSave(game)));
  assert.equal(restored.inventory.hotbar[1].id, HEART_GEMSTONE);
  assert.equal(restored.player.lives,3);
});
test('one-in-a-thousand independent roll, deterministic chest loot, legacy migration', () => {
  assert.deepEqual(rollHeartGemstone(()=>.000999),{id:HEART_GEMSTONE,count:1});
  assert.equal(rollHeartGemstone(()=>.001),null);
  let count=0;
  for(let i=0;i<10000;i++) {
    const id='test-'+i;
    const gem=chestHeartGemstone(id,123);
    assert.deepEqual(chestHeartGemstone(id,123),gem);
    if(gem) count++;
  }
  assert.ok(count>0 && count<30);
  assert.equal(normalizeLives(undefined),3);
  assert.equal(normalizeLives(0),0);
  assert.equal(createLootCatalog().find(s=>s.kind==='Universal bonus').entries[0].chance,.001);
});

test('heart gemstone appears as bonus loot from actual creature and chest rolls', async () => {
  const { damageMob } = await import('../src/gameplay/mobs.js');
  const { createWildChest, rollWildChestGroupLoot } = await import('../src/world/wild-chest.js');
  const { ITEM_ICON_IDS } = await import('../src/art/items/manifest.js');
  const { readFileSync } = await import('node:fs');
  const game = createGame();
  const fish = game.world.mobs.find(m => m.kind === 'fish');
  assert.ok(fish);
  damageMob(game.world, fish, fish.health, 0, 0, game.effects, { random: () => 0 });
  assert.ok(game.effects.some(e => e.drop?.id === HEART_GEMSTONE));
  assert.ok(game.effects.some(e => e.drop?.id === 'raw-fish'));
  stepGame(game, {}, 1/60);
  assert.equal(game.inventory.count(HEART_GEMSTONE),1);
  const chest = createWildChest({id:'heart-test', x:80,y:80});
  let seed=0;
  while (!chestHeartGemstone(chest.id,seed) && seed<100000) seed++;
  assert.ok(seed<100000);
  const contents=rollWildChestGroupLoot([chest],seed).get(chest.id);
  assert.equal(contents.filter(s=>s.id===HEART_GEMSTONE).length,1);
  assert.deepEqual(rollWildChestGroupLoot([chest],seed).get(chest.id),contents);
  assert.ok(ITEM_ICON_IDS.has(HEART_GEMSTONE));
  const png=readFileSync(new URL('../src/art/items/heart-gemstone.png',import.meta.url));
  assert.equal(png.readUInt32BE(16),24);
  assert.equal(png.readUInt32BE(20),24);
  assert.equal(png[25],6);
});
