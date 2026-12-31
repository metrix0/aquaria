import { CITY_COLS, CITY_ROWS, MARBLE_CITY_ZONE } from '../world/marble-city.js';
import { CITY_LIFTS, cableY } from '../world/city-tram.js';
import { ARMOR, FEET_GEAR, MATERIAL, MATERIAL_IDS, normalizeAppearance, normalizeSnorkel, WALK_CYCLE_DISTANCE } from '../content.js';
import { guardReady, spellCharge } from '../gameplay/starter-passives.js';
import { SPELL_ITEMS, SPELLS, MAX_MEND_PULSE } from '../spells.js';
import { CRAWL_HEIGHT, PLAYER_SIZE } from '../gameplay/player.js';
import { isEditableTile, SKY_TOP_ROW } from '../world.js';
import { COLS, ORIGINAL_WEST_EXTENSION, ROWS, TILE, WEST_EXTENSION, WORLD_VERSION, clamp } from '../world/generation.js';
import { DESERT_CLIMBS } from '../world/western-reaches.js';
import { caveClimbs, caveStructures } from '../world/island-cave.js';

const roomCodePattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const poseOffset = (WEST_EXTENSION - ORIGINAL_WEST_EXTENSION) * TILE;
const peerExpiry = 5000;
const maxPeers = 64;
const maxPeerVelocity = 300;
const climbsByColumn = new Map([
  ...[...caveClimbs, ...DESERT_CLIMBS].map(([column, , , kind]) => [column, { tx: column + WEST_EXTENSION, kind }]),
  ...caveStructures.filter(([kind]) => kind === 'shaft' || kind === 'headframe')
    .map(([kind, column, floor]) => [column, { tx: column + WEST_EXTENSION, kind, floor }]),
]);
let clientPromise;

export function roomCode(value) {
  const code = roomCodePattern.test(value) ? value : new URLSearchParams(value.split('#')[1] ?? '').get('room');
  return roomCodePattern.test(code ?? '') ? code.toLowerCase() : null;
}

export function getClient(config) {
  clientPromise ??= new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = new URL('../../vendor/supabase.js', import.meta.url);
    script.onload = () => {
      try {
        resolve(globalThis.supabase.createClient(config.url, config.publishableKey, {
          auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
        }));
      } catch (error) {
        reject(error);
      }
    };
    script.onerror = () => reject(new Error('Could not load multiplayer.'));
    document.head.append(script);
  }).catch((error) => {
    clientPromise = undefined;
    throw error;
  });
  return clientPromise;
}

async function rpc(client, name, params) {
  const { data, error } = await client.rpc(name, params).abortSignal(AbortSignal.timeout(7500));
  if (error) throw error;
  return data;
}

function validPeer(payload) {
  const city = payload?.zone === MARBLE_CITY_ZONE;
  return payload && roomCodePattern.test(payload.id) &&
    Number.isFinite(payload.x) && payload.x >= -poseOffset && payload.x <= (city ? CITY_COLS : COLS) * TILE - poseOffset &&
    Number.isFinite(payload.y) && payload.y >= (city ? 0 : SKY_TOP_ROW * TILE) && payload.y <= (city ? CITY_ROWS : ROWS) * TILE &&
    (payload.facing === 1 || payload.facing === -1) &&
    Number.isFinite(payload.dx) && Math.abs(payload.dx) <= maxPeerVelocity &&
    Number.isFinite(payload.dy) && Math.abs(payload.dy) <= maxPeerVelocity;
}

