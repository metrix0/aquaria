import { TILE } from './world/generation.js';
import { CITY_EXITS, CITY_ROADS, SILK_EXCHANGE, cityStreetY } from './world/marble-city.js';
import { CITY_WALKS } from './world/city-walks.js';
import { caravan, cat, citizen, pottedPalm, silkMarket } from './desert-city-life.js';
import { box, fountain } from './desert-city-art.js';

const cream='#fff6d8', gold='#ffb94d', ink='#302338';

// Each walk has its own turnarounds. Some continue beyond the square
// onto the neighbouring stairs, others stay to watch a performance.
// They leave clear space for the six stations and all shop counters.
const walks = [
  [18,2.3,2], [39,2,1,'basket'], [70,13,4],
  [87,4,4], [112,4,5], [129,9,3],
  [155,3,2,'basket'], [181,6,1],
  [202,13,4], [215,3,3], [242,4,4], [262,13,1,'basket'],
  [289,3,2], [319,3,3], [345,11,0],
  [366,4,5], [393,4,2], [409,11,1,'basket'],
  [431,5,3], [455,1.5,4], [475,12,2],
  [494,4,4], [521,4,5], [537,10,3],
  [591.8,1.6,1,'basket'], [604,2,2],
];
const roofs=CITY_WALKS.filter(w=>w.kind==='roof');

function promenade(c,t,darkness,[tx,radius,robe,role],player) {
  const phase=t*(1.1+robe*.09)/radius+tx;
  const x=Math.round((tx+radius*Math.sin(phase))*TILE);
  const pace=Math.cos(phase);
  const y=Math.round(cityStreetY(x));
  const dance=player?.dancing>0 && t && Math.abs(x-player.x)<48 && Math.abs(y-player.y-player.height)<24;
  c.save();
  c.translate(0,y);
  if(role==='basket') c.globalAlpha*=1-darkness;
  if(dance) {
    citizen(c,x,player.x<x?-1:1,robe,t,Math.sin(10*t)*1.8,'dance');
  } else if(c.globalAlpha) {
    citizen(c,x,pace<0?-1:1,robe,t,2*Math.sin(x*.39)*pace,role,0,darkness);
  }
  c.restore();
}

// Two acrobats pass three coloured balls in alternating arcs. Each catch
// lands in the next thrower's hand, even as the camera leaves and returns.
function acrobats(c,x,t) {
  const beat=t*.63;
  for (const side of [-1,1]) {
    const a=x+side*30;
    citizen(c,a,-side,side<0?1:2,t,0,'seller');
    const lift=2*Math.cos(beat*Math.PI*6);
    box(c,a-side*6-2,-12-lift,4,4,'#cd8050');
    box(c,a-side*5-2,-12-lift,3,2,cream);
  }
  for(let i=0;i<3;i++) {
    const p=(beat+i/3)%1;
    const u=2*p%1;
    const a=x+24*(p<.5?1:-1)*(2*u-1);
    const y=-14-4*u*(1-u)*(p<.5?39:27);
    box(c,a-2,y-2,5,5,ink);
    box(c,a-1,y-2,3,4,['#ff6552',gold,'#39f7d1'][i]);
    box(c,a-1,y-1,2,1,cream);
  }
}

// A short, repeating flight from one patch of grain to another. The doves
// actually land and fold their wings before turning around.
function doves(c,x,t,darkness) {
  c.save();
  c.globalAlpha*=1-darkness;
  for(let i=0;i<3;i++) {
    const phase=(t*.081+i*.036)%1;
    const dir=phase<.5?1:-1;
    const u=Math.min(1,(phase*2%1)*1.9);
    const lift=Math.sin(Math.PI*u);
    c.save();
    c.translate(Math.round(x+dir*(u*2-1)*47+i*12),Math.round(-3-lift*(44+11*i)));
    c.scale(dir,1);
    box(c,-5,-2,3,2,'#c1aaae');
    box(c,-3,-2,7,4,cream);
    const head=lift<.01 && Math.sin(t*5+i)>.2 ? -1 : -4;
    box(c,2,head,3,4,cream);
    box(c,4,head+1,1,1,ink);
    box(c,5,head+2,2,1,gold);
    const wing=lift>.05?Math.sin(t*15+i):0;
    for(let j=0;j<4;j++) box(c,-j-1,-2-wing*j*1.75,3,3,j>1?'#d5c6d2':'#f3dfdc');
    c.restore();
  }
  c.restore();
}

