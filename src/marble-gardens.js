import { TILE } from './world/generation.js';
import { CITY_ROADS } from './world/marble-city.js';
import { box, medallion, vines } from './desert-city-art.js';

const sides = [-1, 1];
const copper = '#c4603a', ochre = '#914739', gold = '#ffb745', sun = '#ffea99';
const deep = '#154663', pool = '#178f9f', spray = '#7df8e0', mist = '#defff2';

function palm(c, x, h, d) {
  c.save();
  c.translate(x, -8);
  c.scale(d, 1);
  for (let i=0; i<h; i+=4) {
    const a = Math.sin(i*Math.PI/h)*7;
    box(c,a-4,-i-5,8,6,'#713c3a');
    box(c,a-3,-i-5,5,5,'#b36a40');
    box(c,a-3,-i-4,3,2,'#f8b865');
  }
  for (const side of sides) {
    for (let k=0; k<4; k++) {
      const length = [27, 35, 29, 14][k];
      for (let i=0; i<=length; i+=2) {
        const u=i/length, a=side*i;
        const y=-h+u*(18-k*14)-Math.sin(u*Math.PI)*(7+k*1.6);
        const l=2+Math.sin(u*Math.PI)*8;
        box(c,a-1,y,3,l,'#13514d');
        box(c,a-1,y,3,l*.62,k%2?'#20855c':'#35a764');
        if(i%6===0) box(c,a,y,2,l*.45,'#9bcd57');
        if(i%6===2) box(c,a+side,y+3,1,l,'#176455');
      }
    }
  }
  for(const a of [-5,0,4]) {
    box(c,a,-h,4,5,ochre);
    box(c,a,-h,3,2,gold);
  }
  box(c,-10,-10,20,10,ochre);
  box(c,-12,-14,24,6,copper);
  box(c,-12,-14,24,2,sun);
  box(c,-8,-7,16,3,gold);
  c.restore();
}

function bloom(c,x,y) {
  box(c,x-7,y,14,2,'#155856');
  box(c,x-5,y-2,10,3,'#b12b60');
  for (const d of sides) {
    box(c,x+4*d-2,y-5,4,3,'#ff6897');
    box(c,x+5*d-1,y-6,2,2,'#ffd0ae');
    box(c,x+2*d-2,y-4,4,4,'#e33772');
  }
  box(c,x-1,y-7,3,5,'#ffa0b8');
  box(c,x-1,y-3,3,2,sun);
}

// Only the water and insects move. The pots, fronds and flowers are painted
// once, in the same local coordinates as the five bays of each pavilion.
function planting(c,baths) {
  for(const d of sides) {
    if (!baths) {
      palm(c,d*110, d<0 ? 82 : 59,d);
      for (let i=0;i<5;i++) {
        const x=d*(43+i*8), h=11+(i*17)%25;
        box(c,x,-h-10,2,h,'#599b60');
        box(c,x-4,-h-4,6,3,'#63c369');
        box(c,x+1,-h,6,3,'#1b8362');
        bloom(c,x,-h-9);
      }
    } else {
      vines(c,d*87,-174,51);
      vines(c,d*81,-174,29);
      // Hammered copper spouts in the second and fourth arches.
      for (const [r,color] of [[12,ochre],[11,gold],[9,copper],[7,sun],[6,deep]])
        medallion(c,d*34,-112,r,color);
      box(c,d*34-10,-107,20,4,copper);
      box(c,d*34-11,-108,22,2,sun);
      box(c,d*34-9,-104,18,2,gold);
    }
  }
  const w=baths?88:44;
  box(c,-w,-18,w*2,15,baths?ochre:'#20526a');
  box(c,-w-3,-20,w*2+6,5,baths?copper:'#ecc89f');
  box(c,-w-3,-18,w*2+6,2,sun);
  box(c,-w+1,-22,w*2-2,4,pool);
  box(c,-w,-6,w*2,2,gold);
  for (let i=-w+8; i<w; i+=8) {
    box(c,i-2,-12,5,4,baths?copper:'#1e938b');
    box(c,i,-13,1,4,sun);
  }
  if (baths) return;
  // A two-tier lotus carved into the conservatory spring.
  box(c,-5,-60,10,39,'#b65244');
  box(c,-4,-60,6,39,gold);
  box(c,-2,-60,2,39,sun);
  for (const [y,r] of [[-40,22],[-61,12]]) {
    for(let i=0;i<8;i++)
      box(c,-r+i,y+i,2*(r-i),1,i<2?sun:i<5?gold:copper);
    box(c,-r+2,y-2,r*2-4,3,spray);
  }
  bloom(c,0,-63);
}

