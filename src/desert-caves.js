import { TILE, WEST_EXTENSION, noise } from './world/generation.js';
import { DESERT, PYRAMIDS, desertCavity } from './world/western-reaches.js';
import { editedTiles } from './world.js';
import { drawSunSeal } from './lost-empire-art.js';
import { drawOceanLandmark } from './ocean-landmark-art.js';

function block(c, x, y, w, h, color) {
  c.fillStyle = color;
  c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

function glow(c, x, y, r, color) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, 'transparent');
  block(c, x-r, y-r, 2*r, 2*r, g);
}

function ring(c, x, y, r, color, step = 2) {
  for (let i = 0; i < 2*Math.PI*r; i += step) {
    block(c, x+r*Math.cos(i/r), y+r*Math.sin(i/r), 2, 2, color);
  }
}

function lamp(c, x, y, green = false) {
  block(c, x-1, y-59, 2, 52, '#38252e');
  block(c, x-5, y-8, 10, 15, '#4b2729');
  glow(c, x, y, 70, green ? '#47eaca8a' : '#ff9238a6');
  block(c, x-3, y-5, 6, 9, green ? '#56e3bc' : '#ffb339');
  block(c, x-2, y-4, 3, 7, green ? '#d7fff4' : '#fff4a8');
  for (const dy of [-7, 5]) block(c, x-6, y+dy, 12, 2, '#e4ae62');
}

// Copper orrery assembled around the same eye as the seaborne relics.
function orrery(c, x, y) {
  glow(c, x, y, 195, '#ffa54f96');
  for (let i = 0; i < 24; i++) {
    const a = i*Math.PI/12;
    for (let j = 0; j < 9; j++) {
      const r = 107+j*2;
      const w = (9-j)*(i%3 ? .38 : .94);
      block(c, x+r*Math.cos(a)-w/2, y+r*Math.sin(a)-w/2, w+1, w+1, '#e49949');
    }
  }
  for (const r of [107, 100, 78, 53, 48]) ring(c, x, y, r, '#ffc971', 1);
  ring(c, x, y, 90, '#cc8251', 8);
  for (let i = 0; i < 8; i++) {
    const a = i*Math.PI/4;
    const u = x+78*Math.cos(a), v = y+78*Math.sin(a);
    ring(c, u, v, 9, '#ffcf7c', 1);
    block(c, u-4, v-4, 9, 9, '#47c4c0');
    block(c, u-3, v-3, 4, 3, '#bdffe1');
  }
  drawSunSeal(c, x, y, 5, '#ffdf88', '#914530');
}

// Fluted shafts and inlaid capitals. Eroded versions also survive underwater.
const verdigris = ['#193d4c','#296769','#58aaa1','#a1e1bf','#e4aa55'];
const copper = ['#492c3e','#935046','#d48850','#ffcd74','#ffe49d'];
const submerged = ['#102c42','#1a4c60','#327885','#86d1bf','#46bfb6'];
function pier(c, x, top, floor, [dark, base, mid, light, edge]) {
  const h = floor-top;
  block(c, x-11, top, 22, h, dark);
  block(c, x-10, top, 18, h, base);
  for (const dx of [-8,-3,2,7]) {
    block(c, x+dx, top, 2, h, mid);
    block(c, x+dx+2, top, 1, h, dark);
  }
  for (const y of [top, floor-13]) {
    block(c, x-15, y, 30, 13, dark);
    block(c, x-14, y+2, 28, 8, base);
    block(c, x-16, y, 32, 2, light);
    block(c, x-14, y+10, 28, 2, mid);
    for (let dx = -12; dx <= 12; dx+=6) {
      block(c, x+dx-2, y+5, 5, 2, mid);
      block(c, x+dx, y+4, 1, 4, edge);
    }
  }
  for (let y = top+18; y<floor-17; y+=19) {
    block(c, x-10, y, 21, 1, dark);
    block(c, x-10, y+1, 11, 1, mid);
  }
}

function fern(c, x, y, seed, size) {
  for (let k = -4; k <= 4; k++) {
    const w = k*size*.36;
    const h = size*(.75+noise(k,seed)*.68);
    for (let i = 0; i <= size*2; i++) {
      const p = i/(size*2);
      const bx = x+w*p, by = y-h*p*(1.6-(.56+Math.abs(k)*.24)*p);
      const leaf = 1.5+Math.sin(Math.PI*p)*size*.25;
      block(c, bx, by, leaf, leaf, k%2 ? '#268765' : '#125950');
      block(c, bx, by, leaf, 1, k%2 ? '#95de78' : '#52be8c');
    }
  }
  if (seed%3) {
    const u = x+noise(x,seed)*size-size*.5;
    block(c, u-2, y-size-2, 5, 7, '#c84765');
    block(c, u-4, y-size, 9, 2, '#ff8293');
    block(c, u, y-size, 2, 3, '#ffe794');
  }
}

