import { CITY_COLS, CITY_ROADS, CITY_STAIRS, cityStreetY } from './world/marble-city.js';
import { noise, TILE } from './world/generation.js';
import { box } from './desert-city-art.js';
import { homeBalcony, homeRoof } from './marble-domestic.js';

// The dwellings on the next lane share the actual grade of each staircase.
// Leave an alley through each group for occasional views of the oasis.
const lanes = [
  [108, 68,  0, 128,  83], [ 74,127, 91,   0, 116],
  [  0, 89,148, 111,  63], [126, 79,  0, 100, 137],
  [ 92,137, 88,   0, 121], [  0, 98,132,  77, 116],
  [ 75,  0,119, 141,  89], [117, 75,133,  93,   0],
];
const center = CITY_COLS * TILE / 2;
const houses = [];
const upper = [];
const plaster = ['#f6d1ad', '#ffecd0', '#edb18f', '#f5c5a1', '#fce4bc'];
const shadow = ['#c68e80', '#c29b92', '#b67e78', '#ca8d7a', '#ca9a84'];
const accents = ['#548d91', '#bc6665', '#677e9c', '#bd8150'];
const cream = '#fffae0';

function plot(group, x, width, height, style, streetX=x) {
  const floor = Math.round(cityStreetY(streetX));
  group.push({x, width, height, top:floor-height, style, seed:Math.round(streetX), windows:[]});
}

for (const [i,[left]] of CITY_STAIRS.entries()) {
  const edge = left*TILE;
  lanes[i].forEach((h,j) => {
    if (!h) return;
    const x = edge + 36 + 77*j + Math.floor(noise(i,j)*12);
    plot(houses,x,72 + Math.floor(noise(j,i)*23),h,(i*3+j)%4);
  });
}
// Upstairs apartments also overlook the squares. Leave the domes, stage,
// observatory wheel and the palace silhouette clear against the sky.
for (const [i,[left,right]] of CITY_ROADS.entries()) {
  for (const d of [-1,1]) {
    const edge = (d < 0 ? left : right+1)*TILE;
    for (let j=0;j<3;j++) {
      const h = 109 + Math.round(72*noise(i*3+j,d)) - (i===4 ? 31 : 0);
      const x = edge - d*(43+j*85);
      plot(houses,x,92+(i+j)%3*8,h,(i+j+2+d)%4);
    }
  }
}

// The upper block is slightly farther away. Project its foundations back
// onto the street before painting, so houses can't float on the steeper hills.
const depth = .89;
const span = center*depth + 86;
for (let i=Math.floor((center-span)/86);i*86<=center+span;i++) {
  const x = 32 + i*86;
  const streetX = center + (x-center)/depth;
  if (Math.abs(streetX-center)<242 || i%11===7 || i%13===1) continue;
  const h = 122 + Math.round(73*noise(i,240)) + (i%5===2 ? 21 : 0);
  plot(upper,x,75+Math.round(37*noise(i,601)),h,i%4,streetX);
}

function cornice(c,x,y,w,far) {
  box(c,x-1,y+1,w+1,8,far?'#bd817866':'#8c526055');
  box(c,x-2,y,w+4,5,far?'#e4a582':'#d59b77');
  box(c,x-3,y-1,w+6,3,far?'#ffdfad':cream);
  box(c,x+w-4,y+2,6,3,'#ffdfa8');
}

function windowBay(c,home,x,y,w,h,arched,far,balcony) {
  const frame=far?'#f8c498':'#db9b78';
  const dark=far?'#a86c6e':'#78586a';
  const r = Math.floor(w/2);
  const top=y-h;
  if (arched) {
    for(let i=-r-2;i<=r+2;i++) {
      const a = Math.round(Math.sqrt((r+2)**2-i*i));
      box(c,x+i,top-a,1,h+a+1,far?'#ffe0b5':cream);
      if (Math.abs(i)>r) continue;
      const b = Math.round(Math.sqrt(r*r-i*i));
      box(c,x+i,top-b,1,h+b,dark);
    }
  } else {
    box(c,x-r-1,top-2,w+3,h+3,frame);
    box(c,x-r,top,w+1,h,dark);
    box(c,x-r-2,top-3,w+5,2,far?'#fbdbae':cream);
  }
  box(c,x-r,top,2,h,'#c18d78');
  box(c,x-r+2,top+3,w-3,h-3,far?'#bc8277':'#90676a');
  if(!far) {
    box(c,x-1,top+1,2,h-1,'#644e63');
    box(c,x-r-2,y,w+5,2,cream);
    if(noise(home.seed,y+x)>.56) {
      for(const d of [-1,1]) {
        const a=x+d*(r+4);
        box(c,a-1,top,4,h,accents[home.style]);
        box(c,a-1,top+2,4,1,'#fff7bc82');
      }
    }
  }
  if(noise(x+y,home.seed,5)>.56) {
    // Keep the sill, railing, plants and textiles in front of the lamplight.
    const inset = balcony ? [12,7,6,12][home.style] : 1;
    home.windows.push([x,top+1,r,h-inset-1]);
  }
}

