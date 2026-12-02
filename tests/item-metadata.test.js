import test from 'node:test';
import assert from 'node:assert/strict';
import { ITEMS, Inventory, restoreSlots, moveStack } from '../src/inventory.js';
import { FOODS, STEW, stewRecipe } from '../src/content.js';
import { recipes } from '../src/crafting-recipes.js';
import { createGame, craftItem, collectChest } from '../src/gameplay/simulation.js';
import { itemSources } from '../src/loot-catalog.js';

const empty = () => new Inventory({hotbar:[],backpack:[]});
test('catalog contains base items only, all registered foods work in stew',()=>{
 assert.deepEqual(Object.keys(ITEMS).filter(id=>id.startsWith('stew')),['stew']);
 assert.ok(!Object.keys(ITEMS).some(id=>id.startsWith('perfect-')));
 assert.equal(recipes.filter(({recipe})=>recipe.id===STEW.id).length,1);
 assert.ok(itemSources().stew);
 for(const id of Object.keys(FOODS)) {
  assert.ok(ITEMS[id]);
  const recipe=stewRecipe([id,id]);
  assert.deepEqual(recipe.cost,{[id]:2});
  assert.equal(recipe.heal,(FOODS[id].heal||0)*2);
  assert.equal(recipe.oxygen,(FOODS[id].oxygen||0)*2);
 }
});
test('legacy variant IDs migrate in inventory and chests without losing metadata',()=>{
 const slots=restoreSlots([{id:'perfect-iron-sword',count:2},{id:'stew-raw-fish+cooked-crab',count:3}],5);
 assert.equal(slots[0].quality,'perfect');
 assert.equal(slots[2].quality,'perfect');
 assert.deepEqual(slots[1],{id:'stew',count:3,ingredients:['cooked-crab','raw-fish']});
 const inv=new Inventory({hotbar:slots,backpack:[]});
 assert.deepEqual(inv.hotbar[1],slots[1]);
 assert.equal(inv.count('iron-sword'),2);
});
test('stews stack only when ingredients match and chest moves preserve variants',()=>{
 const inv=empty();
 assert.ok(inv.add('stew',2,{ingredients:['raw-fish','cooked-crab']}));
 assert.ok(inv.add('stew',1,{ingredients:['cooked-crab','raw-fish']}));
 assert.ok(inv.add('stew',1,{ingredients:['raw-fish']}));
 assert.equal(inv.backpack[0].count,3);
 assert.equal(inv.backpack[1].count,1);
 const chest=[{id:'stew',count:2,ingredients:['raw-fish']}];
 assert.ok(moveStack(inv.backpack,0,chest,0));
 assert.deepEqual(chest[0].ingredients,['cooked-crab','raw-fish']);
 assert.equal(inv.backpack[0].count,2);
 assert.ok(moveStack(inv.backpack,1,inv.backpack,0));
 assert.equal(inv.backpack[0].count,3);
 assert.equal(inv.add('stew',1,{ingredients:['wood']}),false);
});
test('future craftable weapon definitions automatically receive perfect quality',()=>{
 const id='test-future-weapon';
 ITEMS[id]={name:'Future weapon',weapon:{id,damage:9}};
 try {
  const g=createGame();g.player.skillBonuses={perfectWeapon:1};
  g.inventory.add('wood',3);
  assert.ok(craftItem(g,{id,cost:{wood:1}},null,()=>0));
  assert.equal([...g.inventory.hotbar,...g.inventory.backpack].find(s=>s?.id===id).quality,'perfect');
 } finally {delete ITEMS[id];}
});

test('collect all preserves quality and ingredients',()=>{
 const g=createGame();
 g.chests.set('test-chest',restoreSlots([{id:'perfect-spear',count:1},{id:'stew-cooked-crab+raw-fish',count:2}],5));
 assert.ok(collectChest(g,'test-chest'));
 const stacks=[...g.inventory.hotbar,...g.inventory.backpack];
 assert.deepEqual(stacks.find(s=>s?.id==='spear'),{id:'spear',count:1,quality:'perfect'});
 assert.deepEqual(stacks.find(s=>s?.id==='stew'),{id:'stew',count:2,ingredients:['cooked-crab','raw-fish']});
});