export async function connectRoom(config, invite, handlers, initialWorld) {
  const client = config.client ?? await getClient(config);
  const secret = crypto.randomUUID();
  const snapshot = invite
    ? await rpc(client, 'aquaria_room_snapshot', { invite, after_revision: 0 })
    : await rpc(client, 'aquaria_host_world', {initial_world:initialWorld,secret});
  if (!snapshot) throw new Error('Room not found. Check the invite link.');
  if (snapshot.worldVersion !== WORLD_VERSION) throw new Error('This room uses a different world version.');

  // The snapshot timestamps the room age. Fetching the opening save can take
  // another round trip, which must count toward the guest's world clock.
  const joinedAt = performance.now();
  const roomAge = Number(snapshot.age) || 0;
  const opening = invite ? await rpc(client, 'aquaria_opening_world', {invite}) : null;
  const start = (invite ? opening : initialWorld)?.worldTime;
  const worldStart = Number.isFinite(start) && start >= 0 ? start : 0;
  const id = snapshot.id;
  const peerId = crypto.randomUUID();
  const channel = client.channel('aquaria:' + snapshot.topic, { config: { broadcast: { ack: false, self: false } } });
  const peers = new Map();
  const versions = new Map();
  let cursor = 0;
  let connected = false;
  let closed = false;
  let syncing = false;
  let syncFailed = false;
  let nextSync = 0;
  let lastBroadcast = 0;
  let lastPose = '';

  const tileKey = (x, y) => x + ',' + y;

  function patch(tile) {
    if (!tile || closed || !Object.hasOwn(MATERIAL, tile.material)) return;
    const tx = tile.x + WEST_EXTENSION;
    if (!isEditableTile(tx, tile.y)) return;
    const key = tileKey(tx, tile.y);
    if (tile.revision <= (versions.get(key) ?? 0)) return;
    versions.set(key, tile.revision);
    handlers.tile(tx, tile.y, MATERIAL[tile.material]);
  }

  async function sync() {
    if (syncing || closed || performance.now() < nextSync) return;
    syncing = true;
    nextSync = performance.now() + 650;
    try {
      const next = await rpc(client, 'aquaria_room_snapshot', { invite: id, after_revision: cursor });
      if (closed) return;
      if (!next) { handlers.ended(); return; }
      for (const tile of next.tiles) patch(tile);
      cursor = next.revision;
      if (syncFailed) handlers.status(connected ? 'Invite a friend with this link.' : 'Live player positions are reconnecting.');
      syncFailed = false;
    } catch {
      if (!closed) {
        syncFailed = true;
        handlers.status('Could not sync terrain. Retrying…');
      }
    } finally {
      syncing = false;
    }
  }

  function forgetPeer(id) {
    if (peers.delete(id)) handlers.count(peers.size + 1);
  }

  function broadcast(event, payload) {
    if (connected && !closed) void channel.send({ type: 'broadcast', event, payload }).catch(() => {});
  }

  channel.on('broadcast', { event: 'pose' }, ({ payload }) => {
    if (closed || !validPeer(payload) || payload.id === peerId) return;
    const x = payload.x + poseOffset;
    const zone = payload.zone === MARBLE_CITY_ZONE || payload.zone === 'water-temple' ? payload.zone : 'overworld';
    const previous = peers.get(payload.id);
    if (!previous && peers.size >= maxPeers) return;
    // Positions in different scenes have no common origin to interpolate through.
    const old = previous?.zone === zone ? previous : null;
    const height = payload.crawling === true ? CRAWL_HEIGHT : PLAYER_SIZE.height;
    // The two cable runs do not overlap. Allow for whole-pixel pose rounding
    // on sloped spans, and never treat a jumping pedestrian as a rider.
    const route = zone === MARBLE_CITY_ZONE && payload.onCityLift === true && !payload.grounded &&
      CITY_LIFTS.find(line => (x-line.lower.x)*(x-line.upper.x) <= 0 &&
        Math.abs(payload.y + height - cableY(line, x)) <= 2);
    peers.set(payload.id, {
      ...PLAYER_SIZE, height, walkPhase: old?.walkPhase ?? 0,
      grounded: typeof payload.grounded === 'boolean' ? payload.grounded : payload.dy === 0,
      climb: climbsByColumn.get(payload.climbColumn) ?? null,
      id: payload.id, dx: payload.dx, dy: payload.dy, facing: payload.facing,
      member: roomCodePattern.test(payload.member ?? '') ? payload.member : null,
      combatRows: payload.combatRows === 1,
      x: route && old?.cityLift?.route !== route ? x : old?.x ?? x,
      y: old ? old.y + old.height - height : payload.y,
      cityLift: route ? {route} : null,
      targetX: x, targetY: payload.y, seenAt: performance.now(),
      snorkel: normalizeSnorkel(payload.snorkel ??
        (payload.helmet === true ? (payload.reinforcedHelmet === true ? 'reinforced-helmet' : 'swimming-helmet') : null)),
      armor: Object.hasOwn(ARMOR, payload.armor) ? payload.armor : null,
      addons: { head: payload.parrotPet === true ? 'parrot-pet' : null },
      mirage: payload.mirage && Number.isFinite(payload.mirage.life) && Number.isFinite(payload.mirage.x) &&
        Number.isFinite(payload.mirage.y) && Math.hypot(payload.mirage.x - payload.x, payload.mirage.y - payload.y) < 650
        ? { x: payload.mirage.x + poseOffset, y: payload.mirage.y, life: clamp(payload.mirage.life, 0, 3), facing: payload.facing } : null,
      parrotFlutterTime: payload.parrotPet === true && Number.isFinite(payload.parrotFlutterTime) ? clamp(payload.parrotFlutterTime,0,.34) : 0,
      feet: Object.hasOwn(FEET_GEAR, payload.feet) ? payload.feet : null,
      appearance: normalizeAppearance(payload.appearance),
      heldTome: SPELL_ITEMS[payload.heldTome]?.form === 'tome' ? payload.heldTome : null,
      oxygen: Number.isFinite(payload.oxygen) ? clamp(payload.oxygen,0,200) : 32,
      hurt: Number.isFinite(payload.hurt) ? clamp(payload.hurt,0,5) : 0,
      godMode: payload.godMode === true, flightOrigin: payload.flying === true,
      onRaft:payload.onRaft===true, raftId:typeof payload.raftId==='string'?payload.raftId:null,
      health: Number.isFinite(payload.health) ? clamp(payload.health,0,100) : undefined,
      zone,
      dancing: zone === MARBLE_CITY_ZONE && Number.isFinite(payload.dancing) ? clamp(payload.dancing, 0, 4.5) : 0,
      festivalAge: zone === MARBLE_CITY_ZONE && Number.isFinite(payload.festivalAge)
        ? clamp(payload.festivalAge, 0, 12) : null,
      mendPulses: Array.isArray(payload.mendPulses) ? payload.mendPulses.slice(0,8).filter(p=>p && roomCodePattern.test(p.id??'') && roomCodePattern.test(p.target??'') && Number.isFinite(p.amount) && p.amount>0 && Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.remaining) && Math.hypot(p.x+poseOffset-x,p.y-(payload.y+height/2))<=160).map(p=>({id:p.id,target:p.target,amount:clamp(p.amount,0,MAX_MEND_PULSE),x:p.x+poseOffset,y:p.y,remaining:clamp(p.remaining,0,1.5)})) : [],
      guardReady: payload.guardReady === true,
      momentum: Number.isFinite(payload.momentum) ? clamp(payload.momentum, 0, 1) : 0,
      chargingSpell: Object.hasOwn(SPELLS, payload.chargingSpell) ? payload.chargingSpell : null,
      charge: Number.isFinite(payload.charge) ? clamp(payload.charge, 0, 1) : 0,
      damageSequence: Number.isSafeInteger(payload.damageSequence) && payload.damageSequence >= 0 ? payload.damageSequence : 0,
      aegisTime: Number.isFinite(payload.aegisTime) ? clamp(payload.aegisTime, 0, 8) : 0,
      aegisFacing: payload.aegisFacing === -1 ? -1 : 1,
      catching: payload.catching === true,
      spinachTime: Number.isFinite(payload.spinachTime) ? clamp(payload.spinachTime,0,14) : 0,
      beastDrinkTime: Number.isFinite(payload.beastDrinkTime) ? clamp(payload.beastDrinkTime,0,.7) : 0,
      beastTime: Number.isFinite(payload.beastTime) ? clamp(payload.beastTime,0,12) : 0,
      feastPulse: payload.feastPulse && ['spinach','garlic','carrot'].includes(payload.feastPulse.food) &&
        roomCodePattern.test(payload.feastPulse.id ?? '') && Number.isFinite(payload.feastPulse.x) && Number.isFinite(payload.feastPulse.y)
        ? {id:payload.feastPulse.id,food:payload.feastPulse.food,x:payload.feastPulse.x+poseOffset,y:payload.feastPulse.y,remaining:clamp(Number(payload.feastPulse.remaining)||0,0,1.5)} : null,
      downed: roomCodePattern.test(payload.downed?.id ?? '') && Number.isFinite(payload.downed?.remaining)
        ? { id: payload.downed.id, gameOver: payload.downed.gameOver === true, remaining: clamp(payload.downed.remaining, 0, 20),
            progress: Number.isFinite(payload.downed.progress) ? clamp(payload.downed.progress, 0, 3) : 0,
            carrier: roomCodePattern.test(payload.downed.carrier ?? '') ? payload.downed.carrier : null,
            refused: roomCodePattern.test(payload.downed.refused ?? '') ? payload.downed.refused : null,
            reviver: roomCodePattern.test(payload.downed.reviver ?? '') ? payload.downed.reviver : null } : null,
      reviveTarget: roomCodePattern.test(payload.reviveTarget ?? '') ? payload.reviveTarget : null,
      carryTarget: roomCodePattern.test(payload.carryTarget ?? '') ? payload.carryTarget : null,
    });
    if (!previous) handlers.count(peers.size + 1);
  });
  channel.on('broadcast', { event: 'leave' }, ({ payload }) => forgetPeer(payload?.id));
  channel.on('broadcast', { event: 'raft' }, ({ payload }) => {
    if (closed || !roomCodePattern.test(payload?.id ?? '') || payload.id === peerId) return;
    handlers.raft?.(payload.id, payload);
  });
  channel.on('broadcast', { event: 'combat' }, ({ payload }) => {
    if (closed || !roomCodePattern.test(payload?.id ?? '') || payload.id === peerId) return;
    handlers.combat?.(payload.id, payload.message);
  });
  channel.on('broadcast', { event: 'rune' }, ({ payload }) => {
    if (!closed && roomCodePattern.test(payload?.id) && payload.id !== peerId) handlers.rune?.(payload.id,payload.message);
  });
  channel.on('broadcast', { event: 'toss' }, ({ payload }) => {
    if (!closed && roomCodePattern.test(payload?.id) && payload.id !== peerId) handlers.toss?.(payload.id,payload.message);
  });
  channel.on('broadcast', { event: 'terrain' }, () => { void sync(); });
  channel.subscribe((status) => {
    if (closed) return;
    connected = status === 'SUBSCRIBED';
    if (connected) {
      handlers.status('Invite a friend with this link.');
      void sync();
    } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
      handlers.status('Live player positions are reconnecting.');
    }
  });

  for (const tile of snapshot.tiles) patch(tile);
  cursor = snapshot.revision;
  const interval = setInterval(sync, 3000);

  return {
    id, peerId, opening, worldStart,
    async endHosting() { await rpc(client, 'aquaria_close_world', {invite:id,secret}); },
    worldAge: (now) => roomAge + Math.max(0, now - joinedAt) / 1000,
    // Raft positions and builds go to everyone in the room; see multiplayer/raft-sync.js.
    sendRune(message) { broadcast('rune',{id:peerId,message}); },
    sendToss(message) { broadcast('toss',{id:peerId,message}); },
    sendCombat(message) { broadcast('combat', {id:peerId,message}); },
    sendRafts(message) { broadcast('raft', { id: peerId, ...message }); },
    livePeerIds: () => new Set(peers.keys()),
    async edit(action) {
      const key = tileKey(action.tx, action.ty);
      const operation = crypto.randomUUID();
      const params = {
        invite: id, tile_x: action.tx - WEST_EXTENSION, tile_y: action.ty, next_material: MATERIAL_IDS[action.after],
        expected_revision: versions.get(key) ?? 0, operation,
      };

      // Retry the same operation ID if a response was lost after Postgres committed it.
      let response;
      try {
        response = await rpc(client, 'aquaria_edit_room_tile', params);
      } catch (error) {
        if (closed || error.code === '22023' || error.code === 'P0002') throw error;
        response = await rpc(client, 'aquaria_edit_room_tile', params);
      }
      if (closed) return false;
      patch(response.tile);
      if (response.accepted) broadcast('terrain', {});
      return response;
    },
    tick(now, dt, player, snorkel, reviveTarget = null, held = null, zone = 'overworld', member = null) {
      if (connected && now - lastBroadcast >= 125) {
        const pose = {
          id: peerId, combatRows: 1, member,
          ...(zone === MARBLE_CITY_ZONE && player.cityLift ? {onCityLift:true} : {}),
          ...(zone === MARBLE_CITY_ZONE && player.dancing > 0 ? {dancing:player.dancing} : {}),
          ...(zone === MARBLE_CITY_ZONE && player.festivalAge != null ? {festivalAge:player.festivalAge} : {}),
          x: Math.round(player.x - poseOffset), y: Math.round(player.y),
          // Keep poses compatible with clients that cap animation velocity at 300.
          dx: clamp(Math.round(player.dx), -maxPeerVelocity, maxPeerVelocity),
          dy: clamp(Math.round(player.dy), -maxPeerVelocity, maxPeerVelocity),
          facing: player.facing, grounded: player.grounded, snorkel, appearance: player.appearance,
          armor: player.armor,
          parrotPet: player.addons?.head === 'parrot-pet',
          mirage: player.mirage ? { ...player.mirage, x: player.mirage.x - poseOffset } : null,
          parrotFlutterTime: player.parrotFlutterTime || 0,
          heldTome: SPELL_ITEMS[held]?.form === 'tome' ? held : null,
          health: Math.round(player.health), zone, oxygen: Math.round(player.oxygen*10)/10,
          hurt:Math.ceil((player.hurt||0)*4)/4, godMode:!!player.godMode, flying:!!player.flightOrigin,
          onRaft:!!player.onRaft, raftId:player.raftId??null,
          mendPulses: (player.mendPulses??[]).map(p=>({...p,x:p.x-poseOffset})),
          guardReady: guardReady(player) || undefined,
          momentum: Math.round((player.momentum || 0) * 100) / 100 || undefined,
          chargingSpell: player.spellDraw?.spell,
          charge: player.spellDraw ? Math.floor(spellCharge(player) * 100) / 100 : undefined,
          damageSequence: player.damageSequence ?? 0,
          aegisTime: Math.ceil((player.aegisTime || 0) * 4) / 4,
          aegisFacing: player.aegisFacing ?? 1,
          catching: Boolean(player.catching),
          spinachTime: Math.ceil((player.spinachTime||0)*4)/4,
          beastDrinkTime: Math.min(.7, Math.ceil((player.beastDrinkTime||0)*10)/10),
          beastTime: Math.ceil((player.beastTime||0)*4)/4,
          feastPulse: player.feastPulse ? {...player.feastPulse,x:player.feastPulse.x-poseOffset} : null,
          downed: player.downed ?? null,
          reviveTarget: player.downed ? null : reviveTarget,
          carryTarget: player.downed || reviveTarget ? null : player.carryTarget ?? null,
          feet: player.feet,
          crawling: player.height === CRAWL_HEIGHT,
          climbColumn: player.climb ? player.climb.tx - WEST_EXTENSION : null,
        };
        const fingerprint = JSON.stringify(pose);
        if (fingerprint !== lastPose || now - lastBroadcast >= 1000 || pose.reviveTarget || pose.carryTarget) {
          lastBroadcast = now;
          lastPose = fingerprint;
          broadcast('pose', pose);
        }
      }
      for (const [remoteId, peer] of peers) {
        if (now - peer.seenAt > peerExpiry) {
          forgetPeer(remoteId);
          continue;
        }
        if(peer.mendPulses?.length) peer.mendPulses=peer.mendPulses.filter(p=>(p.remaining-=dt)>0);
        if(peer.feastPulse) { peer.feastPulse.remaining -= dt; if(peer.feastPulse.remaining <= 0) peer.feastPulse = null; }
        if (peer.mirage && (peer.mirage.life -= dt) <= 0) peer.mirage = null;
        peer.parrotFlutterTime = Math.max(0,(peer.parrotFlutterTime||0)-dt);
        peer.spinachTime = Math.max(0,(peer.spinachTime||0)-dt);
        peer.beastDrinkTime = Math.max(0,(peer.beastDrinkTime||0)-dt);
        peer.beastTime = Math.max(0,(peer.beastTime||0)-dt);
        peer.aegisTime = Math.max(0, (peer.aegisTime || 0) - dt);
        const blend = Math.min(1, dt * 14);
        const horizontal = (peer.targetX - peer.x) * blend;
        peer.x += horizontal;
        if (peer.grounded) peer.walkPhase = (peer.walkPhase + Math.abs(horizontal) / WALK_CYCLE_DISTANCE) % 1;
        // Interpolating both axes would cut across curved cable sections.
        if (peer.cityLift) peer.y = cableY(peer.cityLift.route, peer.x) - peer.height;
        else peer.y += (peer.targetY - peer.y) * blend;
      }
      return peers.values();
    },
    close() {
      broadcast('leave', { id: peerId });
      closed = true;
      clearInterval(interval);
      void client.removeChannel(channel).catch(() => {});
    },
  };
}
