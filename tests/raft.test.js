import assert from 'node:assert/strict';
import test from 'node:test';
import { RAFT_HELM, RAFT_LOG, RAFT_SAIL, RAFT_ANCHOR, WORKBENCH } from '../src/content.js';
import {
  RAFT_TUNING, deckCount, hasRaft, isAboardRaft, isSailingOnRaft, placeOnRaft, raftHelmsmanX, raftSpeedProfile, raftStatus,
  removeFromRaft, toggleRaftHelm, maintainRaft, raftMaintenanceItem,
} from '../src/gameplay/raft.js';
import { canCraftItem, createGame, craftItem, nearestItem, stepGame } from '../src/gameplay/simulation.js';
import { applyRemoteRafts, pruneRemoteRafts, raftBroadcast } from '../src/multiplayer/raft-sync.js';
import { decodeSave, encodeSave } from '../src/save.js';
import { pirateState } from '../src/gameplay/pirates.js';
import { solidAt, waterTileAt } from '../src/world.js';
import { COLS, TILE, WATER_ROW } from '../src/world/generation.js';

// Raft tests sail for a long time; keep random pirate encounters out of them.
function calmGame() {
  const game = createGame();
  pirateState(game.world).cooldown = Infinity;
  return game;
}

// First stretch of open sea east of the spawn island, wide enough for a full raft.
function openWaterColumn(world, fromTx, span = 18) {
  for (let tx = fromTx; tx < COLS - 40; tx++) {
    let open = true;
    for (let c = -2; c <= span && open; c++) {
      open = waterTileAt(world, tx + c, WATER_ROW) && !solidAt(world, tx + c, WATER_ROW - 1) && waterTileAt(world, tx + c, WATER_ROW + 3);
    }
    if (open) return tx;
  }
  throw new Error('no open water');
}

function hover(game, x) {
  Object.assign(game.player, { x, y: WATER_ROW * TILE - 60, dx: 0, dy: 0 });
}

// Lays `logs` raft logs left to right starting at `tx`, the way a player would.
function layRaft(game, logs, tx = openWaterColumn(game.world, Math.floor(game.player.x / TILE) + 4)) {
  game.inventory.hotbar[0] = { id: RAFT_LOG.id, count: 40 };
  hover(game, tx * TILE);
  const first = placeOnRaft(game, 0, (tx + 0.5) * TILE, WATER_ROW * TILE + 4);
  assert.equal(first.ok, true, first.message);
  const raft = game.world.rafts.at(-1);
  for (let i = 1; i < logs; i++) {
    hover(game, raft.x + i * TILE);
    const next = placeOnRaft(game, 0, raft.x + (i + 0.5) * TILE, raft.y + 8);
    assert.equal(next.ok, true, next.message);
  }
  return raft;
}

function board(game, raft, at = 2.5) {
  Object.assign(game.player, { x: raft.x + at * TILE, y: raft.y - game.player.height - 4, dx: 0, dy: 0 });
  for (let i = 0; i < 60; i++) stepGame(game, {}, 1 / 60);
}

function addHelm(game, raft, c = 1) {
  game.inventory.hotbar[1] = { id: RAFT_HELM.id, count: 1 };
  return placeOnRaft(game, 1, raft.x + (c + 0.5) * TILE, raft.y - 8);
}

test('a wheel and a sail can be installed by aiming directly at their logs', () => {
  const game = calmGame();
  const raft = layRaft(game, 4);
  for (const [c,part] of [[1,RAFT_HELM],[2,RAFT_SAIL]]) {
    game.inventory.hotbar[1] = { id:part.id,count:1 };
    const result = placeOnRaft(game,1,raft.x + (c+.5)*TILE,raft.y+8);
    assert.ok(result?.ok,result?.message);
    assert.equal(game.inventory.hotbar[1],null);
  }
  assert.equal(raft.helm.c,1);
  assert.equal(raft.sail.c,2);
});