function garden(c, x, floor) {
  // Cool glazed walls behind the hanging terraces, with a pair of narrow
  // falls feeding the shallow lotus basin behind the footpath.
  const jade = c.createLinearGradient(0, floor-338, 0, floor);
  jade.addColorStop(0, '#102641db');
  jade.addColorStop(.6, '#085760df');
  jade.addColorStop(1, '#0d283aed');
  c.save();
  for (let u = -296; u < 280; u+=2) {
    c.globalAlpha = Math.min(1, (296+u)/70, (280-u)/56);
    block(c, x+u, floor-344, 2, 344, jade);
  }
  c.restore();
  glow(c, x, floor-148, 191, '#40f5c7ae');
  for (const side of [-1,1]) {
    for (let i = 0; i < 3; i++) {
      const bx = x+side*(82+i*61);
      const top = floor-68-i*19-noise(side,i)*12;
      pier(c, bx, top, floor, verdigris);
      fern(c, bx, top+1, side*7+i, 22+i*3);
      for (let j = 0; j < 3; j++) {
        const len = 7+Math.floor(noise(i,j,side)*19);
        for (let k = 0; k < len; k++) {
          const u = bx+side*(15+j*3)+Math.sin(k*.4)*2;
          block(c, u-(k%2)*3, top+k*3, 4, 4, k%2 ? '#428452' : '#73b776');
        }
      }
    }
    const bx = x+side*44;
    for (let i = -7; i <= 7; i++) {
      block(c, bx+i, floor-339, 1, 294, i%3 ? '#56d2c678' : '#c9ffeca0');
    }
    block(c, bx-7, floor-47, 14, 27, '#50d4c899');
    glow(c, bx, floor-34, 42, '#83ffe899');
  }
  for (let i = 0; i < 52; i++) {
    const bx = x-236+noise(i, 113)*472;
    const len = Math.min(32+noise(i, 103)*142, Math.abs(bx-x)<40 ? 77 : 180);
    for (let d = 0; d < len; d += 3) {
      const dx = bx+Math.sin(i+d*.06)*4;
      block(c, dx, floor-310+d, 2, 4, '#46765a');
      if (d%9===0) block(c, dx-(d%2 ? 4 : 0), floor-308+d, 6, 4, d%2 ? '#629e6d' : '#81c278');
    }
  }
  drawSunSeal(c, x, floor-162, 4, '#b7fce2', '#358284');
  for (let i = -5; i <= 5; i++) {
    const bx = x+i*51;
    if (i) fern(c, bx, floor-1, i+30, 11+noise(i,4)*11);
  }
  block(c, x-63, floor-33, 126, 18, '#268c93');
  block(c, x-66, floor-33, 132, 2, '#a4ffe6');
  for (let i = 0; i < 58; i++) {
    block(c, x+noise(i,9)*119-61, floor-30+noise(i,10)*14, 2+noise(i,11)*9, 1, '#6ce4d8');
  }
  block(c, x-67, floor-15, 134, 15, '#215363');
  block(c, x-70, floor-16, 140, 2, '#cbba70');
  for (let k = -3; k <= 3; k++) {
    const h = 43-Math.abs(k)*8;
    for (let i = 0; i <= h; i++) {
      const w = 1+Math.sin(i*Math.PI/h)*9;
      const bx = x+k*(3+i/h*8);
      block(c, bx-w, floor-32-i, 2*w, 1, k%2 ? '#dc4f7e' : '#ff8097');
      block(c, bx-w, floor-32-i, 2, 1, '#ffcfab');
    }
  }
  glow(c, x, floor-60, 57, '#ffc87e6a');
}

function sunCourt(c, x, floor) {
  for (let i = 0; i < 8; i++) {
    const r = 78-i*7;
    block(c, x-r, floor-i*6-6, r*2, 6, '#653936');
    block(c, x-r, floor-i*6-6, r*2, 2, '#efaa58');
    block(c, x-r+1, floor-i*6-4, r, 2, '#b25c3a');
  }
  for (const side of [-1,1]) {
    const bx = x+side*166;
    block(c, bx-26, floor-217, 52, 162, '#153752');
    for (const dx of [-24,22]) block(c, bx+dx, floor-217, 2, 161, '#c58742');
    for (let j = -25; j <= 25; j++) block(c, bx+j, floor-55, 1, 26-Math.abs(j), '#163449');
    drawSunSeal(c, bx, floor-125, 2);
    for (const dx of [-31,31]) pier(c, bx+dx, floor-213, floor, copper);
    lamp(c, bx, floor-79);
    glow(c, bx, floor-70, 101, '#ff863e63');
    const ax = x+side*91;
    pier(c, ax, floor-35, floor, copper);
    for (let i = 0; i < 5; i++) {
      const h = 9+noise(i,7)*15;
      for (let y = 0; y < h; y++) {
        block(c, ax+i*4-10+Math.sin(y*.22)*2, floor-36-y, 6-5*y/h, 1, i%2 ? '#ff9227' : '#ffe597');
      }
    }
    glow(c, ax, floor-46, 68, '#ff883fa6');
  }
}

