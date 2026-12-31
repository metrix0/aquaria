import { playSound } from '../audio/engine.js';
import { MATERIAL, RAFT_HELM, RAFT_LOG, RAFT_SAIL, RAFT_ANCHOR, RAFT_RECLAIMER, PACKED_RAFT } from '../content.js';
import { ITEMS } from '../inventory.js';
import { solidAt, waterTileAt } from '../world.js';
import { COLS, TILE, clamp } from '../world/generation.js';
import { collides, collidesTerrain } from './player.js';
import { RAFT_TUNING, raftCollides, raftHitsOtherRaft, raftList, raftSpeedProfile } from './raft-body.js';
import { shipBlocksRaft } from './pirate-body.js';
import { stepRaftWind, sailRaised, raftWindStatus } from './raft-weather.js';
import { raftDriftTarget } from './raft-current.js';

export { RAFT_TUNING, raftList, raftSpeedProfile };

const BUILD_REACH = 5 * TILE;
// Stations look up world tiles, so only plain building blocks can go on a raft.
const RAFT_BLOCKS = new Set([MATERIAL.wood, MATERIAL.stone, MATERIAL.sand, MATERIAL.soil, MATERIAL.reef]);
const LOCAL = 'local';

// --- Ownership (multiplayer) ---

/** This client's id for raft ownership: its room peer id, or "local" when playing solo. */
export function selfId(game) {
  return game.localPeerId ?? LOCAL;
}

export function isMine(game, id) {
  return id === LOCAL || id === selfId(game);
}

/** The client that moves a raft: whoever holds its wheel, otherwise its owner. */
export function raftAuthority(raft) {
  return raft.driver ?? raft.owner ?? LOCAL;
}

export function isRaftAuthority(game, raft) {
  return isMine(game, raftAuthority(raft));
}

// Any structural or steering change bumps the revision so other players adopt it.
function touch(raft) {
  raft.rev = (raft.rev ?? 0) + 1;
  raft.pendingSync = true;
}

// --- State helpers (read these when spawning raft-only encounters) ---

export function playerRaft(game) {
  return raftList(game.world).find((raft) => raft.id === game.player?.raftId) ?? null;
}

/** True while the player holds a ship's wheel. */
export function isSailingOnRaft(game) {
  return Boolean(game.player?.isSailingOnRaft);
}

/** True while the player stands on any raft or holds its wheel. */
export function isAboardRaft(game) {
  return Boolean(game.player?.onRaft);
}

/** True when the player owns a raft floating in the world. */
export function hasRaft(game) {
  return raftList(game.world).some((raft) => isMine(game, raft.owner));
}

export function raftStatus(game) {
  const raft = playerRaft(game);
  return {
    hasRaft: hasRaft(game),
    ownedRafts: raftList(game.world).filter((r) => isMine(game, r.owner)).length,
    aboard: isAboardRaft(game),
    sailing: isSailingOnRaft(game),
    raftId: raft?.id ?? null,
    logs: raft ? deckCount(raft) : 0,
    hasHelm: Boolean(raft?.helm),
    hasSail: Boolean(raft?.sail),
    anchored: Boolean(raft?.anchor?.lowered),
    sailRaised: sailRaised(raft),
    leaks: raft?.leaks?.length ?? 0,
    maxSpeed: raft ? raftSpeedProfile(raft).maxSpeed : 0,
    speed: Math.abs(raft?.vx ?? 0),
  };
}

// --- Geometry ---

function newRaftId() {
  return globalThis.crypto?.randomUUID?.() ?? 'raft-' + Math.random().toString(36).slice(2);
}

export function createRaft(x, waterY, { id = newRaftId(), owner = LOCAL, logs = 1 } = {}) {
  return {
    id, owner, driver: null, rev: 1,
    x, y: raftRestY(waterY), vx: 0, vy: 0, waterY, bob: 0, wheel: 0,
    cells: Array.from({ length: logs }, (_, c) => ({ c, r: 0, m: MATERIAL.wood, item: RAFT_LOG.id, deck: true })),
    helm: null,
    sail: null,
    anchor: null,
    reclaimer: null,
    leaks: [],
  };
}

// Logs lie on the water: the deck row is the tile row just above the surface, so a stopped raft is on the grid.
export function raftRestY(waterY) {
  return waterY - TILE;
}

export function deckCount(raft) {
  return raft.cells.filter((cell) => cell.deck).length;
}

function builtCount(raft) {
  return raft.cells.filter((cell) => !cell.deck).length;
}

export function raftHelmPosition(raft) {
  return raft?.helm ? { x: raft.x + (raft.helm.c + 0.5) * TILE, y: raft.y - TILE / 2 } : null;
}

function cellAt(raft, c, r) {
  return raft.cells.find((cell) => cell.c === c && cell.r === r);
}

function localCell(raft, wx, wy) {
  return { c: Math.floor((wx - raft.x) / TILE), r: Math.floor((wy - raft.y) / TILE) };
}

function deckSpan(raft) {
  let min = Infinity;
  let max = -Infinity;
  for (const cell of raft.cells) {
    if (!cell.deck) continue;
    min = Math.min(min, cell.c);
    max = Math.max(max, cell.c);
  }
  return { min, max };
}

function rectHitsTerrain(world, x, y, w, h) {
  const left = Math.floor(x / TILE);
  const right = Math.floor((x + w - 0.01) / TILE);
  const top = Math.floor(y / TILE);
  const bottom = Math.floor((y + h - 0.01) / TILE);
  for (let ty = top; ty <= bottom; ty++) {
    for (let tx = left; tx <= right; tx++) {
      if (solidAt(world, tx, ty)) return true;
    }
  }
  return false;
}

