import { TILE } from './world/generation.js';
import { CITY_ROADS } from './world/marble-city.js';
import { citizen } from './desert-city-life.js';
import { box } from './desert-city-art.js';

const cream='#fff6d8', gold='#ffb94d', ink='#302338';

// One promenade per side street. Each path stays clear of the shops, lift
// landings, gates and central pavilion on its terrace.
const walks = [
  [[21,4,2],[46,6,1,'basket']],
  [[86,4,4],[113,4,5]],
  [[150,4,2,'basket'],[177,4,1]],
  [[214,4,3],[241,4,4]],
  [[289,3,2],[319,3,3]],
  [[366,4,5],[393,4,2]],
  [[431,5,3],[457,4,1,'basket']],
  [[494,4,4],[521,4,5]],
  [[586,4,1,'basket'],[604,2,2]],
];

function promenade(c,t,darkness,[tx,radius,robe,role]) {
  const phase=t*1.32/radius+tx;
  const x=(tx+radius*Math.sin(phase))*TILE;
  const pace=Math.cos(phase);
  const stride=2*Math.sin(x*.39)*pace;
  citizen(c,x,pace<0?-1:1,robe,t,stride,role,0,darkness);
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

export function drawMarbleLife(c,camera,t,darkness=0) {
  for(let i=0;i<CITY_ROADS.length;i++) {
    const [left,right,floor]=CITY_ROADS[i];
    const y=floor*TILE;
    if (left*TILE>camera.x+camera.width || (right+1)*TILE<camera.x ||
        y-80>camera.y+camera.height || y<camera.y) continue;
    c.save();
    c.translate(0,y);
    for(const path of walks[i]) promenade(c,t,darkness,path);
    const center=(left+right+1)*TILE/2;
    if(i===0 || i===8) {
      const gate=i===0?10.5:597.5;
      for(const d of [-1,1]) citizen(c,gate*TILE+d*48,-d,0,t,0,'guard');
    } else if(i===1) {
      acrobats(c,center-126,t);
      citizen(c,center-178,1,5,t,0,'lute');
    } else if(i===2 || i===5) {
      doves(c,center+(i===2?137:-154),t+i,darkness);
    } else if(i===3) {
      citizen(c,center+118,-1,4,t);
      citizen(c,center+93,1,3,t,0,'',.5+.5*Math.sin(t*1.4));
    } else if(i===4) {
      for(const d of [-1,1]) citizen(c,center+d*78,-d,0,t,0,'guard');
    } else if(i===7) {
      citizen(c,center-135,1,1,t,0,'lute');
    }
    c.restore();
  }
}