function pyramid(c, west) {
  // Warm burial vault, painted lapis niches and a procession of stone piers.
  for (let i = -6; i < 5; i++) {
    const x = -357+i*76;
    block(c, x-24, 399, 48, 160, '#213945');
    block(c, x-23, 399, 2, 160, '#d89450');
    block(c, x+21, 399, 2, 160, '#d89450');
    drawSunSeal(c, x, 488, 2);
    for (let j = 0; j < 11; j++) {
      block(c, x+31, 382+18*j, 13, 17, '#b17750');
      block(c, x+31, 382+18*j, 4, 17, '#eda769');
    }
    if (i%2===0) lamp(c, x, 532);
  }
  for (let i = 0; i < 6; i++) lamp(c, 240-i*74, 151+i*74);
  for (let i = -3; i < 2; i++) lamp(c, i*109, 655, !west);
  glow(c, 648, 185, 360, '#ffdd87ae');
  if (west) {
    sunCourt(c, 344, 704);
    orrery(c, 344, 526);
  } else garden(c, 344, 704);

  // A line of sunken columns beneath the air pocket. Eroded bases, drifting
  // sand and fractured capitals keep the swimming route open and readable.
  const sea = c.createLinearGradient(0, 752, 0, 1072);
  sea.addColorStop(0, '#297f89');
  sea.addColorStop(1, '#102942');
  block(c, -720, 752, 1440, 320, sea);
  for (let i = -8; i <= 8; i++) {
    const x = i*84, top = 862+Math.floor(noise(i,9)*92);
    pier(c, x, top-7, 1050, submerged);
    if (i%2) fern(c, x, top-8, i, 15);
    if (i%3===0) lamp(c, x, top-44, true);
  }
  block(c, -96, 752, 208, 48, '#203546');
  for (const x of [-66, 82]) {
    pier(c, x, 753, 807, verdigris);
    fern(c, x, 770, x, 10);
  }
  drawSunSeal(c, 8, 774, 2);
  for (const [x,w,y] of [[-512,96,752],[624,48,752],[-96,208,800]]) {
    block(c, x, y, w, 4, '#89f1d7');
    glow(c, x+w*.5, y, w, '#61eacc65');
    for (let dx = 0; dx < w-10; dx+=6) {
      block(c, x+dx, y+noise(dx,7)*10, 4+noise(dx,3)*7, 1, '#ccfff1ab');
    }
  }
}

function barque(c) {
  glow(c, 246, 329, 420, '#fdcc73ac');
  const rect = (...args) => block(c, ...args);
  const floorProfile = Array.from({ length: 71 }, (_, i) => (39-Math.floor(((i-35)/14)**2))*TILE);
  drawOceanLandmark(rect, {
    style:'sun-barque', x:-70, y:554, scale:2, tile:TILE, floorStart:-35, floorProfile,
  }, 0);
  // Torn rigging trails from the ribs to an old quay. Keep the foreground
  // clear around the collapsed sailor and the strongbox at the origin.
  block(c, 242, 499, 74, 6, '#4d3030');
  block(c, 242, 499, 74, 2, '#b58459');
  block(c, 295, 492, 7, 125, '#60382e');
  block(c, 295, 492, 2, 125, '#a6734d');
  for (let j = 0; j < 3; j++) {
    const span = 362-j*31;
    for (let i = 0; i < span; i++) {
      const p = i/span, sag = Math.sin(p*Math.PI);
      const x = -53+i, y = 458+j*18+(45-j*18)*p+(58-j*7)*sag;
      if (j===0 && p>.36 && p<.72) {
        const drop = Math.min(60, i*.7-91, 183-i*.7)+noise(Math.floor(i/4),38)*8;
        block(c, x, y, 1, drop, i%24<5 ? '#327d80' : '#21535b');
        block(c, x, y+drop-6, 1, 2, '#c18f56');
      }
      block(c, x, y, 1, 2, i%4===0 ? '#65433b' : '#a37349');
    }
  }
  drawSunSeal(c, 143, 555, 2);
  for (const x of [126, 155, 174, 319, 408, -452, -409]) {
    const floor = floorProfile[Math.floor(x/TILE)+35];
    const h = 24+Math.floor(noise(x,50)*17);
    block(c, x, floor-h, 22, h, '#4a2d2d');
    for (let j = 0; j < 4; j++) block(c, x+1+j*5, floor-h, 4, h, j===1 ? '#ae6844' : '#794234');
    for (const y of [floor-h+3, floor-8]) {
      block(c, x-1, y, 24, 5, '#333140');
      block(c, x, y, 19, 1, '#b48d61');
    }
  }
  for (let i = 0; i < 36; i++) {
    const x = 77+noise(i,12)*364;
    const y = floorProfile[Math.floor(x/TILE)+35];
    block(c, x, y-2, 9, 2, '#82543d');
    block(c, x+2, y-3, 4, 1, '#daaf63');
  }
  for (let i = 0; i < 9; i++) {
    const x = 282+i*29;
    const y = floorProfile[Math.floor(x/TILE)+35];
    block(c, x, y-52, 9, 52, '#4d3030');
    block(c, x+1, y-52, 2, 52, '#a56c40');
    for (const dy of [8,12,16]) block(c, x-2, y-52+dy, 13, 2, '#bb8a56');
    block(c, x-4, y-53, 17, 4, '#ba8158');
    if (i%3===0) lamp(c, x, y-85);
  }
}