// A low drum on some roofs breaks the line of square parapets.
function cupola(c,x,y,r,color) {
  box(c,x-r+2,y-12,2*r-4,12,'#f4c299');
  for(let j=-1;j<=1;j++) box(c,x+j*8-2,y-9,4,9,'#906b70');
  for(let i=0;i<r;i++) {
    const w=Math.round(Math.sqrt(r*r-i*i));
    box(c,x-w,y-12-i,2*w,1,color);
    box(c,x-w,y-12-i,Math.round(.64*w),1,'#74446040');
    box(c,x+Math.round(.53*w),y-12-i,Math.max(1,Math.round(.16*w)),1,'#ffecba96');
  }
  box(c,x-1,y-r-19,2,9,'#db9358');
  box(c,x-2,y-r-18,4,3,'#fff0bb');
  cornice(c,x-r,y-13,2*r,true);
}

function prepare(c,home,far) {
  const {width:w,style,seed} = home;
  const image = c.canvas.ownerDocument.createElement('canvas');
  image.width = w+12;
  image.height = 52 + home.height + (far ? 174 : 44);
  const g = image.getContext('2d');
  g.translate(6,52);
  const side = Math.floor(w*(.16+.16*noise(seed,20)));
  const face = w-side, mid = side+Math.round(face/2);
  const tone = seed%plaster.length;
  box(g,0,0,side,image.height,shadow[tone]);
  box(g,side,0,face,image.height,plaster[tone]);
  box(g,w-3,0,3,image.height,'#fff7cb');
  for(let i=0;i<14;i++) {
    const x = Math.round(noise(i,seed)*w);
    box(g,x,Math.floor(noise(i,seed,3)*174),Math.min(9,w-x),2,'#a95d5528');
  }
  const storey = far ? 32 : 45;
  for(let level=0;(level+1)*storey-5<=image.height-52;level++) {
    const y=storey*(level+1)-5;
    const balcony=!far && level===(style===1 ? 1 : 0);
    const bays = far ? 4 : (style+level)%2+2;
    const pitch = (face-7)/bays;
    for(let j=0;j<bays;j++) {
      const x=side+4+Math.round((j+.5)*pitch);
      windowBay(g,home,x,y,far ? 6 : 10,far ? 10 : 18,(style+level)%3!==1,far,balcony);
    }
    if(side>14) {
      box(g,5,y-16,6,14,'#935f65');
      box(g,5,y-16,1,14,'#f3b283');
      box(g,4,y-2,8,2,'#eebc96');
    }
    if(balcony) homeBalcony(g,mid,y+2,Math.min(52,face-4),style,seed);
    else if (level%2===1) cornice(g,0,y+4,w,far);
  }
  if(far && seed%3===1) cupola(g,mid,0,16,accents[style]);
  else if(!far) homeRoof(g,mid,0,Math.min(92,face),style,seed);
  else {
    for(let i=1;i<w-4;i+=10) box(g,i,-5,6,5,'#ffe3ba');
    if (style===1) box(g,8,-19,10,18,'#efb48d');
  }
  cornice(g,0,0,w,far);
  // A little dust in the intervening air. Leave the skyline transparent.
  g.globalCompositeOperation='source-atop';
  box(g,-6,-52,image.width,image.height,far?'#f4bb9873':'#ffdfbd27');
  const shade=g.createLinearGradient(0,8,0,image.height-60);
  shade.addColorStop(0,'#77405e00');
  shade.addColorStop(1,far?'#77546a4a':'#77436191');
  box(g,0,0,w,image.height,shade);
  home.image = image;
}

function drawLane(c,cam,t,dark,group,offset,far) {
  for(const home of group) {
    const left = Math.round(home.x-home.width/2)+offset;
    if(left>cam.x+cam.width+8 || left+home.width<cam.x-8 || home.top-52>cam.y+cam.height) continue;
    if(!home.image) prepare(c,home,far);
    c.drawImage(home.image,left-6,home.top-52);
    if(!dark) continue;
    for(const [x,y,r,h] of home.windows) {
      if(home.top+y>cam.y+cam.height || home.top+y+h<cam.y) continue;
      c.globalAlpha=dark*((far ? .72 : .92)+.07*Math.sin(t*1.7+x+home.seed));
      box(c,left+x-r+1,home.top+y,r-2,h,'#ffb54a');
      box(c,left+x+1,home.top+y,r-2,h,far ? '#ffcb73' : '#fff1b0');
    }
    c.globalAlpha=1;
  }
}

export function drawMarbleHomes(c,cam,t,dark) {
  const offset = Math.round((cam.x+cam.width*.5-center)*(1-depth));
  c.save();
  c.imageSmoothingEnabled=false;
  drawLane(c,cam,t,dark,upper,offset,true);
  drawLane(c,cam,t,dark,houses,0,false);
  c.restore();
}