test('raft logs and the ship wheel are craftable', () => {
  const game = calmGame();
  game.inventory.hotbar.fill(null);
  game.inventory.backpack.fill(null);
  game.inventory.add('wood', 30);
  game.inventory.add('rope-bundle', 1);
  game.inventory.add('iron', 1);
  game.progress.learnedRecipes.push(RAFT_LOG.id, RAFT_HELM.id);
  assert.equal(craftItem(game, RAFT_LOG), true);
  assert.equal(game.inventory.count(RAFT_LOG.id), RAFT_LOG.amount);
  assert.equal(canCraftItem(game, RAFT_HELM), false, 'the wheel needs a workbench');
  assert.equal(craftItem(game, RAFT_HELM, WORKBENCH.id), true);
});

test('a raft is laid log by log on the water and capped at 15 logs', () => {
  const game = calmGame();
  game.inventory.hotbar[0] = { id: RAFT_LOG.id, count: 40 };
  // Not on land.
  const land = placeOnRaft(game, 0, game.player.x, game.player.y + 10);
  assert.match(land.message, /open water/);
  assert.equal(game.world.rafts.length, 0);

  const raft = layRaft(game, 1);
  assert.equal(deckCount(raft), 1);
  assert.equal(hasRaft(game), true);
  assert.ok(raft.y < raft.waterY, 'the log floats above the waterline');
  const before = game.inventory.count(RAFT_LOG.id);
  for (let i = 1; i < RAFT_TUNING.maxLogs; i++) {
    hover(game, raft.x + i * TILE);
    assert.equal(placeOnRaft(game, 0, raft.x + (i + 0.5) * TILE, raft.y + 8).ok, true);
  }
  assert.equal(deckCount(raft), 15);
  assert.equal(game.inventory.count(RAFT_LOG.id), before - 14);
  hover(game, raft.x + 15 * TILE);
  assert.match(placeOnRaft(game, 0, raft.x + 15.5 * TILE, raft.y + 8).message, /15-log limit/);
  // Logs also extend to the left.
  const small = calmGame();
  const r2 = layRaft(small, 2);
  hover(small, r2.x - TILE);
  assert.equal(placeOnRaft(small, 0, r2.x - 0.5 * TILE, r2.y + 8).ok, true);
  assert.equal(deckCount(r2), 3);
});

test('several rafts can float at once but never merge', () => {
  const game = calmGame();
  const tx = openWaterColumn(game.world, Math.floor(game.player.x / TILE) + 4, 30);
  const a = layRaft(game, 3, tx);
  const b = layRaft(game, 3, tx + 8);
  assert.equal(game.world.rafts.length, 2);
  assert.notEqual(a.id, b.id);
  // Grow A toward B until one gap is left: a log there would join them.
  for (let i = 3; i < 7; i++) {
    hover(game, a.x + i * TILE);
    assert.equal(placeOnRaft(game, 0, a.x + (i + 0.5) * TILE, a.y + 8).ok, true);
  }
  hover(game, a.x + 7 * TILE);
  assert.match(placeOnRaft(game, 0, a.x + 7.5 * TILE, a.y + 8).message, /cannot be joined/);
  // A raft pushed into another stops instead of overlapping it.
  board(game, a, 1.5);
  addHelm(game, a, 1);
  toggleRaftHelm(game);
  for (let i = 0; i < 240; i++) stepGame(game, { right: true }, 1 / 60);
  const aRight = Math.max(...a.cells.map((cell) => a.x + (cell.c + 1) * TILE));
  const bLeft = Math.min(...b.cells.map((cell) => b.x + cell.c * TILE));
  assert.ok(aRight <= bLeft + 0.5, 'rafts collide with each other');
});