// Paint static masonry once. Use the same cavity mask as generation and
// subtract placed blocks whenever an edit changes the playable silhouette.
const backdrops = new Map();
const masks = new WeakMap();
function createBackdrop(base) {
  const canvas = document.createElement('canvas');
  canvas.width = 90*TILE;
  canvas.height = (base===DESERT.wreck ? 32 : 59)*TILE;
  const c = canvas.getContext('2d');
  c.translate(45*TILE, -8*TILE);
  block(c, -720, 128, 1440, canvas.height, '#442d37');
  for (let row = 8; row < 8+canvas.height/TILE; row++) {
    for (let i = -23; i < 23; i++) {
      const x = i*32+(row%2)*16;
      const color = ['#784537','#673c37','#61373a','#73453e'][Math.floor(noise(row,i)*4)];
      block(c, x, row*16, 31, 15, color);
      block(c, x, row*16, 30, 2, '#b4714d65');
      block(c, x+noise(row,i,9)*24, row*16+8, 6, 2, '#321a292d');
    }
  }
  if (base===DESERT.wreck) barque(c);
  else pyramid(c, base===PYRAMIDS[0]);
  return canvas;
}

function cutout(base, world) {
  const placed = new Set();
  for (const [tx,y,m] of editedTiles(world)) {
    const x = tx-WEST_EXTENSION-base;
    if (m && Math.abs(x)<=45 && y>=8 && y<=66) placed.add(x+y*100);
  }
  const mask = new Path2D();
  for (let x = -45; x <= 42; x++) {
    let start;
    for (let y = 8; y <= 67; y++) {
      if (desertCavity(x+base, y) && !placed.has(x+y*100)) start ??= y;
      else if (start !== undefined) {
        mask.rect(x*TILE, start*TILE, TILE, (y-start)*TILE);
        start = undefined;
      }
    }
  }
  return mask;
}

const sites = [...PYRAMIDS, DESERT.wreck];
export function desertInterior(c, cam, t, world) {
  if (cam.y+cam.height<128 || cam.y>=1072 || cam.x>(WEST_EXTENSION+DESERT.east)*TILE) return;
  for (const base of sites) {
    const x = (WEST_EXTENSION+base)*TILE;
    if (x-720>cam.x+cam.width || x+720<cam.x) continue;
    if (!backdrops.has(base)) backdrops.set(base, createBackdrop(base));
    if (!masks.has(world)) masks.set(world, new Map());
    const regions = masks.get(world);
    if (!regions.has(base) || regions.get(base).revision!==world.terrainRevision) {
      regions.set(base, { mask: cutout(base, world), revision: world.terrainRevision });
    }
    c.save();
    c.translate(x, 0);
    c.clip(regions.get(base).mask);
    c.drawImage(backdrops.get(base), -720, 128);
    if (base===PYRAMIDS[1]) {
      for (const dx of [-44,44]) {
        for (let i = 0; i < 18; i++) {
          const y = 386+(noise(i,11)*281+t*(87+i))%281;
          block(c, 337+dx+noise(i,99)*13, y, 1, 3+i%7, '#eefffea6');
        }
      }
    }
    if (base===PYRAMIDS[0]) {
      for (const r of [53,90,107]) {
        const a = t*12/r+r;
        block(c, 341+Math.cos(a)*r, 523+Math.sin(a)*r, 7, 7, '#fff4c4');
      }
    }
    for (let i = 0; i < 115; i++) {
      const dx = noise(i,13)*1400-700+Math.sin(t+i)*3;
      const y = 128+(noise(i,17)*944+944-(t*(5+i%7))%944)%944;
      block(c, dx, y, 2, 2, y>752 || base===PYRAMIDS[1] ? '#81f6db' : '#fdb95e');
    }
    c.restore();
  }
}
