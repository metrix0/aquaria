import { RAFT_TUNING, decodeRaft, isMine, isRaftAuthority, raftAuthority, raftList, selfId } from '../gameplay/raft.js';
import { COLS, ROWS, TILE } from '../world/generation.js';

// Rafts are shared over the room's realtime channel. Whoever holds a raft's wheel (or, with nobody
// steering, its owner) simulates it and broadcasts its position; everyone else glides it toward
// those updates and carries their own player along. Building and wheel changes bump a revision,
// and the highest revision wins.
const SEND_EVERY = 0.125;
const HEARTBEAT = 1;
const EXPIRY = 6;
const MAX_ID = 64;

const validId = (value) => typeof value === 'string' && value.length > 0 && value.length <= MAX_ID;
// The sea stays in the room even while its raft owners are in an interior.
const sea = game => game.worlds?.overworld ?? game.world;

// Rafts built before joining a room belong to this player once it has a peer id.
function claimRafts(game) {
  const me = game.localPeerId;
  if (!me) return;
  for (const raft of raftList(sea(game))) {
    if (raft.owner === 'local') raft.owner = me;
    if (raft.driver === 'local') raft.driver = me;
  }
}

function encodeNet(raft) {
  return {
    id: raft.id, owner: raft.owner, driver: raft.driver ?? null, rev: raft.rev ?? 0,
    x: raft.x, y: raft.y, vx: raft.vx, vy: raft.vy, waterY: raft.waterY,
    cells: raft.cells.map(({ c, r, item, deck }) => [c, r, item, deck ? 1 : 0]),
    helm: raft.helm ? raft.helm.c : null,
    sail: raft.sail ? raft.sail.c : null,
    sailLowered: raft.sail?.raised === false,
    anchor: raft.anchor?.c ?? null, anchorLowered: raft.anchor?.lowered === true, reclaimer: raft.reclaimer?.c ?? null,
    leaks: raft.leaks ?? [],
    wind: raft.wind ?? 0, windRun: raft.windRun ?? 0, windTarget: raft.windTarget ?? null,
  };
}

/** The raft message this client should send now, or null. `now` is in seconds (game.elapsed). */
export function raftBroadcast(game, now) {
  if (!game.localPeerId) return null;
  claimRafts(game);
  const net = game.raftNet ??= { lastSent: -Infinity, lastFull: -Infinity };
  if (now - net.lastSent < SEND_EVERY) return null;
  const full = now - net.lastFull >= HEARTBEAT;
  const world = sea(game);
  const rafts = raftList(world).filter((raft) => raft.pendingSync ||
    (isRaftAuthority(game, raft) && (full || raft.driver || Math.abs(raft.vx) > 0.5 || Math.abs(raft.wind ?? 0) > 0)));
  const removed = world.removedRafts ?? [];
  if (!rafts.length && !removed.length) return null;
  net.lastSent = now;
  if (full) net.lastFull = now;
  for (const raft of rafts) raft.pendingSync = false;
  const retired = game.retiredRaftIds ??= new Set();
  for (const id of removed) retired.add(id);
  while (retired.size > 256) retired.delete(retired.values().next().value);
  world.removedRafts = [];
  return { rafts: rafts.map(encodeNet), removed: removed.slice(0, 16) };
}

function validNet(data) {
  return data && validId(data.id) && validId(data.owner) && (data.driver === null || validId(data.driver)) &&
    Number.isSafeInteger(data.rev) && data.rev >= 0 &&
    [data.x, data.y, data.vx, data.vy, data.waterY].every(Number.isFinite) &&
    data.x >= 0 && data.x <= COLS * TILE && data.y >= 0 && data.y <= ROWS * TILE &&
    data.waterY >= 0 && data.waterY <= ROWS * TILE &&
    Math.abs(data.vx) <= RAFT_TUNING.maxSpeed * 2 && Math.abs(data.vy) <= 400;
}

function forget(game, raft) {
  const world = sea(game);
  const { player } = game;
  world.rafts.splice(world.rafts.indexOf(raft), 1);
  if (player.raftId === raft.id) Object.assign(player, { raftId: null, onRaft: false, isSailingOnRaft: false });
}

/** Applies a raft message from another player. */
export function applyRemoteRafts(game, sender, payload, now) {
  if (!validId(sender) || sender === game.localPeerId || !payload || typeof payload !== 'object') return;
  const world = sea(game);
  world.rafts ??= [];
  const retired = game.retiredRaftIds ??= new Set();
  for (const id of Array.isArray(payload.removed) ? payload.removed.slice(0, 16) : []) {
    if (!validId(id)) continue;
    const raft = world.rafts.find((r) => r.id === id);
    retired.add(id);
    if (raft) forget(game, raft);
    if (retired.size > 256) retired.delete(retired.values().next().value);
  }
  for (const data of Array.isArray(payload.rafts) ? payload.rafts.slice(0, RAFT_TUNING.maxRafts) : []) {
    if (!validNet(data) || retired.has(data.id) || world.removedRafts?.includes(data.id)) continue;
    const shape = decodeRaft({ id: data.id, x: data.x, waterY: data.waterY, cells: data.cells, helm: data.helm, sail: data.sail, sailLowered: data.sailLowered, anchor: data.anchor, anchorLowered: data.anchorLowered, reclaimer: data.reclaimer, leaks: data.leaks }, 0);
    if (!shape) continue;
    let raft = world.rafts.find((r) => r.id === data.id);
    if (!raft) {
      if (world.rafts.length >= RAFT_TUNING.maxRafts * 2) continue;
      raft = shape;
      raft.rev = -1;
      raft.y = data.y;
      world.rafts.push(raft);
    }
    // Highest revision wins; ties go to the larger peer id so every client agrees.
    if (data.rev > raft.rev || (data.rev === raft.rev && sender > selfId(game) && raft.rev >= 0)) {
      Object.assign(raft, {
        cells: shape.cells, helm: shape.helm, sail: shape.sail, anchor: shape.anchor, reclaimer: shape.reclaimer, leaks: shape.leaks, owner: data.owner, driver: data.driver, rev: data.rev, pendingSync: false,
      });
    }
    raft.seenAt = now;
    if (raftAuthority(raft) === sender) {
      raft.net = { x: data.x, y: data.y, vx: data.vx, vy: data.vy, at: now };
      raft.wind = Number.isFinite(data.wind) ? Math.max(-1, Math.min(1, data.wind)) : 0;
      raft.windRun = Number.isFinite(data.windRun) ? Math.max(0, Math.min(5, data.windRun)) : 0;
      raft.windTarget = Number.isFinite(data.windTarget) ? Math.max(-1, Math.min(1, data.windTarget)) : null;
    }
  }
}

/** Drops rafts whose owner left, and frees wheels held by players who left. */
export function pruneRemoteRafts(game, livePeers, now) {
  for (const raft of [...raftList(sea(game))]) {
    if (raft.driver && !isMine(game, raft.driver) && !livePeers.has(raft.driver)) {
      raft.driver = null;
      raft.net = null;
    }
    if (isMine(game, raft.owner) || livePeers.has(raft.owner)) continue;
    if (isMine(game, raft.driver)) {
      // The owner left while we steer: keep sailing and take the raft over.
      raft.owner = selfId(game);
      raft.pendingSync = true;
      continue;
    }
    // Its owner is gone and nobody has sent an update for a while.
    if (now - (raft.seenAt ?? now) > EXPIRY) forget(game, raft);
  }
}