// A hull may only sit on water: every log needs water at the waterline, no rock and no other raft in the way.
function raftBlocked(world, raft, x, y) {
  const waterRow = Math.floor(raft.waterY / TILE);
  for (const cell of raft.cells) {
    const cx = x + cell.c * TILE;
    const cy = y + cell.r * TILE;
    if (cx < TILE || cx + TILE > (COLS - 1) * TILE) return true;
    if (rectHitsTerrain(world, cx + 1, cy, TILE - 2, TILE)) return true;
    if (cell.deck && !waterTileAt(world, Math.floor((cx + TILE / 2) / TILE), waterRow)) return true;
  }
  // A pirate ship stops rafts with someone aboard; empty rafts pass through its hull.
  if (shipBlocksRaft(world, raft, x, y)) return true;
  return raftHitsOtherRaft(world, raft, x, y);
}

function standingOn(raft, player) {
  const feet = player.y + player.height;
  const half = player.width / 2;
  return raft.cells.some((cell) => {
    const cx = raft.x + cell.c * TILE;
    const top = raft.y + cell.r * TILE;
    return Math.abs(feet - top) <= 2 && player.x + half > cx + 0.5 && player.x - half < cx + TILE - 0.5;
  });
}

function surfaceRow(world, tx, ty) {
  if (!waterTileAt(world, tx, ty)) return null;
  let row = ty;
  while (row > 0 && waterTileAt(world, tx, row - 1)) row--;
  return row;
}

function playerOverlaps(player, x, y) {
  return player.x + player.width / 2 > x && player.x - player.width / 2 < x + TILE &&
    player.y + player.height > y && player.y < y + TILE;
}

function inReach(player, x, y) {
  return Math.hypot(x - player.x, y - player.y - player.height / 2) <= BUILD_REACH;
}

// --- Laying logs ---

/** Lays one raft log: extends a raft it touches end-to-end, or starts a new raft on open water. */
export function placeRaftLog(game, slot, wx, wy) {
  const { world, player, inventory } = game;
  world.rafts ??= [];
  if (!inReach(player, wx, wy)) return { message: 'Move closer to lay the log.' };

  const ends = [];
  for (const raft of world.rafts) {
    const { c, r } = localCell(raft, wx, wy);
    if (r !== 0) continue;
    if (cellAt(raft, c, 0)) return { message: 'That spot is taken.' };
    const { min, max } = deckSpan(raft);
    if (c === min - 1 || c === max + 1) ends.push({ raft, c });
  }
  if (ends.length > 1) return { message: 'Two rafts cannot be joined together.' };

  if (ends.length === 1) {
    const { raft, c } = ends[0];
    if (deckCount(raft) >= RAFT_TUNING.maxLogs) return { message: `This raft is at its ${RAFT_TUNING.maxLogs}-log limit.` };
    const cell = { c, r: 0, m: MATERIAL.wood, item: RAFT_LOG.id, deck: true };
    const x = raft.x + c * TILE;
    if (playerOverlaps(player, x, raft.y)) return { message: 'You are in the way.' };
    raft.cells.push(cell);
    if (raftBlocked(world, raft, raft.x, raft.y)) {
      raft.cells.pop();
      return { message: 'The log needs open water there.' };
    }
    touch(raft);
    inventory.consume(inventory.hotbar, slot, 1);
    game.dirty = true;
    const left = RAFT_TUNING.maxLogs - deckCount(raft);
    return { ok: true, inventoryChanged: true, message: left ? null : `Raft complete: ${RAFT_TUNING.maxLogs} logs.` };
  }

  // Start a new raft on the water surface under the pointer.
  if (world.rafts.length >= RAFT_TUNING.maxRafts) return { message: `There are already ${RAFT_TUNING.maxRafts} rafts at sea.` };
  const tx = Math.floor(wx / TILE);
  let ty = Math.floor(wy / TILE);
  if (!waterTileAt(world, tx, ty) && waterTileAt(world, tx, ty + 1)) ty += 1;
  const row = surfaceRow(world, tx, ty);
  if (row === null || solidAt(world, tx, row - 1)) return { message: 'Lay the first log on the surface of open water.' };
  const raft = createRaft(tx * TILE, row * TILE, { owner: selfId(game) });
  if (playerOverlaps(player, raft.x, raft.y)) return { message: 'You are in the way.' };
  if (raftBlocked(world, raft, raft.x, raft.y)) return { message: 'Not enough open water here.' };
  world.rafts.push(raft);
  raft.pendingSync = true;
  inventory.consume(inventory.hotbar, slot, 1);
  game.dirty = true;
  playSound('sfx.raft.launch');
  return { ok: true, inventoryChanged: true, message: `Raft started. Lay more logs beside it, up to ${RAFT_TUNING.maxLogs}.` };
}

// --- The wheel ---

function raftHelmPrompt(raft) {
  if (!raft.sail) return 'Let go of the wheel';
  const status = raftWindStatus(raft);
  if (status === 'headwind') return sailRaised(raft) ? 'Let go · Headwind: lower sail' : 'Let go · Headwind';
  if (status === 'tailwind') return sailRaised(raft) ? 'Let go · Tailwind' : 'Let go · Tailwind: raise sail';
  return 'Let go of the wheel';
}

