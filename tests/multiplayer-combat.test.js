import test from 'node:test';
import assert from 'node:assert/strict';
import { createCombatSync, combatTarget } from '../src/multiplayer/combat-sync.js';
import { stateMobs, statePacket } from '../src/multiplayer/mob-packets.js';
import { krakenTerritoryX } from '../src/gameplay/enemies/kraken.js';
import { stepGatekeeper } from '../src/gameplay/enemies/gatekeeper.js';
import { damageMob, stepMobs } from '../src/gameplay/mobs.js';
import { bossEncounter } from '../src/gameplay/boss-encounter.js';
import { geodeMawSpec } from '../src/gameplay/enemies/geode-maw.js';
import { createGame, resetRoomProgress } from '../src/gameplay/simulation.js';
import { OVERWORLD_ZONE } from '../src/world/water-temple-interior.js';
import { generateMobs, WATER_ROW, WEST_EXTENSION } from '../src/world/generation.js';
import { CORAL_OPEN_ID, CORAL_COLUMN, CORAL_SOLUTION, cycleCoralMark } from '../src/world/ocean-layout.js';
import { waterTileAt } from '../src/world.js';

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

test('compact combat packets are independent, lossless and bounded', () => {
  const mobs = JSON.parse(JSON.stringify(generateMobs()));
  // The open ocean brings the full roster past the transport's per-packet limit.
  const decoded = [];
  let bytes = 0;
  for (let i = 0; i < mobs.length; i += 400) {
    const packet = statePacket(5, mobs.slice(i, i + 400), true);
    assert.ok(packet.rows);
    bytes += JSON.stringify(packet).length;
    decoded.push(...stateMobs(structuredClone(packet)));
  }
  assert.ok(bytes < JSON.stringify(mobs).length * .75);
  assert.deepEqual(decoded, mobs);
  assert.deepEqual(stateMobs({layouts:[['__proto__']], rows:[[0,{}]]}), []);
  assert.deepEqual(stateMobs({layouts:[['id']], rows:[[4,'bad'],[0],[0,'ok']]}), [{id:'ok'}]);
  assert.deepEqual(stateMobs({layouts:[['id']], rows:Array(401).fill([0,'bad'])}), []);
});

test('compact layouts keep equal-length field lists and key orders distinct', () => {
  const mobs = [
    {id:'a', x:1}, {x:2, id:'b'}, {id:'c', y:3},
    {id:'d', x:4}, {x:5, id:'e'}, {id:'f', y:6},
  ];
  const packet = statePacket(1, mobs, true);
  assert.deepEqual(packet.layouts, [['id','x'], ['x','id'], ['id','y']]);
  assert.deepEqual(stateMobs(packet), mobs);
  assert.deepEqual(statePacket(2, mobs.slice(0,4), true).mobs, mobs.slice(0,4));
});

test('host skips empty rooms, refreshes dropped changes and supports older peers', () => {
  const host = createGame(), guest = createGame(), messages = [];
  const a = createCombatSync({peerId:'host', sendCombat:msg => messages.push(msg)}, true, host);
  const b = createCombatSync({peerId:'guest', sendCombat() {}}, false, guest);
  const peer = {...guest.player, id:'guest', seenAt:1, combatRows:true};
  function frame(now, peers) {
    messages.length = 0;
    a.prepare(peers, .016);
    a.tick(now, .016, peers);
    return messages.filter(m => m.type === 'state');
  }
  assert.deepEqual(frame(1000, []), []);
  a.receive('guest', {type:'request'});
  assert.ok(frame(1010, []).every(msg => msg.mobs));
  for (const msg of messages) b.receive('host', msg);
  assert.equal(guest.world.mobs.length, host.world.mobs.length);
  assert.deepEqual(frame(1250, [peer]), []);
  const mob = host.world.mobs.find(m => Math.abs(m.x-peer.x)<700 && Math.abs(m.y-peer.y)<500);
  const replica = guest.world.mobs.find(m => m.id === mob.id);
  mob.health -= .5;
  const dropped = frame(1500, [peer]);
  assert.equal(dropped.length, 1);
  assert.deepEqual(dropped[0].mobs.map(m => m.id), [mob.id]);
  assert.deepEqual(frame(1750, [peer]), []);
  assert.ok(frame(2100, [peer]).some(msg => msg.rows));
  for (const msg of messages) b.receive('host', msg);
  assert.equal(replica.health, mob.health);
  assert.equal(guest.world.mobs.find(m => m.id === mob.id), replica);
  const mixed = frame(3200, [peer, {...peer, id:'older', combatRows:false}]);
  assert.ok(mixed.length && mixed.every(msg => msg.mobs));
});

