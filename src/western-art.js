import { TILE, WEST_EXTENSION, WATER, noise } from './world/generation.js';
import { DESERT, GREEN_WATER_START, PYRAMIDS, ISLETS, ease, seaWeight, abyssWeight } from './world/western-reaches.js';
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

const stone='#f2dfb8', edge='#fff1d4', shadow='#b38d75', gold='#d69b48';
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
// The western vault holds the solar instrument. The eastern one shelters
// a garden, with roots spilling out of turquoise terraces above the well.
const monuments = new Map();
const stairs = 17.5 * TILE;
const well = 40.5 * TILE;
const lapis = '#16435a', jade = '#29948d', gilt = '#ffce62';

function sunDial(c,x,y,r) {
  for(let i=-r;i<=r;i++){
    const w=Math.round(Math.sqrt(r*r-i*i));
    box(c,x-w,y+i,2*w+1,1,i<0?edge:gold);
    if(w>3) box(c,x-w+3,y+i,2*w-5,1,lapis);
  }
  for(let i=0;i<24;i++){
    const a=i*Math.PI/12, d=r-6;
    box(c,x+d*Math.cos(a)-1,y+d*Math.sin(a)-1,2,2,i%3?jade:gilt);
  }
  drawSunSeal(c,x,y,Math.floor(r/10),gilt);
}

function frieze(c,x,y,w) {
  box(c,x,y,w,10,'#a55c3a');
  box(c,x,y,w,8,lapis);
  box(c,x,y,w,1,gilt);
  for(let i=x+4;i<x+w-3;i+=10){
    box(c,i-1,y+2,3,5,jade);
    box(c,i-2,y+3,5,3,jade);
    box(c,i,y+4,1,1,gilt);
  }
}

function pyramidLayer(canvas,garden) {
  const art=canvas.ownerDocument.createElement('canvas');
  art.width=1440;
  art.height=432;
  const c=art.getContext('2d');
  c.translate(720,432);
  const courses=garden?40:35;
  const h=courses*9;
  const width=garden?560:490;
  for(let i=0;i<courses;i++) {
    const tier=garden?i-i%5:i;
    const r=Math.round(width*(1-tier/courses))+(garden?0:5);
    const y=-9*(i+1), ridge=Math.floor(r*.38);
    for(let x=-r;x<r;){
      const n=noise(x,i,89), w=Math.min(r-x,Math.floor(17+n*26));
      const dark=x>=ridge;
      box(c,x,y,w,9,dark?(garden?'#815459':'#ae6444'):(garden?'#d89467':'#ebb673'));
      box(c,x,y,w,1,dark?'#ffcd8d4d':'#fff4bc91');
      box(c,x+w-1,y,1,9,'#72334659');
      box(c,x,y+8,w,1,'#8146396e');
      if(n>.53) box(c,x+1,y+1,w-1,7,'#ffedba26');
      if(n<.31) box(c,x+1,y+1,w-1,7,'#71304815');
      if(w>12) box(c,x+2,y+3+Math.floor(n*3),3+w*n*.23,1,n<.6?'#612d3338':'#ffe6b790');
      x+=w;
    }
    if(garden && i%5===4){
      frieze(c,-r-4,y,2*r+8);
      for(let j=-r;j<r;j+=8){
        const d=Math.floor(5+noise(j,i,32)**4*39);
        box(c,j,y-2,9,4,'#387556');
        for(let k=0;k<d;k+=3){
          const x=j+Math.round(Math.sin(k*.32)*2);
          box(c,x,y+k,2,4,'#285e56');
          box(c,x+(k%2?-3:1),y+k,4,2,noise(j,k)>.48?'#8fba58':'#479050');
        }
      }
    }
  }
  if(garden){
    for(let i=0;i<45;i++){
      const r=54-i;
      box(c,-r,-h-i,2*r,3,'#256275');
      box(c,-r,-h-i,r+4,2,jade);
      box(c,-r,-h-i,3,2,gilt);
    }
    for(let j=-16;j<=16;j++){
      const r=Math.floor((16-Math.abs(j))*.7);
      box(c,-r,-h-22+j,r*2+1,1,gilt);
      if(r>2) box(c,2-r,-h-22+j,r*2-3,1,'#86f3cb');
    }
  } else {
    for(let i=0;i<32;i++){
      const r=Math.round(i*1.54);
      box(c,-r,-h+i,r*2+1,2,gold);
      box(c,-r,-h+i,r*1.38,2,i%9?'#ffe07e':edge);
    }
    box(c,-2,-h-14,4,17,gold);
    for(let j=-16;j<=16;j++){
      const r=Math.round(Math.sqrt(256-j*j));
      box(c,-r,-h-28+j,2*r+1,1,j<-6?edge:j<6?gilt:gold);
      if(r>4) box(c,4-r,-h-28+j,2*r-7,1,'#c16428');
    }
  }
  // Broad processional stair, its seal set high above the street.
  const center=garden?-52:-125;
  for(let i=0;i<38;i++){
    const r=68-i, y=-4*(i+1);
    box(c,center-r,y,2*r,4,'#b87855');
    box(c,center-r,y,2*r,2,'#eeb37b');
    const crack=3+Math.floor(noise(i,37)*(2*r-11));
    box(c,center-r+crack,y,1,4,'#80423885');
    for(const d of [-1,1]){
      box(c,center+r*d-4,y,9,4,lapis);
      box(c,center+r*d-1,y,2,4,gold);
    }
  }
  sunDial(c,center,-147,44);
  for(const d of [-1,1]){
    const x=center+111*d;
    column(c,x-8,0,89,16);
    box(c,x-5,-86,10,68,lapis);
    for(let j=0;j<5;j++)box(c,x-2,-78+11*j,4,6,j%2?jade:gilt);
    for(let j=0;j<12;j++) box(c,x-j,-103+j,2*j+1,1,gilt);
  }
  for(let k=0;k<85;k++){
    const x=noise(k,55)*2*width-width;
    const rise=5+noise(k,67)**2*13;
    const w=5+noise(k,89)*20;
    box(c,x,-rise,w,rise,'#a9593d');
    box(c,x,-rise,w*.72,rise,'#cf8956');
    box(c,x,-rise,w,2,'#f9ca87');
  }

  // The two real openings are the stair mouth and the ladder shaft.
  const door=stairs-12;
  box(c,door-71,-78,142,78,'#573448');
  arch(c,door-52,0,104,77,gold);
  arch(c,door-48,0,96,73,lapis);
  arch(c,door-43,0,86,68,'#241b2a');
  for(const d of [-1,1]){
    const x=door+d*60;
    column(c,x-9,0,81,18);
    box(c,x-5,-75,10,58,lapis);
    for(let i=0;i<7;i++)box(c,x-3,-72+8*i,6,3,i%2?gold:jade);
    box(c,x-7,-38,14,4,gold);
    box(c,x-5,-34,10,2,'#793439');
  }
  box(c,door-79,-91,158,13,stone);
  frieze(c,door-77,-89,154);
  sunDial(c,door,-83,16);
  for(const d of [-1,1]){
    column(c,well+d*32-5,0,35,10);
    box(c,well+d*32-6,-39,12,4,lapis);
  }
  box(c,well-40,-43,80,6,edge);
  frieze(c,well-40,-51,80);
  box(c,well-17,-41,2,41,'#664036');
  for(let i=0;i<6;i++)box(c,well-21,-39+6*i,10,2,'#b08046');
  return art;
}

