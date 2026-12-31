import { TILE, WEST_EXTENSION, WATER, groundAt, noise } from './world/generation.js';
import { DESERT, GREEN_WATER_START, PYRAMIDS, OASES, ISLETS, ease, seaWeight, abyssWeight, desertCavity } from './world/western-reaches.js';
import { drawSunSeal } from './lost-empire-art.js';

const px = col => (WEST_EXTENSION + col) * TILE;
function box(c,x,y,w,h,color) {
  c.fillStyle=color;
  c.fillRect(Math.round(x),Math.round(y),Math.ceil(w),Math.ceil(h));
}
function polygon(c,points,color) {
  c.fillStyle=color;
  c.beginPath();
  for(const [x,y] of points) c.lineTo(Math.round(x),Math.round(y));
  c.closePath();
  c.fill();
}

// Behind creatures and loot. Depth and longitude blend separately so the
// descent stays legible at the coast and the jungle's green fade is untouched.
export function drawBlueWater(c,cam,surface,clip,t) {
  const col=(cam.x+cam.width/2)/TILE-WEST_EXTENSION;
  const f=seaWeight(col);
  if (!f || surface>=cam.height) return;
  c.save();
  if (clip) c.clip(clip);
  // The camera can straddle the strait and Jungle, especially when zoomed out.
  const right = px(GREEN_WATER_START)-cam.x;
  if (right < cam.width) {
    c.beginPath();
    c.rect(0,0,Math.max(0,right),cam.height);
    c.clip();
  }
  const abyss=abyssWeight(col);
  c.globalAlpha=f;
  const gradient=c.createLinearGradient(0,surface,0,surface+810);
  gradient.addColorStop(0,'#0a3663a8');
  gradient.addColorStop(.17,'#072253b9');
  gradient.addColorStop(.53,'#0a1832d8');
  gradient.addColorStop(1,'#05091be6');
  box(c,0,Math.max(0,surface),cam.width,cam.height,gradient);
  c.globalAlpha=f*abyss*.55;
  box(c,0,Math.max(0,surface),cam.width,cam.height,'#050524');
  c.globalAlpha=f;
  for(let i=0;i<54;i++) {
    const x=(noise(i,1,118)*2111-cam.x*.47+Math.sin(t*.22+i)*6)%(cam.width+22);
    const y=(noise(i,6,145)*1351-cam.y*.86-t*(1+i%4))%(cam.height+22);
    const sy=y<0?y+cam.height+22:y;
    if (sy>surface+95) {
      c.globalAlpha=f*(.32+.26*Math.sin(i*9+t*.83));
      box(c,x<0?x+cam.width+22:x,sy,1+i%2,1,i%3?'#54deee':'#bcaeff');
    }
  }
  c.restore();
}

export function drawSwell(c,cam,t,storm) {
  const col=(cam.x+cam.width/2)/TILE-WEST_EXTENSION;
  const w=seaWeight(col);
  if (!w || cam.y>WATER+16 || cam.y+cam.height<WATER-16) return;
  c.save();
  if (px(GREEN_WATER_START) < cam.x+cam.width+6) {
    c.beginPath();
    c.rect(cam.x-8,WATER-80,Math.max(0,px(GREEN_WATER_START)-cam.x+8),100);
    c.clip();
  }
  const height=w*(3.5+2.8*abyssWeight(col)+storm*3);
  c.globalAlpha=.92*w;
  for(let x=Math.floor(cam.x/2)*2-4;x<cam.x+cam.width+5;x+=2){
    const a=Math.sin(x*.044+t*1.9)+Math.sin(x*.088+t*3.8+.9)*.34+Math.sin(x*.091-t*1.27)*.36;
    const n=height*(.92+.6*a);
    box(c,x,WATER-n,2,n+4,'#164368');
    box(c,x,WATER-n,2,3,'#338199');
    if (a>.81) box(c,x,WATER-n-1,2,2,'#ccefe1');
    if (a>1.02) box(c,x+Math.sin(t*4)*4,WATER-n-4-noise(x%11,2)*3,1,1,'#ebffed');
  }
  c.restore();
}

