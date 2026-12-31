import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame } from '../src/gameplay/simulation.js';
import { damageMob } from '../src/gameplay/mobs.js';
import { awakenGuardian, pyramidAltarItem, PYRAMID_ALTARS, stepPyramidGuardian } from '../src/gameplay/enemies/pyramid-guardians.js';
import { createCombatSync } from '../src/multiplayer/combat-sync.js';
import { MARBLE_CITY_ZONE } from '../src/world/marble-city.js';

function pair(altar) {
  const host = createGame(), guest = createGame();
  host.world.mobs.length = 0;
  Object.assign(guest.player, {x:altar.x, y:altar.y + 16 - guest.player.height});
  const upstream = [], downstream = [];
  const a = createCombatSync({peerId:'host', sendCombat:msg=>downstream.push(structuredClone(msg))}, true, host);
  const b = createCombatSync({peerId:'guest', sendCombat:msg=>upstream.push(structuredClone(msg))}, false, guest);
  const deliver = () => {
    while (upstream.length) a.receive('guest', upstream.shift());
    while (downstream.length) b.receive('host', downstream.shift());
  };
  const prepare = (now, zone=guest.zone) => a.prepare([{...guest.player, id:'guest', zone, seenAt:now, combatRows:true}], .016);
  prepare(100);
  a.tick(100,.016,[]);
  deliver();
  return {host,guest,a,b,upstream,downstream,prepare,deliver};
}

for (const [i, altar] of PYRAMID_ALTARS.entries()) {
  test(altar.id + ' guest activation and kill are authoritative and each reward arrives once', () => {
    const {host,guest,a,b,upstream,downstream,deliver} = pair(altar);
    const relic = ['scarab-brooch', 'mirage-cloak'][i];
    assert.ok(awakenGuardian(guest, altar.id));
    assert.equal(guest.world.mobs.length, 0);
    b.tick(200,.016,[]);
    upstream.push(structuredClone(upstream[0]));
    deliver();
    assert.equal(host.world.mobs.length, 1);
    const mob = host.world.mobs[0];
    const tick = () => stepPyramidGuardian(host.world,mob,host.world.combatTargets,.016,host.effects);
    for (let frame = 0; frame < 80; frame++) tick();
    a.tick(400,.016,[]);
    const delayedState = downstream.find(packet=>packet.type==='state');
    deliver();
    assert.equal(guest.world.mobs[0].phase, 'aim');
    assert.deepEqual(guest.world.mobs[0].marks,mob.marks);
    assert.deepEqual(guest.world.mobs[0].angles,mob.angles);
    for (let frame = 0; frame < 100 && guest.player.health === 100; frame++) {
      tick();
      a.tick(600+frame*16,.016,[]);
      deliver();
    }
    assert.ok(guest.player.health < 100);
    assert.equal(host.player.health,100);
    damageMob(guest.world,guest.world.mobs[0],200,0,0,guest.effects,{attacker:guest.player});
    assert.equal(guest.inventory.count(relic),0);
    b.tick(2400,.016,[]);
    upstream.push(structuredClone(upstream.find(msg=>msg.type==='hit')));
    deliver();
    a.tick(2500,.016,[]);
    deliver();
    b.receive('host',delayedState);
    for (const g of [host,guest]) {
      assert.ok(g.world.harvested.has(altar.id));
      assert.equal(g.world.mobs.length,0);
      assert.deepEqual(g.world.soulRewards,[{id:altar.id,type:'lesser'}]);
    }
    assert.equal(host.effects.some(e=>e.drop?.id===relic),false);
    assert.equal(guest.inventory.count(relic),1);
    assert.equal(awakenGuardian(guest, altar.id),false);
    const late = createGame();
    const c = createCombatSync({peerId:'late',sendCombat(){}},false,late);
    a.receive('late',{type:'request'});
    a.tick(2600,.016,[]);
    for (const msg of downstream) c.receive('host',msg);
    assert.ok(late.world.harvested.has(altar.id));
    assert.equal(pyramidAltarItem(late.world, guest.player),undefined);
    assert.equal(late.inventory.count(relic),0);
  });
}

test('a stale city pose, wrong altar, or status sent from outside cannot affect a guardian', () => {
  const [altar, other] = PYRAMID_ALTARS;
  const {host, guest, a, prepare} = pair(altar);
  const action = (key,value) => a.receive('guest',{type:'action', action:'pyramid', value, key});
  action('wrong',other.id);
  prepare(130,MARBLE_CITY_ZONE);
  action('stale',altar.id);
  assert.equal(host.world.mobs.length,0);
  prepare(200);
  action('start',altar.id);
  const mob=host.world.mobs[0];
  guest.player.y=100;
  prepare(300);
  a.receive('guest',{type:'status',mob:mob.id,key:'burn',fields:{sunBurn:4}});
  a.receive('guest',{type:'hit',mob:mob.id,key:'strike',damage:200,angle:0,knockback:0});
  assert.equal(mob.sunBurn,undefined);
  assert.equal(mob.health,mob.maxHealth);
});
