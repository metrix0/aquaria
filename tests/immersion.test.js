import test from 'node:test';
import assert from 'node:assert/strict';
import { worldConditions } from '../src/environment.js';
import { rainDensity, cloudShade, currentAt, drawBiomeEvents } from '../src/world/immersion.js';
import { huntingFish, snapshotFishSchools, stepSchoolFish, stepFish } from '../src/gameplay/friends/fish.js';
import { bossArrival } from '../src/boss-hud.js';

test('showers have advancing fronts, a lead-in and occasional clearing bows', () => {
  let storm, bow;
  for (let s=0;s<30000;s++) {
    const c = worldConditions(s, 42);
    if (c.rain===1 && !storm) storm = s;
    if (c.front?.bow > .9) { bow = s; break; }
  }
  assert.ok(storm && bow);
  const wet = worldConditions(storm,42);
  assert.equal(worldConditions(storm-6,42).rain, 0);
  assert.ok(worldConditions(storm-6,42).front.cover > 0);
  assert.equal(worldConditions(bow,42).rain, 0);
  assert.deepEqual(worldConditions(bow,42),worldConditions(bow,42));
  const x = wet.front.center;
  assert.equal(rainDensity(x,wet.front),1);
  assert.ok(rainDensity(x+715,wet.front) < .4);
  assert.notEqual(x,worldConditions(storm+1,42).front.center);
  assert.equal(rainDensity(100,worldConditions(60,42,'storm').front),1);
  assert.equal(cloudShade(50,50,{darkness:1}),0);
  assert.notEqual(cloudShade(50,1,{}),cloudShade(50,9,{}));
});

function openWater() {
  const grid = new Uint8Array(60*60);
  return {grid, flooded: new Uint8Array(grid.length).fill(1), doors:new Map(), cols:60, rows:60};
}

test('predators turn peaceful schools and single fish away without mutating the hunter', () => {
  const shark = {x:300,y:400,kind:'shark',health:2};
  const fish = {kind:'fish',id:1,x:330,y:400,schoolId:1,health:1,dx:0,dy:0,speed:20,
    schoolX:330,schoolY:400,schoolOffsetX:0,schoolOffsetY:0,phase:0,schoolPhase:0,span:20,flee:0,facing:-1};
  const group = snapshotFishSchools([fish,shark],500,400,false,false).get(1);
  assert.equal(group.hunted,true);
  const world = openWater();
  const single = {...fish,schoolId:null};
  stepSchoolFish(world,{},fish,.05,1,group);
  assert.ok(fish.dx > 0);
  const predators = huntingFish([shark]);
  shark.x = 420;
  stepFish(world,{},single,.05,1,{}, {predators});
  assert.ok(single.dx > 0);
  assert.equal(huntingFish([{...shark,health:0},{...shark,respawn:1},fish]).length,0);
});

test('currents stay bounded and open-ocean plankton stays outside the temple', () => {
  for (let t=0;t<60;t++) assert.ok(Math.abs(currentAt(15,400,t))<=1);
  const world = openWater();
  const camera = {x:110,y:400,width:260,height:150};
  const ctx = {save(){},restore(){}};
  let marks = 0;
  for (let t=0;t<48;t+=4) drawBiomeEvents(ctx,()=>marks++,world,camera,t,2);
  assert.equal(marks,0);
});

test('boss introduction fades and yields immediately to a telegraphed attack', () => {
  assert.equal(bossArrival({id:'kraken',mob:{kind:'kraken'}},.825),null);
  const boss = {id:'gatekeeper',mob:{kind:'gatekeeper',gateKind:'slam'}};
  assert.equal(bossArrival(boss,0),null);
  assert.ok(bossArrival(boss,.825).strength>.99);
  assert.equal(bossArrival(boss,1.65),null);
  boss.mob.gatePhase='windup';
  assert.equal(bossArrival(boss,.8),null);
});
