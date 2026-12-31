import { TILE } from '../world/generation.js';
import { collides } from './player.js';
import { nearestDowned, REVIVE_HEARTBEAT_MS, withinReviveRange } from './revival.js';

// A carry request names this particular knockdown, not the character, so
// packets from a previous rescue can never move a freshly downed player.
export function toggleCarry(game) {
  const p = game.player;
  if (p.downed?.carrier) {
    p.downed.refused = p.downed.carrier;
    p.downed.carrier = null;
    return;
  }
  if (p.carryTarget) {
    p.carryTarget = null;
    return;
  }
  const ally = nearestDowned(p,game.wayfarerPeers);
  if (!ally || ally.downed.reviver || ally.downed.carrier || ally.downed.refused === game.localPeerId) return;
  p.carryTarget = ally.downed.id;
}

export function checkCarry(game, peers, now) {
  const p = game.player;
  if (!p.carryTarget) return;
  const ally = peers.find(a => a.downed?.id === p.carryTarget);
  if (!ally || p.downed || p.flightOrigin || p.health <= 0 || ally.downed.gameOver ||
      ally.downed.refused === game.localPeerId || ally.downed.reviver ||
      (ally.downed.carrier && ally.downed.carrier !== game.localPeerId) ||
      now-ally.seenAt > 1400 || Math.abs(ally.x-p.x) > 8*TILE || Math.abs(ally.y-p.y) > 8*TILE) {
    p.carryTarget = null;
  }
}

// The downed client chooses one live carrier and owns the physical drop
// point. The body rides on the shoulder visually, but retains a legal
// standing position for release, disconnect, or revival.
export function followCarrier(world,p,peers,now) {
  const down = p.downed;
  const eligible = peer => peer.carryTarget === down.id && peer.id !== down.refused &&
    !peer.downed && !peer.flightOrigin && peer.health > 0 && now-peer.seenAt <= REVIVE_HEARTBEAT_MS;
  if (down.refused && !peers.some(a=>a.id===down.refused && a.carryTarget===down.id)) down.refused = null;
  const current = peers.find(peer => peer.id === down.carrier && eligible(peer));
  const carrier = current ?? peers.find(peer => eligible(peer) && withinReviveRange(peer,p));
  down.carrier = null;
  if (!carrier || down.reviver) return false;
  const x = carrier.targetX ?? carrier.x;
  const y = (carrier.targetY ?? carrier.y) + carrier.height-p.height;
  const distance = Math.hypot(x-p.x,y-p.y);
  function release() {
    // Require a fresh request after a blocked pickup or a teleport. Without
    // this the body could snap back to a still-requesting carrier later.
    down.refused = carrier.id;
    return false;
  }
  if (distance > (current ? 7 : 3) * TILE || collides(world,x,y,p.height)) return release();
  if (!current) {
    for (let d=4; d<distance; d+=4) {
      if (collides(world,p.x+(x-p.x)*d/distance,p.y+(y-p.y)*d/distance,p.height)) return release();
    }
  }
  down.carrier = carrier.id;
  Object.assign(p,{x,y,dx:0,dy:0,grounded:false,facing:carrier.facing});
  return true;
}
