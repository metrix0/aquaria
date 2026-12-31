import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, transitionZone, chestAt, nearestItem, targetTile, planTileAction, commitTileAction } from '../src/gameplay/simulation.js';
import { isTrapIntact } from '../src/gameplay/cave-traps.js';
import { editTile, tileAt, waterTileAt } from '../src/world.js';
import { WEST_EXTENSION as W, TILE, WATER_ROW, groundAt, buildTree } from '../src/world/generation.js';
import { DESERT, WEST_EXPANSION, PYRAMIDS, OASES, ISLETS, seaWeight } from '../src/world/western-reaches.js';
import { MAP_ID, mapDrop, readChart, SITES, trade } from '../src/charts.js';
import { MATERIAL } from '../src/content.js';
import { decodeSave, encodeSave } from '../src/save.js';

test('the long crossing reaches a broad desert with safe springs and hazards confined to tombs', () => {
  const {world} = createGame();
  const width = DESERT.east-DESERT.west+1;
  const startingShore = Array.from({length:140},(_,i)=>groundAt(W+i)).filter(y=>y<WATER_ROW).length;
  assert.ok(width > 8*startingShore);
  for (let x=-971; x>DESERT.east+3; x--) assert.ok(groundAt(W+x)>=WATER_ROW, 'passage '+x);
  for (let x=998;x<2004;x++) assert.equal(seaWeight(x),0);
  for (const x of ISLETS) assert.equal(seaWeight(x),0);
  for (const x of OASES) assert.ok(waterTileAt(world,W+x,WATER_ROW+1));
  for (const x of PYRAMIDS) {
    assert.equal(waterTileAt(world,W+x-34,35),false);
    assert.ok(waterTileAt(world,W+x-29,54));
    assert.equal(tileAt(world,W+x-29,54),MATERIAL.air);
  }
  const traps = world.caveTraps.filter(t=>t.tx-W<=DESERT.east);
  assert.equal(traps.length,4);
  assert.ok(traps.every(t=>t.ty>WATER_ROW && isTrapIntact(world,t)));
  for(const box of world.items.filter(i=>i.kind==='chest' && !i.treasure && i.x<(W+DESERT.east)*TILE)){
    const x=Math.floor(box.x/TILE), y=Math.floor(box.y/TILE);
    assert.equal(tileAt(world,x,y),MATERIAL.air,box.id);
    assert.ok(tileAt(world,x,y+1),box.id);
  }
});

test('seabed X sites are only in open water and mining exposes all chart caches', () => {
  const game=createGame(), {world,player}=game;
  const caches=world.items.filter(i=>i.treasure);
  assert.equal(caches.length,SITES.length);
  assert.equal(caches.filter(i=>!i.treasure.land).length,12);
  for (const box of caches) {
    if (!box.treasure.land) {
      assert.ok(seaWeight(box.tx-W)>.45,box.id);
      assert.ok(box.floor-WATER_ROW>100 && waterTileAt(world,box.tx,box.ty-1),box.id);
    }
    Object.assign(player,{x:box.x,y:box.floor*TILE-player.height});
    assert.equal(chestAt(game,box.x,box.y),undefined);
    assert.notEqual(nearestItem(game),box);
    for (let y=box.floor;y<=box.ty;y++) {
      const action=planTileAction(game,targetTile(game,box.x,(y+.5)*TILE),false,0);
      assert.equal(action?.after,MATERIAL.air,box.id);
      commitTileAction(game,action);
      player.y+=TILE;
    }
    assert.equal(chestAt(game,box.x,box.y),box);
    assert.equal(nearestItem(game),box);
  }
  const saved = createGame(decodeSave(encodeSave(game)));
  for (const box of caches) assert.equal(tileAt(saved.world,box.tx,box.ty),MATERIAL.air);
});

test('map rolls persist, empty chests stay empty and the merchant checks payment and range',()=>{
  const game=createGame(), {inventory}=game;
  transitionZone(game,'marble-city');
  const merchant=game.world.items.find(i=>i.id==='marble-market');
  assert.ok(trade(game,0));
  Object.assign(game.player,{x:merchant.x,y:merchant.y-11});
  assert.equal(nearestItem(game),merchant);
  assert.ok(trade(game,0));
  inventory.add('ancient-coins',16);
  assert.equal(trade(game,0),null);
  assert.equal(inventory.count('ancient-coins'),9);
  assert.equal(inventory.count(MAP_ID),1);
  assert.equal(readChart(game),SITES[0]);
  assert.equal(readChart(game),null);
  const empty=game.chests.get(SITES[0].id);
  empty.fill(null);
  const copy=createGame(decodeSave(encodeSave(game)));
  assert.equal(copy.worlds.overworld.charts,1);
  assert.deepEqual(copy.chests.get(SITES[0].id),empty);
  assert.equal(copy.inventory.count(MAP_ID),0);
  assert.equal(copy.inventory.count('ancient-coins'),9);
  assert.equal(trade(copy,0),null);
  assert.equal(readChart(copy),SITES[1]);
  const chest={id:'cache'};
  let count=0;
  for(let i=0;i<10000;i++) {
    if(mapDrop(chest,i)) count++;
    assert.equal(mapDrop({id:'new',treasure:true},i),null);
  }
  assert.ok(count>1400 && count<1800,count);
});

test('old saves keep player, builds, ropes, saplings and palm trunks at their original longitudes',()=>{
  const game=createGame(), data=encodeSave(game), old=W-WEST_EXPANSION;
  delete data.world.fixtureOrigin;
  data.world.placedRopes=[{tx:old+54,top:6,bottom:12}];
  data.world.plantedTrees=[buildTree('planted-test','palm',old+45,11,50,1)];
  data.world.saplings=[{tx:old+62,ty:10,id:'sprout'}];
  data.world.edits=[[-124,39,'wood']];
  const copy=createGame(decodeSave(data));
  assert.equal(copy.player.x,game.player.x);
  assert.equal(tileAt(copy.world,W-124,39),MATERIAL.wood);
  assert.equal(copy.world.placedRopes[0].tx,W+54);
  assert.equal(copy.world.saplings[0].tx,W+62);
  assert.deepEqual(copy.world.plantedTrees[0],buildTree('planted-test','palm',W+45,11,50,1));
  editTile(copy.world,W+DESERT.market,12,MATERIAL.air);
  const again=createGame(decodeSave(encodeSave(copy)));
  assert.deepEqual(again.world.plantedTrees,copy.world.plantedTrees);
  assert.deepEqual(again.world.placedRopes,copy.world.placedRopes);
  assert.equal(tileAt(again.world,W+DESERT.market,12),MATERIAL.air);
});

test('an unopened pre-expansion chest gets a single bonus roll while used boxes keep their contents',()=>{
  const {world}=createGame();
  const chest=world.items.find(i=>i.id==='western-grotto-cache');
  let seed=1;
  while (!mapDrop(chest,seed) && seed<10000) seed++;
  const save=encodeSave(createGame());
  delete save.world.fixtureOrigin;
  save.weatherSeed=seed;
  save.world.chests[chest.id]=[chest.loot];
  const migrated=createGame(decodeSave(save));
  const rolls=game=>game.chests.get(chest.id).filter(s=>s?.id===MAP_ID).length;
  assert.equal(rolls(migrated),1);
  assert.equal(rolls(createGame(decodeSave(encodeSave(migrated)))),1);
  save.progress.openedChests=[chest.id];
  assert.equal(rolls(createGame(decodeSave(save))),0);
  save.progress.openedChests=[];
  save.world.chests[chest.id]=[];
  assert.equal(rolls(createGame(decodeSave(save))),0);
});
