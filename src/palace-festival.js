import { streetChime, summitChime } from './gameplay/palace.js';
import { noise, TILE } from './world/generation.js';
import { box, medallion } from './desert-city-art.js';

const gold = '#ffca55', cream = '#fffbd8', bronze = '#a75e40', ink = '#2b2039';
const silk = [
  ['#982443','#f76b3b','#ffe361','#ff722a96'],
  ['#185072','#2bcab0','#a0ffcd','#22fddb86'],
  ['#782f75','#ec6399','#ffd6af','#ff589c8a'],
];

function glow(c,x,y,r,color) {
  const light = c.createRadialGradient(x,y,0,x,y,r);
  light.addColorStop(0,color);
  light.addColorStop(1,'transparent');
  box(c,x-r,y-r,r*2,r*2,light);
}

function mount(c,d,lit) {
  const x = d * 55, y = -38;
  const color = lit ? (d < 0 ? gold : silk[1][2]) : '#ad8262';
  for (const side of [-1,1]) {
    box(c,x+side*4-1,y+9,3,14,bronze);
    box(c,x+side*4,y+9,1,14,gold);
  }
  for (const [h,r] of [[1,14],[-1,13],[-4,11],[-5,10]]) box(c,x-r,y+h+22,2*r,2,h<0 ? bronze : gold);
  medallion(c,x,y,14,ink);
  medallion(c,x,y,13,bronze);
  medallion(c,x,y-1,12,lit ? gold : '#d5985e');
  medallion(c,x,y,10,'#1c2740');
  if (lit) glow(c,x,y,32,silk[Number(d>0)][3]);
  if (d<0) {
    for(let j=0;j<8;j++) {
      const a=j*Math.PI/4;
      box(c,x+7.5*Math.cos(a)-1,y+7.5*Math.sin(a)-1,2,2,color);
    }
    medallion(c,x,y,5,color);
    medallion(c,x,y,3,lit ? cream : bronze);
  } else {
    for(let i=0;i<7;i++) {
      box(c,x-8+i,y-2+i,16-2*i,2,color);
      box(c,x-7+i,y-3+i,14-2*i,1,ink);
      const w=Math.min(i,6-i);
      box(c,x-w,y-7+i,2*w+1,1,color);
    }
    box(c,x-5,y+6,11,1,color);
  }
  if (lit) box(c,x-1,y-13,3,2,cream);
}

function lantern(c,x,y,palette,wind) {
  const [edge,body,light,halo] = palette;
  glow(c,x,y,24,halo);
  box(c,x-4,y-7,9,13,edge);
  box(c,x-5,y-5,11,9,edge);
  box(c,x-4,y-4,9,7,body);
  box(c,x-3,y-6,7,11,body);
  box(c,x-2,y-5,5,9,light);
  box(c,x-1,y-3,3,7,cream);
  box(c,x-3,y-7,7,1,gold);
  box(c,x-3,y+5,7,1,gold);
  box(c,x-1,y+6,3,2,edge);
  box(c,x,y+7,1,3,gold);
  box(c,x+wind,y+10,1,2,body);
}

// Flight times and origins are tied to the two seal plinths. Re-entering
// the viewport partway through a launch never creates another lantern.
const releases = Array.from({length:56},(_,i) => ({
  d: i%2 ? 1 : -1,
  launch: Math.floor(i/2)*.266 + noise(i,1)*.17,
  drift: 4 + noise(i,2)*35,
  speed: 34 + noise(i,3)*32,
  phase: noise(i,4)*6,
}));

function procession(c,age,sun,lotus,still,cam) {
  for (const [i,r] of releases.entries()) {
    const t=age-r.launch;
    if(t<=0) continue;
    const wave=Math.sin(t*1.8+r.phase);
    const x=r.d*(55+t*r.drift+wave*Math.min(t*8,12));
    const y=-56-t*r.speed;
    if (x<cam.left-26 || x>cam.right+26 || y<cam.top-26) continue;
    const lit=r.d<0 ? sun : lotus;
    c.globalAlpha=Math.min(1,t*2.5,(12-age)*.65);
    lantern(c,x,y,silk[lit && i%3 ? Number(r.d>0) : i%3],still ? 0 : wave);
  }
}

