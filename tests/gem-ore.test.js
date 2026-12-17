import assert from 'node:assert/strict';
import test from 'node:test';
import { MATERIAL, MINING_RULES } from '../src/content.js';
import { createWorld, tileAt, activeGemGrowth, gemGrowthAt, editTile } from '../src/world.js';
import { TILE, WEST_EXTENSION } from '../src/world/generation.js';
import { ISLAND_DEEPSTONE_ROW } from '../src/world/island-cave.js';
import { createGame, advanceMining, commitTileAction, targetTile } from '../src/gameplay/simulation.js';
import { encodeSave, decodeSave } from '../src/save.js';
import { gemLightSources, createUndergroundLight } from '../src/world/underground-lighting.js';

test('gem growths populate both cave layers, above solid floors without ore blocks', () => {
  const world = createWorld();
  const growths = world.items.filter(g => activeGemGrowth(world, g));
  for (const id of ['yellow-gem','orange-gem']) {
    const gems = growths.filter(g => g.gem === id);
    assert.ok(gems.length >= 20 && gems.length <= 40, 'rarer clusters');
    assert.ok(gems.some(g => g.width === 3));
    assert.ok(gems.some(g => Math.ceil(g.height/TILE) === 3));
    assert.ok(gems.some(g => g.width === 1));
    assert.ok(new Set(gems.map(g => Math.floor(g.floor/60))).size >= 5);
    for (const gem of gems) {
      assert.equal(gem.gem, gem.floor < ISLAND_DEEPSTONE_ROW ? 'yellow-gem' : 'orange-gem');
      assert.equal(tileAt(world, gem.tx, gem.floor-1), MATERIAL.air);
      assert.ok(tileAt(world, gem.tx, gem.floor));
      assert.ok(gem.width >= 1 && gem.width <= 3 && gem.height <= 3*TILE);
      assert.equal(gemGrowthAt(world,gem.leftTx+gem.width-1,gem.floor-Math.ceil(gem.height/TILE)),gem);
    }
  }
  for (let y=45;y<673;y++) for(let x=-96;x<180;x++) {
    assert.ok(![MATERIAL.yellowGem,MATERIAL.orangeGem].includes(tileAt(world,x+WEST_EXTENSION,y)));
  }
});

test('growing gems glow in their own color, are harvestable and stay harvested after reload', () => {
  const game = createGame();
  game.inventory.add('copper-pickaxe',1);
  const harvested=[];
  for (const id of ['yellow-gem','orange-gem']) {
    const gem = game.world.items.find(g => g.gem===id && activeGemGrowth(game.world,g));
    game.player.x=gem.x; game.player.y=gem.floor*TILE-game.player.height;
    const source=gemLightSources(game.world).find(s=>s.tx===gem.tx&&s.floor===gem.floor);
    assert.ok(source.emitter.level >= 45 && source.emitter.level <= 50 && source.emitter.radius <= TILE * 4.5 && source.emitter.alpha <= .35);
    assert.ok(source.emitter.r>source.emitter.g && source.emitter.g>source.emitter.b);
    assert.ok(id==='yellow-gem'?source.emitter.g>200:source.emitter.g<150);
    const light=createUndergroundLight();light.update(game.world,game.player);
    const color=light.colorAt(source.tx,source.ty);
    assert.ok(color.strength>.6);
    const target=targetTile(game,gem.x,gem.floor*TILE-5);
    const result=advanceMining(game,target,null,10,0);
    assert.ok(result.progress>=1);
    commitTileAction(game,result.action);
    assert.equal(game.inventory.count(id),gem.amount);
    assert.equal(activeGemGrowth(game.world,gem),false);
    assert.ok(!gemLightSources(game.world).some(s=>s.tx===gem.tx&&s.floor===gem.floor));
    harvested.push(gem);
  }
  const restored=createGame(decodeSave(encodeSave(game)));
  for (const gem of harvested) {
    assert.equal(restored.inventory.count(gem.gem),gem.amount);
    assert.ok(restored.world.harvested.has(gem.id));
  }
  assert.equal(MINING_RULES[MATERIAL.orangeGem].tier,2);
});

test('removing a crystal supporting floor removes the growth',()=>{
  const world=createWorld();
  const gem=world.items.find(g=>activeGemGrowth(world,g));
  editTile(world,gem.tx,gem.floor,MATERIAL.air);
  assert.ok(world.harvested.has(gem.id));
  assert.equal(activeGemGrowth(world,gem),false);
});
