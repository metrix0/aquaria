import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, prepareChestLoot, moveInventoryStack } from '../src/gameplay/simulation.js';
import { TILE } from '../src/world/generation.js';
import { encodeSave, decodeSave } from '../src/save.js';
function setup() {
  const game = createGame();
  const chest = game.world.items.find(item => item.kind === 'chest');
  const slots = game.chests.get(chest.id);
  slots.fill(null);
  slots[0] = {id:'wood',count:10};
  slots[1] = {id:'greater-soul',count:1};
  return {game,chest,slots};
}
test('nearby teammate adds 20% supplies once, including after save reload', () => {
  const {game,chest,slots} = setup();
  const peer = {x:game.player.x+100*TILE,y:game.player.y};
  assert.equal(prepareChestLoot(game,chest,[peer]),2);
  assert.equal(slots[0].count,12);
  assert.equal(slots[1].count,1);
  assert.equal(prepareChestLoot(game,chest,[peer]),0);
  const restored = createGame(decodeSave(encodeSave(game)));
  assert.equal(prepareChestLoot(restored,chest,[peer]),0);
});
test('distant first opening does not receive a later bonus', () => {
  const {game,chest,slots} = setup();
  assert.equal(prepareChestLoot(game,chest,[{x:game.player.x+101*TILE,y:game.player.y}]),0);
  assert.equal(prepareChestLoot(game,chest,[game.player]),0);
  assert.equal(slots[0].count,10);
});
test('souls cannot be deposited in chests directly or via swapping', () => {
  const {game,chest,slots} = setup();
  game.inventory.backpack[0] = {id:'lesser-soul',count:1};
  assert.equal(moveInventoryStack(game,chest.id,{group:'backpack',index:0},{group:'chest',index:2}),false);
  assert.equal(moveInventoryStack(game,chest.id,{group:'chest',index:0},{group:'backpack',index:0}),false);
  assert.equal(slots[0].count,10);
  assert.equal(game.inventory.backpack[0].id,'lesser-soul');
});