test('distant refresh is staggered across roster churn without delaying combat or recovery', () => {
  const host = createGame(), guest = createGame(), messages = [];
  const sync = createCombatSync({peerId:'host', sendCombat:m => messages.push(m)}, true, host);
  const peer = {...guest.player, id:'guest', seenAt:1, combatRows:true};
  const fish = host.world.mobs.find(m => m.kind === 'fish');
  const distant = Array.from({length:60}, (_,i) => ({...fish, id:'far-'+i, x:peer.x-4000-i}));
  host.world.mobs = [fish, ...distant];
  function frame(now) {
    messages.length = 0;
    sync.prepare([peer], .016);
    sync.tick(now, .016, [peer]);
    return messages.filter(m => m.type === 'state').flatMap(stateMobs).map(m => m.id);
  }
  assert.equal(frame(1000).length, 61);
  const refreshed = [];
  for (let i=0; i<15; i++) {
    host.world.mobs = [{...distant[0], id:'transient-'+i}, ...distant.reverse(), fish];
    const ids = frame(2000 + i*1000);
    assert.ok(ids.includes(fish.id));
    assert.ok(ids.length <= 6);
    refreshed.push(...ids.filter(id => id.startsWith('far-')));
  }
  assert.deepEqual(refreshed.sort(), distant.map(m => m.id).sort());

  // A guest moving into range gets even unchanged records from the last
  // group again immediately, in case that broadcast was lost.
  peer.x = distant[0].x;
  peer.seenAt++;
  assert.equal(frame(16200).length, host.world.mobs.length - 1);
  peer.x = guest.player.x;
  peer.seenAt++;
  distant[0].hurt = .2;
  assert.deepEqual(frame(16400), [distant[0].id]);
  sync.receive('guest', {type:'request'});
  assert.equal(frame(16401).length, host.world.mobs.length);
  assert.ok(messages.some(m => m.type === 'meta' && m.full));
  assert.ok(messages.filter(m => m.type === 'state').every(m => m.mobs));
});

test('unchanged rosters require confirmation from every guest and recover from lost and stale packets', () => {
  const host = createGame(), guest = createGame(), packets = [], replies = [];
  const a = createCombatSync({peerId:'host', sendCombat:m => packets.push(m)}, true, host);
  const b = createCombatSync({peerId:'guest', sendCombat:m => replies.push(m)}, false, guest);
  const peer = {...guest.player, id:'guest', seenAt:1, combatRows:true};
  const other = {...peer, id:'other'};
  let now = 0;
  function frame(peers = [peer]) {
    packets.length = replies.length = 0;
    a.prepare(peers, .016);
    a.tick(now += 1000, .016, peers);
    for (const m of packets) b.receive('host', m);
    return packets.find(m => m.type === 'meta');
  }
  const first = frame();
  const lost = replies[0];
  assert.equal(lost.type, 'roster-ack');
  assert.deepEqual(frame().ids, first.ids);
  a.receive('guest', replies[0]);
  const shared = frame();
  assert.equal(shared.ids, undefined);
  assert.equal(shared.rosterSeq, first.rosterSeq);
  assert.ok(JSON.stringify(shared).length < JSON.stringify(first).length / 4);

  // Older guests that support rows but never acknowledge still get the list.
  assert.deepEqual(frame([peer, other]).ids, first.ids);
  assert.deepEqual(frame([peer, other]).ids, first.ids);
  const removed = host.world.mobs.pop();
  const changed = frame();
  assert.ok(!changed.ids.includes(removed.id));
  assert.ok(!guest.world.mobs.some(m => m.id === removed.id));
  a.receive('guest', lost);
  assert.deepEqual(frame().ids, changed.ids);
  a.receive('guest', replies[0]);
  b.receive('host', first);
  assert.equal(frame().ids, undefined);
  assert.deepEqual(replies, []);

  // A request always overrides a confirmed list, even before the next tick.
  a.receive('guest', {type:'request'});
  const retry = frame();
  assert.ok(retry.full);
  assert.deepEqual(retry.ids, changed.ids);
  assert.deepEqual(replies, []);
  b.receive('host', {...shared, seq:retry.seq+1});
  assert.deepEqual(replies, [{type:'request'}]);
});