export function raftHelmItem(game) {
  const { player } = game;
  let best = null;
  for (const raft of raftList(game.world)) {
    const helm = raftHelmPosition(raft);
    if (!helm) continue;
    const sailingThis = player.isSailingOnRaft && player.raftId === raft.id;
    const distance = Math.hypot(player.x - helm.x, player.y + player.height / 2 - helm.y);
    if (!sailingThis && distance > RAFT_TUNING.wheelRange) continue;
    if (!best || sailingThis || distance < best.distance) {
      best = {
        kind: 'raft-helm', name: "Raft Wheel", x: helm.x, y: helm.y, distance, raftId: raft.id,
        prompt: sailingThis ? raftHelmPrompt(raft) : 'Take the wheel',
      };
      if (sailingThis) break;
    }
  }
  return best;
}

/** The closest maintainable raft part; the wheel always wins while held. */
export function raftMaintenanceItem(game) {
  const { player } = game;
  if (player.isSailingOnRaft || player.downed || player.flightOrigin) return null;
  let best = null;
  for (const raft of raftList(game.world)) {
    if (!standingOn(raft, player)) continue;
    const consider = (kind, c, y, prompt) => {
      const x = raft.x + (c + 0.5) * TILE;
      const distance = Math.hypot(player.x - x, player.y + player.height / 2 - y);
      if (distance <= RAFT_TUNING.wheelRange && (!best || distance < best.distance)) {
        best = { kind, c, x, y, distance, raftId: raft.id, prompt };
      }
    };
    for (const c of raft.leaks ?? []) consider('raft-leak', c, raft.y - TILE / 2, 'Patch leak');
    if (raft.reclaimer) consider('raft-reclaimer', raft.reclaimer.c, raft.y - TILE / 2, 'Reclaim raft');
    if (raft.anchor) consider('raft-anchor', raft.anchor.c, raft.y - TILE / 2, raft.anchor.lowered ? 'Raise anchor' : 'Lower anchor');
    if (raft.sail) consider('raft-sail', raft.sail.c, raft.y - TILE / 2,
      sailRaised(raft) ? 'Lower sail' : 'Raise sail');
  }
  return best;
}

export function maintainRaft(game, item) {
  const current = raftMaintenanceItem(game);
  if (!current || current.kind !== item?.kind || current.raftId !== item.raftId || current.c !== item.c) return null;
  const raft = raftList(game.world).find(r => r.id === current.raftId);
  if (current.kind === 'raft-reclaimer') return reclaimRaft(game, current.x, current.y);
  if (current.kind === 'raft-anchor') {
    if (!isMine(game, raft.owner) && !isRaftAuthority(game, raft)) return 'Only the owner or helmsman can use the anchor.';
    raft.anchor.lowered = !raft.anchor.lowered;
    if (raft.anchor.lowered) { raft.vx = 0; raft.vy = 0; raft.dockX = null; }
    touch(raft);
    game.dirty = true;
    playSound(raft.anchor.lowered ? 'sfx.raft.anchor.lower' : 'sfx.raft.anchor.raise');
    return raft.anchor.lowered ? 'Anchor lowered.' : 'Anchor raised.';
  }
  if (current.kind === 'raft-sail') {
    if (sailRaised(raft)) raft.sail.raised = false;
    else delete raft.sail.raised;
  } else {
    raft.leaks = (raft.leaks ?? []).filter(c => c !== current.c);
  }
  touch(raft);
  game.dirty = true;
  playSound(current.kind === 'raft-leak' ? 'sfx.raft.repair'
    : sailRaised(raft) ? 'sfx.raft.sail.raise' : 'sfx.raft.sail.lower');
  return current.kind === 'raft-leak' ? 'Leak patched!' : sailRaised(raft) ? 'Sail raised.' : 'Sail lowered.';
}

function letGo(game, raft) {
  const { player } = game;
  if (player.isSailingOnRaft && !player.downed && player.health > 0 && raft) playSound('sfx.raft.wheel.release');
  player.isSailingOnRaft = false;
  if (raft && isMine(game, raft.driver)) {
    raft.driver = null;
    touch(raft);
  }
}

export function toggleRaftHelm(game) {
  const { player, world } = game;
  if (player.isSailingOnRaft) {
    letGo(game, playerRaft(game));
    return 'You let go of the wheel.';
  }
  const helm = raftHelmItem(game);
  if (!helm || player.downed || player.flightOrigin) return null;
  const raft = raftList(world).find((r) => r.id === helm.raftId);
  if (raft.anchor?.lowered) return 'Raise the anchor before sailing.';
  if (raft.driver && !isMine(game, raft.driver)) return 'Someone else is at the wheel.';
  raft.driver = selfId(game);
  touch(raft);
  player.isSailingOnRaft = true;
  player.raftId = raft.id;
  player.climb = null;
  player.hook = null;
  lockToHelm(raft, player);
  playSound('sfx.raft.wheel.grab');
  return 'Sailing! A/D to steer. Press E or Space to let go.';
}

// The helmsman stands beside the wheel, preferring the side toward the middle of the deck,
// but never inside a block built next to it.
export function raftHelmsmanX(raft, player = { width: 12, height: 23 }) {
  const helm = raftHelmPosition(raft);
  const { min, max } = deckSpan(raft);
  const middle = raft.x + ((min + max + 1) / 2) * TILE;
  const toward = helm.x <= middle ? 1 : -1;
  const y = raft.y - player.height;
  const clear = (x) => !raft.cells.some((cell) => {
    const cx = raft.x + cell.c * TILE;
    const cy = raft.y + cell.r * TILE;
    return x + player.width / 2 > cx + 0.01 && x - player.width / 2 < cx + TILE - 0.01 && y + player.height > cy + 0.01 && y < cy + TILE - 0.01;
  });
  return [helm.x + toward * 9, helm.x - toward * 9, helm.x].find(clear) ?? helm.x;
}