test('players stand on the deck and ride along; the wheel sails it', () => {
  const game = calmGame();
  const raft = layRaft(game, 6);
  board(game, raft);
  const { player } = game;
  assert.equal(player.grounded, true);
  assert.ok(Math.abs(player.y + player.height - raft.y) < 0.6);
  assert.equal(isAboardRaft(game), true);
  // Without a wheel, walking does not move the raft.
  const raftX = raft.x;
  for (let i = 0; i < 8; i++) stepGame(game, { right: true }, 1 / 60);
  assert.ok(Math.abs(raft.x - raftX) < 0.5);

  assert.equal(addHelm(game, raft).ok, true);
  Object.assign(game.player, { x: raft.x + 2.5 * TILE });
  assert.equal(nearestItem(game)?.kind, 'raft-helm');
  assert.match(toggleRaftHelm(game), /Sailing/);
  assert.equal(isSailingOnRaft(game), true);
  assert.equal(raftStatus(game).logs, 6);
  const startX = raft.x;
  for (let i = 0; i < 120; i++) stepGame(game, { right: true }, 1 / 60);
  assert.ok(raft.vx > 50 && raft.vx <= RAFT_TUNING.maxSpeed);
  assert.ok(raft.x > startX + 60);
  assert.ok(Math.abs(game.player.x - raftHelmsmanX(raft)) < 0.01, 'helmsman stays at the wheel');
  const fast = raft.vx;
  for (let i = 0; i < 30; i++) stepGame(game, { left: true }, 1 / 60);
  assert.ok(raft.vx < fast - 40, 'steering against the motion brakes');
  stepGame(game, { jump: true }, 1 / 60);
  assert.equal(isSailingOnRaft(game), false);
  assert.equal(raft.driver, null);
  for (let i = 0; i < 600; i++) stepGame(game, {}, 1 / 60);
  assert.ok(Math.abs(raft.vx) < 4, 'coasts down to gentle current drift');
});

test('a raft stops at the shore instead of sailing onto land', () => {
  const game = calmGame();
  const raft = layRaft(game, 4);
  board(game, raft, 1.5);
  addHelm(game, raft, 0);
  toggleRaftHelm(game);
  for (let i = 0; i < 60 * 40; i++) {
    stepGame(game, { left: true }, 1 / 60);
    for (const cell of raft.cells) {
      if (!cell.deck) continue;
      assert.ok(waterTileAt(game.world, Math.floor((raft.x + cell.c * TILE + TILE / 2) / TILE), WATER_ROW));
    }
  }
  assert.ok(Math.abs(raft.vx) < 30, 'beached against the island');
});

test('building on top follows its own 20-block limit and support rules', () => {
  const game = calmGame();
  const raft = layRaft(game, 6);
  board(game, raft);
  game.inventory.hotbar[2] = { id: 'wood', count: 40 };
  const at = (c, r) => [raft.x + (c + 0.5) * TILE, raft.y + (r + 0.5) * TILE];
  assert.match(placeOnRaft(game, 2, ...at(4, -3)).message, /touch/);
  assert.equal(placeOnRaft(game, 2, ...at(4, -1)).ok, true);
  assert.equal(placeOnRaft(game, 2, ...at(4, -2)).ok, true);
  game.inventory.hotbar[4] = { id: 'workbench', count: 1 };
  assert.match(placeOnRaft(game, 4, ...at(3, -1)).message, /plain blocks/);
  // Plain blocks cannot lengthen the hull; only logs can.
  assert.equal(placeOnRaft(game, 2, ...at(6, 0)), null);
  // A block holding others up cannot be removed; the top one can.
  assert.match(removeFromRaft(game, ...at(4, -1)).message, /rest on/);
  assert.equal(removeFromRaft(game, ...at(4, -2)).inventoryChanged, true);
  // Fill up to the cap: columns 0, 1, 4 and 5, four high, plus the remaining slots.
  let built = 1;
  for (const c of [0, 1, 4, 5]) for (let r = -1; r >= -6; r--) {
    if (built < RAFT_TUNING.maxBlocks && placeOnRaft(game, 2, ...at(c, r))?.ok) built++;
  }
  assert.equal(built, RAFT_TUNING.maxBlocks);
  assert.match(placeOnRaft(game, 2, ...at(2, -1)).message, /at most 20/);
});

test('logs come back from the ends, and the last log takes the raft out of the water', () => {
  const game = calmGame();
  const raft = layRaft(game, 3);
  const logs = game.inventory.count(RAFT_LOG.id);
  hover(game, raft.x + TILE);
  assert.match(removeFromRaft(game, raft.x + 1.5 * TILE, raft.y + 8).message, /end logs/);
  assert.equal(removeFromRaft(game, raft.x + 2.5 * TILE, raft.y + 8).inventoryChanged, true);
  assert.equal(removeFromRaft(game, raft.x + 1.5 * TILE, raft.y + 8).inventoryChanged, true);
  assert.equal(removeFromRaft(game, raft.x + 0.5 * TILE, raft.y + 8).inventoryChanged, true);
  assert.equal(game.world.rafts.length, 0);
  assert.equal(game.inventory.count(RAFT_LOG.id), logs + 3);
  assert.equal(hasRaft(game), false);
});

