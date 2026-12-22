import test from 'node:test';
import assert from 'node:assert/strict';
import { createSceneAtmosphere, scenePalette } from '../src/world/scene-atmosphere.js';
import { movingLights, groundShadow, rayLength } from '../src/world/scene-lighting.js';
import { TILE, WATER_ROW } from '../src/world/generation.js';
import { ROOT_GROVE } from '../src/world/island-cave.js';
import { shipwreckOrigin } from '../src/world/shipwreck.js';

const bounds = { left: 1, right: 60, top: 1, bottom: 40 };

test('light rays stop on the first face, including opposing corners and edited walls', () => {
  const cells = new Set(['2,1', '1,2']);
  const blocked = (x, y) => cells.has([x,y].join(','));
  assert.equal(rayLength(blocked, 23, 24, 1, 0, 60), 9);
  assert.equal(rayLength(blocked, 23, 24, 0, 1, 60), 8);
  assert.equal(rayLength(blocked, 50, 24, -1, 0, 60), 2);
  assert.equal(rayLength(blocked, 24, 52, 0, -1, 60), 4);
  assert.equal(rayLength(blocked, 34, 24, 1, 0, 60), 0);
  const d = Math.SQRT1_2;
  assert.ok(Math.abs(rayLength(blocked, 24, 24, d, d, 60) - 8/d) < .001);
  cells.clear();
  assert.equal(rayLength(blocked, 23, 24, 1, 0, 60), 60);
  assert.equal(rayLength(blocked, 24, 24, d, d, 60), 60);
});

test('luminous shots and creatures are culled, mixed, faded and bounded', () => {
  const shot = { x: 108, y: 50, spell: 'firebolt' };
  const world = { mobs: [
    {x: 410, y: 120, kind: 'jellyfish', health: 1},
    {x: 310, y: 120, kind: 'ghost', health: 0},
    {x: 240, y: 100, kind: 'fish', enemyType: {name: 'Lanternfish'}, remainingLife: 1},
  ], projectiles: [{x: 160, y: 300, kind: 'temple-orb'}] };
  const sources = movingLights(world, [shot, shot, {...shot,x:-100}, {x:10,y:10}], bounds, 0);
  assert.equal(sources.length, 4);
  assert.deepEqual(sources, movingLights(world, [shot], bounds, 0));
  assert.notEqual(sources[2].power, movingLights(world, [shot], bounds, .5)[2].power);
  const pair = movingLights({}, [shot, {...shot,spell:'frost-lance'}], bounds, 0);
  assert.notEqual(pair[0].color, pair[1].color);
  assert.ok(pair[0].power < sources[0].power);
  const many = Array.from({length: 25}, (_,i) => ({...shot,x:30+i*36}));
  assert.equal(movingLights(world, many, bounds, 0).length, 12);
  assert.equal(movingLights({}, [{x:30,y:35,spellFx:'mend',life:0,duration:1}], bounds, 0).length, 0);
});

test('cast shadows follow the sun and stop at the edge of the supporting surface', () => {
  const grid = new Uint8Array(100);
  grid.fill(1, 52, 57);
  const world = {grid, cols:10, rows:10, doors:new Map()};
  const fills = [];
  const stops = [], opacities = [];
  const ctx = { save() {}, restore() {},
    createLinearGradient() { return { addColorStop(...args) { stops.push(args); } }; },
    fillRect(...args) { fills.push(args); opacities.push(this.globalAlpha); },
  };
  const draw = (skyProgress) => groundShadow(ctx, world, {}, [], {skyProgress, darkness:0, rain:0},
    4.5*TILE, 5*TILE, 12, 100, true);
  draw(0);
  assert.equal(fills[0][0], 2*TILE);
  assert.equal(stops[0][1], '#09132600');
  assert.equal(stops[2][1], '#09132600');
  fills.length = 0;
  draw(1);
  assert.equal(fills[0][0]+fills[0][2], 7*TILE);
  fills.length = 0;
  for (const gap of [0, 8, 16, 24, 32]) {
    const count = opacities.length;
    groundShadow(ctx, world, {}, [], {skyProgress:.5, darkness:0, rain:0}, 4.5*TILE, 5*TILE - gap, 12, 100, true);
    if (gap === 32) assert.equal(opacities.length, count);
    else if (gap) assert.ok(opacities[count] < opacities[count - 2]);
  }
  fills.length = 0;
  grid.fill(0);
  draw(.5);
  assert.equal(fills.length, 0);
});

test('depth and biome grades blend across coast, ocean, wreck, grove and temple', () => {
  const sample = (x, y, green = 0, ground = 130, temple = false) =>
    [...scenePalette([], x, y, ground, green, temple)];
  const shore = sample(0, 8), jungle = sample(0, 8, 1);
  assert.ok(shore[0] > jungle[0] && shore[1] < jungle[1]);
  assert.equal(sample(0, 8, .5)[0], (shore[0]+jungle[0])/2);
  assert.ok(sample(0, WATER_ROW)[1] > sample(0, 90)[1]);
  assert.notDeepEqual(sample(shipwreckOrigin.column, 40), sample(0, 40));
  assert.notDeepEqual(sample(ROOT_GROVE.column, ROOT_GROVE.floor), sample(120, ROOT_GROVE.floor));
  assert.notDeepEqual(sample(0, 40, 0, 130, true), sample(0, 40));
  for (let y = 17; y <= 115; y++) {
    const prev = sample(0, y-1), curr = sample(0, y);
    assert.ok(curr.every((v,i) => Math.abs(v-prev[i]) < 5));
  }
});

test('mist is stable in world space, moves with time and darkens at interior corners', () => {
  let data;
  const paint = {
    createImageData: (width,height) => ({width,height,data:new Uint8ClampedArray(width*height*4)}),
    putImageData: pixels => { data = pixels.data; },
  };
  const canvas = {ownerDocument:{createElement:()=>({getContext:()=>paint})}};
  const ctx = {save(){},restore(){},drawImage(){}};
  const atmosphere = createSceneAtmosphere(canvas, Array(10).fill(8), () => 0);
  const world = {grid:new Uint8Array(100),rows:10,cols:10,zone:'water-temple'};
  function sample(left, time, corner) {
    const b = {left,top:1,right:9,bottom:9};
    const record = atmosphere.begin(world, b);
    for (let x=left;x<9;x++) for (let y=1;y<9;y++)
      record(x, y, corner && ((x===3 && y===4) || (x===4 && y===3)));
    atmosphere.backdrop(ctx, world, b, time, {darkness:0,rain:0});
    const p = 4*(3*(9-left)+4-left);
    return [...data.slice(p,p+4)];
  }
  const open = sample(1,0,false);
  assert.deepEqual(open, sample(2,0,false));
  assert.ok(sample(1,0,true)[3] > open[3]);
  assert.ok([5,15,25,40].some(t => sample(1,t,false)[3] !== open[3]));
  world.zone = 'overworld';
  assert.deepEqual(sample(1,0,true), sample(1,0,false), 'no shadow floating in open sky');
});