function lockToHelm(raft, player) {
  player.x = raftHelmsmanX(raft, player);
  player.y = raft.y - player.height;
  player.dx = 0;
  player.dy = 0;
  player.grounded = true;
  player.fallDistance = 0;
}

// --- Simulation ---

function simulate(world, raft, steer, dt, wind, worldTime, weatherSeed) {
  const t = RAFT_TUNING;
  if (raft.anchor?.lowered) { raft.vx = 0; raft.vy = 0; raft.dockX = null; return; }
  const drift = steer ? 0 : raftDriftTarget(world, raft, wind, worldTime, weatherSeed);
  const { maxSpeed, acceleration } = raftSpeedProfile(raft, wind, steer || Math.sign(raft.vx));
  if (steer) {
    const against = Math.sign(raft.vx) !== 0 && Math.sign(raft.vx) !== steer;
    raft.vx += steer * acceleration * (against ? t.reverseBoost : 1) * dt;
    raft.vx *= Math.max(0, 1 - t.drag * dt);
  } else {
    raft.vx += (drift - raft.vx) * Math.min(1, t.idleDrag * dt);
    if (Math.abs(drift) < 0.1 && Math.abs(raft.vx) < 0.5) raft.vx = 0;
  }
  raft.vx = clamp(raft.vx, -maxSpeed, maxSpeed);
  // Slow and unsteered: glide onto the next tile column so blocks on board line up with the world grid.
  const docking = !steer && Math.abs(drift) < 0.1 && Math.abs(raft.vx) <= t.dockSpeed;
  if (docking) raft.dockX ??= dockTarget(world, raft);
  else raft.dockX = null;
  if (docking && raft.dockX !== null) raft.vx = clamp((raft.dockX - raft.x) * 4, -t.dockSpeed, t.dockSpeed);

  // Buoyancy: a spring toward the waterline that only bobs while the raft is under way.
  raft.bob = (raft.bob ?? 0) + dt * t.bobSpeed;
  const sway = Math.min(1, Math.abs(raft.vx) / 40);
  const restY = raftRestY(raft.waterY) + Math.sin(raft.bob) * t.bobAmplitude * sway;
  raft.vy += ((restY - raft.y) * t.buoyancy - raft.vy * t.damping) * dt;
  const nextX = raft.x + raft.vx * dt;
  if (raftBlocked(world, raft, nextX, raft.y)) {
    raft.vx = -raft.vx * 0.2;
    raft.dockX = null;
  } else raft.x = nextX;
  const nextY = raft.y + raft.vy * dt;
  if (raftBlocked(world, raft, raft.x, nextY)) raft.vy = 0;
  else raft.y = nextY;

  // Settle exactly on the grid once there.
  if (docking && raft.dockX !== null && Math.abs(raft.dockX - raft.x) < 0.05) {
    raft.x = raft.dockX;
    raft.vx = 0;
  }
  if (sway === 0 && Math.abs(restY - raft.y) < 0.05 && Math.abs(raft.vy) < 1) {
    raft.y = restY;
    raft.vy = 0;
  }
}

// Leaks develop only under way, on the steering authority. They slow the
// raft until patched, but never delete blocks or strand a player permanently.
function advanceLeaks(game, raft, steer, dt) {
  if (!steer || Math.abs(raft.vx) < 35) return;
  const leaks = raft.leaks ??= [];
  if (leaks.length >= RAFT_TUNING.maxLeaks) return;
  const available = raft.cells.filter(cell => cell.deck && !leaks.includes(cell.c));
  const clear = available.filter(cell => cell.c !== raft.helm?.c && cell.c !== raft.sail?.c &&
    !cellAt(raft, cell.c, -1));
  const candidates = clear.length ? clear : available.filter(cell => !cellAt(raft, cell.c, -1));
  if (!candidates.length) return;
  raft.leakTravel = (raft.leakTravel ?? 0) + dt;
  if (raft.leakTravel < RAFT_TUNING.leakInterval) return;
  raft.leakTravel = 0;
  leaks.push(candidates[Math.floor(Math.random() * candidates.length)].c);
  touch(raft);
  game.dirty = true;
}

// The tile column a slowing raft should stop on: the next one ahead, or the nearest when still.
function dockTarget(world, raft) {
  const below = Math.floor(raft.x / TILE);
  const above = Math.ceil(raft.x / TILE);
  const nearestFirst = raft.x - below * TILE < TILE / 2 ? [below, above] : [above, below];
  const order = raft.vx > 0.5 ? [above, below] : raft.vx < -0.5 ? [below, above] : nearestFirst;
  for (const column of order) {
    if (!raftBlocked(world, raft, column * TILE, raft.y)) return column * TILE;
  }
  return null;
}

// Rafts moved by another player glide toward the latest network state, predicted forward by its speed.
function follow(raft, elapsed, dt) {
  const net = raft.net;
  if (!net) return;
  const ahead = clamp(elapsed - net.at, 0, 0.5);
  const blend = Math.min(1, dt * 10);
  raft.x += (net.x + net.vx * ahead - raft.x) * blend;
  raft.y += (net.y + net.vy * ahead - raft.y) * blend;
  raft.vx = net.vx;
  raft.vy = net.vy;
  // A raft its owner has stopped lands on exactly the same grid spot here.
  if (net.vx === 0 && net.vy === 0 && Math.abs(net.x - raft.x) < 0.05 && Math.abs(net.y - raft.y) < 0.05) {
    raft.x = net.x;
    raft.y = net.y;
  }
}

