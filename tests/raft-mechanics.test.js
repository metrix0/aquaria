import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, nearestItem } from '../src/gameplay/simulation.js';
import { createRaft, raftSpeedProfile, RAFT_TUNING, maintainRaft, toggleRaftHelm, stepRaft, encodeRaft, decodeRaft } from '../src/gameplay/raft.js';
import { chooseRaftWind, stepRaftWind } from '../src/gameplay/raft-weather.js';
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
test('lowering the sail cancels a headwind', () => {
  const raft = createRaft(100, 100, {logs: 3});
  raft.sail = {c: 2};
  const wind = 1;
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
  const tail = 1;
  const head = -1;
  const startX = raft.x;
  const step = wind => {
    raft.x = startX; raft.vx = 2;
    raft.wind = wind; raft.windTarget = wind; raft.windRun = 5;
    for(let i=0;i<180;i++) stepRaft(game,{right:true,worldTime:10},1/60);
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

test('wind waits five sailing seconds, holds one state, and fades after stopping', () => {
  const r = {};
  const seed = 12;
  let t = 0;
  while (chooseRaftWind(t + 5, seed, 1) === 0) t += 1;
  for (let i=0;i<19;i++) assert.equal(stepRaftWind(r,true,.25,t+i*.25,seed,1),0);
  assert.equal(r.windTarget,undefined);
  const initial = stepRaftWind(r,true,.25,t+5,seed,1);
  assert.ok(Math.abs(initial) > 0 && Math.abs(initial) < .05);
  const chosen = r.windTarget;
  for (let i=0;i<24;i++) stepRaftWind(r,true,.25,t+6+i*.25,seed,-1);
  assert.equal(r.wind,chosen);
  for (let i=0;i<240;i++) stepRaftWind(r,true,.25,100+i*.25,seed,-1);
  assert.equal(r.wind,chosen);
  const fading = stepRaftWind(r,false,.25,200,seed,1);
  assert.ok(Math.abs(fading) < Math.abs(chosen) && Math.abs(fading) > 0);
  for (let i=0;i<20;i++) stepRaftWind(r,false,.25,201+i*.25,seed,1);
  assert.equal(r.wind,0); assert.equal(r.windRun,0); assert.equal(r.windTarget,null);
  for (let i=0;i<19;i++) assert.equal(stepRaftWind(r,true,.25,300+i*.25,seed,1),0);
});
test('calm is a real persistent voyage state, not an uninitialized wind', () => {
  const seed = 12;
  let t = 0;
  while (chooseRaftWind(t,seed,1) !== 0) t++;
  const r = {windRun:4.75};
  stepRaftWind(r,true,.25,t,seed,1);
  assert.equal(r.windTarget,0);
  for(let i=0;i<240;i++) assert.equal(stepRaftWind(r,true,.25,t+i,seed,-1),0);
  assert.deepEqual(new Set(Array.from({length:100},(_,i)=>Math.sign(chooseRaftWind(i,seed,1)))),new Set([-1,0,1]));
});
test('wind state is shared by raft authority with crew', () => {
  const {game,raft} = fixture();
  game.localPeerId = 'owner'; raft.wind = -.6; raft.windRun = 5; raft.windTarget = -.9;
  const crew = createGame(); crew.localPeerId = 'crew';
  applyRemoteRafts(crew,'owner',raftBroadcast(game,0),0);
  const remote = crew.world.rafts[0];
  assert.equal(remote.wind,-.6); assert.equal(remote.windRun,5); assert.equal(remote.windTarget,-.9);
  raft.wind = -.5; raft.windTarget = null; raft.windRun = 0;
  applyRemoteRafts(crew,'owner',raftBroadcast(game,.25),.25);
  assert.equal(remote.wind,-.5); assert.equal(remote.windTarget,null); assert.equal(remote.windRun,0);
});
