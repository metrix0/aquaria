import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, stepGame } from '../src/gameplay/simulation.js';
import { decodeCrew, ensureCrew } from '../src/multiplayer/crew.js';
import { createTossSync } from '../src/multiplayer/toss.js';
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
test('a storage failure aborts a throw before broadcast and corrupt entries cannot mint items',()=>{
  const game=fresh(), events=[];
  const local=createTossSync({game,changed:()=>{},send:msg=>events.push(msg),notice:()=>{}});
  game.inventory.hotbar[3]={id:'iron-sword',quality:'perfect',count:1};
  assert.equal(local.toss(3,null,0),false);
  assert.deepEqual(game.inventory.hotbar[3],{id:'iron-sword',quality:'perfect',count:1});
  local.tick(100,1/60);
  assert.deepEqual(events,[]);
  const valid={id:crypto.randomUUID(),stack:{id:'wood',count:1}};
  const malformed={...valid,id:crypto.randomUUID(),target:crypto.randomUUID(),seq:-1};
  const raw={id:game.progress.crew.id,outbox:[null,valid,valid,malformed,
    {id:crypto.randomUUID(),stack:{id:'greater-soul',count:1}}]};
  assert.deepEqual(decodeCrew(raw),{id:raw.id,outbox:[valid]});
  assert.equal(decodeCrew({id:'invalid'}),undefined);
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