test('rafts, wheels and built blocks survive save and reload with the rider aboard', () => {
  const game = calmGame();
  const raft = layRaft(game, 5);
  board(game, raft);
  addHelm(game, raft);
  game.inventory.hotbar[2] = { id: 'stone', count: 3 };
  placeOnRaft(game, 2, raft.x + 3.5 * TILE, raft.y - 8);
  const reloaded = createGame(decodeSave(JSON.parse(JSON.stringify(encodeSave(game)))));
  const copy = reloaded.world.rafts[0];
  assert.equal(reloaded.world.rafts.length, 1);
  assert.equal(copy.id, raft.id);
  assert.equal(deckCount(copy), 5);
  assert.deepEqual(copy.helm, { c: 1 });
  assert.ok(copy.cells.some((cell) => cell.item === 'stone'));
  assert.ok(Math.abs(reloaded.player.x - game.player.x) < 1e-6);
  assert.ok(Math.abs(reloaded.player.y + reloaded.player.height - copy.y) < 1.5, 'rider reloads on the deck');
});

// --- Multiplayer: two clients exchanging raft messages every frame they allow ---

function pair() {
  const a = calmGame();
  const b = calmGame();
  a.localPeerId = '11111111-1111-4111-8111-111111111111';
  b.localPeerId = '22222222-2222-4222-8222-222222222222';
  return { a, b };
}

function exchange(from, to) {
  const message = raftBroadcast(from, from.elapsed);
  if (message) applyRemoteRafts(to, from.localPeerId, JSON.parse(JSON.stringify(message)), to.elapsed);
}

function frame(a, b, inputA = {}, inputB = {}) {
  stepGame(a, inputA, 1 / 60);
  stepGame(b, inputB, 1 / 60);
  exchange(a, b);
  exchange(b, a);
}

test('multiplayer: the other player sees the raft and stays aboard while the owner steers', () => {
  const { a, b } = pair();
  const raft = layRaft(a, 6);
  board(a, raft, 1.5);
  addHelm(a, raft, 0);
  for (let i = 0; i < 20; i++) frame(a, b);
  const remote = b.world.rafts.find((r) => r.id === raft.id);
  assert.ok(remote, 'raft reached the other player');
  assert.equal(deckCount(remote), 6);
  assert.deepEqual(remote.helm, { c: 0 });
  // B climbs aboard near the stern while A takes the wheel and sails off.
  board(b, remote, 4.5);
  assert.equal(isAboardRaft(b), true);
  assert.match(toggleRaftHelm(a), /Sailing/);
  const startA = raft.x;
  const offset = b.player.x - remote.x;
  for (let i = 0; i < 180; i++) {
    frame(a, b, { right: true });
    assert.equal(isAboardRaft(b), true, 'rider stays on the moving raft (frame ' + i + ')');
  }
  assert.ok(raft.x > startA + 100, 'A sailed');
  assert.ok(Math.abs(remote.x - raft.x) < 12, 'B sees the raft where A has it');
  assert.ok(Math.abs(b.player.x - remote.x - offset) < 3, 'B was carried with it');
  // B cannot grab a wheel A is holding.
  Object.assign(b.player, { x: remote.x + 1.5 * TILE });
  assert.equal(toggleRaftHelm(b), 'Someone else is at the wheel.');
});