// If a raft block ends up overlapping the player, move them to the nearest free spot instead of trapping them.
function freePlayer(world, player, push) {
  if (!raftCollides(world, player.x, player.y, player.height, player.width)) return false;
  const free = (x, y) => !collides(world, x, y, player.height);
  const sides = push < 0 ? [-1, 1] : [1, -1];
  for (let d = 1; d <= 3 * TILE; d++) {
    if (free(player.x, player.y - d)) {
      player.y -= d;
      player.dy = Math.min(0, player.dy);
      return true;
    }
    for (const side of sides) {
      if (free(player.x + side * d, player.y)) {
        player.x += side * d;
        player.dx = 0;
        return true;
      }
    }
  }
  return false;
}

/** Moves every raft, carries whoever stands on one, and returns the input left for the player's own movement. */
export function stepRaft(game, input, dt) {
  const { world, player } = game;
  const rafts = raftList(world);
  let sailing = rafts.find((raft) => player.isSailingOnRaft && raft.id === player.raftId) ?? null;
  if (player.isSailingOnRaft && (!sailing || !sailing.helm || player.downed || player.flightOrigin ||
      player.health <= 0 || !isMine(game, sailing.driver))) {
    letGo(game, sailing);
    sailing = null;
  }
  if (sailing && input.jump) {
    // Space lets go of the wheel and hops off it.
    letGo(game, sailing);
    sailing = null;
  }
  const riding = sailing ?? rafts.find((raft) => standingOn(raft, player)) ?? null;
  const steer = sailing ? Number(Boolean(input.right)) - Number(Boolean(input.left)) : 0;

  for (const raft of rafts) {
    const startX = raft.x;
    const startY = raft.y;
    if (isRaftAuthority(game, raft)) {
      const command = raft === sailing ? steer : 0;
      simulate(world, raft, command, dt, raft.wind ?? 0, input.worldTime ?? game.worldTime, game.weatherSeed);
      // Passive current and gust drift must not start or prolong a voyage.
      const moving = !raft.anchor?.lowered && Math.abs(raft.vx) > (command ? 1 : 12) && Math.abs(raft.x - startX) > dt;
      stepRaftWind(raft, moving, dt, input.worldTime ?? game.worldTime, game.weatherSeed, Math.sign(raft.vx));
      advanceLeaks(game, raft, command, dt);
    } else follow(raft, game.elapsed ?? 0, dt);
    raft.wheel = (raft.wheel ?? 0) + (raft === sailing ? steer * 4 : 0) * dt + raft.vx * dt * 0.01;
    if (raft !== riding) continue;
    // Riders move with their raft, whoever is steering it.
    const moveX = raft.x - startX;
    const moveY = raft.y - startY;
    if (!collidesTerrain(world, player.x + moveX, player.y, player.height)) player.x += moveX;
    if (!collidesTerrain(world, player.x, player.y + moveY, player.height)) player.y += moveY;
  }

  if (sailing) {
    lockToHelm(sailing, player);
    if (steer) player.facing = steer;
    player.onRaft = true;
    player.raftId = sailing.id;
    return { ...input, left: false, right: false, up: false, down: false, jump: false };
  }
  freePlayer(world, player, riding?.vx ?? 0);
  const aboard = rafts.find((raft) => standingOn(raft, player)) ?? null;
  player.onRaft = Boolean(aboard);
  player.raftId = aboard?.id ?? null;
  return input;
}

// --- Building on top ---

function inBuildZone(raft, c, r) {
  const { min, max } = deckSpan(raft);
  return r < 0 && r >= -RAFT_TUNING.buildHeight &&
    c >= min - RAFT_TUNING.buildOverhang && c <= max + RAFT_TUNING.buildOverhang;
}

function zoneRaft(world, wx, wy, allowDeck = false) {
  for (const raft of raftList(world)) {
    const { c, r } = localCell(raft, wx, wy);
    if (allowDeck && r === 0 && cellAt(raft, c, 0)?.deck) return { raft, c, r: -1 };
    if (inBuildZone(raft, c, r)) return { raft, c, r };
  }
  return null;
}

/**
 * Lays a raft log, or builds on top of a raft when the pointer is over its building area.
 * Returns null when the pointer is elsewhere, so normal world building can run.
 */
