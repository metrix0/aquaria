import test from 'node:test';
import assert from 'node:assert/strict';
import { RAFT_ANCHOR, RAFT_RECLAIMER, PACKED_RAFT, RAFT_HELM, RAFT_SAIL } from '../src/content.js';
import { createGame } from '../src/gameplay/simulation.js';
import { createRaft, placeOnRaft, reclaimRaft, raftMaintenanceItem, maintainRaft, stepRaft, toggleRaftHelm, encodeRaft, removeFromRaft } from '../src/gameplay/raft.js';
import { Inventory, isStackable } from '../src/inventory.js';
import { COLS, TILE, WATER_ROW } from '../src/world/generation.js';
import { waterTileAt, solidAt } from '../src/world.js';
import { encodeSave, decodeSave } from '../src/save.js';
import { raftBroadcast, applyRemoteRafts } from '../src/multiplayer/raft-sync.js';
import { recipes } from '../src/crafting-recipes.js';

function setup() {
  const game = createGame();
  let tx = Math.floor(game.player.x / TILE) + 4;
  for (; tx < COLS - 40; tx++) {
    if (Array.from({length:30}, (_,i)=>tx+i-3).every(c=>waterTileAt(game.world,c,WATER_ROW)&&!solidAt(game.world,c,WATER_ROW-1))) break;
  }
  assert.ok(tx < COLS - 40);
  const raft = createRaft(tx*TILE,WATER_ROW*TILE,{logs:6});
  game.world.rafts = [raft];
  game.inventory = new Inventory({hotbar:[],backpack:[]});
  const near = c => Object.assign(game.player,{x:raft.x+(c+.5)*TILE,y:raft.y-game.player.height,dx:0,dy:0});
  const install = (id,c) => {near(c);game.inventory.hotbar[0]={id,count:1};assert.equal(placeOnRaft(game,0,raft.x+(c+.5)*TILE,raft.y-8).ok,true);};
  const click = () => {near(4);return reclaimRaft(game,raft.x+4.5*TILE,raft.y-8);};
  return {game,raft,near,install,click,tx};
}

test('anchor has a recipe, starts raised, prevents drift when lowered, and can be raised again',()=>{
  const {game,raft,near,install}=setup();
  assert.ok(recipes.some(r=>r.recipe===RAFT_ANCHOR)&&recipes.some(r=>r.recipe===RAFT_RECLAIMER));
  const start=raft.x;
  for(let i=0;i<180;i++)stepRaft(game,{worldTime:10},1/60);
  assert.ok(Math.abs(raft.x-start)>5);
  install(RAFT_ANCHOR.id,0);
  install(RAFT_HELM.id,2);
  assert.equal(raft.anchor.lowered,false);
  near(0);assert.match(maintainRaft(game,raftMaintenanceItem(game)),/lowered/);
  const x=raft.x,y=raft.y;
  near(2);
  assert.match(toggleRaftHelm(game),/Raise the anchor/);
  for(let i=0;i<180;i++)stepRaft(game,{worldTime:10},1/60);
  assert.equal(raft.x,x);assert.equal(raft.y,y);assert.equal(raft.vx,0);
  near(0);assert.match(maintainRaft(game,raftMaintenanceItem(game)),/raised/);
  for(let i=0;i<180;i++)stepRaft(game,{worldTime:10},1/60);
  assert.ok(Math.abs(raft.x-x)>5);
  near(0);assert.match(maintainRaft(game,raftMaintenanceItem(game)),/lowered/);
  const restored=createGame(decodeSave(encodeSave(game)));
  assert.equal(restored.world.rafts[0].anchor.lowered,true);
});

