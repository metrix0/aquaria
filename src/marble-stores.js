import { CITY_SHOPS } from './world/marble-city.js';
import { TILE } from './world/generation.js';
import { box, medallion } from './desert-city-art.js';
import { citizen } from './desert-city-life.js';

const cream='#fff1cc', gold='#f4ae4b', gilt='#ffde85', ink='#211b32';
const wood='#984832', edge='#582536', copper='#d67942', teal='#299895';
const fabrics=[['#9c2445','#f45951',gilt],['#145e63','#2ec7ac',cream],['#42367d','#7760c7','#e2ccff']];
const colors={ trader:'#126466', tailor:'#843363', tavern:'#8b3534' };
const keeperOutfits={ trader:2, tailor:3, tavern:4 };
const interiors=new Map();

function coat(c,x,y,[shade,cloth,trim]) {
  box(c,x-7,y,15,5,cloth);
  box(c,x-6,y+4,13,3,shade);
  for(let j=0;j<6;j++) {
    const r=4+Math.max(0,j-2);
    box(c,x-r,y+3+j*3,r*2+1,3,shade);
    box(c,x-r,y+3+j*3,r,3,cloth);
    box(c,x+j-3,y+3+j*3,2,3,trim);
  }
  box(c,x-2,y,5,2,shade);
  box(c,x-4,y+7,9,2,trim);
  box(c,x-7,y+19,15,1,trim);
}

function emblem(c,shop) {
  for(const d of [-1,1]) {
    box(c,d*11,-133,2,33,edge);
    box(c,d*11,-133,1,33,gold);
    for(let i=0;i<=21;i++) {
      const y=-98+Math.sin(i*.15)*18;
      box(c,(17+i*3)*d,y,4,2,gold);
      if(i%3===0) {
        box(c,(17+i*3)*d,y+2,4,6,colors[shop]);
        box(c,(17+i*3)*d+1,y+7,2,3,gilt);
      }
    }
  }
  for(const [r,color] of [[22,ink],[21,copper],[20,gilt],[18,wood],[17,colors[shop]]]) {
    medallion(c,0,-98,r,color);
  }
  if(shop==='tailor') coat(c,0,-108,fabrics[1]);
  if(shop==='tavern') {
    box(c,3,-102,9,10,gold);
    box(c,4,-100,6,6,colors.tavern);
    box(c,-9,-105,14,17,gold);
    box(c,-6,-102,4,13,'#ffcd62');
    box(c,2,-102,2,14,copper);
    box(c,-10,-89,16,2,gilt);
    for(let i=-8;i<=4;i+=4) medallion(c,i,-105-(i===-4?2:0),3,cream);
    box(c,-7,-104,3,7,cream);
  }
  if(shop==='trader') {
    medallion(c,0,-98,13,gold);
    medallion(c,0,-98,11,ink);
    for(let i=0;i<7;i++) {
      for(const d of [-1,1]) {
        box(c,-3+i*.5,-98+d*i*2,7-i,2,d<0 ? cream : copper);
        box(c,d*i*2,-101+i*.5,2,7-i,gilt);
      }
    }
    medallion(c,0,-98,2,teal);
  }
}

function shelf(c,x,y,w) {
  box(c,x,y,w,5,ink);
  box(c,x,y,w,3,wood);
  box(c,x,y,w,1,copper);
  for(const a of [x+2,x+w-6]) box(c,a,y+3,4,4,edge);
}

function bottles(c,x,y) {
  for(let i=0;i<6;i++) {
    const a=x+i*7, h=6+i*5%4, color=[teal,copper,'#af3950'][i%3];
    box(c,a+1,y-h-3,2,5,color);
    box(c,a,y-h-4,4,2,gold);
    box(c,a,y-h,5,h,color);
    box(c,a+1,y-h,1,h-2,'#fff8c682');
    box(c,a,y-4,5,2,cream);
  }
  shelf(c,x-3,y,46);
}