export function placeOnRaft(game, slot, wx, wy) {
  const { world, player, inventory } = game;
  const id = inventory.hotbar[slot]?.id;
  if (id === RAFT_LOG.id) return placeRaftLog(game, slot, wx, wy);
  if (id === PACKED_RAFT.id) return launchPackedRaft(game, slot, wx, wy);
  const installingPart = id === RAFT_ANCHOR.id || id === RAFT_RECLAIMER.id || id === RAFT_HELM.id || id === RAFT_SAIL.id;
  const spot = zoneRaft(world, wx, wy, installingPart);
  if (!spot) return installingPart ? { message: 'Right-click an open raft log to install this part.' } : null;
  const { raft, c, r } = spot;
  const x = raft.x + c * TILE;
  const y = raft.y + r * TILE;
  if (!inReach(player, x + TILE / 2, y + TILE / 2)) return { message: 'Move closer to build on the raft.' };

  if (id === RAFT_ANCHOR.id || id === RAFT_RECLAIMER.id) {
    const key = id === RAFT_ANCHOR.id ? 'anchor' : 'reclaimer';
    if (!isMine(game, raft.owner)) return { message: 'Only the owner can install this part.' };
    if (raft[key]) return { message: 'This raft already has a ' + key + '.' };
    if (r !== -1 || !cellAt(raft, c, 0) || cellAt(raft, c, -1) ||
        [raft.helm, raft.sail, raft.anchor, raft.reclaimer].some(part => part?.c === c)) return { message: 'Place it on an open raft log.' };
    raft[key] = key === 'anchor' ? { c, lowered: false } : { c };
    touch(raft);
    inventory.consume(inventory.hotbar, slot, 1);
    game.dirty = true;
    return { ok: true, inventoryChanged: true, message: key === 'anchor' ? 'Anchor raised. Press E to lower it.' : 'Reclaimer installed. Click it to pack the raft.' };
  }

  if (id === RAFT_HELM.id) {
    // One wheel per raft, and only once the raft is big enough to sail.
    if (raft.helm) return { message: 'This raft already has a wheel.' };
    if (deckCount(raft) < RAFT_TUNING.minLogsForHelm) {
      return { message: `A raft needs at least ${RAFT_TUNING.minLogsForHelm} logs before it can take a wheel.` };
    }
    if (r !== -1 || !cellAt(raft, c, 0) || cellAt(raft, c, -1) || (raft.sail && raft.sail.c === c) || raft.anchor?.c === c || raft.reclaimer?.c === c) {
      return { message: 'Place the wheel on top of a log.' };
    }
    raft.helm = { c };
    touch(raft);
    inventory.consume(inventory.hotbar, slot, 1);
    game.dirty = true;
    return { ok: true, inventoryChanged: true, message: "Raft Wheel placed. Press E beside it to sail." };
  }

  if (id === RAFT_SAIL.id) {
    // At most one sail per raft.
    if (raft.sail) return { message: 'This raft already has a sail.' };
    if (deckCount(raft) < RAFT_TUNING.minLogsForHelm) {
      return { message: `A raft needs at least ${RAFT_TUNING.minLogsForHelm} logs before it can take a sail.` };
    }
    if (r !== -1 || !cellAt(raft, c, 0) || cellAt(raft, c, -1) || cellAt(raft, c, -2) || (raft.helm && raft.helm.c === c) || raft.anchor?.c === c || raft.reclaimer?.c === c) {
      return { message: 'Place the sail on an open raft log with 2 blocks of clearance.' };
    }
    raft.sail = { c };
    touch(raft);
    inventory.consume(inventory.hotbar, slot, 1);
    game.dirty = true;
    return { ok: true, inventoryChanged: true, message: 'Raft Sail hoisted! Press E beside it to lower it.' };
  }

  const block = ITEMS[id]?.block;
  if (!block) return { message: 'Hold a building block to build on the raft.' };
  if (!RAFT_BLOCKS.has(block)) return { message: 'Only plain blocks can be built on a raft.' };
  if (cellAt(raft, c, r) || (raft.helm && raft.helm.c === c && r === -1) || (raft.sail && raft.sail.c === c && (r === -1 || r === -2)) || (r === -1 && (raft.anchor?.c === c || raft.reclaimer?.c === c))) {
    return { message: 'That spot is taken.' };
  }
  if (![[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dc, dr]) => cellAt(raft, c + dc, r + dr))) return { message: 'Raft blocks must touch the raft.' };
  if (builtCount(raft) >= RAFT_TUNING.maxBlocks) return { message: `A raft holds at most ${RAFT_TUNING.maxBlocks} built blocks.` };
  if (playerOverlaps(player, x, y)) return { message: 'You are standing there.' };
  if (rectHitsTerrain(world, x + 1, y, TILE - 2, TILE)) return { message: 'Something is in the way.' };
  raft.cells.push({ c, r, m: block, item: id });
  if (raftHitsOtherRaft(world, raft, raft.x, raft.y)) {
    raft.cells.pop();
    return { message: 'Something is in the way.' };
  }
  touch(raft);
  inventory.consume(inventory.hotbar, slot, 1);
  game.dirty = true;
  return { ok: true, inventoryChanged: true, message: null };
}

// Every block must stay connected to the remaining logs, and the logs must stay in one row.
function staysConnected(raft, removed) {
  const left = raft.cells.filter((cell) => cell !== removed);
  const deck = left.filter((cell) => cell.deck);
  if (!deck.length) return left.length === 0;
  const seen = new Set(deck);
  const queue = [...deck];
  while (queue.length) {
    const { c, r } = queue.pop();
    for (const next of left) {
      if (!seen.has(next) && Math.abs(next.c - c) + Math.abs(next.r - r) === 1) {
        seen.add(next);
        queue.push(next);
      }
    }
  }
  const cols = deck.map((cell) => cell.c);
  const contiguous = Math.max(...cols) - Math.min(...cols) + 1 === deck.length;
  return contiguous && seen.size === left.length;
}

function raftPartAt(world, wx, wy) {
  for (const raft of raftList(world)) {
    const { c, r } = localCell(raft, wx, wy);
    if (raft.helm && raft.helm.c === c && r === -1) return { raft, c, r, helm: true };
    if (raft.sail && raft.sail.c === c && (r === -1 || r === -2)) return { raft, c, r, sail: true };
    if (raft.anchor?.c === c && r === -1) return { raft, c, r, anchor: true };
    if (raft.reclaimer?.c === c && r === -1) return { raft, c, r, reclaimer: true };
    const cell = cellAt(raft, c, r);
    if (cell) return { raft, c, r, cell };
  }
  return null;
}

/**
 * Takes back a block, a log or the wheel when the pointer is on a raft.
 * Removing the last log takes the raft out of the water.
 * Returns null when the pointer is not on a raft part.
 */