test('reappearing IDs ignore states from before their last confirmed absence', () => {
  const guest = createGame();
  const fish = guest.world.mobs.find(m => m.kind === 'fish');
  const sync = createCombatSync({peerId:'guest', sendCombat() {}}, false, guest);
  const meta = (seq, ids, rosterSeq = seq) => sync.receive('host', {type:'meta', seq, ids, rosterSeq});
  const state = (seq, health) => sync.receive('host', {type:'state', seq, mobs:[{...fish, health}]});
  meta(1, [fish.id]);
  state(1, 1);
  const original = guest.world.mobs[0];
  meta(3, []);
  meta(5, undefined, 3);
  meta(7, [fish.id]);
  state(2, 0);
  state(4, 0);
  assert.equal(guest.world.mobs.length, 0);
  state(6, 1.5);
  assert.equal(guest.world.mobs[0].health, 1.5);
  assert.notEqual(guest.world.mobs[0], original);

  meta(8, []);
  state(10, 2);
  meta(11, [fish.id]);
  state(9, 1);
  assert.equal(guest.world.mobs[0].health, 2);
});

test('combat targeting keeps locks, active priority, ties and fallback order', () => {
  const player = { x:0, y:0, height:20, health:100, godMode:true, netPeerId:'host' };
  const a = {...player, godMode:false, netPeerId:'a', x:-10};
  const b = {...a, netPeerId:'b', x:10};
  const world = { combatTargets:[player,a,b] };
  assert.equal(combatTarget(world, player, 0, 10), a);
  assert.equal(combatTarget(world, player, 0, 10, 'b'), b);
  assert.equal(combatTarget(world, player, 0, 10, 'host'), player);
  b.downed = true;
  assert.equal(combatTarget(world, player, 0, 10, 'b'), a);
  a.health = 0;
  assert.equal(combatTarget(world, player, 0, 10), player);
});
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
test('a guest wakes the Geode Maw, sees its ram and shares the kill without duplicating loot', () => {
  const {host, guest, a, b, messages, deliver} = harness();
  const maw = game => game.world.mobs.find(m => m.kind === 'geode-maw');
  const original = maw(host), replica = maw(guest);
  assert.equal(original.id, replica.id);
  // Isolate the chamber. Only the guest is close enough to rouse the boss.
  host.world.mobs = [original];
  Object.assign(host.player, {x:original.x-240, y:original.y-host.player.height, grounded:true});
  Object.assign(guest.player, {x:original.x+78, y:original.y-guest.player.height, grounded:true});
  assert.equal(bossEncounter(guest), null);
  const dt = 1/60;
  let windup, sawRam = false;
  for (let i = 0; i < 140; i++) {
    const now = 1500 + i*dt*1000;
    // A new pose can arrive mid-ram before the previous hit reaches the client.
    const peers = [{...guest.player, id:'guest', zone:OVERWORLD_ZONE, combatRows:true, seenAt:2+Math.floor(i/8)}];
    a.prepare(peers, dt);
    stepMobs(host.world, host.player, dt, i*dt, null, false, host.enemies, host.effects);
    a.tick(now, dt, peers);
    b.tick(now, dt, []);
    for (const [, packet] of messages) {
      if (packet.type === 'state' && stateMobs(packet).some(m => m.id === original.id &&
          m.mawMove === 'ram' && m.mawPhase === 'windup')) windup = packet;
    }
    deliver();
    if (replica.mawMove === 'ram' && replica.mawPhase === 'attack') sawRam = true;
  }
  assert.ok(windup && sawRam);
  assert.equal(replica.netTarget, 'guest');
  assert.equal(bossEncounter(guest).phase, 1);
  assert.equal(guest.player.health, 100-geodeMawSpec.damage);
  assert.equal(host.player.health, 100);

  damageMob(host.world, original, original.maxHealth/2, 0, 0, host.effects, {attacker:host.player});
  stepMobs(host.world, host.player, dt, 140*dt, null, false, host.enemies, host.effects);
  a.tick(4100, dt, []);
  deliver();
  assert.equal(bossEncounter(guest).phase, 2);
  assert.equal(replica.mawHot, true);
  damageMob(guest.world, replica, replica.health, 0, 0, guest.effects, {attacker:guest.player});
  b.tick(4200, dt, []);
  const hit = messages.find(([,m]) => m.type === 'hit');
  assert.ok(hit);
  messages.push(structuredClone(hit));
  deliver();
  a.tick(4350, dt, []);
  deliver();
  b.receive('host', windup);
  for (const game of [host, guest]) {
    assert.equal(maw(game), undefined);
    assert.ok(game.world.harvested.has(original.id));
    assert.deepEqual(game.world.soulRewards, [{id:original.id, type:'greater'}]);
  }
  assert.equal(guest.inventory.count('morningstar'), 1);
  assert.equal(host.inventory.count('morningstar'), 0);

  const reloaded = createGame();
  const joined = createCombatSync({peerId:'guest', sendCombat() {}}, false, reloaded);
  a.receive('guest', {type:'request'});
  a.tick(5400, dt, []);
  for (const [sender, packet] of messages) joined.receive(sender, packet);
  joined.receive('host', windup);
  assert.equal(maw(reloaded), undefined);
  assert.ok(reloaded.world.harvested.has(original.id));
  assert.equal(reloaded.world.soulRewards.length, 0);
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

test('a Gatekeeper crush creates one impact on the guest even if the hit is delivered twice', () => {
  const { host, guest, a, b, messages, deliver } = harness();
  const boss = host.world.mobs.find(m => m.kind === 'gatekeeper');
  Object.assign(boss, { gatePhase: 'idle', gateAttack: 1, gateTimer: 0 });
  Object.assign(guest.player, { x: boss.x, y: boss.y - guest.player.height });
  a.prepare([{ ...guest.player, id: 'guest', seenAt: 2 }], 1/60);
  const target = host.world.combatTargets.find(p => p.remoteCombat);
  stepGatekeeper(host.world, target, boss, 1/60, host.effects);
  assert.equal(boss.gateKind, 'crush');
  stepGatekeeper(host.world, target, boss, boss.gateDuration, host.effects);
  a.tick(1500, 1/60, []);
  const hit = messages.find(([, msg]) => msg.type === 'player')[1];
  deliver();
  b.receive('host', hit);
  assert.equal(guest.player.health, 83);
  const contacts = guest.effects.filter(e => e.contact?.incoming);
  assert.equal(contacts.length, 1);
  assert.deepEqual(contacts[0].contact, {
    incoming: true, heavy: true, x: boss.x, y: boss.y - guest.player.height / 2,
    angle: Math.atan2(guest.player.dy, guest.player.dx),
  });
  guest.player.hurt = 0;
  guest.player.wardShield = 30;
  b.receive('host', { ...hit, seq: hit.seq + 1 });
  assert.equal(guest.player.health, 83);
  assert.equal(guest.effects.filter(e => e.contact?.incoming).length, 1);
});

test('a Kraken boundary pull returns a guest to the fight with ordinary damage', () => {
  const {host,guest,a,deliver} = harness();
  const kraken = host.world.mobs.find(m => m.kind === 'kraken');
  host.world.mobs = [kraken];
  const edge = krakenTerritoryX(kraken);
  Object.assign(host.player, {x: kraken.x - 100, y: kraken.y});
  Object.assign(guest.player, {x: edge + 5, y: kraken.y, health: 100});
  for (let i = 0; i < 28; i++) {
    a.prepare([{...guest.player,id:'guest',zone:OVERWORLD_ZONE,seenAt:i+2}], .1);
    stepMobs(host.world,host.player,.1,i*.1,null,false,host.enemies,host.effects);
    a.tick(1500 + i * 100, .1, []);
    deliver();
  }
  assert.equal(host.player.health, 100);
  assert.equal(guest.player.health, 76);
  assert.ok(guest.player.x < edge);
  assert.equal(kraken.devour, null);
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

test('host chunks the expanded ocean roster and late packet retries cannot revive removed predators', () => {
  const host = createGame(), guest = createGame(), packets = [];
  const a = createCombatSync({ peerId:'host', sendCombat:m => packets.push(structuredClone(m)) }, true, host);
  const b = createCombatSync({ peerId:'guest', sendCombat() {} }, false, guest);
  const peers = [{ ...guest.player, id:'guest', seenAt:1, combatRows:true }];
  a.prepare(peers, .016);
  a.tick(1000, .016, peers);
  const first = packets.splice(0).reverse();
  const chunks = first.filter(m => m.type === 'state');
  assert.ok(chunks.length > 1 && chunks.some(m => m.rows));
  assert.ok(chunks.every(m => (m.rows ?? m.mobs).length <= 400));
  assert.equal(chunks.flatMap(stateMobs).length, host.world.mobs.length);
  for (const packet of first) b.receive('host', packet);
  const roster = game => game.world.mobs.map(m => m.id).sort();
  assert.deepEqual(roster(guest), roster(host));

  const removed = host.world.mobs.find(m => m.kind === 'sawfish');
  host.world.mobs.splice(host.world.mobs.indexOf(removed), 1);
  a.tick(2100, .016, peers);
  for (const packet of [...packets, ...first]) b.receive('host', packet);
  assert.deepEqual(roster(guest), roster(host));
});

test('crew turns share the host coral gate, survive retries, and reach late passengers', () => {
  const { host, guest, a, b, messages, deliver } = harness();
  const dial = host.world.items.find(i => i.kind === 'coral-dial' && i.slot === 0);
  const open = game => waterTileAt(game.world, CORAL_COLUMN + WEST_EXTENSION, WATER_ROW);
  assert.equal(open(guest), false);

  // Distant turns are rejected and acknowledged.
  cycleCoralMark(guest.world, 0);
  b.tick(1500, .016, []);
  deliver();
  assert.equal(host.world.coralMarks[0], 0);
  const diver = { ...guest.player, id:'guest', x:dial.x, y:dial.y-12, seenAt:2, zone:OVERWORLD_ZONE };
  a.prepare([diver], .016);
  host.world.coralMarks = [...CORAL_SOLUTION];
  host.world.coralMarks[0] -= 2;
  a.tick(1750, .016, [diver]);
  const stale = messages.find(([,m]) => m.type === 'meta')[1];
  deliver();
  assert.deepEqual(guest.world.coralMarks, host.world.coralMarks);

  // A repeated action packet is one turn, even when the ack is lost.
  cycleCoralMark(guest.world, 0);
  b.tick(2000, .016, []);
  const [[sender, action]] = messages.splice(0);
  a.receive(sender, action);
  messages.length = 0;
  b.tick(2550, .016, []);
  deliver();
  assert.equal(host.world.coralMarks[0], CORAL_SOLUTION[0]-1);
  a.tick(2600, .016, [diver]);
  deliver();

  cycleCoralMark(guest.world, 0);
  b.tick(2750, .016, []);
  deliver();
  a.tick(3000, .016, [diver]);
  deliver();
  b.receive('host', stale);
  for (const game of [host, guest]) {
    assert.equal(open(game), true);
    assert.equal(game.world.harvested.has(CORAL_OPEN_ID), true);
    assert.deepEqual(game.world.coralMarks, CORAL_SOLUTION);
    assert.equal(game.effects.filter(e => e.message?.includes('coral wall opens')).length, 1);
  }
  const late = createGame();
  const passenger = createCombatSync({ peerId:'late', sendCombat() {} }, false, late);
  a.receive('late', { type:'request' });
  a.tick(3250, .016, [diver]);
  for (const [id,msg] of messages) passenger.receive(id, msg);
  assert.equal(open(late), true);
  assert.equal(late.effects.length, 0);
});

test('consecutive squid hits keep the same ten most recent splats as local combat', () => {
  const { guest, b } = harness();
  for (let i = 0; i < 4; i++) {
    const inkSplats = Array.from({ length: 4 }, (_, j) => ({ seed: 4 * i + j, time: 7 }));
    b.receive('host', { type: 'player', target: 'guest', seq: 100 + i, fields: { inkSplats } });
  }
  assert.deepEqual(guest.player.inkSplats.map(s => s.seed), [6,7,8,9,10,11,12,13,14,15]);
});
