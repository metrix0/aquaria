import { playSound } from '../audio/engine.js';
import { itemCue } from '../audio/packs/items.js';
import { incomingContact } from '../combat-feedback.js';
import { damageMob, mobSpec, raiseShade } from '../gameplay/mobs.js';
import { receiveCreatureHealth, receiveCreatureDefeat, pruneCreatureHealth } from '../gameplay/enemies/creature-audio.js';
import { foodYield } from '../gameplay/scholar.js';
import { deferGuardianLoot } from '../gameplay/guardian-loot.js';
import { guardReady } from '../gameplay/starter-passives.js';
import { takeDamage } from '../gameplay/player.js';
import { MAX_INK_SPLATS } from '../gameplay/enemies/squid.js';
import { PYRAMID_ALTARS, awakenGuardian, guardianParticipant, isPyramidGuardian } from '../gameplay/enemies/pyramid-guardians.js';
import { wakeMimic } from '../gameplay/enemies/mimic.js';
import { spawnEnemyNear } from '../gameplay/enemy-spawner.js';
import { ringBelfry } from '../gameplay/leviathan-belfry.js';
import { spawnPirateShip } from '../gameplay/pirates.js';
import { INTERACTION_RANGE, KRAKEN_CHEST_ID } from '../content.js';
import { COLS, ROWS, TILE } from '../world/generation.js';
import { CORAL_OPEN_ID, coralMarksFor, cycleCoralMark, normalizeCoralMarks } from '../world/ocean-layout.js';
import { OVERWORLD_ZONE } from '../world/water-temple-interior.js';
import { statePacket, stateMobs } from './mob-packets.js';

const validId = v => typeof v === 'string' && v.length > 0 && v.length <= 150;
const validNumber = (v, min, max) => Number.isFinite(v) && v >= min && v <= max;
const statusFields = ['sunBurn','poison','poisonTick','rooted','rootLift','frostRoot','markedTime','blind','scholarConfused','scholarAttack','wardenTaunt','skillVenom'];
const playerTimers = ['hurt','stun','bleed','bleedTick','poison','blindness','neurotoxin','inkCooldown'];
const MAX_RANGE = 1200;
const DISTANT_REFRESH_GROUPS = 15;
const copy = value => JSON.parse(JSON.stringify(value));
const overworld = game => game.worlds?.[OVERWORLD_ZONE] ?? game.world;
const idFor = mob => mob.id ??= 'room-mob-' + crypto.randomUUID();

export function combatTarget(world, fallback, x, y, locked) {
  const targets = world.combatTargets;
  if (!targets?.length) return fallback;
  if (targets.length === 1) return targets[0];
  let best, distance = Infinity, foundActive = false;
  for (const p of targets) {
    const alive = !p.downed && p.health > 0;
    if (locked && alive && p.netPeerId === locked) return p;
    const active = alive && !p.godMode && !p.flightOrigin;
    if (!active && foundActive) continue;
    const dx = p.x - x, dy = p.y + p.height / 2 - y;
    const d = dx * dx + dy * dy;
    if (!best || (active && !foundActive) || d < distance) {
      best = p;
      distance = d;
      foundActive = active;
    }
  }
  return best;
}

