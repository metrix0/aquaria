import { ITEMS, moveStack, normalizeItemStack, sameItemVariant } from '../inventory.js';
import { solidAt, inWater } from '../world.js';
import { TILE, clamp } from '../world/generation.js';
import { raftCollides } from '../gameplay/raft-body.js';
import { canToss, ensureCrew, tossOrigin, validMember } from './crew.js';

const radius = 1.1*TILE;
const timeout = 12;

function blocked(world,x,y) {
  return solidAt(world,Math.floor(x/TILE),Math.floor(y/TILE)) || raftCollides(world,x,y-1,2,2);
}

function launch(player,aim) {
  const x = player.x, y = player.y + player.height*.4;
  const delta = clamp((aim?.x ?? x+player.facing*6*TILE)-x,-9*TILE,9*TILE);
  const t = .38 + Math.abs(delta)/620;
  const vx = delta/t * 1.1;
  const vy = clamp(((aim?.y ?? y)-y)/t - 192*t,-225,110);
  return {x,y,vx,vy,age:0};
}

function fly(world,item,dt) {
  // Keep fast throws from tunneling through a tile on low frame rates.
  while (dt > 0) {
    const step = Math.min(dt,1/60);
    dt -= step;
    const wet = inWater(world,item.x,item.y);
    item.vy = Math.min(wet ? 40 : 255,item.vy + (wet ? 110 : 385)*step);
    item.vx *= Math.exp(-(wet ? 3 : .38)*step);
    const x = item.x + item.vx*step, y = item.y + item.vy*step;
    if (blocked(world,x,item.y)) item.vx = 0;
    else item.x = x;
    if (blocked(world,item.x,y)) {
      if (item.vy > 0) item.vx = 0;
      item.vy = 0;
    } else item.y = y;
    item.age += step;
  }
}

// One dot per three physics frames. Sample the same gravity, water resistance
// and terrain collisions as the live throw, without touching inventory.
export function previewToss(world,player,aim) {
  const item = launch(player,aim);
  const points = [];
  for (let i=0;i<30;i++) {
    const falling = item.vy >= 0;
    for (let frame=0;frame<3;frame++) fly(world,item,1/60);
    points.push({x:item.x,y:item.y});
    if (falling && item.vx === 0 && item.vy === 0) return {points, landed:true};
  }
  return {points, landed:false};
}

function near(actor,item,range) {
  return Math.hypot((actor.targetX ?? actor.x)-item.x,(actor.targetY ?? actor.y)+actor.height/2-item.y) <= range;
}

function canReach(world,actor,item,range = radius) {
  if (!near(actor,item,range)) return false;
  const dx = (actor.targetX ?? actor.x) - item.x;
  const dy = (actor.targetY ?? actor.y) + actor.height/2 - item.y;
  const steps = Math.ceil(Math.hypot(dx,dy)/4);
  for (let i=1; i<steps; i++) {
    if (blocked(world,item.x+dx*i/steps,item.y+dy*i/steps)) return false;
  }
  return true;
}

function recover(inventory,{origin,stack}) {
  if (origin) {
    const slots = inventory[origin.group];
    const current = slots[origin.index];
    // Never swap out an item placed in the source slot during flight.
    if ((!current || sameItemVariant(stack,current)) && moveStack([stack],0,slots,origin.index)) return true;
  }
  return inventory.add(stack.id,1,{...stack,preferHotbar:origin?.group !== 'backpack'});
}