const stone='#f2dfb8', edge='#fff1d4', shadow='#b38d75', blue='#235169', gold='#d69b48';
function column(c,x,y,h,width=9) {
  box(c,x,y-h,width,h,stone);
  box(c,x,y-h,2,h,edge);
  box(c,x+width-3,y-h,3,h,shadow);
  box(c,x+3,y-h,1,h,'#dac5a0');
  for(const a of [y-h,y-5]){
    box(c,x-2,a,width+4,5,shadow);
    box(c,x-3,a,width+6,2,edge);
    box(c,x-1,a+3,width+1,1,gold);
  }
}
function arch(c,x,y,w,h,color) {
  box(c,x,y-h+w/2,w,h-w/2,color);
  for(let dx=0;dx<w/2;dx+=2){
    const rise=Math.sqrt(w*dx-dx*dx);
    box(c,x+dx,y-h+w/2-rise,w-2*dx,3+rise,color);
  }
}
function dome(c,x,y,r,color,lite) {
  for(let j=0;j<r;j+=2){
    const a=Math.round(Math.sqrt(r*r-j*j));
    box(c,x-a,y-j-2,a*2,3,color);
    box(c,x-a,y-j-2,a*.72,3,lite);
    box(c,x-a*.54,y-j-2,2,3,gold);
    box(c,x+a*.46,y-j-2,2,3,'#174559');
  }
  box(c,x-1,y-r-12,2,12,gold);
  box(c,x-3,y-r-9,6,3,'#ffe5a2');
  box(c,x-r-3,y-2,2*r+6,5,gold);
  box(c,x-r-3,y-3,2*r+6,2,'#fff7d8');
}
function arcade(c,x,y,w,h,night) {
  box(c,x,y-h,w,h,stone);
  box(c,x+w-8,y-h,8,h,shadow);
  box(c,x,y-h+4,w,4,'#ccab87');
  const bays=Math.max(1,Math.round(w/36)), pitch=w/bays;
  for(let i=0;i<bays;i++){
    const a=x+i*pitch;
    arch(c,a+4,y,pitch-8,h-10,shadow);
    arch(c,a+6,y,pitch-12,h-13,blue);
    arch(c,a+10,y,pitch-19,h-17,night?'#e39140':'#15384d');
    column(c,a-3,y,h-7,7);
    box(c,a+pitch/2,y-h+21,1,10,gold);
    box(c,a+pitch/2-2,y-h+31,5,5,'#ffcb62');
  }
  column(c,x+w-4,y,h-7,7);
  box(c,x-6,y-h-2,w+12,5,shadow);
  box(c,x-7,y-h-4,w+14,4,edge);
  box(c,x-5,y-h+1,w+10,2,gold);
}
function citizen(c,x,y,robe,dir) {
  box(c,x-4,y-15,8,15,robe);
  box(c,x-4,y-14,3,14,'#ffffff46');
  box(c,x+dir*3-1,y-11,3,7,'#aa6640');
  box(c,x-3,y-22,7,8,'#894f34');
  box(c,x+dir*2,y-19,1,1,'#242136');
  box(c,x-4,y-23,9,4,'#fff1cf');
  box(c,x-4,y-21,10,1,gold);
  box(c,x-4,y-9,8,2,gold);
}
function stall(c,x,y,t) {
  for(const dx of [-36,30]) box(c,x+dx,y-45,3,45,'#7c493a');
  citizen(c,x,y,'#40668f',-1);
  box(c,x-31,y-10,60,10,'#794537');
  box(c,x-34,y-13,66,4,'#eaab5b');
  for(let i=0;i<10;i++){
    const a=x-40+i*8;
    box(c,a,y-44,8,15,i%2?'#bd5947':'#ffdc99');
    box(c,a+1,y-29,6,3+Math.sin(t+i)*2,i%2?'#a53c3b':'#deb579');
    if(i!==4 && i!==5) box(c,x-27+i*6,y-17-i%3,5,4+i%3,i%2?'#90b67c':'#eaac49');
  }
}
function pyramid(c,x,y,w,h) {
  polygon(c,[[x-w,y],[x,y-h],[x+w,y]],'#ac6542');
  polygon(c,[[x-w,y],[x,y-h],[x+w*.46,y]],'#e4ab62');
  for(let j=0;j<h-5;j+=6) {
    const a=w*(1-j/h);
    box(c,x-a,y-j-4,a*2,2,'#8249335d');
    box(c,x-a,y-j-5,a*1.45,1,'#ffe3a28c');
    for(let u=0;u<4;u++) box(c,x-a+noise(j,u)*a*1.99,y-j-4,1,5,'#8c54324f');
  }
  polygon(c,[[x-22,y-h+22*h/w],[x,y-h-2],[x+22,y-h+22*h/w]],'#ffe4a2');
  box(c,x-22,y-39,44,39,shadow);
  arch(c,x-15,y,30,34,'#382e35');
  for(const dx of [-23,15]) column(c,x+dx,y,42);
  box(c,x-27,y-48,54,6,edge);
  drawSunSeal(c,x,y-56);
}