export function removeFromRaft(game, wx, wy) {
  const { world, player, inventory } = game;
  // The pickaxe aims at whole tiles: if the pointer sits between two raft blocks, use the aimed tile's centre.
  const part = raftPartAt(world, wx, wy) ??
    raftPartAt(world, (Math.floor(wx / TILE) + 0.5) * TILE, (Math.floor(wy / TILE) + 0.5) * TILE);
  if (!part) return null;
  const { raft, c, r, cell } = part;
  if (!inReach(player, raft.x + (c + 0.5) * TILE, raft.y + (r + 0.5) * TILE)) return { message: 'Move closer to the raft.' };

  if (part.reclaimer) return packRaft(game, part);
  if (part.anchor) {
    if (!isMine(game, raft.owner)) return { message: 'Only the owner can remove the anchor.' };
    if (!inventory.add(RAFT_ANCHOR.id, 1, { preferHotbar: true })) return { message: 'Inventory is full.' };
    raft.anchor = null;
    touch(raft);
    game.dirty = true;
    return { inventoryChanged: true, message: 'Raft Anchor removed.' };
  }
  if (part.helm) {
    if (raft.driver) return { message: 'Someone is holding the wheel.' };
    if (!inventory.add(RAFT_HELM.id, 1, { preferHotbar: true })) return { message: 'Inventory is full.' };
    raft.helm = null;
    touch(raft);
    game.dirty = true;
    return { inventoryChanged: true, message: "Raft Wheel removed." };
  }
  if (part.sail) {
    if (!inventory.add(RAFT_SAIL.id, 1, { preferHotbar: true })) return { message: 'Inventory is full.' };
    raft.sail = null;
    touch(raft);
    game.dirty = true;
    return { inventoryChanged: true, message: 'Raft Sail removed.' };
  }
  if (cell.deck && (raft.anchor?.c === c || raft.reclaimer?.c === c)) return { message: 'A raft part stands on this log.' };
  if (cell.deck && raft.helm?.c === c) return { message: 'The wheel stands on this log.' };
  if (cell.deck && raft.sail?.c === c) return { message: 'The sail stands on this log.' };
  if (cell.deck && raft.helm && deckCount(raft) <= RAFT_TUNING.minLogsForHelm) {
    return { message: `A raft with a wheel needs at least ${RAFT_TUNING.minLogsForHelm} logs. Take the wheel off first.` };
  }
  if (cell.deck && raft.sail && deckCount(raft) <= RAFT_TUNING.minLogsForHelm) {
    return { message: `A raft with a sail needs at least ${RAFT_TUNING.minLogsForHelm} logs. Take the sail off first.` };
  }
  if (cell.deck && deckCount(raft) === 1) {
    if (builtCount(raft)) return { message: 'Clear the raft before taking its last log.' };
    if (standingOn(raft, player)) return { message: 'Step off the raft first.' };
  } else if (!staysConnected(raft, cell)) {
    return { message: cell.deck ? 'Only the end logs can be taken, and nothing may rest on them.' : 'Other blocks rest on this one.' };
  }
  if (!inventory.add(cell.item, 1, { preferHotbar: true })) return { message: 'Inventory is full.' };
  raft.cells.splice(raft.cells.indexOf(cell), 1);
  if (cell.deck) raft.leaks = (raft.leaks ?? []).filter(c => c !== cell.c);
  if (!raft.cells.length) {
    world.rafts.splice(world.rafts.indexOf(raft), 1);
    (world.removedRafts ??= []).push(raft.id);
    if (player.raftId === raft.id) Object.assign(player, { raftId: null, onRaft: false, isSailingOnRaft: false });
  } else {
    touch(raft);
  }
  game.dirty = true;
  return { inventoryChanged: true, message: null };
}

// Pack into a single non-stackable inventory item before removing anything from the world.
export function reclaimRaft(game, wx, wy) {
  // Hit the rendered device, including its base and a small allowance for
  // visual wave rocking. Avoid treating a neighboring block as the device.
  const raft = raftList(game.world).find(r => r.reclaimer &&
    Math.abs(wx - (r.x + (r.reclaimer.c + 0.5) * TILE)) <= TILE / 2 &&
    wy >= r.y - TILE - 2 && wy <= r.y + 2);
  if (!raft) return null;
  return packRaft(game, { raft, c: raft.reclaimer.c, r: -1 });
}

function packRaft(game, part) {
  const { raft, c, r } = part;
  const { player, world, inventory } = game;
  if (!inReach(player, raft.x + (c + 0.5) * TILE, raft.y + (r + 0.5) * TILE)) return { message: 'Move closer to the reclaimer.' };
  if (!isMine(game, raft.owner)) return { message: 'Only the owner can reclaim this raft.' };
  if (raft.driver && !isMine(game, raft.driver)) return { message: 'Someone else is holding the wheel.' };
  if ((game.wayfarerPeers ?? []).some(peer => peer.raftId === raft.id || (Number.isFinite(peer.x) && Number.isFinite(peer.y) && standingOn(raft, { ...peer, height: peer.height ?? 23, width: peer.width ?? 12 })))) return { message: 'Wait for the other passengers to step off.' };
  const data = encodeRaft(raft, raft.x);
  if (!inventory.add(PACKED_RAFT.id, 1, { preferHotbar: true, raft: data })) return { message: 'Inventory is full.' };
  world.rafts.splice(world.rafts.indexOf(raft), 1);
  (world.removedRafts ??= []).push(raft.id);
  if (player.raftId === raft.id) Object.assign(player, { raftId: null, onRaft: false, isSailingOnRaft: false });
  game.dirty = true;
  playSound('sfx.raft.reclaim');
  return { inventoryChanged: true, message: 'Raft reclaimed. Right-click open water to launch it again.' };
}