// One writer per throw. Before leaving the hand it is debited into the
// thrower's saved outbox. Flying items can always be retrieved after reload.
// After a catch only that character can receive it: never refund a lost ACK.
export function createTossSync({ game, send, changed, notice }) {
  const flying = new Map(), remote = new Map(), retries = new Map();
  let last = -Infinity;
  const peers = () => game.wayfarerPeersAll ?? [];
  const stash = () => game.progress.crew?.outbox ?? [];
  const store = () => {
    game.dirty = true;
    changed();
    return !game.dirty;
  };
  function attempt(entry, now) {
    if (now < (retries.get(entry.id) ?? 0)) return;
    const target = peers().find(p=>p.member === entry.target);
    if (!target) return;
    retries.set(entry.id,now+480);
    send({type:'catch',target:entry.target,seq:entry.seq,id:entry.id,stack:entry.stack,
      zone:entry.zone,x:entry.x,y:entry.y});
  }
  function deliver(peer,msg) {
    const crew = game.progress.crew;
    if (!crew || msg.target !== crew.id || !Number.isSafeInteger(msg.seq) || msg.seq < 1) return;
    // Only one outstanding transfer per recipient. A monotonically increasing
    // receipt fits in a single entry per crew member even on long voyages.
    const receipts = crew.receipts ??= {};
    let result = receipts[peer.member];
    if (!result || msg.seq > result.seq) {
      if (msg.stack?.count !== 1 || !canToss(msg.stack?.id)) return;
      const stack = normalizeItemStack(msg.stack);
      if (!stack) return;
      const ok = !game.player.downed && !game.player.flightOrigin && msg.zone === game.zone &&
        canReach(game.world,game.player,msg,4*TILE) && game.inventory.add(stack.id,1,stack);
      result = receipts[peer.member] = {seq:msg.seq,id:msg.id,ok};
      if (ok) notice('Caught ' + ITEMS[stack.id].name + '.');
    }
    if (result.seq !== msg.seq || result.id !== msg.id || !store()) return;
    send({type:'ack',target:peer.member,...result});
  }
  function receive(sender,msg) {
    if (!msg || !validMember(msg.id)) return;
    const peer = peers().find(p=>p.id === sender);
    const crew = game.progress.crew;
    if (!peer || !crew || !validMember(peer.member) || peer.member === crew.id) return;
    if (msg.type === 'catch') return deliver(peer,msg);
    if (msg.type === 'ack' && msg.target === crew.id && typeof msg.ok === 'boolean') {
      const list = stash();
      const i = list.findIndex(t=>t.id === msg.id && t.target === peer.member && t.seq === msg.seq);
      if (i === -1) return;
      if (msg.ok) list.splice(i,1);
      else {
        delete list[i].target;
        notice('Catch missed. Returning your item.');
      }
      retries.delete(msg.id);
      store();
      return;
    }
    const key = sender + msg.id;
    if (msg.type === 'gone') { remote.delete(key); return; }
    if (msg.type !== 'arc' || msg.zone !== game.zone || msg.zone !== peer.zone ||
        !canToss(msg.item) || ![msg.x,msg.y,msg.vx,msg.vy,msg.age].every(Number.isFinite) ||
        Math.abs(msg.vx)>280 || Math.abs(msg.vy)>290 || msg.age < 0 || msg.age > timeout ||
        (!remote.has(key) && (remote.size >= 80 || !near(peer,msg,28*TILE)))) return;
    remote.set(key,{...msg,ttl:1});
  }
  function toss(slot,aim,now) {
    const p = game.player;
    const shortcut = Number.isInteger(slot);
    const origin = tossOrigin(shortcut ? {group:'hotbar',index:slot} : slot);
    if (!origin || p.downed || p.flightOrigin || p.health <= 0 || now-last < 220 || stash().length >= 12) return false;
    const slots = game.inventory[origin.group];
    const source = slots[origin.index];
    // Catching, consuming or moving items can change the slot during a drag.
    if (!source || (!shortcut && slot.stack !== source) || !Number.isSafeInteger(source.count) || source.count < 1) return false;
    if (!canToss(source.id)) { notice('This item is bound to you.'); return false; }
    const crew = ensureCrew(game);
    const stack = normalizeItemStack({...source,count:1});
    if (!stack) return false;
    const entry = {id:crypto.randomUUID(), stack, origin};
    (crew.outbox ??= []).push(entry);
    game.inventory.consume(slots,origin.index,1);
    if (!store()) {
      crew.outbox.pop();
      slots[origin.index] = source;
      source.count++;
      changed();
      notice('Could not save the throw.');
      return false;
    }
    last = now;
    flying.set(entry.id,{...launch(p,aim),item:stack.id,zone:game.zone,next:0});
    return true;
  }
  function tick(now,dt) {
    const world = game.world;
    if (!stash().length && !remote.size && !world.tosses?.length) return;
    const draw = world.tosses = [];
    for (const [key,item] of remote) {
      item.ttl -= dt;
      if (item.ttl <= 0 || item.zone !== game.zone) { remote.delete(key); continue; }
      fly(world,item,dt);
      draw.push(item);
    }
    const crew = game.progress.crew;
    const list = stash();
    for (let i=list.length-1;i>=0;i--) {
      const entry = list[i];
      if (entry.target) { attempt(entry,now); continue; }
      const item = flying.get(entry.id);
      if (item && item.zone === game.zone && item.age < timeout) {
        fly(world,item,dt);
        const catcher = item.age >= .1 && peers().find(p=>p.zone === game.zone &&
          validMember(p.member) && p.member !== crew.id && !p.downed && !p.flightOrigin &&
          p.health > 0 && now-p.seenAt < 1200 && canReach(world,p,item) && !list.some(t=>t.target === p.member));
        if (catcher) {
          Object.assign(entry,{target:catcher.member, seq:crew.seq=(crew.seq ?? 0)+1,
            x:item.x,y:item.y,zone:item.zone});
          if (!store()) { delete entry.target; continue; }
          flying.delete(entry.id);
          send({type:'gone',id:entry.id});
          attempt(entry,now);
          continue;
        }
        if (item.age < .7 || game.player.downed || !canReach(world,game.player,item)) {
          draw.push(item);
          if (now>=item.next && peers().length) {
            item.next = now+280;
            send({type:'arc',id:entry.id,...item});
          }
          continue;
        }
      }
      if (item) {
        flying.delete(entry.id);
        send({type:'gone',id:entry.id});
      }
      if (now < (retries.get(entry.id) ?? 0)) continue;
      if (recover(game.inventory,entry)) {
        list.splice(i,1);
        retries.delete(entry.id);
        store();
      } else {
        if (!retries.has(entry.id)) notice('Make room in your pack to recover your throw.');
        retries.set(entry.id,now+400);
      }
    }
  }
  return { toss, tick, receive };
}
