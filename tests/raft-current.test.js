import test from 'node:test';
import assert from 'node:assert/strict';
import { TILE, WATER_ROW } from '../src/world/generation.js';
import { MATERIAL } from '../src/content.js';
import { raftDriftTarget, openSeaDirection } from '../src/gameplay/raft-current.js';
import { createRaft } from '../src/gameplay/raft.js';

function fixture() {
  const world = { cols: 240, rows: 40, grid: new Uint8Array(240 * 40), doors: new Map() };
  const raft = createRaft(100 * TILE, WATER_ROW * TILE, { logs: 4 });
  const block = (c, row = WATER_ROW) => { world.grid[row * world.cols + c] = MATERIAL.stone; };
  return { world, raft, block };
}

test('drifts away from the closest surface block on either side, even against wind', () => {
  const a = fixture(); a.block(95); a.block(125);
  assert.equal(raftDriftTarget(a.world,a.raft),2.5);
  a.raft.sail={c:2};
  assert.ok(raftDriftTarget(a.world,a.raft,-1)>0);
  const b = fixture(); b.block(105,WATER_ROW-1); b.block(75);
  assert.equal(raftDriftTarget(b.world,b.raft),-2.5);
  assert.ok(raftDriftTarget(b.world,b.raft,1)<0);
});

test('49 blocks still repels, exactly 50 blocks uses seeded random open-water direction', () => {
  let t=0; while(openSeaDirection(t,8)!==-1)t+=20;
  const near=fixture();near.block(50);
  assert.equal(raftDriftTarget(near.world,near.raft,0,t,8),2.5);
  const far=fixture();far.block(49);
  assert.equal(raftDriftTarget(far.world,far.raft,0,t,8),-2.5);
  far.block(105,WATER_ROW+5);
  assert.equal(raftDriftTarget(far.world,far.raft,0,t,8),-2.5);
});

test('open sea current can flow left or right and is stable within each 20-second interval', () => {
  const {world,raft}=fixture();
  const directions=new Set();
  for(let t=0;t<600;t+=20){
    const drift=raftDriftTarget(world,raft,0,t,21);
    assert.equal(raftDriftTarget(world,raft,0,t+19,21),drift);
    directions.add(drift);
  }
  assert.deepEqual(directions,new Set([-2.5,2.5]));
});

test('terrain edits immediately change the nearest obstacle', () => {
  const {world,raft,block}=fixture();
  block(95); assert.equal(raftDriftTarget(world,raft),2.5);
  block(104); assert.equal(raftDriftTarget(world,raft),-2.5);
});