test('multiplayer: the wheel changes hands and builds on a shared raft reach the owner', () => {
  const { a, b } = pair();
  const raft = layRaft(a, 6);
  board(a, raft, 4.5);
  addHelm(a, raft, 1);
  for (let i = 0; i < 20; i++) frame(a, b);
  const remote = b.world.rafts.find((r) => r.id === raft.id);
  board(b, remote, 1.5);
  for (let i = 0; i < 10; i++) frame(a, b);
  // B steers A's raft; A now rides it.
  assert.match(toggleRaftHelm(b), /Sailing/);
  for (let i = 0; i < 10; i++) frame(a, b);
  assert.equal(raft.driver, b.localPeerId);
  const startB = remote.x;
  for (let i = 0; i < 150; i++) {
    frame(a, b, {}, { right: true });
    assert.equal(isAboardRaft(a), true, 'owner stays aboard while the guest steers');
  }
  assert.ok(remote.x > startB + 80);
  assert.ok(Math.abs(raft.x - remote.x) < 12);
  // B builds a wall; A receives it.
  b.inventory.hotbar[2] = { id: 'wood', count: 5 };
  stepGame(b, { jump: true }, 1 / 60);
  assert.equal(placeOnRaft(b, 2, remote.x + 5.5 * TILE, remote.y - 8).ok, true);
  for (let i = 0; i < 20; i++) frame(a, b);
  assert.ok(raft.cells.some((cell) => !cell.deck && cell.c === 5 && cell.r === -1));
  assert.equal(raft.driver, null);
  // Guests do not save other players' rafts; the owner does.
  assert.equal(encodeSave(b).world.rafts ?? undefined, undefined);
  assert.equal(encodeSave(a).world.rafts.length, 1);
});

test('multiplayer: a raft disappears for others when its owner leaves', () => {
  const { a, b } = pair();
  const raft = layRaft(a, 3);
  for (let i = 0; i < 20; i++) frame(a, b);
  assert.equal(b.world.rafts.length, 1);
  b.elapsed += 10;
  pruneRemoteRafts(b, new Set(), b.elapsed);
  assert.equal(b.world.rafts.length, 0);
  assert.equal(a.world.rafts[0], raft, 'the owner keeps it');
});

// --- Grid alignment and never trapping the player ---

test('a lowered anchor holds the raft still and building remains usable off the tile grid', () => {
  const game = calmGame();
  const tx = openWaterColumn(game.world, Math.floor(game.player.x / TILE) + 30, 40);
  const raft = layRaft(game, 5, tx + 10);
  board(game, raft, 3.5);
  addHelm(game, raft, 3);
  toggleRaftHelm(game);
  for (let i = 0; i < 77; i++) stepGame(game, {right:true}, 1/60);
  toggleRaftHelm(game);
  for (let i = 0; i < 120; i++) stepGame(game, {}, 1/60);
  game.inventory.hotbar[2] = { id: RAFT_ANCHOR.id, count: 1 };
  assert.equal(placeOnRaft(game, 2, raft.x + 2.5 * TILE, raft.y - 8).ok, true);
  board(game, raft, 2.5);
  assert.match(maintainRaft(game,raftMaintenanceItem(game)),/lowered/);
  const x=raft.x,y=raft.y;
  for(let i=0;i<120;i++)stepGame(game,{},1/60);
  assert.equal(raft.x,x);assert.equal(raft.y,y);assert.equal(raft.vx,0);
  game.inventory.hotbar[2] = { id: 'wood', count: 3 };
  assert.equal(placeOnRaft(game, 2, raft.x + 1.5 * TILE, raft.y - 8).ok, true);
  assert.equal(removeFromRaft(game, raft.x + 1.5 * TILE, raft.y - 8).inventoryChanged, true);
});

test('aiming at a tile still breaks the raft block under it while the raft is between grid columns', () => {
  const game = calmGame();
  const raft = layRaft(game, 5);
  board(game, raft, 0.5);
  game.inventory.hotbar[2] = { id: 'wood', count: 3 };
  assert.equal(placeOnRaft(game, 2, raft.x + 2.5 * TILE, raft.y - 8).ok, true);
  const shift = Math.floor(raft.x / TILE) * TILE + 7 - raft.x; // half a block off grid
  raft.x += shift;
  game.player.x += shift;
  // The pointer is in the gap the aimed tile covers, just left of the block.
  const blocksBefore = raft.cells.length;
  assert.equal(removeFromRaft(game, raft.x + 2 * TILE - 2, raft.y - 8)?.inventoryChanged, true);
  assert.equal(raft.cells.length, blocksBefore - 1);
});