// [burst time, x, y, radius, dye]. The last paired salvo echoes the seals.
const volleys = [
  [1.4,-271,-342,78,0],[1.95,263,-355,95,1],[2.85,88,-323,67,2],
  [3.6,-420,-278,91,2],[3.92,427,-245,70,0],[4.53,-75,-391,64,0],
  [5.75,-235,-341,105,1],[6.05,235,-341,105,2],[6.92,0,-370,90,0],
  [8.3,-352,-286,81,2],[8.55,352,-286,81,2],
  [9.15,-126,-384,87,0],[9.15,126,-384,87,1],
];

function burst(c,t,x,y,r,dye,crest) {
  const [edge,body,light,halo]=silk[dye];
  if (t<0) {
    for(let j=0;j<10;j++) {
      const u=(1+(t-j*.013)/.85)**2;
      const a=x+(x>0 ? -1 : 1)*29*u;
      const b=y-(y+90)*u;
      c.globalAlpha=Math.max(0,Math.min(1,(t+.85)*6))*(1-j*.095);
      box(c,a-1,b-1,3,4,j ? body : cream);
    }
    return;
  }
  const alpha=Math.min(1,(2.1-t)*1.1);
  const spread=r*(1-Math.exp(-2.5*t));
  c.globalAlpha=alpha*.75;
  glow(c,x,y,spread+25,halo);
  const count=crest ? 64 : 36;
  for(let i=0;i<count;i++) {
    const a=i*2*Math.PI/count;
    const cos=Math.cos(a), sin=Math.sin(a);
    // Sun rays or the rounded, overlapping petals of the lotus.
    const radial=crest ? (dye ? .75+.24*Math.cos(8*a) : i%4 ? .68 : 1) : .56+noise(i,dye)*.5;
    const dx=cos*spread*radial, dy=sin*spread*radial;
    const fall=t*t*(crest ? 13 : 24);
    const flicker=.75+.25*Math.cos(t*11+i);
    for(let j=4;j>=0;j--) {
      const f=1-j*.053;
      const px=x+dx*f, py=y+dy*f+fall*f*f;
      c.globalAlpha=alpha*flicker*(1-j*.18);
      if(j===0) box(c,px-2,py-2,5,5,edge);
      box(c,px-1,py-1,3,3,j>1 ? body : light);
      if(j===0 && i%4===0) {
        box(c,px,py-4,1,9,cream);
        box(c,px-3,py,7,1,cream);
      }
    }
  }
}

export function drawPalaceFestival(c,cam,age,sun,lotus,still,outside=false) {
  const active = Number.isFinite(age) && age >= 0 && age < 12;
  if (outside && !active) return;
  const anchor = outside ? streetChime : summitChime;
  const center = anchor.x, floor = anchor.y + TILE;
  // The original palace dome reaches 190 pixels above the street, versus 460
  // in the summit district. Cull each launch in the local drawing space.
  const scale = outside ? .44 : 1;
  if (cam.x>center+580*scale || cam.x+cam.width<center-580*scale ||
      cam.y>floor || cam.y+cam.height<floor-900*scale) return;
  const view = {left:(cam.x-center)/scale, right:(cam.x+cam.width-center)/scale, top:(cam.y-floor)/scale};
  c.save();
  c.translate(center,floor);
  if (outside) c.scale(scale,scale);
  mount(c,-1,sun);
  mount(c,1,lotus);
  if (active) {
    const t=still ? 9.78 : age;
    for (const [when,x,y,r,dye] of volleys) {
      if(t<when-.85 || t>=when+2.1 || x+r+40<view.left || x-r-40>view.right) continue;
      burst(c,t-when,x,y,r,dye,sun && lotus && when===9.15);
    }
    if (sun && lotus && t>=9.5 && t<11.6) burst(c,t-9.5,0,-296,87,2,true);
    procession(c,t,sun,lotus,still,view);
  }
  c.restore();
}