function pyramid(c,base,y,t,darkness){
  const x=px(base);
  let art=monuments.get(base);
  if(!art){
    art=pyramidLayer(c.canvas,base===PYRAMIDS[1]);
    monuments.set(base,art);
  }
  c.drawImage(art,x-720,y-art.height);
  for(const d of [-1,1]){
    const a=x+stairs-12+60*d;
    const flicker=Math.round(2*Math.sin(t*7+d)+Math.sin(t*13+d));
    const halo=c.createRadialGradient(a,y-44,0,a,y-44,23+flicker);
    halo.addColorStop(0,darkness>.5?'#ffcb4bec':'#ffae52c0');
    halo.addColorStop(1,'#ff8b0000');
    box(c,a-26,y-70,52,52,halo);
    box(c,a-4,y-47+flicker,8,9-flicker,'#f47626');
    box(c,a-2,y-50+flicker,4,11-flicker,'#ffdc53');
    box(c,a-1,y-45,3,7,edge);
  }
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
        const roof=126-cam.y-h;
        box(c,x,roof,46,h+60,'#dba682');
        box(c,x+31,roof,15,h+60,'#bf8872');
        box(c,x-2,roof,50,4,'#fee6b9');
        box(c,x,roof+5,46,2,'#c98c6f');
        for (let j=0;j<5;j++) {
          const u=x+5+j*8;
          box(c,u,roof+11,3,9,j<3?'#c88c71':'#ac7668');
          if (night && noise(j,k)>.55) box(c,u,roof+13,2,6,'#ffda80');
        }
        if(k%3===0) dome(c,x+24,roof,18,'#bc8d72','#e2b28a');
      }
    }
  }
  if (night) box(c,0,0,cam.width,cam.height,'#0d194cc9');
  c.restore();
}
export function desertLandmarks(c,cam,t=0,darkness=0) {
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
  if(cam.y<y && cam.y+cam.height>y-432){
    for(const base of PYRAMIDS) if(near(base,720)) pyramid(c,base,y,t,darkness);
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
  c.restore();
}

export function drawDust(c,cam,t,worldTime,seed,rain,exposure=1) {
  const col=(cam.x+cam.width/2)/TILE-WEST_EXTENSION;
  const f=exposure*ease((DESERT.east-col)/38)*ease((col-DESERT.west)/38)*ease((360-cam.y-cam.height*.5)/190);
  if (!f) return;
  const storm=Math.max(rain,ease((Math.sin(worldTime*.037+(seed%101))-.79)/.2));
  c.save();
  // Sand hangs low over the dunes and dissipates below the surface.
  const floor=128-cam.y;
  const haze=c.createLinearGradient(0,floor-200,0,floor+80);
  haze.addColorStop(0,'#e887433b');
  haze.addColorStop(.68,'#ffb456');
  haze.addColorStop(1,'#ffb45600');
  c.globalAlpha=f*(.08+.35*storm);
  box(c,0,0,cam.width,cam.height,haze);
  for(let i=0;i<18+storm*145;i++) {
    const speed=50+noise(i,85)*80+storm*150;
    const x=(noise(i,43)*3211+t*speed)%(cam.width+45);
    const y=floor+16-noise(i,97)*Math.max(155,floor+25)+Math.sin(t*2+i)*8;
    c.globalAlpha=f*(.2+.25*storm)*ease((floor+23-y)/37);
    box(c,x-36,y,1+storm*(i%15),1,i%2?'#ffdfa6':'#f0af72');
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