test('a wall built beside the wheel never traps the helmsman', () => {
  const game = calmGame();
  const raft = layRaft(game, 7);
  board(game, raft, 6.5);
  addHelm(game, raft, 6);
  game.inventory.hotbar[2] = { id: 'wood', count: 10 };
  for (const [c, r] of [[5, -1], [5, -2], [5, -3], [4, -3]]) assert.equal(placeOnRaft(game, 2, raft.x + (c + 0.5) * TILE, raft.y + (r + 0.5) * TILE).ok, true);
  toggleRaftHelm(game);
  const inBlock = () => raft.cells.some((cell) => {
    const p = game.player;
    const cx = raft.x + cell.c * TILE;
    const cy = raft.y + cell.r * TILE;
    return p.x + p.width / 2 > cx + 0.01 && p.x - p.width / 2 < cx + TILE - 0.01 && p.y + p.height > cy + 0.01 && p.y < cy + TILE - 0.01;
  });
  assert.equal(inBlock(), false, 'the helmsman stands on the free side of the wheel');
  for (let i = 0; i < 90; i++) stepGame(game, { left: true }, 1 / 60);
  toggleRaftHelm(game);
  // Walk around the deck while the raft slows down and docks.
  const start = game.player.x - raft.x;
  for (let i = 0; i < 200; i++) {
    stepGame(game, { left: i < 100, right: i >= 100 }, 1 / 60);
    assert.equal(inBlock(), false, 'frame ' + i);
  }
  for (let i = 0; i < 40; i++) stepGame(game, { right: true }, 1 / 60);
  assert.notEqual(game.player.x - raft.x, start, 'the player can still move');
  // Even a block forced onto the player pushes them out instead of trapping them.
  raft.cells.push({ c: Math.floor((game.player.x - raft.x) / TILE), r: -1, m: 5, item: 'wood' });
  stepGame(game, {}, 1 / 60);
  assert.equal(inBlock(), false);
});

test('multiplayer: a lowered anchor stops the raft at the same spot for everyone', () => {
  const { a, b } = pair();
  const raft = layRaft(a, 4);
  board(a, raft, 3.5);
  addHelm(a, raft, 3);
  for (let i = 0; i < 20; i++) frame(a, b);
  toggleRaftHelm(a);
  for (let i = 0; i < 67; i++) frame(a, b, { right: true });
  toggleRaftHelm(a);
  a.inventory.hotbar[2] = { id: RAFT_ANCHOR.id, count: 1 };
  assert.equal(placeOnRaft(a, 2, raft.x + 2.5 * TILE, raft.y - 8).ok, true);
  board(a, raft, 2.5);
  assert.match(maintainRaft(a,raftMaintenanceItem(a)),/lowered/);
  for (let i = 0; i < 600; i++) frame(a, b);
  const remote = b.world.rafts[0];
  assert.equal(remote.anchor.lowered, true);
  assert.equal(raft.vx, 0);
  assert.equal(remote.x, raft.x);
  assert.equal(remote.y, raft.y);
});

test('a ship’s wheel needs a raft of at least 3 logs, and a raft takes only one wheel', () => {
  const game = calmGame();
  const raft = layRaft(game, 2);
  board(game, raft, 0.5);
  assert.equal(RAFT_TUNING.minLogsForHelm, 3);
  const early = addHelm(game, raft, 0);
  assert.equal(early.ok, undefined);
  assert.equal(early.message, 'A raft needs at least 3 logs before it can take a wheel.');
  assert.equal(raft.helm, null);
  assert.equal(game.inventory.hotbar[1]?.count, 1, 'the wheel stays in the hotbar');

  hover(game, raft.x + 2 * TILE);
  assert.equal(placeOnRaft(game, 0, raft.x + 2.5 * TILE, raft.y + 8).ok, true);
  assert.equal(deckCount(raft), 3);
  board(game, raft, 0.5);
  assert.equal(addHelm(game, raft, 0).ok, true);
  assert.deepEqual(raft.helm, { c: 0 });

  // A second wheel is refused anywhere on the same raft.
  for (const c of [1, 2]) {
    const second = addHelm(game, raft, c);
    assert.equal(second.message, 'This raft already has a wheel.');
  }
  assert.deepEqual(raft.helm, { c: 0 });
  assert.equal(game.inventory.hotbar[1]?.count, 1, 'the spare wheel is not used up');

  // With the wheel aboard, the raft cannot shrink below 3 logs.
  const end = removeFromRaft(game, raft.x + 2.5 * TILE, raft.y + 8);
  assert.equal(end.message, 'A raft with a wheel needs at least 3 logs. Take the wheel off first.');
  assert.equal(deckCount(raft), 3);
  assert.equal(removeFromRaft(game, raft.x + 0.5 * TILE, raft.y - 8).message, "Raft Wheel removed.");
  assert.equal(removeFromRaft(game, raft.x + 2.5 * TILE, raft.y + 8).inventoryChanged, true);
  assert.equal(deckCount(raft), 2);
});