// Three layers of wind-cut dunes, then the marble harbor. Snap to world
// pixels so zooming and camera movement keep the column fluting intact.
export function desertHorizon(c,cam,night) {
  const col=(cam.x+cam.width*.5)/TILE-WEST_EXTENSION;
  const strength=ease((DESERT.east+85-col)/115)*ease((col-DESERT.west+85)/115);
  if (!strength || cam.y>WATER) return;
  c.save();
  c.globalAlpha=strength;
  const g=c.createLinearGradient(0,0,0,cam.height);
  g.addColorStop(0,'#e8945720');
  g.addColorStop(1,'#ffbd64c9');
  box(c,0,0,cam.width,cam.height,g);
  const center=cam.width*.5;
  for(let i=0;i<3;i++) {
    const offset=(col-DESERT.city)*TILE*(.11+i*.1);
    const horizon=(149+i*25)-cam.y;
    for(let x=0;x<cam.width;x+=3) {
      const u=x+offset;
      const y=horizon+28*Math.sin(u*.008+i)+12*Math.cos(u*.018+i)-23;
      box(c,x,y,3,Math.max(0,cam.height-y),['#f7d7a3','#efba82','#da8956'][i]);
    }
    if(i===0 && Math.abs(col-DESERT.city)<210) {
      for(let k=-14;k<=14;k++){
        const x=center+k*62-offset, h=30+48*noise(k,5);
        if(x< -64 || x>cam.width+64)continue;
        box(c,x,126-cam.y-h,46,h,'#dba682');
        box(c,x-2,126-cam.y-h,50,4,'#fee6b9');
        if(k%3===0) dome(c,x+24,126-cam.y-h,18,'#bc8d72','#e2b28a');
      }
    }
  }
  if (night) box(c,0,0,cam.width,cam.height,'#0d194cc9');
  c.restore();
}
export function desertLandmarks(c,cam,t,night) {
  const col=(cam.x+cam.width*.5)/TILE-WEST_EXTENSION;
  const near=(x,r=0)=>Math.abs(px(x)-cam.x-cam.width*.5)<cam.width*.5+r;
  if(col>-940 || cam.y>1100) return;
  c.save();
  for(const shoal of ISLETS) if(near(shoal,200)){
    const x=px(shoal),y=WATER;
    polygon(c,[[x-130,y],[x-84,y-13],[x-23,y-22],[x+35,y-13],[x+112,y]],'#ddae68');
    for(let i=0;i<3;i++){
      const a=x-47+i*26, h=39+i*11;
      for(let j=0;j<h;j+=2) box(c,a+j*.22,y-17-j,4,3,'#8c6240');
      for(let k=-3;k<4;k++) for(let j=0;j<18;j++)
        box(c,a+h*.22+j*k*.41,y-17-h-10*Math.sin(j*.16)+Math.abs(k)*j*.19,4,4,k%2?'#36755b':'#68a460');
    }
  }
  const y=128;
  for(const base of PYRAMIDS) if(near(base,660)) {
    pyramid(c,px(base),y,base===PYRAMIDS[0]?489:590,base===PYRAMIDS[0]?310:381);
    arch(c,px(base+17)-23,y,46,58,'#644336');
    arch(c,px(base+17)-17,y,34,51,'#291f27');
    for (const dx of [-27,17]) column(c,px(base+17)+dx,y,60);
  }
  if(near(DESERT.wreck,620)){
    const x=px(DESERT.wreck);
    for (let i=-2;i<=2;i++){
      const a=x+i*132;
      box(c,a,y-20,10,20,'#815242');
      box(c,a-9,y-24,28,5,'#c3935e');
      if (i===0||i===2) drawSunSeal(c,a+5,y-34);
    }
  }
  if(near(DESERT.city,1130)) {
    for(let i=-6;i<=6;i++){
      const x=px(DESERT.city)+i*144;
      if(!near(DESERT.city+i*9,166))continue;
      const h=i===0?123:69+Math.round(noise(i,33)*28);
      const high=i%3===0;
      if(high) {
        arcade(c,x-52,y-h,104,57,night);
        dome(c,x,y-h-61,44,'#206375','#38a696');
        for(const d of [-67,67]){
          column(c,x+d-7,y,165,16);
          dome(c,x+d,y-165,12,'#256373','#43ada6');
        }
      }
      arcade(c,x-72,y,144,h,night);
      if (!high) dome(c,x,y-h-5,27,'#317884','#50a69d');
      if (i===0) {
        box(c,x-27,y-116,54,68,blue);
        drawSunSeal(c,x,y-84,3);
      }
      if (i%2===0) citizen(c,x+49+Math.sin(t*.52+i)*19,y,i%3?'#b04940':'#357575',i>0?-1:1);
    }
    stall(c,px(DESERT.market)+8,y,t);
  }
  c.restore();
}