// Keep the figures planted on the real upper walkways as the street
// heights change. A rooftop cat looks around when someone lands nearby.
function balconyLife(c,roof,t,viewer) {
  if(roof.road===0) cat(c,roof.left+46,t,viewer);
  if(roof.road===2) {
    const x=roof.left+67;
    citizen(c,x,-1,2,t,0,'',.5+.5*Math.sin(t*1.7));
    // A gardener waters the planters in brief arcs.
    const pour=Math.max(0,Math.sin(t*1.7));
    box(c,x-12,-12,8,7,'#146377');
    box(c,x-14,-12,9,2,gold);
    for(let i=0;i<4;i++) {
      const u=(t*2+i*.25)%1;
      if (u<pour) box(c,x-14-u*5,-12+u*u*6,1,2,'#86f8ed');
    }
  }
  if(roof.road===6) citizen(c,roof.right-55,1,3,t,0,'seller',.45+.45*Math.cos(1.7*t));
  if(roof.road===7) cat(c,roof.right-134,t+2,viewer);
}

export function drawMarbleLife(c,camera,t,darkness=0,player) {
  const near=(x,r=16)=>x+r>=camera.x && x-r<=camera.x+camera.width;
  const visitor=y=>t && player && Math.abs(player.y+player.height-y)<TILE*1.6 ? player.x : Infinity;
  c.save();
  c.imageSmoothingEnabled=false;
  for(let i=0;i<CITY_ROADS.length;i++) {
    const [left,right,floor]=CITY_ROADS[i];
    const y=floor*TILE;
    if (left*TILE>camera.x+camera.width || (right+1)*TILE<camera.x ||
        y-80>camera.y+camera.height || y<camera.y) continue;
    c.save();
    c.translate(0,y);
    const center=(left+right+1)*TILE/2;
    const viewer=visitor(y);
    const greet=x=>Math.max(0,1-Math.abs(Math.abs(viewer-x)-32)/16);
    if(i===0 || i===8) {
      const gate=CITY_EXITS[Number(i===8)];
      for(const d of [-1,1]) {
        const x=gate.x+d*48;
        if(near(x)) citizen(c,x,-d,0,t,0,'guard',greet(x));
      }
      const camel=gate.x-gate.side*211;
      if(near(camel,50)) {
        caravan(c,camel,t+i,-gate.side,greet(camel));
        citizen(c,camel+gate.side*34,-gate.side,4,t);
      }
      const palm=gate.x-gate.side*121;
      if(near(palm,32)) pottedPalm(c,palm);
      if(i===0 && near(SILK_EXCHANGE.x,44)) silkMarket(c,SILK_EXCHANGE.x,t,greet(SILK_EXCHANGE.x));
    } else if(i===1 && near(center,92)) {
      c.translate(0,-8);
      acrobats(c,center,t);
      citizen(c,center-53,1,5,t,0,'lute');
      citizen(c,center+53,-1,3,t,Math.sin(t*10)*1.8,'dance');
    } else if(i===2 || i===5) {
      doves(c,center+(i===2?137:-154),t+i,darkness);
      pottedPalm(c,center+(i===2?211:-224));
      if(i===5) cat(c,center+137,t,viewer);
    } else if(i===3) {
      citizen(c,center+118,-1,4,t);
      citizen(c,center+93,1,3,t,0,'',.5+.5*Math.sin(t*1.4));
      cat(c,center-114,t+2,viewer);
    } else if(i===4) {
      for(const d of [-1,1]) {
        const x=center+d*64;
        if(near(x)) citizen(c,x,-d,0,t,0,'guard',greet(x));
        if(near(center+d*112,23)) fountain(c,center+d*112,t);
      }
    } else if(i===6) {
      citizen(c,center-105,1,1,t,0,'',greet(center-105));
    } else if(i===7) {
      const x=center+83;
      citizen(c,x,-1,3,t,Math.sin(t*10)*1.5,'dance');
    }
    c.restore();
  }
  for(const roof of roofs) {
    if (roof.left>camera.x+camera.width || roof.right<camera.x ||
        roof.y-34>camera.y+camera.height || roof.y<camera.y) continue;
    c.save();
    c.translate(0,roof.y);
    balconyLife(c,roof,t,visitor(roof.y));
    c.restore();
  }
  for(const path of walks) if(near(path[0]*TILE,path[1]*TILE+16)) promenade(c,t,darkness,path,player);
  c.restore();
}