test('longer rafts sail slower, and at most one craftable sail boosts raft speed', () => {
  const game = calmGame();
  game.inventory.hotbar.fill(null);
  game.inventory.backpack.fill(null);
  game.inventory.add('wood', 10);
  game.inventory.add('cloth', 3);
  game.inventory.add('rope-bundle', 1);
  game.progress.learnedRecipes.push(RAFT_SAIL.id);
  assert.equal(canCraftItem(game, RAFT_SAIL), false, 'the sail needs a workbench');
  assert.equal(craftItem(game, RAFT_SAIL, WORKBENCH.id), true);
  assert.equal(game.inventory.count(RAFT_SAIL.id), 1);

  const shortRaft = layRaft(game, 3);
  const longGame = calmGame();
  const longRaft = layRaft(longGame, 12);
  assert.ok(raftSpeedProfile(longRaft).maxSpeed < raftSpeedProfile(shortRaft).maxSpeed);

  board(game, shortRaft, 0.5);
  addHelm(game, shortRaft, 0);
  toggleRaftHelm(game);
  for (let i = 0; i < 240; i++) stepGame(game, { right: true }, 1 / 60);
  const shortSpeed = shortRaft.vx;

  board(longGame, longRaft, 0.5);
  addHelm(longGame, longRaft, 0);
  toggleRaftHelm(longGame);
  for (let i = 0; i < 240; i++) stepGame(longGame, { right: true }, 1 / 60);
  assert.ok(longRaft.vx < shortSpeed - 20, 'longer raft is slower than shorter raft');

  // Stop the short raft and hoist a sail on column 2; a second sail is refused.
  toggleRaftHelm(game);
  for (let i = 0; i < 400; i++) stepGame(game, {}, 1 / 60);
  const sailSlot = 2;
  game.inventory.hotbar[sailSlot] = { id: RAFT_SAIL.id, count: 1 };
  hover(game, shortRaft.x + 2 * TILE);
  assert.equal(placeOnRaft(game, sailSlot, shortRaft.x + 2.5 * TILE, shortRaft.y - 8).ok, true);
  assert.deepEqual(shortRaft.sail, { c: 2 });
  assert.equal(raftStatus(game).hasSail, true);

  game.inventory.hotbar[sailSlot] = { id: RAFT_SAIL.id, count: 1 };
  assert.equal(placeOnRaft(game, sailSlot, shortRaft.x + 1.5 * TILE, shortRaft.y - 8).message, 'This raft already has a sail.');

  // Sail boosts top speed beyond the unsailed raft with a favorable wind.
  board(game, shortRaft, 0.5);
  toggleRaftHelm(game);
  for (let i = 0; i < 240; i++) stepGame(game, { right: true }, 1 / 60);
  assert.ok(shortRaft.vx > shortSpeed + 40, 'sail increases raft speed');

  // Save/reload preserves the sail, and removing it returns it to inventory.
  const reloaded = createGame(decodeSave(JSON.parse(JSON.stringify(encodeSave(game)))));
  assert.deepEqual(reloaded.world.rafts[0].sail, { c: 2 });
  assert.equal(removeFromRaft(game, shortRaft.x + 2.5 * TILE, shortRaft.y - 8).message, 'Raft Sail removed.');
  assert.equal(shortRaft.sail, null);
});
