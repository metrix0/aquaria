import test from 'node:test';
import assert from 'node:assert/strict';
import { createCombatSync, combatTarget } from '../src/multiplayer/combat-sync.js';
import { damageMob, stepMobs } from '../src/gameplay/mobs.js';
import { createGame, resetRoomProgress } from '../src/gameplay/simulation.js';
import { OVERWORLD_ZONE } from '../src/world/water-temple-interior.js';
import { generateMobs } from '../src/world/generation.js';

function harness() {
  const host=createGame(), guest=createGame(), ids=['host','guest'];
  const messages=[];
  const room=id=>({peerId:id,sendCombat(msg){messages.push([id,structuredClone(msg)]);}});
  const a=createCombatSync(room(ids[0]),true,host), b=createCombatSync(room(ids[1]),false,guest);
  function deliver() {
    while(messages.length){const [id,msg]=messages.shift();(id==='host'?b:a).receive(id,msg);}
  }
  function peer(game,id) {return {...game.player,id,seenAt:1,zone:OVERWORLD_ZONE};}
  function frame(now) {
    a.prepare([peer(guest,'guest')],.016);
    b.prepare([peer(host,'host')],.016);
    a.tick(now,.016,[]);b.tick(now,.016,[]);deliver();
  }
  const initial=host.world.mobs.find(m=>m.kind==='gatekeeper');
  assert.ok(initial);
  initial.awakened=true;
  Object.assign(host.player,{x:initial.x-20,y:initial.y-20});
  Object.assign(guest.player,{x:initial.x+20,y:initial.y-20});
  frame(1000); frame(1250);
  return {host,guest,a,b,frame,deliver,messages};
}
test('both players damage the same gatekeeper; command retries cannot double damage; late death is shared',()=>{
  const {host,guest,a,b,frame,deliver,messages}=harness();
  const mob=host.world.mobs.find(m=>m.kind==='gatekeeper');
  const copy=guest.world.mobs.find(m=>m.id===mob.id);
  assert.ok(copy);assert.equal(copy.health,mob.health);
  const hp=mob.health;
  damageMob(host.world,mob,3,0,0,host.effects,{attacker:host.player});
  damageMob(guest.world,copy,4,0,0,guest.effects,{attacker:guest.player});
  b.tick(1500,.016,[]);
  const hit=messages.find(([id,m])=>id==='guest'&&m.type==='hit');
  assert.ok(hit);messages.push(structuredClone(hit));deliver();
  assert.equal(mob.health,hp-7);
  frame(1800);assert.equal(copy.health,hp-7);
  damageMob(guest.world,copy,hp,0,0,guest.effects,{attacker:guest.player});
  b.tick(2000,.016,[]);deliver();
  assert.equal(host.world.gatekeeperDefeated,true);
  frame(2250);
  assert.equal(guest.world.gatekeeperDefeated,true);
  assert.ok(!guest.world.mobs.some(m=>m.id===mob.id));
  assert.equal(host.world.soulRewards?.length,1);
  assert.equal(guest.world.soulRewards?.length,1);
  const rewardCount=guest.world.soulRewards?.length??0;
  frame(2500);assert.equal(guest.world.soulRewards?.length??0,rewardCount);
  const late=createGame(), lateRoom={peerId:'late',sendCombat(){}};
  const c=createCombatSync(lateRoom,false,late);
  a.receive('late',{type:'request'});a.tick(3000,.016,[]);
  for(const [sender,msg] of messages) c.receive(sender,msg);
  assert.equal(late.world.gatekeeperDefeated,true);
  assert.ok(!late.world.mobs.some(m=>m.id===mob.id));
});
test('guest uses host entity identity, including random ocean mobs; replicas do not advance AI',()=>{
  const {host,guest,frame}=harness();
  assert.equal(guest.world.mobs.length,host.world.mobs.length);
  const original=host.world.mobs.find(m=>m.kind==='jellyfish');
  const replica=guest.world.mobs.find(m=>m.id===original.id);
  assert.equal(replica.homeX,original.homeX);
  const before=JSON.stringify(guest.world.mobs);
  stepMobs(guest.world,guest.player,1,5,null,false,guest.enemies,[]);
  assert.equal(JSON.stringify(guest.world.mobs),before);
  const shared=host.world.mobs;
  const reset=resetRoomProgress(host,true);
  assert.equal(reset.world.mobs,shared);
  assert.equal(combatTarget(host.world,host.player,guest.player.x,guest.player.y).netPeerId,'guest');
});
test('authority transfers enemy damage to the targeted guest, not the host',()=>{
  const {host,guest,a,frame}=harness();
  const hp=guest.player.health, hh=host.player.health;
  a.prepare([{...guest.player,id:'guest',zone:OVERWORLD_ZONE,seenAt:2}],.016);
  const target=combatTarget(host.world,host.player,guest.player.x,guest.player.y);
  assert.equal(target.remoteCombat,true);
  target.recordRemoteDamage(12,false);target.health-=12;target.hurt=.85;
  a.tick(1500,.016,[]);
  // Deliver directly with another frame; the guest must receive the targeted hit.
  // frame prepares new shadow but queued channel message survives.
  frame(1750);
  assert.equal(guest.player.health,hp-12);
  assert.equal(host.player.health,hh);
});

test('host death shares souls with every connected peer, including another zone',()=>{
  const {host,guest,a,frame,deliver,messages}=harness();
  a.prepare([{...guest.player,id:'guest',zone:OVERWORLD_ZONE,seenAt:2},{...guest.player,id:'far',zone:'water-temple',seenAt:2}],.016);
  const mob=host.world.mobs.find(m=>m.kind==='gatekeeper');
  damageMob(host.world,mob,mob.health,0,0,host.effects,{attacker:host.player});
  assert.equal(host.world.soulRewards.length,1);
  assert.ok(messages.some(([sender,msg])=>sender==='host'&&msg.type==='reward'&&msg.target==='far'&&msg.rewards[0].id===mob.id));
  deliver();
  assert.equal(guest.world.soulRewards.length,1);
});
