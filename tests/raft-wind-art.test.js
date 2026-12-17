import test from 'node:test';
import assert from 'node:assert/strict';
import { windGusts, drawWindPennant } from '../src/raft-weather-art.js';
import { raftWindStatus } from '../src/gameplay/raft-weather.js';
import { createGame } from '../src/gameplay/simulation.js';
import { createRaft, raftHelmItem } from '../src/gameplay/raft.js';

const camera = {x:1000,y:0,width:480,height:300};
test('wind moves across the viewport independently of camera travel', () => {
  const a = windGusts(camera,200,1,3,false);
  const b = windGusts({...camera,x:1150},200,1,3,false);
  assert.ok(a.length > 4);
  assert.equal(a.length,b.length);
  for (let i=0;i<a.length;i++) assert.ok(Math.abs(b[i].x-a[i].x-150)<1e-6);
  const c = windGusts(camera,200,1,3.02,false);
  const common = a.filter(p=>c.some(q=>q.seed===p.seed && q.variation===p.variation));
  assert.ok(common.length>4);
  for (const p of common) assert.ok(c.find(q=>q.seed===p.seed && q.variation===p.variation).x-p.x>4);
});
test('gusts reverse, fade to zero and honor reduced motion', () => {
  const a=windGusts(camera,200,1,3,false);
  const b=windGusts(camera,200,-1,3,false);
  const fade=windGusts(camera,200,.2,3,false);
  assert.equal(a.length,b.length);
  for(let i=0;i<a.length;i++){
    assert.equal(a[i].dir,1); assert.equal(b[i].dir,-1);
    assert.ok(Math.abs(a[i].x+b[i].x-(2*camera.x+camera.width))<1e-6);
    assert.ok(Math.abs(fade[i].opacity-a[i].opacity*.2)<1e-6);
  }
  assert.deepEqual(windGusts(camera,200,0,3,false),[]);
  assert.deepEqual(windGusts(camera,200,1,3,true),windGusts(camera,200,1,20,true));
});
test('mast pennant direction and color distinguish headwind and tailwind', () => {
  const pixels=[]; const ctx={save(){},restore(){},fillRect(x,y,w,h){pixels.push({x,y,w,h,color:this.fillStyle});}};
  drawWindPennant(ctx,100,100,1,'tailwind',0,true);
  assert.ok(pixels.some(p=>p.x>110));assert.ok(pixels.some(p=>p.color==='#8ddbd0'));
  pixels.length=0;
  drawWindPennant(ctx,100,100,-1,'headwind',0,true);
  assert.ok(pixels.some(p=>p.x<90));assert.ok(pixels.some(p=>p.color==='#e28c65'));
  pixels.length=0;
  drawWindPennant(ctx,100,100,0,'calm',0,true);
  assert.ok(pixels.every(p=>p.x>=99&&p.x<=102));
});
test('the wheel prompt explains when to adjust the sail', () => {
  const game=createGame(),raft=createRaft(200,200,{logs:3});
  raft.helm={c:0};raft.sail={c:2};game.world.rafts=[raft];
  Object.assign(game.player,{isSailingOnRaft:true,raftId:raft.id,x:200,y:160});
  raft.vx=100;raft.wind=-.9;
  assert.equal(raftWindStatus(raft),'headwind');
  assert.match(raftHelmItem(game).prompt,/lower sail/);
  raft.sail.raised=false;
  assert.doesNotMatch(raftHelmItem(game).prompt,/lower sail/);
  raft.wind=.9;
  assert.match(raftHelmItem(game).prompt,/raise sail/);
  raft.wind=0;
  assert.equal(raftWindStatus(raft),'calm');
  assert.equal(raftHelmItem(game).prompt,'Let go of the wheel');
});
