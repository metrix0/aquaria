import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, nearestItem } from '../src/gameplay/simulation.js';
import { createRaft, raftSpeedProfile, RAFT_TUNING, maintainRaft, toggleRaftHelm, stepRaft, encodeRaft, decodeRaft } from '../src/gameplay/raft.js';
import { raftWindAt } from '../src/gameplay/raft-weather.js';
import { raftBroadcast, applyRemoteRafts } from '../src/multiplayer/raft-sync.js';
import { encodeSave, decodeSave } from '../src/save.js';
import { TILE, WATER_ROW, COLS } from '../src/world/generation.js';
import { waterTileAt, solidAt } from '../src/world.js';

function fixture() {
  const game = createGame();
  let tx = Math.floor(game.player.x / TILE) + 4;
  for (; tx < COLS - 60; tx++) {
    if (Array.from({length: 50}, (_, i) => tx + i - 2).every(c =>
      waterTileAt(game.world, c, WATER_ROW) && !solidAt(game.world, c, WATER_ROW - 1))) break;
  }
  assert.ok(tx < COLS - 60);
  const raft = createRaft((tx + 20) * TILE, WATER_ROW * TILE, {logs: 5});
  raft.helm = {c: 0}; raft.sail = {c: 4};
  game.world.rafts = [raft];
  return {game, raft};
}
function stand(game, raft, c) {
  Object.assign(game.player, {x: raft.x + (c + .5) * TILE, y: raft.y - game.player.height, isSailingOnRaft: false, grounded: true});
}
test('wind reverses predictably and lowering the sail cancels a headwind', () => {
  const raft = createRaft(100, 100, {logs: 3});
  raft.sail = {c: 2};
  const wind = raftWindAt(10, 12);
  assert.equal(Math.sign(wind), -Math.sign(raftWindAt(55, 12)));
  assert.equal(Math.abs(raftWindAt(45, 12)), 0);
  assert.equal(raftSpeedProfile(raft, wind, Math.sign(wind)).maxSpeed, 210);
  const headwindSpeed = raftSpeedProfile(raft, wind, -Math.sign(wind)).maxSpeed;
  raft.sail.raised = false;
  assert.equal(raftSpeedProfile(raft, wind, Math.sign(wind)).maxSpeed, 140);
  assert.equal(raftSpeedProfile(raft, wind, -Math.sign(wind)).maxSpeed, 140);
  assert.ok(headwindSpeed < 140);
});
test('the actual sailing simulation slows into headwind and recovers when furled', () => {
  const {game, raft} = fixture();
  stand(game, raft, 0); toggleRaftHelm(game);
  const tail = raftWindAt(10, game.weatherSeed) > 0 ? 10 : 55;
  const head = tail === 10 ? 55 : 10;
  const startX = raft.x;
  const step = worldTime => {
    raft.x = startX; raft.vx = 0;
    for(let i=0;i<180;i++) stepRaft(game,{right:true,worldTime},1/60);
  };
  step(tail); const favorable = raft.vx;
  step(head); const opposed = raft.vx;
  assert.ok(opposed < favorable * .8);
  raft.sail.raised = false;
  step(head); assert.ok(raft.vx > opposed);
});
test('a leak develops while sailing, reduces speed and can be patched with the interaction prompt', () => {
  const {game, raft} = fixture();
  const before = raftSpeedProfile(raft).maxSpeed;
  stand(game, raft, 0); toggleRaftHelm(game);
  raft.vx = 75; raft.leakTravel = RAFT_TUNING.leakInterval - .01;
  stepRaft(game, {right:true, worldTime:0}, 1/60);
  assert.equal(raft.leaks.length, 1);
  assert.ok(![0,4].includes(raft.leaks[0]));
  assert.ok(raftSpeedProfile(raft).maxSpeed < before);
  assert.equal(nearestItem(game).kind, 'raft-helm');
  toggleRaftHelm(game);
  stand(game, raft, raft.leaks[0]);
  const item = nearestItem(game);
  assert.equal(item.kind,'raft-leak');
  assert.equal(maintainRaft(game,item), 'Leak patched!');
  assert.equal(raftSpeedProfile(raft).maxSpeed, before);
  stand(game, raft, 4);
  assert.equal(maintainRaft(game,nearestItem(game)), 'Sail lowered.');
  assert.equal(maintainRaft(game,nearestItem(game)), 'Sail raised.');
});
test('lowered sail and leaks survive save and remote revision updates', () => {
  const {game, raft} = fixture();
  raft.leaks = [1,2]; raft.sail.raised = false;
  const saved = createGame(decodeSave(JSON.parse(JSON.stringify(encodeSave(game)))));
  assert.deepEqual(saved.world.rafts[0].leaks,[1,2]);
  assert.equal(saved.world.rafts[0].sail.raised,false);
  const old = encodeRaft(raft,0); delete old.leaks; delete old.sailLowered;
  assert.deepEqual(decodeRaft(old,0).leaks,[]);
  assert.equal(decodeRaft(old,0).sail.raised,undefined);
  const invalid = {...old,leaks:[1,1,2,3,4,99,'2']};
  assert.deepEqual(decodeRaft(invalid,0).leaks,[1,2,3]);
  game.localPeerId = 'owner';
  const peer = createGame(); peer.localPeerId = 'crew';
  applyRemoteRafts(peer,'owner',raftBroadcast(game,0),0);
  const remote = peer.world.rafts[0];
  assert.deepEqual(remote.leaks,[1,2]);
  assert.equal(remote.sail.raised,false);
  stand(peer,remote,1);
  assert.equal(maintainRaft(peer,nearestItem(peer)),'Leak patched!');
  applyRemoteRafts(game,'crew',raftBroadcast(peer,1),1);
  assert.deepEqual(raft.leaks,[2]);
  stand(peer,remote,4);
  assert.equal(maintainRaft(peer,nearestItem(peer)),'Sail raised.');
  applyRemoteRafts(game,'crew',raftBroadcast(peer,2),2);
  assert.equal(raft.sail.raised,undefined);
});
