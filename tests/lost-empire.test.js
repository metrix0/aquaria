import test from 'node:test';
import assert from 'node:assert/strict';
import { drawSunSeal, paintSunSeal, drawFarIsland, drawPassingGiant } from '../src/lost-empire-art.js';
import { worldConditions } from '../src/environment.js';

test('the same seal is inlaid on marble and on the distant wreck', () => {
  const bitmap = [], carving = [];
  const ctx = {fillStyle:'before', fillRect(...p) {bitmap.push([...p, this.fillStyle]);}};
  drawSunSeal(ctx, 40, 20, 2, 'gold', 'shadow');
  paintSunSeal((...p) => carving.push(p), 40, 20, 2, 'gold', 'shadow');
  assert.deepEqual(bitmap,carving);
  assert.ok(carving.length > 30);
  assert.equal(ctx.fillStyle,'before');
});

test('western horizon only appears on clear days and the passing giant is transient', () => {
  const ctx = {save(){},restore(){}};
  const show = (column, mode, time=0) => {
    const p=[];
    drawFarIsland(ctx,(...args)=>p.push(args),500,200,column,time,worldConditions(time,0,mode));
    return p.length;
  };
  assert.ok(show(-420,'day')>0);
  assert.equal(show(-420,'day',50),0);
  for (const mode of ['storm','rain','cloudy','night']) assert.equal(show(-420,mode),0);
  assert.equal(show(63,'day'),0);
  const giant = (column, time) => {
    const points=[];
    drawPassingGiant(ctx,shape=>points.push(...shape),()=>{},500,430,190,column,time);
    return points;
  };
  const shape=giant(-480,11);
  assert.ok(shape.length>20);
  assert.deepEqual(giant(-480,11),shape);
  assert.notDeepEqual(giant(-480,12),shape);
  for (const [column,time] of [[-480,0],[-480,28],[63,11],[1250,11]]) assert.deepEqual(giant(column,time),[]);
});