function cascade(c,x,y,w,h,t) {
  box(c,x-w,y,w*2,h,'#22bbc9c4');
  for(let i=-w;i<w;i+=3) {
    box(c,x+i,y,2,h,i%2 ? '#83f4ecc0' : '#5aded7b8');
    const p=(t*1.54+(i+w)*.17)%1;
    box(c,x+i,y+(h-7)*p*p,1,3+p*4,mist);
    box(c,x+i-1,y+h-Math.sin(p*Math.PI)*4,4,2,spray);
  }
  box(c,x-w-3,y+h-1,w*2+6,2,mist);
}

function glasshouse(c,t,darkness) {
  for (const d of sides) {
    cascade(c,d*11,-61,2,20,t+d*.13+1);
    cascade(c,d*21,-40,3,19,t+d*.17+1);
  }
  for(let i=0;i<6;i++) {
    const u=t*.75+i*2.4;
    const x=Math.cos(u)*(54+7*i), y=-63-33*Math.sin(u*1.7)+Math.cos(u*6)*3;
    const reach=2+Math.sin(t*17+i);
    box(c,x-reach,y-2,reach,3,darkness>.6?spray:sun);
    box(c,x+1,y-2,reach,3,darkness>.6?mist:'#ff9955');
    box(c,x,y,1,2,deep);
  }
}

function baths(c,t) {
  for(const d of sides) {
    cascade(c,d*34,-103,8,82,t+d*.07+1);
    for(let i=0;i<9;i++) {
      const phase=(i*.28+t*.83)%1;
      const x=d*(34+Math.sin(i*3.6)*22*phase);
      box(c,x,-22-Math.sin(Math.PI*phase)*9,2,2,mist);
    }
  }
  // Rising steam broadens and evaporates before reaching the brass nozzles.
  for (let i=0;i<14;i++) {
    const p=(i*.36+t*.39)%1;
    const x=(i%7-3)*20+Math.sin(i+p*5)*7, y=-23-p*63;
    const a=4+12*p;
    c.globalAlpha=.12*Math.sin(p*Math.PI);
    for(let j=-3;j<=3;j++) {
      const r=a*Math.sqrt(1-j*j/11);
      box(c,x-r,y+j*2,r*2,2,mist);
    }
    box(c,x-a*.6,y-4,a*1.2,8,mist);
  }
}

const gardens=[2,5].map(i=>{
  const [left,right,row]=CITY_ROADS[i];
  return {x:(left+right+1)*TILE/2,y:row*TILE,spa:i===5};
});

export function drawMarbleGardens(c,camera,time,darkness) {
  for(const site of gardens) {
    const {x,y,spa}=site;
    if (x+150<camera.x || x-150>camera.x+camera.width ||
        y<camera.y || y-180>camera.y+camera.height) continue;
    if (!site.art) {
      const art=site.art=c.canvas.ownerDocument.createElement('canvas');
      art.width=300;
      art.height=180;
      const brush=art.getContext('2d');
      brush.translate(150,180);
      planting(brush,spa);
    }
    c.save();
    c.translate(x,y);
    c.imageSmoothingEnabled=false;
    c.drawImage(site.art,-150,-180);
    if (spa) baths(c,time);
    else glasshouse(c,time,darkness);
    c.restore();
  }
}