export function launchPackedRaft(game, slot, wx, wy) {
  const { world, player, inventory } = game;
  const stack = inventory.hotbar[slot];
  if (stack?.id !== PACKED_RAFT.id || !stack.raft) return { message: 'No packed raft selected.' };
  if (!inReach(player, wx, wy)) return { message: 'Move closer to open water.' };
  world.rafts ??= [];
  if (world.rafts.length >= RAFT_TUNING.maxRafts) return { message: 'Too many rafts at sea.' };
  const tx = Math.floor(wx / TILE);
  let ty = Math.floor(wy / TILE);
  if (!waterTileAt(world, tx, ty) && waterTileAt(world, tx, ty + 1)) ty++;
  const row = surfaceRow(world, tx, ty);
  if (row === null) return { message: 'Launch on the surface of open water.' };
  const raft = decodeRaft({ ...stack.raft, id: newRaftId(), x: tx * TILE, waterY: row * TILE }, 0);
  if (!raft?.reclaimer) return { message: 'This packed raft is invalid.' };
  raft.x -= deckSpan(raft).min * TILE;
  raft.owner = selfId(game);
  if (raft.anchor) raft.anchor.lowered = false;
  if (raftBlocked(world, raft, raft.x, raft.y) || raft.cells.some(cell => playerOverlaps(player, raft.x + cell.c * TILE, raft.y + cell.r * TILE))) return { message: 'Not enough clear water for the entire raft.' };
  // Installed parts need air clearance as well as the hull.
  for (const [part, height] of [[raft.helm, 1], [raft.sail, 3], [raft.anchor, 1], [raft.reclaimer, 1]]) {
    if (part && rectHitsTerrain(world, raft.x + part.c * TILE, raft.y - height * TILE, TILE, height * TILE)) return { message: 'Not enough clearance above the raft.' };
  }
  world.rafts.push(raft);
  raft.pendingSync = true;
  inventory.consume(inventory.hotbar, slot, 1);
  game.dirty = true;
  playSound('sfx.raft.launch');
  return { ok: true, inventoryChanged: true, message: 'Raft launched.' };
}

// --- Saving and sharing ---

export function encodeRaft(raft, offsetX) {
  return {
    id: raft.id, x: raft.x - offsetX, waterY: raft.waterY,
    cells: raft.cells.map(({ c, r, item, deck }) => [c, r, item, deck ? 1 : 0]),
    helm: raft.helm ? raft.helm.c : null,
    sail: raft.sail ? raft.sail.c : null,
    ...(raft.anchor ? { anchor: raft.anchor.c, anchorLowered: raft.anchor.lowered === true } : {}),
    ...(raft.reclaimer ? { reclaimer: raft.reclaimer.c } : {}),
    ...(raft.sail?.raised === false ? { sailLowered: true } : {}),
    ...(raft.leaks?.length ? { leaks: [...raft.leaks] } : {}),
  };
}

export function decodeRaft(data, offsetX) {
  if (!data || !Number.isFinite(data.x) || !Number.isFinite(data.waterY) || !Array.isArray(data.cells)) return null;
  const cells = data.cells.slice(0, RAFT_TUNING.maxLogs + RAFT_TUNING.maxBlocks).flatMap((entry) => {
    if (!Array.isArray(entry)) return [];
    const [c, r, item, deck] = entry;
    if (!Number.isInteger(c) || !Number.isInteger(r) || Math.abs(c) > 64 || r > 0 || r < -RAFT_TUNING.buildHeight) return [];
    if (deck === 1) return r === 0 && item === RAFT_LOG.id ? [{ c, r, m: MATERIAL.wood, item, deck: true }] : [];
    const block = ITEMS[item]?.block;
    return RAFT_BLOCKS.has(block) && r < 0 ? [{ c, r, m: block, item }] : [];
  });
  if (!cells.some((cell) => cell.deck)) return null;
  const id = typeof data.id === 'string' && data.id.length <= 64 ? data.id : undefined;
  const raft = createRaft(data.x + offsetX, data.waterY, { id });
  raft.cells = cells;
  raft.helm = Number.isInteger(data.helm) && cells.some((cell) => cell.deck && cell.c === data.helm) ? { c: data.helm } : null;
  raft.sail = Number.isInteger(data.sail) && cells.some((cell) => cell.deck && cell.c === data.sail) ? { c: data.sail } : null;
  const partColumn = c => Number.isInteger(c) && cells.some(cell => cell.deck && cell.c === c) &&
    !cells.some(cell => cell.c === c && cell.r === -1) && raft.helm?.c !== c && raft.sail?.c !== c;
  if (partColumn(data.anchor)) raft.anchor = { c: data.anchor, lowered: data.anchorLowered === true };
  if (partColumn(data.reclaimer) && raft.anchor?.c !== data.reclaimer) raft.reclaimer = { c: data.reclaimer };
  if (raft.sail && data.sailLowered === true) raft.sail.raised = false;
  raft.leaks = Array.isArray(data.leaks)
    ? [...new Set(data.leaks.filter(c => Number.isInteger(c) && cells.some(cell => cell.deck && cell.c === c)))].slice(0, RAFT_TUNING.maxLeaks)
    : [];
  return raft;
}

/** Only rafts this player owns go into their save; rafts shared by others belong to their owners. */
export function encodeRafts(game, world, offsetX) {
  return raftList(world).filter((raft) => isMine(game, raft.owner)).map((raft) => encodeRaft(raft, offsetX));
}

export function decodeRafts(list, offsetX) {
  return Array.isArray(list) ? list.slice(0, RAFT_TUNING.maxRafts).map((data) => decodeRaft(data, offsetX)).filter(Boolean) : [];
}