// The host alone steps the overworld enemy simulation. Guests use its entity IDs and snapshots,
// and submit idempotent hit/interaction commands instead of spawning a second copy of the boss.
export function createCombatSync(room, hosting, game) {
  let sequence = 0, lastState = -Infinity, lastFull = -Infinity, lastManifest = -Infinity;
  let lastRequest = -Infinity, authority = null, initialized = hosting;
  let lastMeta = -1, lastManifestSeq = -1, manifestIds = new Set(), lastPlayerSend=-Infinity;
  const playerQueue=new Map();
  const versions = new Map(), pending = new Map(), seen = new Map(), shadows = new Map();
  const playerEvents = new Map(), rewardsToSend=new Map(), receivedRewards=new Set();
  const world = overworld(game);
  const temple = game.worlds?.['water-temple'];
  const templeSouls = new Set(['coliseum-false-warden', 'coliseum-false-scholar']);
  const roomPeers = new Map();
  const sentMobs = new WeakMap();
  // Guests only add and retire overworld mobs through authoritative packets.
  // Keep the lookup across packets, including the chunks of a single snapshot.
  const replicas = new Map();
  const refreshGroups = new WeakMap();
  let nextGroup = 0, refreshGroup = 0;
  let rosterSeq = 0, roster = [];
  const rosterAcks = new Set();
  let snapshotRequested = false;
  function queueSoul(reward) {
    if (!reward || !validId(reward.id) || !['lesser','greater'].includes(reward.type)) return;
    if (game.classes.claimed.includes(reward.id)) return;
    const list = world.soulRewards ??= [];
    if (list.some(r => r.id === reward.id)) return;
    list.push(copy(reward));
    game.dirty = true;
  }
  function shareSoul(reward) {
    queueSoul(reward);
    for (const target of room.livePeerIds?.() ?? roomPeers.keys()) {
      if (target === room.peerId) continue;
      const key = crypto.randomUUID();
      const event = {type:'reward',target,key,effects:[],rewards:[copy(reward)],expires:performance.now()+10000};
      rewardsToSend.set(key,event);
      const {expires,...payload}=event;
      send(payload);
    }
    return true;
  }
  function send(message) { room.sendCombat(message); }
  function enqueue(command) {
    const key = crypto.randomUUID();
    pending.set(key, { ...command, key, sent: -Infinity });
    return key;
  }
  function bind() {
    world.combatReplica = !hosting;
    world.sharedCoral = !hosting;
    world.shareSoulReward = hosting ? shareSoul : null;
    if (temple) temple.shareSoulReward = reward => {
      if (!templeSouls.has(reward.id) || reward.type !== 'lesser') return false;
      if (hosting) return shareSoul(reward);
      queueSoul(reward);
      enqueue({type:'temple-soul',reward});
      return true;
    };
    world.combatPoisonReward=hosting?(target,effect,reward)=>{
      if(target===room.peerId||!shadows.has(target))return false;
      const key=crypto.randomUUID();
      rewardsToSend.set(key,{type:'reward',target,key,effects:[copy(effect)],rewards:reward?[reward]:[],expires:performance.now()+10000});
      return true;
    }:null;
    world.remoteMobDamage = hosting ? null : (mob, damage, angle, knockback, effects, options) => {
      if (!initialized || !validId(mob.id) || options.poisonTick) return null;
      enqueue({ type:'hit', mob:mob.id, damage, angle, knockback:knockback ?? null, melee:!!options.melee });
      // Predict the hit flash and nonlethal health loss for responsive class effects.
      // Only the authority is allowed to declare a death or grant rewards.
      const temperFactor = mob.kind === 'false-warden' && mob.health < (mob.maxHealth ?? 42) * 0.5 ? 0.8 : 1;
      mob.health = Math.max(1, mob.health - damage * (mob.markedTime > 0 ? 1.1 : 1) * temperFactor);
      mob.hurt = .32;
      return { killed:false, pending:true };
    };
    world.remoteMobStatus = hosting ? null : (mob,keys) => {
      if (!initialized || !validId(mob.id)) return;
      const fields = Object.fromEntries(statusFields.filter(k => keys?.includes(k) && mob[k] !== undefined).map(k => [k,mob[k]]));
      if(Object.keys(fields).length) enqueue({type:'status',mob:mob.id,fields:copy(fields)});
    };
    world.remoteMobAction = hosting ? null : (action, value) => {
      if (initialized) enqueue({type:'action',action,value});
    };
    if (!hosting) world.mobs.length = 0;
  }
  bind();

  function prepare(peers, dt) {
    if (!hosting) return;
    roomPeers.clear();
    for (const peer of peers) roomPeers.set(peer.id, peer);
    const players = [];
    if (game.world === world) {
      game.player.netPeerId = room.peerId;
      players.push(game.player);
    }
    for (const peer of peers) {
      if ((peer.zone ?? OVERWORLD_ZONE) !== OVERWORLD_ZONE) continue;
      let shadow = shadows.get(peer.id);
      if (!shadow || shadow.seenAt !== peer.seenAt) {
        shadow = { ...peer,x:peer.targetX??peer.x,y:peer.targetY??peer.y, netPeerId:peer.id, remoteCombat:true, oxygen:peer.oxygen ?? 32, health:peer.health ?? 100,
          hurt:peer.hurt ?? 0, damageEvents:[], inkSplats:[] };
        shadow.recordRemoteDamage = (damage,fractional) => shadow.damageEvents.push([damage,!!fractional]);
        shadows.set(peer.id, shadow);
      } else {
        // The interpolation is for rendering; authoritative collision uses the latest pose.
        shadow.hurt = Math.max(0, (shadow.hurt || 0)-dt);
      }
      shadow.before = {x:shadow.x,y:shadow.y,dx:shadow.dx,dy:shadow.dy,health:shadow.health,
        oxygen:shadow.oxygen,hook:shadow.hook,climb:shadow.climb};
      for (const k of playerTimers) shadow.before[k] = shadow[k] || 0;
      shadow.damageEvents.length = 0;
      shadow.inkSplats = [];
      players.push(shadow);
    }
    for (const id of shadows.keys()) if (!roomPeers.has(id)) shadows.delete(id);
    for (const id of rosterAcks) if (!roomPeers.has(id)) rosterAcks.delete(id);
    world.combatTargets = players;
  }

  function flushPlayers(now) {
    if (!hosting) return;
    for (const p of world.combatTargets ?? []) {
      if (!p.remoteCombat || !p.before) continue;
      const b=p.before, fields={};
      for (const k of playerTimers) if ((p[k]||0)>b[k]) fields[k]=p[k];
      if (Math.abs(p.x-b.x)>.01 || Math.abs(p.y-b.y)>.01) {fields.x=p.x;fields.y=p.y;}
      if (p.dx!==b.dx || p.dy!==b.dy) {fields.dx=p.dx;fields.dy=p.dy;}
      if (p.hook===null && b.hook) fields.clearHook=true;
      if (p.climb===null && b.climb) fields.clearClimb=true;
      if (p.inkSplats.length) fields.inkSplats=p.inkSplats;
      if (p.health===0 && b.health>0 && !p.damageEvents.length) fields.fatal=true;
      const air=Math.max(0,b.oxygen-p.oxygen);
      if (!p.damageEvents.length && !air && !Object.keys(fields).length) continue;
      const queued=playerQueue.get(p.netPeerId)??{damage:[],air:0,fields:{}};
      queued.damage.push(...p.damageEvents);queued.air+=air;
      Object.assign(queued.fields,fields);
      playerQueue.set(p.netPeerId,queued);
    }
    if(now-lastPlayerSend>=125){
      lastPlayerSend=now;
      for(const [target,event] of playerQueue)send({type:'player',target,seq:++sequence,...event});
      playerQueue.clear();
      for (const [key,event] of rewardsToSend) {
        if (now > event.expires) rewardsToSend.delete(key);
        else { const {expires,...payload}=event; send(payload); }
      }
    }
  }

  // A roster is reusable only after every current guest has confirmed the
  // exact list. Old clients and lost acknowledgements keep getting full IDs.
  function rosterPacket(mobs, peers, seq, compact, full) {
    if (full || !compact || roster.length !== mobs.length || mobs.some((m,i) => m.id !== roster[i])) {
      roster = mobs.map(m => m.id);
      rosterSeq = seq;
      rosterAcks.clear();
    }
    if (!compact) return {ids:roster, full};
    const confirmed = peers.every(peer => rosterAcks.has(peer.id));
    return confirmed ? {rosterSeq, full} : {rosterSeq, ids:roster, full};
  }

  function sendState(now, peers = []) {
    if (!snapshotRequested && (now-lastState<200 || (!roomPeers.size && !peers.length))) return;
    lastState=now;
    // A join request can precede its first pose. Use the original format
    // for joins and mixed rooms until every peer supports compact packets.
    const compact = !snapshotRequested && peers.length > 0 && peers.every(peer => peer.combatRows);
    const full = snapshotRequested || lastFull === -Infinity || (!compact && now-lastFull>=15000);
    snapshotRequested=false;
    if (full) lastFull=now;
    const mobs=world.mobs.filter(m=>mobSpec(m));
    const manifest=full || now-lastManifest>=1000 || roster.length!==mobs.length;
    if (manifest) lastManifest=now;
    const seq=++sequence;
    for(const m of mobs) idFor(m);
    const players=(world.combatTargets??[]).filter(p=>!p.downed);
    const nearby=m=>players.some(p=>Math.abs(m.x-p.x)<1500 && Math.abs(m.y-p.y)<1000);
    // Send self-contained records on change and refresh nearby replicas at
    // each manifest, even if a previous broadcast was lost. Snapshot the
    // entire chunk at once so the transport never sees live mutable mobs.
    let chunk=[], size=0;
    const flush = () => {
      send(statePacket(seq, JSON.parse('[' + chunk.join(',') + ']'), compact));
      chunk=[];size=0;
    };
    for(const m of mobs) {
      const distant = !nearby(m) && !(m.hurt>.05 || m.deathTime>0);
      if (distant) {
        sentMobs.delete(m);
        if (!full) {
          // Spread the periodic ocean refresh over 15 one-second manifests.
          // Keep each creature's slot stable across spawns, deaths and reordering.
          if (!compact || !manifest) continue;
          if (!refreshGroups.has(m)) refreshGroups.set(m, nextGroup++ % DISTANT_REFRESH_GROUPS);
          if (refreshGroups.get(m) !== refreshGroup) continue;
        }
      }
      const json = JSON.stringify(m);
      if (!manifest && sentMobs.get(m) === json) continue;
      if (!distant) sentMobs.set(m, json);
      if (chunk.length && (size+json.length>45000 || chunk.length>=400)) flush();
      chunk.push(json);size+=json.length+1;
    }
    if (compact && manifest && !full) refreshGroup = (refreshGroup+1) % DISTANT_REFRESH_GROUPS;
    if(chunk.length) flush();
    const chest=world.items.find(i=>i.id===KRAKEN_CHEST_ID);
    // Projectiles, pirate ship and boss progression are room state too.
    const pirates=world.pirates;
    send({type:'meta',seq, ...(manifest ? rosterPacket(mobs, peers, seq, compact, full) : {}),
      coral:{ marks:[...coralMarksFor(world)], open:world.harvested.has(CORAL_OPEN_ID) },
      pyramids:PYRAMID_ALTARS.map(altar => world.harvested.has(altar.id)),
      gatekeeper:!!world.gatekeeperDefeated, kraken:!!world.krakenDefeated,
      king:world.harvested.has('hollow-king'),
      bell:world.harvested.has('leviathan-bell'), chest:chest?copy(chest):null,
      cult:!!world.jungleCultAggro, grab:world.gatekeeperGrab?copy(world.gatekeeperGrab):null,
      projectiles:copy(world.projectiles??[]),
      pirates:pirates?copy({ship:pirates.ship,cannonballs:pirates.cannonballs,blasts:pirates.blasts,cooldown:pirates.cooldown}):null});
  }

  function status(mob, fields) {
    if(!fields || typeof fields!=='object') return;
    for(const k of statusFields) {
      const v=fields[k];
      if(k==='skillVenom') {
        if(v && validNumber(v.remaining,0,30)&&validNumber(v.damage,0,100)) mob.skillVenom={remaining:v.remaining,accumulated:0,damage:v.damage};
      } else if (k === 'sunBurn') {
        if (validNumber(v, 0, 6)) mob.sunBurn = Math.max(mob.sunBurn || 0, v);
      } else if(k==='frostRoot') {
        if(typeof v==='boolean') mob[k]=v;
      } else if(validNumber(v,0,60)) {
        mob[k]=Math.max(mob[k]||0,v);
      }
    }
  }
  function announceCoralOpening() {
    if (game.world !== world) return;
    playSound('sfx.world.puzzle.solved');
    game.effects.push({ message: 'The ancient marks align. The coral wall opens!' });
  }

  function command(sender,msg) {
    if(!hosting || !validId(msg.key)) return;
    const key=sender+':'+msg.key;
    if(seen.has(key)){send(seen.get(key));return;}
    const ack={type:'ack',target:sender,key:msg.key};
    if (msg.type === 'temple-soul') {
      const peer = roomPeers.get(sender);
      if (!peer) return;
      if (peer.zone === 'water-temple' && templeSouls.has(msg.reward?.id) && msg.reward.type === 'lesser') shareSoul(msg.reward);
      seen.set(key,ack);send(ack);return;
    }
    // Never apply an overworld action using a pose left behind at a portal.
    if ((roomPeers.get(sender)?.zone ?? OVERWORLD_ZONE) !== OVERWORLD_ZONE) {
      seen.set(key,ack);send(ack);return;
    }
    const peer=shadows.get(sender);
    if(!peer) return;
    if(peer.downed||peer.health<=0){seen.set(key,ack);send(ack);return;}
    const mob=world.mobs.find(m=>m.id===msg.mob);
    if (mob) sentMobs.delete(mob); // Reconcile guest prediction even on a rejected hit.
    if (mob && isPyramidGuardian(mob) && !guardianParticipant(mob, peer)) {
      seen.set(key,ack);send(ack);return;
    }
    if(msg.type==='hit' && mob && validNumber(msg.damage,0,1000) && validNumber(msg.angle,-Math.PI*4,Math.PI*4) &&
      (msg.knockback===null||validNumber(msg.knockback,0,1000)) &&
      Math.hypot(peer.x-mob.x,peer.y-mob.y)<MAX_RANGE) {
      const effects=[];
      damageMob(world,mob,msg.damage,msg.angle,msg.knockback??undefined,effects,{melee:msg.melee===true,attacker:peer});
      ack.effects=effects.map(e=>copy(e));
      // Ordinary loot stays with the last hitter; the death hook shares souls separately.
      for(const effect of effects) {
        const {drop,...visual}=effect;
        game.effects.push(visual);
      }
    } else if(msg.type==='status' && mob && Math.hypot(peer.x-mob.x,peer.y-mob.y)<MAX_RANGE) {
      status(mob,msg.fields);
      if(msg.fields?.sunBurn>0||msg.fields?.poison>0||msg.fields?.skillVenom)mob.combatLastHitter=sender;
      if(msg.fields?.wardenTaunt>0)mob.wardenTauntBy=sender;
    } else if(msg.type==='action') {
      if (msg.action === 'pyramid') {
        const effects = [];
        if (awakenGuardian({world, player:peer, effects}, msg.value)) {
          ack.effects = effects;
          if (game.world === world) game.effects.push(...effects);
        }
      } else if(msg.action==='mimic') {
        const target=world.mobs.find(m=>m.id===msg.value);
        if(target && Math.hypot(peer.x-target.x,peer.y-target.y)<100) wakeMimic(world,target,peer,game.effects);
      } else if(msg.action==='bell') {
        const bell=world.items.find(i=>i.id===msg.value&&i.kind==='leviathan-bell');
        if(bell&&Math.hypot(peer.x-bell.x,peer.y-bell.y)<150) ringBelfry({...game,world,player:peer},bell,e=>game.effects.push(e));
      } else if (msg.action === 'coral-dial' && !world.harvested.has(CORAL_OPEN_ID)) {
        const dial = world.items.find(i => i.kind === 'coral-dial' && i.slot === msg.value);
        // Allow one tile of movement between the interaction and the latest pose.
        if (dial && (roomPeers.get(sender)?.zone ?? OVERWORLD_ZONE) === OVERWORLD_ZONE &&
            Math.hypot(peer.x - dial.x, peer.y + 12 - dial.y) < INTERACTION_RANGE + TILE) {
          if (cycleCoralMark(world, dial.slot)) announceCoralOpening();
          game.dirty = true;
        }
      } else if(msg.action==='spawn' && typeof msg.value==='string') {
        if(msg.value==='pirate-ship') spawnPirateShip({...game,world,player:peer},Math.random,14);
        else {
          const result=spawnEnemyNear(world,peer,msg.value);
          if(result.mob) result.mob.id='room-spawn-'+crypto.randomUUID();
        }
      }
    }
    seen.set(key,ack);
    if(seen.size>4096) seen.delete(seen.keys().next().value);
    send(ack);
  }

  function receive(sender,msg) {
    if(!msg || typeof msg!=='object' || sender===room.peerId) return;
    if(hosting) {
      if(msg.type==='request') snapshotRequested=true;
      else if(msg.type==='roster-ack' && msg.rosterSeq===rosterSeq && roomPeers.has(sender)) rosterAcks.add(sender);
      else if(msg.type==='reward-received') {
        if(rewardsToSend.get(msg.key)?.target===sender) rewardsToSend.delete(msg.key);
      }
      else if(['hit','status','action','temple-soul'].includes(msg.type)) command(sender,msg);
      return;
    }
    if(!['state','meta','ack','player','reward'].includes(msg.type)) return;
    // Only the room creator sends authoritative state. Pin its identity on the first state packet.
    if(!authority && (msg.type==='state'||msg.type==='meta')) authority=sender;
    if(sender!==authority) return;
    if(msg.type==='ack'||msg.type==='reward') {
      if(msg.target!==room.peerId) return;
      const acknowledged = msg.type === 'ack' ? pending.get(msg.key) : null;
      if(msg.type==='ack'&&!pending.delete(msg.key))return;
      if (acknowledged?.type === 'hit') {
        const defeat = (msg.effects ?? []).find(effect => effect.message?.startsWith('Defeated '));
        if (defeat) receiveCreatureDefeat(world, acknowledged.mob, defeat);
      }
      if(msg.type==='reward'){
        send({type:'reward-received',key:msg.key});
        if(receivedRewards.has(msg.key))return;
        receivedRewards.add(msg.key);
      }
      for(const effect of msg.effects??[]) {
        if (effect.fallen && game.world === world && Number.isFinite(effect.fallen.x) && Number.isFinite(effect.fallen.y)) {
          raiseShade(game.player, world.zone, effect.fallen);
        }
        if(effect.drop){
          const {id,count}=effect.drop;
          const added=game.inventory.add(id,foodYield(game.player,id,count));
          game.dirty=true;
          effect.inventoryChanged=added;effect.collected=true;
          if (added) playSound(itemCue('pickup', id));
          effect.message += added ? ' Loot received.'
            : deferGuardianLoot(game, effect.drop) ? ' Relic reserved until there is space.' : ' Inventory full!';
        }
        game.effects.push(effect);
      }
      for(const reward of msg.rewards??[]) queueSoul(reward);
      return;
    }
    if(msg.type==='player') {
      if(msg.target!==room.peerId || game.world!==world || game.player.downed || !Number.isSafeInteger(msg.seq) || playerEvents.has(msg.seq)) return;
      playerEvents.set(msg.seq,true);
      if(playerEvents.size>1024) playerEvents.delete(playerEvents.keys().next().value);
      const p=game.player;
      if(!p.godMode&&!p.flightOrigin) {
        const { health, hurt } = p;
        const guarded = guardReady(p);
        for(const [damage,fractional] of Array.isArray(msg.damage)?msg.damage.slice(0,40):[]) if(validNumber(damage,0,1000)) takeDamage(p,damage,fractional===true);
        if(validNumber(msg.air,0,100)) p.oxygen=Math.max(0,p.oxygen-msg.air);
        const f=msg.fields??{};
        for(const k of playerTimers) if(validNumber(f[k],0,60)) p[k]=Math.max(p[k]||0,f[k]);
        if(validNumber(f.x,0,COLS*TILE)&&validNumber(f.y,0,ROWS*TILE)) {p.x=f.x;p.y=f.y;}
        if(!(guarded && p.guardFlash > 0) && validNumber(f.dx,-1000,1000)&&validNumber(f.dy,-1000,1000)){p.dx=f.dx;p.dy=f.dy;}
        if(f.clearHook)p.hook=null;
        if(f.clearClimb)p.climb=null;
        if (Array.isArray(f.inkSplats)) {
          const splats = p.inkSplats ??= [];
          splats.push(...f.inkSplats.slice(-MAX_INK_SPLATS));
          if (splats.length > MAX_INK_SPLATS) splats.splice(0, splats.length - MAX_INK_SPLATS);
        }
        if(f.fatal)p.health=0;
        // Host damage arrives between simulation ticks, after the last local hit check.
        const contact = incomingContact(p, health, hurt);
        if (contact) game.effects.push({ x: contact.x, y: contact.y, count: 0, contact });
        game.dirty=true;
      }
      return;
    }
    if(!Number.isSafeInteger(msg.seq)||msg.seq<0)return;
    if(msg.type==='state') {
      for(const m of stateMobs(msg)) {
        if(!validId(m?.id)||!mobSpec(m)||!validNumber(m.x,0,COLS*TILE)||!validNumber(m.y,-100,ROWS*TILE+100)||
           !validNumber(m.health,0,100000)||msg.seq<=(versions.get(m.id)??-1)||msg.seq<lastManifestSeq&&!manifestIds.has(m.id)) continue;
        versions.set(m.id,msg.seq);
        receiveCreatureHealth(world, m);
        const old=replicas.get(m.id);
        if(old) {
          // Preserve object identity for local projectiles and melee hit sets.
          const x=old.x,y=old.y;
          for(const k of Object.keys(old))if(!(k in m)&&k!=='combatNetX'&&k!=='combatNetY')delete old[k];
          // Parsed object packets support the fast bulk copy. Compact rows
          // decode into dynamic dictionaries, cheaper to copy key by key.
          if (Array.isArray(msg.mobs)) Object.assign(old, m);
          else for (const key of Object.keys(m)) old[key] = m[key];
          if(Math.hypot(x-m.x,y-m.y)<80 && m.health>0 && !m.respawn){old.x=x;old.y=y;old.combatNetX=m.x;old.combatNetY=m.y;}
          else {delete old.combatNetX;delete old.combatNetY;}
        } else {
          replicas.set(m.id, m);
          world.mobs.push(m);
        }
      }
      return;
    }
    if(msg.seq<=lastMeta)return;
    lastMeta=msg.seq;
    // Legacy hosts have no shared puzzle. Keep their local interaction path.
    world.sharedCoral = Array.isArray(msg.coral?.marks);
    if (world.sharedCoral && !world.harvested.has(CORAL_OPEN_ID)) {
      const marks = normalizeCoralMarks(msg.coral.marks);
      if (marks.some((v,i) => v !== world.coralMarks?.[i])) {
        world.coralMarks = marks;
        game.dirty = true;
      }
      if (msg.coral.open === true) {
        world.harvested.add(CORAL_OPEN_ID);
        game.dirty = true;
        if (initialized) announceCoralOpening();
      }
    }
    if (Array.isArray(msg.ids)) {
      // A reappearing ID may have a delayed state from before its removal.
      // Keep newer states that arrived ahead of this manifest.
      if (lastManifestSeq >= 0) for (const id of msg.ids) {
        if (!manifestIds.has(id) && validId(id) && (versions.get(id) ?? -1) < lastManifestSeq) versions.set(id, lastManifestSeq);
      }
      manifestIds = new Set(msg.ids);
      rosterSeq = Number.isSafeInteger(msg.rosterSeq) ? msg.rosterSeq : 0;
      if (rosterSeq > 0) send({type:'roster-ack', rosterSeq});
    }
    if (Array.isArray(msg.ids) || (rosterSeq > 0 && msg.rosterSeq === rosterSeq)) {
      lastManifestSeq=msg.seq;
      const ids=manifestIds;
      pruneCreatureHealth(world, ids);
      for (let i=world.mobs.length-1; i>=0; i--) {
        const id = world.mobs[i].id;
        if (ids.has(id) || (versions.get(id) ?? -1) > msg.seq) continue;
        replicas.delete(id);
        world.mobs.splice(i, 1);
      }
      if(msg.full) initialized=true;
    } else if (initialized && Number.isSafeInteger(msg.rosterSeq) && msg.rosterSeq > 0) {
      // A guest that lost its local roster must not prune using a different list.
      send({type:'request'});
    }
    if(msg.gatekeeper&&!world.gatekeeperDefeated||msg.kraken&&!world.krakenDefeated)game.dirty=true;
    world.gatekeeperDefeated=!!msg.gatekeeper;
    world.krakenDefeated=!!msg.kraken;
    if (msg.king && !world.harvested.has('hollow-king')) {
      world.harvested.add('hollow-king');
      game.dirty = true;
    }
    if(msg.bell)world.harvested.add('leviathan-bell');
    // The spent altar persists even when a joining guest never saw the fight.
    // Retire the old replica before the next one-second roster refresh.
    if (Array.isArray(msg.pyramids)) PYRAMID_ALTARS.forEach(({id}, i) => {
      if (msg.pyramids[i] !== true || world.harvested.has(id)) return;
      world.harvested.add(id);
      versions.set(id, msg.seq);
      replicas.delete(id);
      const index = world.mobs.findIndex(mob => mob.id === id);
      if (index !== -1) world.mobs.splice(index, 1);
      game.dirty = true;
    });
    world.jungleCultAggro=!!msg.cult;
    world.gatekeeperGrab=msg.grab??null;
    if(msg.chest?.id===KRAKEN_CHEST_ID&&!world.items.some(i=>i.id===KRAKEN_CHEST_ID))world.items.push(msg.chest);
    world.projectiles=Array.isArray(msg.projectiles)?msg.projectiles:[];
    world.pirates=msg.pirates??undefined;
  }

  function tick(now,dt,peers) {
    if(hosting) {
      flushPlayers(now);
      sendState(now,peers);
    } else {
      if(!initialized && now-lastRequest>=1000){lastRequest=now;send({type:'request'});}
      for(const msg of pending.values()) if(now-msg.sent>=500){msg.sent=now;const {sent,...payload}=msg;send(payload);}
      for(const m of world.mobs) if(Number.isFinite(m.combatNetX)){
        const blend=Math.min(1,dt*15);m.x+=(m.combatNetX-m.x)*blend;m.y+=(m.combatNetY-m.y)*blend;
      }
    }
  }
  return {prepare,tick,receive,authority:()=>authority,action:(action,value)=>world.remoteMobAction?.(action,value),
    close(){world.combatReplica=false;world.sharedCoral=false;world.remoteMobDamage=null;world.remoteMobStatus=null;world.remoteMobAction=null;world.combatPoisonReward=null;world.shareSoulReward=null;if(temple)temple.shareSoulReward=null;world.combatTargets=null;delete game.player.netPeerId;}};
}
