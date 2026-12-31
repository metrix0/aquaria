import { tileAt } from './world.js';
import { TILE, WEST_EXTENSION, noise } from './world/generation.js';
import { openings } from './underground-vista.js';

// Pick individual fissures away from ropes, false floors and the throne.
// Resolve the actual drop to the next solid ledge, including player edits.
const leaks = [[0,364],[84,350],[128,359],[49,391],[-9,424],[5,440],[39,408],[55,405],
  [93,411],[134,431],[85,443],[125,460],[69,505],[105,497],[1,541],[50,540],[95,547],[149,522],[62,552]];
const shafts = [[-27,358],[72,351],[142,358],[34,391],[102,386],[-14,422],[49,405],[82,419],
  [28,453],[98,424],[-14,484],[34,508],[90,494],[131,463],[20,543],[58,523],[75,528],
  [128,515],[42,563],[81,567],[50,593]];
const spans = new WeakMap();

function spanHeight(world, anchor) {
  let cache = spans.get(world);
  if (!cache || cache.revision !== world.terrainRevision) {
    cache = { revision: world.terrainRevision, heights: new Map() };
    spans.set(world, cache);
  }
  if (!cache.heights.has(anchor)) {
    const tx = WEST_EXTENSION + anchor[0], row = anchor[1];
    let n = 0;
    if (tileAt(world, tx, row - 1)) {
      while (n < 40 && !tileAt(world, tx, row + n)) n++;
    }
    cache.heights.set(anchor, n < 3 || n === 40 ? 0 : n * TILE);
  }
  return cache.heights.get(anchor);
}

function seep(ctx, x, y, h, t, still) {
  const floor = y + h;
  ctx.fillStyle = '#80cce395';
  ctx.fillRect(x-7, floor-1, 14, 1);
  ctx.fillRect(x-4, floor-2, 8, 1);
  ctx.fillStyle = '#c9f3ff';
  const fall = Math.sqrt(h / 425);
  const age = (t + noise(x,y)*6) % (3.4 + noise(x,y,2)*2.5);
  if (still || age > fall + .36) {
    ctx.fillRect(x-1, y, 2, 2);
  } else if (age < fall) {
    ctx.fillRect(x, y + Math.floor(425*age*age), 1, 4);
  } else {
    const p = (age-fall)/.36;
    ctx.globalAlpha = 1-p;
    for (const side of [-1,1]) {
      ctx.fillRect(x + side*Math.round(6*p), floor-2, 2, 1);
      ctx.fillRect(x + side*Math.round(4*p), floor-2-Math.round(17*p*(1-p)), 1, 1);
    }
    ctx.globalAlpha = 1;
  }
}

function shaft(ctx, x, y, h, t) {
  const warm = y >= 480*TILE;
  const light = ctx.createLinearGradient(x,y,x,y+h);
  light.addColorStop(0, warm ? '#ffbd8529' : '#b4edff2b');
  light.addColorStop(1, warm ? '#ffbd8500' : '#b4edff00');
  ctx.fillStyle = light;
  ctx.beginPath();
  ctx.moveTo(x-4,y);
  ctx.lineTo(x+5,y);
  ctx.lineTo(x-.12*h,y+h);
  ctx.lineTo(x-.33*h,y+h);
  ctx.fill();
  ctx.fillStyle = warm ? '#ffe4aa' : '#daffff';
  for (let i = 0; i < h/24; i++) {
    const p = (noise(x,i) + t*(.03 + .02*noise(i,y))) % 1;
    const shift = 5*Math.sin(t*.7+i) + (noise(x,y,i)-.5)*(8+.19*h*p);
    ctx.globalAlpha = .72*Math.sin(Math.PI*p);
    ctx.fillRect(Math.round(x-.22*h*p+shift), Math.round(y+h*p), i%3 ? 1 : 2, 1);
  }
  ctx.globalAlpha = 1;
}

export function drawUndergroundWeather(ctx, world, camera, bounds, time, reducedMotion, economy) {
  const mask = openings(bounds);
  if (!mask) return;
  ctx.save();
  ctx.clip(mask);
  for (const group of [leaks, shafts]) {
    if (economy && group === shafts) continue;
    for (const anchor of group) {
      const x = (WEST_EXTENSION + anchor[0] + .5)*TILE, y = anchor[1]*TILE;
      if (x < camera.x-10 || x > camera.x+camera.width+220 ||
          y > camera.y+camera.height || y+40*TILE < camera.y) continue;
      const h = spanHeight(world, anchor);
      if (!h || y+h < camera.y) continue;
      if (group === leaks) seep(ctx,x,y,h,time,reducedMotion);
      else shaft(ctx,x,y,h,reducedMotion ? 0 : time);
    }
  }
  ctx.restore();
}