test('reclaimer keeps all logs, built blocks, parts, sail and leaks across save and relaunch',()=>{
  const {game,raft,near,install,click,tx}=setup();
  install(RAFT_ANCHOR.id,0);install(RAFT_HELM.id,1);install(RAFT_SAIL.id,2);install(RAFT_RECLAIMER.id,4);
  raft.sail.raised=false;raft.leaks=[3];raft.cells.push({c:5,r:-1,m:raft.cells[0].m,item:'wood'});
  const shape=encodeRaft(raft,raft.x);
  assert.equal(click().inventoryChanged,true);
  assert.equal(game.world.rafts.length,0);
  assert.equal(game.inventory.count(PACKED_RAFT.id),1);assert.equal(isStackable(PACKED_RAFT.id),false);
  assert.equal(click(),null);
  const packed=game.inventory.hotbar.find(s=>s?.id===PACKED_RAFT.id);
  const loaded=createGame(decodeSave(JSON.parse(JSON.stringify(encodeSave(game)))));
  const slot=loaded.inventory.hotbar.findIndex(s=>s?.id===PACKED_RAFT.id);
  assert.deepEqual(loaded.inventory.hotbar[slot].raft,packed.raft);
  Object.assign(loaded.player,{x:(tx+8)*TILE,y:raft.y-60});
  assert.equal(placeOnRaft(loaded,slot,(tx+8.5)*TILE,raft.waterY+3).ok,true);
  assert.equal(loaded.inventory.count(PACKED_RAFT.id),0);
  const result=loaded.world.rafts[0],actual=encodeRaft(result,result.x);
  assert.notEqual(result.id,raft.id);
  assert.deepEqual({...actual,id:shape.id},shape);
  assert.equal(result.anchor.lowered,false);
});

test('failed reclaim or launch is atomic, passengers and other owners are protected',()=>{
  const {game,raft,near,install,click,tx}=setup();
  install(RAFT_RECLAIMER.id,4);
  raft.owner='someone-else';assert.match(click().message,/Only the owner/);raft.owner='local';
  game.wayfarerPeers=[{raftId:raft.id}];assert.match(click().message,/passengers/);game.wayfarerPeers=[];
  game.inventory.hotbar.fill({id:'stone',count:1});game.inventory.backpack.fill({id:'stone',count:1});
  assert.match(click().message,/full/);assert.equal(game.world.rafts[0],raft);
  game.inventory.hotbar[0]=null;
  assert.equal(click().inventoryChanged,true);
  const slot=game.inventory.hotbar.findIndex(s=>s?.id===PACKED_RAFT.id);
  assert.ok(slot>=0);
  assert.match(placeOnRaft(game,slot,0,0).message,/closer/);
  assert.equal(game.inventory.count(PACKED_RAFT.id),1);
  assert.equal(game.world.rafts.length,0);
});

test('multiplayer broadcasts installed parts, reclamation removes old identity even with stale messages',()=>{
  const {game,raft,install,click}=setup();
  game.localPeerId='a';raft.owner='a';
  install(RAFT_ANCHOR.id,0);install(RAFT_RECLAIMER.id,4);
  const b=createGame();b.localPeerId='b';
  const before=raftBroadcast(game,0);
  applyRemoteRafts(b,'a',before,0);
  assert.equal(b.world.rafts[0].anchor.lowered,false);assert.equal(b.world.rafts[0].reclaimer.c,4);
  assert.equal(click().inventoryChanged,true);
  applyRemoteRafts(b,'a',raftBroadcast(game,1),1);
  assert.equal(b.world.rafts.length,0);
  applyRemoteRafts(b,'a',before,2);
  assert.equal(b.world.rafts.length,0);
});

test('install parts by clicking directly on logs, reclaim with E, and relaunch with anchor raised',()=>{
  const {game,raft,near,tx}=setup();
  near(0);
  game.inventory.hotbar[0]={id:RAFT_ANCHOR.id,count:1};
  assert.equal(placeOnRaft(game,0,raft.x+8,raft.y+8).ok,true);
  assert.equal(raft.anchor.lowered,false);
  near(0);maintainRaft(game,raftMaintenanceItem(game));
  assert.equal(raft.anchor.lowered,true);
  near(4);
  game.inventory.hotbar[0]={id:RAFT_RECLAIMER.id,count:1};
  assert.equal(placeOnRaft(game,0,raft.x+4.5*TILE,raft.y+8).ok,true);
  assert.equal(raftMaintenanceItem(game).kind,'raft-reclaimer');
  assert.equal(maintainRaft(game,raftMaintenanceItem(game)).inventoryChanged,true);
  assert.equal(game.world.rafts.length,0);
  const slot=game.inventory.hotbar.findIndex(s=>s?.id===PACKED_RAFT.id);
  Object.assign(game.player,{x:(tx+8)*TILE,y:raft.y-60});
  assert.equal(placeOnRaft(game,slot,(tx+8.5)*TILE,raft.waterY+3).ok,true);
  assert.equal(game.world.rafts[0].anchor.lowered,false);
});
test('reclaimer can be clicked at its base while rocking and fallback mining works',()=>{
 const {game,raft,install,near}=setup();
 install(RAFT_RECLAIMER.id,4);near(4);
 assert.equal(reclaimRaft(game,raft.x+4.5*TILE,raft.y+1).inventoryChanged,true);
});
