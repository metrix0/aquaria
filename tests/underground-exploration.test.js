import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, stepGame, advanceMining, targetTile, commitTileAction } from '../src/gameplay/simulation.js';
import { movePlayer } from '../src/gameplay/player.js';
import { stepCaveTraps, isTrapIntact } from '../src/gameplay/cave-traps.js';
import { encodeSave, decodeSave } from '../src/save.js';
import { MATERIAL } from '../src/content.js';
import { tileAt, editTile, waterTileAt, activeGemGrowth } from '../src/world.js';
import { TILE, WEST_EXTENSION } from '../src/world/generation.js';
import { zoneAt, zoneTitleAt } from '../src/world/zones.js';
import { createZoneTracker } from '../src/zone-title.js';

function arrive(column, floor) {
  const game = createGame({weatherSeed:18523, world:{gatekeeperDefeated:true}});
  Object.assign(game.player, {x:(WEST_EXTENSION + column + .5)*TILE, y:floor*TILE-game.player.height, grounded:true});
  return game;
}

test('the gatehouse seal can be mined and crossed, and the new chests appear in older saves', () => {
  const game = arrive(57, 399);
  const {world,player} = game;
  game.inventory.add('copper-pickaxe',1);
  for (const row of [398,397]) {
    const target=targetTile(game,(WEST_EXTENSION+58.5)*TILE,(row+.5)*TILE);
    const result=advanceMining(game,target,null,10,0);
    assert.ok(result.action && result.progress>=1);
    commitTileAction(game,result.action);
    assert.equal(zoneAt({x:(WEST_EXTENSION+58.5)*TILE,y:row*TILE,height:player.height}), 'underground');
  }
  for (let i=0; i<28; i++) movePlayer(world,player,{right:true},1/60);
  assert.ok(player.x > (WEST_EXTENSION+59)*TILE);
  const snapshot = decodeSave(encodeSave(game));
  for (const key of ['gaoler','cell','spire','stash']) delete snapshot.world.chests['underground-'+key];
  const restored = createGame(snapshot);
  assert.equal(tileAt(restored.world,WEST_EXTENSION+58,398),MATERIAL.air);
  assert.equal(restored.world.gatekeeperDefeated,true);
  assert.ok(restored.chests.get('underground-vault').some(s=>s?.id==='grappling-hook'));
  for (const key of ['gaoler','cell','spire','stash']) {
    const id='underground-'+key;
    const chest=restored.world.items.find(i=>i.id===id);
    assert.ok(restored.chests.get(id).some(Boolean));
    assert.ok(tileAt(restored.world, Math.floor(chest.x/TILE), Math.ceil(chest.y/TILE)), id);
  }
});

test('the crumbling steps give warning, land on dry ground, and stay gone on reload', () => {
  const game=arrive(11,550);
  const {world,player}=game;
  const steps=world.caveTraps.filter(t=>t.kind==='false-ground' && t.ty===550);
  assert.equal(steps.length,3);
  for(let i=0;i<16;i++) stepGame(game,{},1/60);
  assert.ok(steps.every(t=>t.state==='cracking' && tileAt(world,t.tx,t.ty)));
  for(let i=0;i<65;i++) {
    stepGame(game,{},1/60);
    assert.equal(zoneTitleAt(player),'crystal-abyss');
  }
  assert.ok(Math.abs(player.y+player.height-557*TILE)<1 && player.grounded);
  assert.equal(waterTileAt(world,WEST_EXTENSION+11,556),false);
  const restored=createGame(decodeSave(encodeSave(game)));
  for(const step of steps){
    assert.equal(tileAt(restored.world,step.tx,step.ty), MATERIAL.air);
    editTile(restored.world, step.tx, step.ty, MATERIAL.stone);
    assert.ok(!isTrapIntact(restored.world,step));
  }
});

test('in a shared world the falling steps request exactly one edit per tile before changing collision', () => {
  const game=arrive(11,550);
  const requests=[];
  const pending=trap=>{trap.state='pending';requests.push(trap.tx-WEST_EXTENSION);};
  for(let i=0;i<80;i++) stepCaveTraps(game.world,game.player,i/60,1/60,[],()=>{},pending);
  assert.deepEqual(requests.sort((a,b)=>a-b),[10,11,12]);
  assert.ok(requests.every(x=>tileAt(game.world,WEST_EXTENSION+x,550)));
});

test('the two galleries share their biome and show separate titles on a sustained descent', () => {
  const {player,world}=arrive(73,585);
  assert.equal(zoneAt(player),'underground');
  assert.equal(zoneTitleAt(player),'crystal-abyss');
  const tracker=createZoneTracker('underground');
  assert.equal(tracker.update(zoneTitleAt(player),0),null);
  assert.equal(tracker.update(zoneTitleAt(player),700),'crystal-abyss');
  assert.ok(!world.items.some(item=>item.floor===585 && Math.abs(item.tx-WEST_EXTENSION-73)<5 && activeGemGrowth(world,item)));
});
