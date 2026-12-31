import { MARBLE_CITY_ZONE } from '../src/world/marble-city.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { TILE, WATER, WEST_EXTENSION } from '../src/world/generation.js';
import { createGame, stepGame } from '../src/gameplay/simulation.js';
import { decodeCrew, ensureCrew } from '../src/multiplayer/crew.js';
import { createTossSync, previewToss } from '../src/multiplayer/toss.js';
import { checkCarry, toggleCarry } from '../src/gameplay/carry.js';
import { decodeSave, encodeSave } from '../src/save.js';

const fresh = () => createGame({ weatherSeed:42, world:{} });
const reload = game => createGame(decodeSave(JSON.parse(JSON.stringify(encodeSave(game)))));
function link(thrower,catcher,{loseAck=false}={}) {
  const actors = [thrower,catcher];
  const clients = [], messages=[];
  for (const g of actors) ensureCrew(g);
  for (const [i,g] of actors.entries()) {
    const peer=actors[1-i];
    g.wayfarerPeersAll=[{...peer.player, id:String(1-i), member:peer.progress.crew.id, zone:peer.zone,seenAt:0}];
    clients.push(createTossSync({
      game:g,changed:()=>{g.dirty=false;},notice:()=>{},
      send:msg=>{
        messages.push(msg);
        if (loseAck && msg.type==='ack') return;
        clients[1-i].receive(String(i),msg);
      },
    }));
  }
  const tick = (seconds,start=0) => {
    for(let i=0;i<seconds*60;i++) for(const client of clients) client.tick(start+1000*i/60,1/60);
  };
  return {a:clients[0],b:clients[1],messages,tick};
}
function together() {
  const a=fresh(), b=fresh();
  a.player.y=b.player.y-=100;
  b.player.x=a.player.x+80;
  return [a,b];
}
test('throw preview matches the actual arc and stops on the ground',()=>{
  const game=fresh();
  const aim={x:game.player.x-48,y:game.player.y+80};
  const {points:path,landed}=previewToss(game.world,game.player,aim);
  assert.equal(landed,true);
  assert.ok(path.length>0 && path.length<18);
  assert.equal(game.progress.crew,undefined);
  const client=createTossSync({game,changed:()=>{game.dirty=false;},notice:()=>{},send:()=>{}});
  assert.ok(client.toss(3,aim,0));
  for (const [i,point] of path.entries()) {
    for (let frame=0;frame<3;frame++) client.tick(i*50+frame*1000/60,1/60);
    const {x,y}=game.world.tosses[0];
    assert.deepEqual(point,{x,y});
  }
  assert.equal(game.world.tosses[0].vy,0);
  assert.equal(game.world.tosses[0].vx,0);
});
test('a high arc continues until landing, while a deep-water preview has no false landing mark',()=>{
  const game=fresh(), {player:p,world}=game;
  const upward=previewToss(world,p,{x:p.x-55,y:p.y-180});
  assert.ok(upward.points.length>18);
  assert.equal(upward.landed,true);
  p.x=(WEST_EXTENSION-2000)*TILE;
  p.y=WATER+10*TILE;
  const far=previewToss(world,p,{x:p.x+90,y:p.y});
  assert.equal(far.landed,false);
  assert.equal(far.points.length,30);
});
test('a storage failure aborts a throw before broadcast and corrupt entries cannot mint items',()=>{
  const game=fresh(), events=[];
  const local=createTossSync({game,changed:()=>{},send:msg=>events.push(msg),notice:()=>{}});
  game.inventory.hotbar[3]={id:'iron-sword',quality:'perfect',count:1};
  assert.equal(local.toss(3,null,0),false);
  assert.deepEqual(game.inventory.hotbar[3],{id:'iron-sword',quality:'perfect',count:1});
  const stack=game.inventory.backpack[23]={id:'cobalt',count:4};
  assert.equal(local.toss({group:'backpack',index:23,stack},null,0),false);
  assert.equal(game.inventory.backpack[23],stack);
  assert.equal(stack.count,4);
  assert.equal(game.progress.crew.outbox.length,0);
  local.tick(100,1/60);
  assert.deepEqual(events,[]);
  const valid={id:crypto.randomUUID(),stack:{id:'wood',count:1}};
  const malformed={...valid,id:crypto.randomUUID(),target:crypto.randomUUID(),seq:-1};
  const raw={id:game.progress.crew.id,outbox:[null,valid,valid,malformed,
    {id:crypto.randomUUID(),stack:{id:'greater-soul',count:1}}]};
  assert.deepEqual(decodeCrew(raw),{id:raw.id,outbox:[valid]});
  assert.equal(decodeCrew({id:'invalid'}),undefined);
});
test('dragging from either inventory row throws one item from exactly that stack',()=>{
  for (const [group,index] of [['hotbar',5],['backpack',23]]) {
    const [a,b]=together();
    const {a:client,tick}=link(a,b);
    const stack=a.inventory[group][index]={id:'stew',ingredients:['raw-fish','raw-crab'],count:3};
    const other=a.inventory.hotbar[2]={id:'stew',ingredients:['raw-fish','raw-crab'],count:2};
    assert.equal(client.toss({group,index,stack},b.player,0),true);
    assert.equal(stack.count,2);
    assert.equal(other.count,2);
    assert.deepEqual(a.progress.crew.outbox[0].origin,{group,index});
    tick(1);
    assert.equal(a.progress.crew.outbox.length,0);
    assert.equal(b.inventory.count('stew'),1);
    assert.deepEqual(b.inventory.backpack.find(s=>s?.id==='stew').ingredients.sort(),['raw-crab','raw-fish']);
  }
});
test('invalid, stale, chest, equipped and bound drags never debit inventory or send a throw',()=>{
  const [a,b]=together();
  const {a:client,tick,messages}=link(a,b);
  const stack={id:'cobalt',count:3};
  const drag={group:'backpack',index:1,stack};
  a.inventory.backpack[1]={...stack};
  assert.equal(client.toss(drag,b.player,0),false);
  a.inventory.backpack[1]=stack;
  for(const source of [null,-1,'1',{}, {...drag,stack:undefined},
    {...drag,group:'chest'}, {...drag,group:'feet'}, {...drag,group:'constructor'},
    {...drag,index:-1}, {...drag,index:24}, {...drag,index:1.5}]) {
    assert.equal(client.toss(source,b.player,0),false);
  }
  for(const id of ['lesser-soul','greater-soul','raft-log-recipe']) {
    const bound=a.inventory.backpack[2]={id,count:1};
    assert.equal(client.toss({group:'backpack',index:2,stack:bound},b.player,0),false);
    assert.equal(a.inventory.count(id),1);
  }
  tick(1);
  assert.equal(a.inventory.count('cobalt'),3);
  assert.deepEqual(messages,[]);
});
test('missed backpack throws return to the source after reload without displacing newer items',()=>{
  for(const occupied of [false,true]) {
    let [a,b]=together();
    const stack=a.inventory.backpack[20]={id:'iron-sword',quality:'perfect',count:1};
    assert.ok(link(a,b).a.toss({group:'backpack',index:20,stack},null,0));
    assert.equal(a.inventory.backpack[20],null);
    if (occupied) a.inventory.backpack[20]={id:'iron',count:2};
    a=reload(a);
    link(a,b).tick(.1);
    assert.deepEqual(a.inventory.backpack[20],occupied?{id:'iron',count:2}:{id:'iron-sword',quality:'perfect',count:1});
    assert.equal(a.inventory.count('iron-sword'),1);
    assert.equal(a.inventory.backpack.find(s=>s?.id==='iron-sword').quality,'perfect');
    assert.equal(a.progress.crew.outbox.length,0);
  }
});
test('aimed perfect-weapon toss removes the source first and repeated deliveries grant one item across reload',()=>{
  let [a,b]=together();
  a.inventory.hotbar[3]={id:'iron-sword',quality:'perfect',count:1};
  const first=link(a,b,{loseAck:true});
  assert.equal(first.a.toss(3,b.player,0),true);
  assert.equal(a.inventory.hotbar[3],null);
  first.tick(.1);
  const mid=a.world.tosses[0];
  assert.ok(mid.y<a.player.y+a.player.height*.4 && mid.x>a.player.x);
  assert.equal(b.world.tosses.length,1);
  first.tick(.7,100);
  assert.equal(b.inventory.count('iron-sword'),1);
  assert.equal(b.inventory.backpack.find(t=>t?.id==='iron-sword').quality,'perfect');
  assert.ok(a.progress.crew.outbox[0].target);
  a=reload(a); b=reload(b);
  const second=link(a,b);
  second.tick(.4);
  second.b.receive('0',first.messages.find(m=>m.type==='catch'));
  assert.equal(b.inventory.count('iron-sword'),1);
  assert.equal(a.inventory.count('iron-sword'),0);
  assert.equal(a.progress.crew.outbox.length,0);
});
test('bound items cannot be thrown, a full receiver returns an item, and a stale catch cannot create one',()=>{
  const [a,b]=together();
  const {a:client,b:other,tick,messages}=link(a,b);
  for(const id of ['greater-soul','lesser-soul','raft-log-recipe']) {
    a.inventory.hotbar[3]={id,count:1};
    assert.equal(client.toss(3,b.player,0),false);
    assert.equal(a.inventory.count(id),1);
  }
  a.inventory.hotbar[3]={id:'cobalt',count:2};
  for(const slots of [b.inventory.hotbar,b.inventory.backpack]) slots.fill({id:'wood',count:10});
  assert.ok(client.toss(3,b.player,0));
  tick(1);
  const n=messages.find(m=>m.type==='catch');
  assert.ok(n);
  b.inventory.backpack[0]=null;
  other.receive('0',n);
  assert.equal(a.inventory.count('cobalt'),2);
  assert.equal(b.inventory.count('cobalt'),0);
  assert.equal(a.progress.crew.outbox.length,0);
});
test('a missed toss recovers after a save, never crosses zones, and preserves stew metadata',()=>{
  let [a,b]=together();
  b.zone='water-temple';
  const conn=link(a,b);
  a.inventory.hotbar[3]={id:'stew',ingredients:['raw-fish','raw-crab'],count:1};
  assert.ok(conn.a.toss(3,b.player,0));
  conn.tick(1);
  assert.equal(b.inventory.count('stew'),0);
  a=reload(a);
  link(a,b).tick(1);
  assert.equal(a.inventory.count('stew'),1);
  assert.deepEqual(a.inventory.hotbar.find(s=>s?.id==='stew').ingredients.sort(),['raw-crab','raw-fish']);
});
test('a carry follows one valid teammate, keeps the death timer running and releases on disconnect',()=>{
  const g=fresh();
  g.world.mobs=[];
  const p=g.player;
  p.health=0;
  stepGame(g,{multiplayer:true},1/60);
  const ally={id:'ally',height:p.height,x:p.x,y:p.y-24,health:100,facing:1,seenAt:0};
  const rescuer={player:ally,wayfarerPeers:[p],localPeerId:'ally'};
  toggleCarry(rescuer);
  assert.equal(ally.carryTarget,p.downed.id);
  g.wayfarerPeers=[ally];
  stepGame(g,{multiplayer:true,now:10},1/60);
  assert.equal(p.downed.carrier,'ally');
  assert.ok(p.downed.remaining<20);
  ally.x+=42;
  stepGame(g,{multiplayer:true,now:110},1/60);
  assert.equal(p.x,ally.x);
  toggleCarry(g);
  assert.equal(p.downed.carrier,null);
  stepGame(g,{multiplayer:true,now:180},1/60);
  assert.equal(p.downed.carrier,null);
  checkCarry(rescuer,[p],180);
  assert.equal(ally.carryTarget,null);
  stepGame(g,{multiplayer:true,now:210},1/60);
  toggleCarry(rescuer);
  stepGame(g,{multiplayer:true,now:300},1/60);
  assert.equal(p.downed.carrier,'ally');
  stepGame(g,{multiplayer:true,now:600},1/60);
  assert.equal(p.downed.carrier,null);
  checkCarry(rescuer,[],600);
  assert.equal(ally.carryTarget,null);
});

test('a city toss awaiting its receipt survives a save without accepting unknown scenes', () => {
  const entry = {id:crypto.randomUUID(),stack:{id:'cobalt',count:1},target:crypto.randomUUID(),
    seq:3,x:300,y:1200,zone:MARBLE_CITY_ZONE};
  const invalid = {...entry,id:crypto.randomUUID(),zone:'unknown'};
  const raw = {id:crypto.randomUUID(),outbox:[entry,invalid]};
  assert.deepEqual(decodeCrew(raw),{id:raw.id,seq:3,outbox:[entry]});
});