function scenery(c,shop) {
  emblem(c,shop);
  box(c,-92,-4,184,4,edge);
  box(c,-89,-3,178,2,colors[shop]);
  for(let i=-88;i<90;i+=8) box(c,i,-3,3,1,gilt);
  if(shop==='tavern') {
    for(const a of [-69,30]) {
      bottles(c,a,-55);
      bottles(c,a,-37);
      for(const x of [a-2,a+41]) box(c,x,-71,2,42,wood);
    }
    for(const d of [-1,1]) {
      const a=d*84;
      box(c,a-9,-32,18,31,edge);
      box(c,a-8,-30,16,28,wood);
      for(let i=-6;i<7;i+=4) box(c,a+i,-30,1,28,copper);
      for(let i=-29;i<-1;i+=11) box(c,a-9,i,18,2,ink);
    }
  } else if(shop==='tailor') {
    // A rail over two stacks of folded silk. The three coats match the tailor's stock.
    for(const d of [-1,1]) {
      const x=d*56;
      box(c,x-23,-62,46,2,gold);
      for(let i=0;i<3;i++) {
        const a=x-16+i*16;
        box(c,a,-62,1,6,gilt);
        coat(c,a,-57,fabrics[d<0?i:2-i]);
      }
      shelf(c,x-25,-32,50);
      for(let i=0;i<4;i++) {
        for(let j=0;j<5-i%3;j++) {
          const [shade,cloth,trim]=fabrics[(j+i)%3];
          const a=x-23+i*12, b=-5-j*4;
          box(c,a,b,11,4,shade);
          box(c,a,b,10,2,cloth);
          box(c,a+3,b,1,4,trim);
        }
      }
    }
  } else {
    // A sea chart pinned to the wall, flanked by a spice chest and rolled charts.
    box(c,-33,-68,66,28,'#dca873');
    box(c,-32,-67,63,25,'#fed89e');
    for(let i=0;i<57;i++) {
      const y=-53+Math.sin(i*.15)*4+Math.cos(i*.4)*2;
      box(c,i-28,y,1,-42-y,'#64aaa1');
      if(i%3===0) box(c,i-28,-53+Math.cos(i*.2)*4,2,1,edge);
    }
    for(const d of [-1,1]) box(c,33*d-1,-70,3,32,cream);
    for(let i=0;i<5;i++) {
      const x=-77+i*7, y=-51-i*7%15;
      box(c,x,y,6,-34-y,cream);
      box(c,x+4,y,2,-34-y,'#c8804d');
      box(c,x,y+9,6,3,'#b73347');
    }
    shelf(c,-79,-34,39);
    bottles(c,39,-34);
    for(const d of [-1,1]) {
      for(let j=0;j<2;j++) {
        const a=d*(48+j*23);
        medallion(c,a,-18,8,[gold,'#e75143',teal,'#a072ac'][d+1+j]);
        box(c,a-9,-18,19,17,wood);
        box(c,a-10,-19,21,3,gilt);
        for(let i=-16;i<-1;i+=4) box(c,a-9,i,19,2,copper);
      }
    }
  }
}

function counter(c,x,w,color) {
  box(c,x,-12,w,12,edge);
  box(c,x+2,-11,w-4,10,wood);
  box(c,x+4,-11,w-8,9,color);
  for(let a=x+7;a<x+w-5;a+=8) {
    box(c,a-1,-8,3,3,copper);
    box(c,a,-9,1,5,gilt);
  }
  shelf(c,x-2,-15,w+4);
  box(c,x-2,-15,w+4,1,gilt);
}

function patrons(c,t) {
  for (const d of [-1,1]) {
    const lift=Math.max(0,Math.sin(t*1.5+d));
    citizen(c,-55+d*13,-d,d<0?0:1,t);
    const x=-55+d*(9-3*lift), y=-15-4*lift;
    box(c,x-2,y-5,5,5,gold);
    box(c,x-2,y-6,5,2,cream);
    box(c,x+d,y-3,3,2,'#db925f');
  }
  counter(c,-66,23,edge);
  citizen(c,50,-1,5,t,0,'lute');
  // Simmering stew and flickering coals on the service counter.
  box(c,7,-18,13,3,ink);
  for(let i=0;i<5;i++) {
    box(c,9+i*2,-17,2,2,Math.sin(t*9+i)>0?gold:copper);
    box(c,10+i*2+Math.cos(i+t*2)*2,-24-(i*3+t*8)%13,2,3,'#ffedca6b');
  }
  box(c,8,-22,11,4,wood);
  box(c,6,-23,15,2,gold);
}

export function drawMarbleStores(c,cam,t,darkness) {
  for(const {x,floor,shop} of CITY_SHOPS) {
    const y=floor*TILE;
    if(x+98<cam.x || x-98>cam.x+cam.width || y<cam.y || y-134>cam.y+cam.height) continue;
    if(!interiors.has(shop)) {
      const back=c.canvas.ownerDocument.createElement('canvas');
      back.width=196;
      back.height=134;
      const g=back.getContext('2d');
      g.translate(98,134);
      scenery(g,shop);
      interiors.set(shop,back);
    }
    c.save();
    c.translate(x,y);
    c.imageSmoothingEnabled=false;
    c.drawImage(interiors.get(shop),-98,-134);
    const light=c.createRadialGradient(0,-30,3,0,-30,60);
    light.addColorStop(0,shop==='tailor'?'#ff9bce74':'#ffb64281');
    light.addColorStop(1,'#ff883300');
    c.globalAlpha=.72+darkness*.24+.04*Math.sin(t*4);
    box(c,-60,-90,120,90,light);
    c.globalAlpha=1;
    c.translate(0,-6);
    citizen(c,-15,1,keeperOutfits[shop],t);
    c.translate(0,6);
    counter(c,-30,60,colors[shop]);
    if(shop==='tavern') patrons(c,t);
    else {
      for(let i=0;i<3;i++) {
        const h=5+i*2;
        box(c,9+5*i,-15-h,4,h,shop==='tailor'?fabrics[i][1]:gold);
        box(c,9+5*i,-15-h,4,1,cream);
      }
    }
    c.restore();
  }
}
