import assert from 'node:assert/strict';
import test from 'node:test';
import { MATERIAL, RAFT_LOG } from '../src/content.js';
import { decodeRaft } from '../src/gameplay/raft.js';
import { applyTerrain, createGame, transitionZone } from '../src/gameplay/simulation.js';
import { applyRemoteRafts, pruneRemoteRafts, raftBroadcast } from '../src/multiplayer/raft-sync.js';
import { doorAt, tileAt } from '../src/world.js';
import { TILE, WATER, WEST_EXTENSION } from '../src/world/generation.js';
import { MARBLE_CITY_ZONE } from '../src/world/marble-city.js';

test('room edits during a city visit stay on the island without moving the visitor', () => {
  const g = createGame(), outside = g.world;
  const tx = WEST_EXTENSION + 57;
  transitionZone(g, MARBLE_CITY_ZONE);
  const visitor = g.player;
  const { x, y } = visitor;
  applyTerrain(g, tx, 6, MATERIAL.wood);
  applyTerrain(g, tx + 1, 6, MATERIAL.door);
  assert.equal(tileAt(outside, tx, 6), MATERIAL.wood);
  assert.ok(doorAt(outside, tx + 1, 6));
  assert.equal(g.world.doors.size, 0);
  assert.equal(g.player, visitor);
  assert.deepEqual([g.player.x,g.player.y], [x,y]);
  transitionZone(g, 'overworld');
  assert.equal(tileAt(g.world, tx, 6), MATERIAL.wood);
});

test('raft ownership, heartbeats, removal and expiry stay on the sea during city visits', () => {
  const a = createGame(), b = createGame();
  a.localPeerId = 'owner';
  b.localPeerId = 'visitor';
  const raft = decodeRaft({id:'skiff', x:200*TILE, waterY:WATER, cells:[[0,0,RAFT_LOG.id,1]]},0);
  a.world.rafts.push(raft);
  for (const game of [a,b]) transitionZone(game, MARBLE_CITY_ZONE);
  applyRemoteRafts(b, a.localPeerId, raftBroadcast(a,0), 0);
  const remote = b.worlds.overworld.rafts;
  assert.equal(remote[0]?.id,'skiff');
  assert.equal(remote[0]?.owner,'owner');
  assert.equal(b.world.rafts.length,0);
  pruneRemoteRafts(b,new Set(),8);
  assert.equal(remote.length,0);
  applyRemoteRafts(b,a.localPeerId,raftBroadcast(a,9),9);
  assert.equal(remote.length,1);
  a.worlds.overworld.rafts.length = 0;
  a.worlds.overworld.removedRafts = [raft.id];
  applyRemoteRafts(b,a.localPeerId,raftBroadcast(a,10),10);
  assert.equal(remote.length,0);
});
