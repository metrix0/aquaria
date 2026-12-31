import { CITY_GATES } from './gameplay/city-gates.js';
import { CITY_EXITS, MARBLE_CITY_ZONE } from './world/marble-city.js';
import { OVERWORLD_ZONE, WATER_TEMPLE_ZONE, createOverworldTempleDoors } from './world/water-temple-interior.js';

const [templeDoor] = createOverworldTempleDoors();
const peerExpiry = 5000; // Match the room's pose timeout in multiplayer/client.js.
const colors = ['#57e6ff', '#ff96ce', '#8cf89c', '#ff995f', '#b9a1ff', '#53f2cb', '#ff7979', '#a6ceff'];
const friendSlots = new WeakMap();

function friendColor(index) {
  const base = colors[index % colors.length];
  const shade = Math.floor(index / colors.length) * 8;
  return shade ? base.replace(/[0-9a-f]{2}/g, hex => (parseInt(hex, 16) - shade).toString(16)) : base;
}

// Room poses have no display names. Keep the same label and color while a
// friend is present, even as earlier arrivals leave or change zones.
function liveFriends(game, now) {
  const peers = new Map();
  for (const peer of game.wayfarerPeersAll ?? game.wayfarerPeers ?? []) {
    if (!peer.id || peer.id === game.localPeerId || now - peer.seenAt > peerExpiry) continue;
    peers.set(peer.id, peer);
  }
  const slots = friendSlots.get(game) ?? [];
  for (let i = 0; i < slots.length; i++) {
    if (!peers.has(slots[i])) slots[i] = null;
  }
  for (const id of peers.keys()) {
    if (slots.includes(id)) continue;
    const vacant = slots.indexOf(null);
    slots[vacant < 0 ? slots.length : vacant] = id;
  }
  friendSlots.set(game, slots);
  return slots.map(id => peers.get(id));
}

/** World pixel positions for the entire room. Temple coordinates are local to its interior. */
export function mapParty(game, now = performance.now()) {
  const party = [];
  function add(actor, slot) {
    const self = slot === 0;
    const zone = (self ? game.zone : actor.zone) ?? OVERWORLD_ZONE;
    let x = self ? actor.x : actor.targetX ?? actor.x;
    let y = self ? actor.y : actor.targetY ?? actor.y;
    let street;
    if (zone === MARBLE_CITY_ZONE) {
      if (!Number.isFinite(x) || !Number.isFinite(y)) return;
      street = { x, y };
      // The nearest gate is also the one the player can leave through.
      const east = Math.abs(x - CITY_EXITS[1].x) < Math.abs(x - CITY_EXITS[0].x);
      ({ x, y } = CITY_GATES[Number(east)]);
    } else if (zone === WATER_TEMPLE_ZONE) {
      const door = game.worlds?.[OVERWORLD_ZONE]?.templeDoors?.[0] ?? templeDoor;
      ({ x, y } = self ? game.overworldReturn ?? door : door);
    }
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    party.push({
      id: self ? game.localPeerId ?? 'solo' : actor.id,
      self, x, y, zone, ...(street ? { street } : {}),
      name: self ? 'You' : 'Friend ' + slot,
      color: self ? '#ffe58a' : friendColor(slot - 1),
      downed: !!actor.downed || actor.health === 0,
    });
  }
  add(game.player, 0);
  liveFriends(game, now).forEach((peer, index) => {
    if (peer) add(peer, index + 1);
  });
  return party;
}