// Hull of a stranded dhow in the limestone sink, and the older city under
// the pyramids. Project the ruins only inside unmined chamber outlines.
export function desertInterior(c,cam,t) {
  const col=(cam.x+cam.width/2)/TILE-WEST_EXTENSION;
  if(col>DESERT.east || col<DESERT.west || cam.y+cam.height<128 || cam.y>1090) return;
  c.save();
  c.beginPath();
  for(let x=Math.floor(cam.x/16);x<=Math.ceil((cam.x+cam.width)/16);x++){
    for(let y=Math.max(8,Math.floor(cam.y/16));y<=Math.min(66,Math.ceil((cam.y+cam.height)/16));y++)
      if(desertCavity(x-WEST_EXTENSION,y)) c.rect(x*16,y*16,16,16);
  }
  c.clip();
  const x=px(DESERT.wreck);
  if(Math.abs(col-DESERT.wreck)<64) {
    const g=c.createLinearGradient(0,180,0,624);
    g.addColorStop(0,'#563d41');g.addColorStop(1,'#c17845');
    box(c,x-590,140,1180,490,g);
    for(let k=-2;k<=2;k++){
      const a=x+k*134;
      polygon(c,[[a-4,515],[a+11,515],[a-51,241],[a-62,242]],'#56322c');
      box(c,a-115,326,161,7,'#5b3d34');
      polygon(c,[[a-104,334],[a-26,334],[a-2,442],[a-86,404]],'#dabe8d');
      drawSunSeal(c,a-55,366,2,'#ac4528','#bf9864');
    }
    for(let j=0;j<18;j++){
      const width=470-j*12;
      box(c,x-width,452+j*10,width*2,10,j%2?'#683734':'#764332');
      box(c,x-width,452+j*10,width*2,2,'#c78c55');
      for(let k=0;k<10;k++)box(c,x-width+noise(j,k)*width*2,452+j*10,2,9,'#422e2f');
    }
    for(let j=-7;j<=7;j++)column(c,x+j*48,586,122,10);
    drawSunSeal(c,x,526,5);
  }
  for (const p of PYRAMIDS) {
    if(Math.abs(col-p)>72) continue;
    const base=px(p);
    box(c,base-650,128,1100,490,'#784838');
    for(let i=0;i<14;i++) arcade(c,base-628+i*70,576,70,112,true);
    drawSunSeal(c,base-362,442,4);
    for(let i=-5;i<6;i++){
      const h=51+Math.round(noise(i,78)*51);
      arcade(c,base+i*112,1040,98,h,false);
      if(i%2) dome(c,base+49+i*112,1040-h,33,'#227581','#57ac99');
    }
    box(c,base-750,748,1500,360,'#0641569a');
  }
  c.restore();
}

export function drawDust(c,cam,t,worldTime,seed,rain) {
  const col=(cam.x+cam.width/2)/TILE-WEST_EXTENSION;
  const f=ease((DESERT.east-col)/38)*ease((col-DESERT.west)/38)*ease((360-cam.y-cam.height*.5)/190);
  if (!f) return;
  const storm=Math.max(rain,ease((Math.sin(worldTime*.037+(seed%101))-.79)/.2));
  c.save();
  c.globalAlpha=f*(.07+.29*storm);
  box(c,0,0,cam.width,cam.height,'#fcad50');
  c.globalAlpha=f*(.2+.25*storm);
  for(let i=0;i<18+storm*145;i++) {
    const x=(noise(i,43)*3211+t*(68+storm*130+i%37))%(cam.width+45);
    const y=(noise(i,97)*2472+Math.sin(t+i)*9)%(cam.height+1);
    box(c,x-36,y,1+storm*(i%33),1,i%2?'#ffdfa6':'#f0af72');
  }
  c.restore();
}

export function drawCacheSign(c,item,t,marked,hidden) {
  const {x,floor,treasure}=item;
  if (!marked) return;
  if (!treasure.land) {
    const y=WATER-4+Math.round(Math.sin(t*2));
    box(c,x-6,y,13,5,'#d2833c');
    box(c,x-4,y-3,8,3,'#fff0b0');
    box(c,x-1,y-24,2,23,'#533c35');
    polygon(c,[[x,y-24],[x+15,y-19],[x,y-14]],'#c44031');
    for(let i=0;i<1+treasure.index%3;i++) box(c,x+1+i*3,y-20,2,3,'#fff1cb');
    if (hidden) {
      c.save();c.globalAlpha=.82+.16*Math.sin(t*2);
      for(let k=-6;k<=6;k++)for(const d of [-1,1]){
        box(c,x+k-2,floor*TILE-10+k*d-2,5,5,'#542d28');
        box(c,x+k-1,floor*TILE-10+k*d-1,3,3,'#ff966a');
        box(c,x+k,floor*TILE-10+k*d,1,1,'#ffe6a9');
      }
      c.restore();
    }
  } else if (hidden) {
    for(let i=-2;i<=2;i++)box(c,x-2+i*4,floor*TILE-5+Math.abs(i),4,3,'#c07646');
    box(c,x-1,floor*TILE-18,2,14,'#85553f');
    box(c,x,floor*TILE-18,8,5,'#bf4029');
  }
}
