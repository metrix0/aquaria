import { TILE, WEST_EXTENSION, noise } from './world/generation.js';
import { DESERT } from './world/western-reaches.js';
import { CITY_GATES, visibleCityGateLift } from './gameplay/city-gates.js';
import { drawSunSeal } from './lost-empire-art.js';
import { tileAt } from './world.js';
import { MATERIAL } from './content.js';

// Street coordinates are relative to the palace steps. Cache the painted
// facades separately from the moving skyline, fountains, silk and lights.
const palace = (WEST_EXTENSION + DESERT.city + .5) * TILE;
const ground = 8 * TILE;
const ivory = '#fff4d6', marble = '#f4d6ae', sand = '#dfaa84', dusk = '#a06b61';
const ink = '#282b43', lapis = '#18546c', jade = '#1d9395', glint = '#78f3cc';
const ochre = '#bd6436', gold = '#efa844', sun = '#ffe593', rose = '#bc364c';
const lamps = [];
const banners = [];
const sides = [-1, 1];
let skyline, facades, nextPanel = 0;

function box(c,x,y,w,h,color) {
  c.fillStyle = color;
  c.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h));
}

function medallion(c,x,y,r,color) {
  for (let i=-r; i<=r; i++) {
    const a = Math.round(Math.sqrt(r*r-i*i));
    box(c,x-a,y+i,2*a+1,1,color);
  }
}

function pier(c,x,y,h,r) {
  box(c,x-r,y-h,2*r,h,dusk);
  box(c,x-r,y-h,r+2,h,marble);
  box(c,x-r,y-h,2,h,ivory);
  box(c,x,y-h,1,h,sand);
  for (const b of [y-h,y-8]) {
    box(c,x-r-2,b,2*r+4,8,dusk);
    box(c,x-r-2,b,2*r+1,7,sand);
    box(c,x-r-3,b,2*r+6,2,ivory);
    box(c,x-r-1,b+3,2*r+2,3,lapis);
    box(c,x-r,b+4,2*r,1,gold);
  }
}

// Horseshoe arches taper to a point above the spring line.
function arch(c,x,y,r,h,color) {
  box(c,x-r,y-h+r,2*r,h-r,color);
  for (let i=0;i<r;i++) {
    const extent = Math.round(r * Math.sqrt(1-(i/r)**1.45));
    box(c,x-extent,y-h+r-i-1,2*extent,1,color);
  }
}

function cornice(c,x,y,r,pattern=false) {
  box(c,x-r,y,2*r,pattern?13:7,dusk);
  box(c,x-r-1,y-1,2*r+2,2,ivory);
  box(c,x-r+1,y+1,2*r-2,2,gold);
  box(c,x-r,y+4,2*r,1,marble);
  if (!pattern) return;
  box(c,x-r+1,y+4,2*r-2,7,lapis);
  for(let u=-r+5;u<r-3;u+=8) {
    const a=x+u;
    box(c,a-1,y+5,3,5,jade);
    box(c,a-2,y+6,5,3,jade);
    box(c,a,y+5,1,5,sun);
    box(c,a-1,y+7,3,1,sun);
  }
  box(c,x-r,y+11,2*r,1,ivory);
}

function masonry(c,x,y,r,h,color) {
  box(c,x-r,y-h,2*r,h,color);
  box(c,x+r-7,y-h,7,h,'#60394a40');
  box(c,x-r,y-h,2,h,'#fff1b793');
  for (let j=0;j<h-10;j+=8) {
    for (let k=-r+3;k<r-11;k+=15) {
      const n=noise(x+k,y+j);
      if (n<.35) box(c,x+k+j%16,y-j-6,7,1,'#fff4c25c');
      else if (n>.65) box(c,x+k,y-j-8,10,3,'#8c47541a');
    }
  }
}

function dome(c,x,y,r,bronze=false) {
  const tones=bronze ? ['#fff8aa','#ffd961','#f59b3c','#c4633f','#8b3d46'] :
    ['#9ff5d3','#4ad6b2','#10aaa7','#0a788c','#1a4b69'];
  // Hammered metal gores catch the sun to the left, with a shadowed return.
  for (let j=0;j<r;j++) {
    const z=j/r, w=Math.round(r*Math.sqrt(1-z*z));
    const bands=[-w,-.87*w,-.7*w,-.39*w,.24*w,.72*w,w].map(Math.round);
    box(c,x-w,y-j,2*w,1,tones[4]);
    for(let b=0;b<5;b++) box(c,x+bands[b],y-j,bands[b+1]-bands[b],1,tones[[1,0,1,2,3][b]]);
    for (let i=-2;i<=2;i++) {
      const a=x+w*Math.sin(i*.54);
      box(c,a-1,y-j,2,1,i>0?lapis:jade);
      box(c,a-1,y-j,1,1,i<1?sun:gold);
    }
    if (j%7===3) box(c,x-w*.68,y-j,w*.24,1,'#fffede5c');
  }
  cornice(c,x,y-2,r+3,r>19);
  box(c,x-1,y-r-16,2,17,ochre);
  box(c,x-1,y-r-15,1,15,sun);
  medallion(c,x,y-r-7,3,gold);
  box(c,x-2,y-r-8,3,2,sun);
  box(c,x-4,y-r-2,9,3,gold);
}

function lamp(c,x,y,length) {
  box(c,x,y-length,1,length,ochre);
  box(c,x-2,y-4,5,10,'#672f39');
  box(c,x-3,y-3,7,7,gold);
  box(c,x-2,y-2,5,5,'#ff792a');
  box(c,x-1,y-2,2,5,sun);
  box(c,x-3,y+4,7,1,ochre);
  box(c,x,y+6,1,2,gold);
  lamps.push({x,y});
}

function minaret(c,x,y,h) {
  const top=y-h;
  masonry(c,x,y,10,h,marble);
  for (const d of sides) {
    box(c,x+d*6-1,top,2,h,ochre);
    box(c,x+d*6,top,1,h,sun);
  }
  arch(c,x,y-9,4,h-13,lapis);
  box(c,x-2,top+15,4,Math.max(0,h-29),jade);
  masonry(c,x,top-1,7,22,ivory);
  arch(c,x,top-1,4,20,ink);
  lamp(c,x,top-10,7);
  cornice(c,x,top-2,14,true);
  cornice(c,x,top+22,11);
  dome(c,x,top-25,10);
}

function windows(c,x,y,n,pitch,h) {
  const r=Math.floor(pitch*.41);
  for(let i=0;i<n;i++) {
    const a=x+(i-(n-1)/2)*pitch;
    arch(c,a,y,r+1,h,ivory);
    arch(c,a,y,r,h-2,dusk);
    arch(c,a,y,r-2,h-4,lapis);
    arch(c,a+1,y,r-4,h-6,ink);
    if (r>10) {
      // Recessed bronze screens, blues at the bathhouse, carved cedar on the square.
      const color = x<0 ? '#274960' : '#583a4b';
      arch(c,a+2,y,r-6,h-11,color);
      box(c,a-r+5,y-13,2*r-8,1,'#ffcb855c');
      if (i%2) {
        for (let u=-r+8;u<r-4;u+=4) box(c,a+u,y-h+24,1,h-29,'#f4c18242');
      } else {
        arch(c,a+2,y,r-8,h-18,'#21183183');
      }
    }
    box(c,a-r+3,y-5,2*r-6,5,'#573e49');
    if (pitch>21) lamp(c,a,y-h+23,16);
    else box(c,a-1,y-h+10,2,h-15,gold);
  }
}

function vines(c,x,y,length) {
  for(let j=0;j<length;j+=3) {
    const n=noise(x,j), a=x+Math.sin(j*.4)*2;
    box(c,a-2,y+j,4,5,'#15505a');
    box(c,a+(j%2?-4:0),y+j,4,3,'#198263');
    box(c,a-2,y+j,2,2,n>.45?'#8dbd4f':'#40a36c');
    if (n<.4) {
      box(c,a+2,y+j+1,4,3,rose);
      box(c,a+2,y+j,3,2,'#ff837f');
    }
  }
}

function hall(c,x,w,h,paint,n) {
  const r=w/2;
  masonry(c,x,0,r,h,paint);
  windows(c,x,-5,n,(w-8)/n,h-17);
  for (let i=0;i<=n;i++) pier(c,x-r+4+(w-8)*i/n,0,h-10,3);
  cornice(c,x,-h,r+2,true);
  for (let i=-r+4;i<r;i+=11) {
    box(c,x+i,-h-6,6,5,sand);
    box(c,x+i,-h-6,4,5,marble);
    box(c,x+i,-h-8,6,2,ivory);
  }
}

function palaceFront(c) {
  for (const d of sides) {
    minaret(c,d*80,0,139);
    hall(c,d*83,96,62,sand,3);
    pier(c,d*53,0,118,8);
  }
  masonry(c,0,-105,45,32,sand);
  windows(c,0,-109,7,12,25);
  dome(c,0,-146,44);
  masonry(c,0,0,47,111,marble);
  arch(c,0,0,42,98,dusk);
  arch(c,0,0,40,96,sun);
  arch(c,0,0,38,94,lapis);
  arch(c,0,0,34,90,jade);
  arch(c,0,0,32,88,ink);
  arch(c,0,0,28,84,'#11435a');
  for (const d of sides) {
    pier(c,d*44,0,99,5);
    banners.push({x:d*54,y:-92,h:46,color:rose});
    lamp(c,d*23,-42,21);
    vines(c,d*116,-49,18);
    vines(c,d*62,-57,23);
  }
  cornice(c,0,-113,60,true);
  medallion(c,0,-62,21,ochre);
  medallion(c,0,-63,20,sun);
  medallion(c,0,-63,18,jade);
  medallion(c,0,-63,16,lapis);
  drawSunSeal(c,0,-64,2);
  arch(c,0,0,18,38,gold);
  arch(c,0,0,16,36,'#623848');
  arch(c,0,0,14,33,ink);
  for(let i=-2;i<=2;i++) box(c,i*5,-24,2,20,'#6d4750');
  for(let i=0;i<3;i++) cornice(c,0,-7+i*3,23+i*5);
}

function gateHouse(c,x) {
  masonry(c,x,0,72,83,sand);
  for (const d of sides) {
    const a=x+55*d;
    masonry(c,a,0,17,108,marble);
    minaret(c,a,0,118);
    pier(c,a-13,0,92,4);
    pier(c,a+13,0,92,4);
    cornice(c,a,-104,20,true);
    banners.push({x:a,y:-89,h:54,color:rose});
  }
  masonry(c,x,0,37,101,marble);
  arch(c,x,0,35,92,dusk);
  arch(c,x,0,33,90,ivory);
  arch(c,x,0,31,88,lapis);
  arch(c,x,0,28,85,jade);
  arch(c,x,0,26,83,gold);
  arch(c,x,0,25,82,ink);
  arch(c,x,0,21,76,'#594057');
  // A narrow view down the sunlit avenue appears behind the lifting gate.
  const avenue=c.createLinearGradient(0,-68,0,0);
  avenue.addColorStop(0,'#4196ab');
  avenue.addColorStop(.58,'#f9d093');
  avenue.addColorStop(1,'#874251');
  arch(c,x,0,16,71,avenue);
  for (const d of sides) {
    masonry(c,x+11*d,0,5,d===1?23:31,'#c07156');
    arch(c,x+11*d,0,3,17,'#794054');
    box(c,x+6*d-1,-13,2,13,sand);
  }
  for (let i=1;i<=4;i++) box(c,x-i*3,-17+i*i,6*i,1,'#fedfa485');
  for (const d of sides) {
    pier(c,x+34*d,0,70,5);
    lamp(c,x+19*d,-39,24);
  }
  cornice(c,x,-105,37,true);
  masonry(c,x,-104,30,25,ivory);
  windows(c,x,-105,4,13,20);
  dome(c,x,-133,24,true);
  medallion(c,x,-91,11,ochre);
  medallion(c,x,-91,10,lapis);
  drawSunSeal(c,x,-91);
}

function houses(c,east) {
  // Different street profiles on either side of the palace. The high copper
  // roofs of the exchange step down towards the silk market to the east.
  for (const [x,r,h,roof,color] of [
    [-778,48,72,0,sand],[-678,62,114,0,marble],[-553,65,62,0,sand],
    [-410,85,100,40,ivory],[-264,59,69,0,sand],[-183,54,82,21,marble],
    [208,74,83,0,marble],[349,62,112,34,sand],[491,47,65,22,marble],
    [608,70,91,0,ivory],[748,78,62,0,sand],
  ]) {
    if ((x>0)!==east) continue;
    const high=h>86;
    const deck=high?h-39:h;
    if(high) {
      masonry(c,x,-deck,r-7,39,marble);
      windows(c,x,-deck-7,Math.floor((r-7)/10),19,29);
      cornice(c,x,-h,r-3);
    }
    if(roof) dome(c,x,-h-7,roof,x>0);
    hall(c,x,2*r,deck,color,Math.round(r/18));
    if (high) {
      for (const d of sides) {
        const a=x+d*(r-14);
        banners.push({x:a,y:-deck+6,h:27,color:x>0?lapis:rose});
      }
    }
    for (let i=0;i<5;i++) vines(c,x-r+10+noise(x,i)*20,-deck+3,7+noise(x,-i)*22);
  }
  if (east) minaret(c,426,0,118);
  else minaret(c,-303,0,90);
  // Open loggias and a stepped roof garden.
  for (const [x,y] of [[-690,-114],[-248,-69],[202,-83],[601,-91],[749,-62]]) {
    if ((x>0)!==east) continue;
    masonry(c,x,y,28,30,sand);
    windows(c,x,y-2,3,17,24);
    cornice(c,x,y-32,30);
    for(let i=0;i<6;i++) vines(c,x+18+noise(x,i)*10,y-27,i*4+6);
  }
}

function distantCity(c) {
  // A valley behind the great dome lets the temple silhouette read against sky.
  for (let j=0;j<2;j++) for(let i=-18;i<=18;i++) {
    const x=i*39+j*14;
    const ridge=Math.sin(x*.0065)**2;
    const h=Math.floor(54+(26+ridge*65+noise(i,j)*46-j*43)*(1-Math.pow(Math.abs(x)/760,3)));
    const color=j?'#df9c78':'#f2bd8c', shade=j?'#ae715f':'#d19272';
    box(c,x-23,-h,46,h,color);
    box(c,x+8,-h,15,h,shade);
    box(c,x-25,-h,50,2,'#ffe4bc');
    for (let k=-16;k<14;k+=8) {
      arch(c,x+k,-h+16,2,10,shade);
      arch(c,x+k,-h+41,2,10,shade);
    }
    box(c,x-23,-h+21,46,2,shade);
    if (i%3===j) {
      medallion(c,x,-h-10,13,shade);
      box(c,x-14,-h-9,28,9,color);
      box(c,x-1,-h-33,2,10,shade);
      box(c,x-16,-h-11,32,2,'#ffdcab');
    }
    if (i%4===0 && j===0) {
      box(c,x+14,-h-34,1,34,shade);
      for (let k=0;k<18;k++) box(c,x+15+k,-h-33+Math.sin(k*.35),1,8-k*.38,'#cf6e5c');
    }
  }
}

function layer(canvas) {
  const art=canvas.ownerDocument.createElement('canvas');
  art.width=2048;
  art.height=256;
  art.getContext('2d').translate(1024,256);
  return art;
}

// Paint a section at a time as the city approaches. Teleporting directly
// into town also works, because the remaining sections finish immediately.
const panels = [
  c=>houses(c,false), c=>houses(c,true), palaceFront,
  ...CITY_GATES.map(gate=>c=>gateHouse(c,gate.x-palace)),
];
function prepare(canvas, immediate) {
  if (!skyline) {
    skyline=layer(canvas);
    distantCity(skyline.getContext('2d'));
    if (!immediate) return;
  }
  facades ??= layer(canvas);
  while (nextPanel<panels.length) {
    panels[nextPanel++](facades.getContext('2d'));
    if (!immediate) return;
  }
}

function grille(c,x,lift) {
  const bottom = -Math.round(80*lift);
  c.save();
  c.beginPath();
  c.rect(x-9,-80,18,80);
  c.clip();
  box(c,x-8,bottom-80,16,80,ink);
  for (let i=-8;i<8;i+=4) {
    box(c,x+i,bottom-80,3,80,ochre);
    box(c,x+i,bottom-80,1,80,gold);
  }
  for (let i=7;i<80;i+=15) {
    box(c,x-8,bottom-i,16,4,lapis);
    box(c,x-8,bottom-i,16,1,glint);
    for(const d of sides) box(c,x-1+d*5,bottom-i+1,2,2,gold);
  }
  medallion(c,x,bottom-28,8,gold);
  medallion(c,x,bottom-28,6,lapis);
  medallion(c,x,bottom-28,3,glint);
  box(c,x-8,bottom-3,16,3,gold);
  c.restore();
}

function silk(c,{x,y,h,color},t) {
  box(c,x-10,y-1,20,2,ochre);
  for (let j=0;j<h;j+=2) {
    const bend=Math.sin(t*2+x-j*.12);
    const a=x+Math.round(2.6*bend*j/h), r=Math.min(7,h-j);
    box(c,a-r,y+j,r*2,2,color);
    box(c,a-r,y+j,1,2,sun);
    box(c,a+r-1,y+j,1,2,gold);
    box(c,a-r+2,y+j,2,2,'#fff8a932');
    box(c,a+1,y+j,1,2,'#4d124a52');
    if(j===4 || j===h-10) box(c,a-r,y+j,r*2,1,gold);
  }
  drawSunSeal(c,x,y+15,1,'#ffe5a3','#632449');
}

function fountain(c,x,t) {
  box(c,x-16,-7,32,7,dusk);
  box(c,x-14,-7,28,6,sand);
  box(c,x-3,-22,6,15,ivory);
  box(c,x-19,-9,38,3,ivory);
  box(c,x-20,-11,40,3,jade);
  box(c,x-19,-11,38,1,glint);
  box(c,x-9,-23,18,3,gold);
  box(c,x-9,-24,18,2,glint);
  for (const d of sides) {
    for (let j=0;j<12;j++) {
      const a=x+d*(7+j*.75), b=-22+j*j*.093;
      box(c,a,b,2,2,'#46cfd1');
      if ((j-Math.floor(t*16))%5===0) box(c,a,b,1,2,ivory);
      const p=(t*1.7+j*.29)%1;
      box(c,x+d*p*(4+j*.3),-24-11*Math.sin(p*Math.PI)*(j*.05+.5),1,2,glint);
    }
    box(c,x+d*15,-13+Math.sin(t*5+d),4,1,ivory);
  }
}

function visible(cam,reach=990) {
  return cam.y<ground && cam.y+cam.height>ground-256 &&
    cam.x<palace+reach && cam.x+cam.width>palace-reach;
}

export function drawDesertCity(c,cam,t,darkness,world,peers) {
  if (!visible(cam,1200)) return;
  const onScreen=visible(cam);
  if (nextPanel<panels.length) prepare(c.canvas,onScreen);
  if (!onScreen) return;
  c.save();
  c.translate(palace,ground);
  c.imageSmoothingEnabled=false;
  const offset=Math.round((cam.x+cam.width*.5-palace)*.31);
  c.save();
  c.beginPath();
  c.rect(-950,-256,1900,256);
  c.clip();
  c.globalAlpha=.82-.23*darkness;
  c.drawImage(skyline,offset-1024,-256);
  c.restore();
  c.drawImage(facades,-1024,-256);
  const near=x=>palace+x>cam.x-32 && palace+x<cam.x+cam.width+32;
  for (const gate of CITY_GATES) {
    if (near(gate.x-palace)) grille(c,gate.x-palace,visibleCityGateLift(world,gate,peers));
  }
  for (const b of banners) if (near(b.x)) silk(c,b,t);
  for (const d of sides) if (near(104*d)) fountain(c,104*d,t);
  c.restore();
}

// Only paint intact street tiles. Digging and player-built blocks stay visible.
export function drawMarbleRoad(c,cam,world) {
  if (cam.y>ground+TILE || cam.y+cam.height<ground || cam.x>palace+980 || cam.x+cam.width<palace-980) return;
  const start=Math.max(CITY_GATES[0].tx-3,Math.floor(cam.x/TILE));
  const end=Math.min(CITY_GATES[1].tx+3,Math.ceil((cam.x+cam.width)/TILE));
  for (let tx=start;tx<=end;tx++) {
    if(tileAt(world,tx,ground/TILE)!==MATERIAL.sand) continue;
    const x=tx*TILE;
    box(c,x,ground,TILE,10,dusk);
    box(c,x,ground,TILE-1,8,tx%2?marble:sand);
    box(c,x,ground,TILE-1,2,ivory);
    box(c,x,ground+4,TILE,3,lapis);
    box(c,x+6,ground+4,4,3,jade);
    box(c,x+7,ground+4,2,3,sun);
    box(c,x,ground+8,TILE,1,gold);
    // Carved sandstone under the mosaic. Leave the actual sand visible in the joints.
    box(c,x,ground+10,TILE-1,6,'#956048a8');
    box(c,x+1,ground+10,TILE-3,1,'#ffce9794');
    if ((tx-CITY_GATES[0].tx)%4 === 0) {
      box(c,x+6,ground+9,5,6,dusk);
      box(c,x+7,ground+10,3,3,gold);
    }
  }
}

export function drawCityLights(c,cam,t,darkness) {
  if (!darkness || !visible(cam) || !facades) return;
  c.save();
  c.translate(palace,ground);
  c.globalCompositeOperation='lighter';
  if (palace>cam.x-48 && palace<cam.x+cam.width+48) {
    c.globalAlpha=darkness*(.59+.14*Math.sin(t*1.3));
    const jewel=c.createRadialGradient(0,-63,0,0,-63,46);
    jewel.addColorStop(0,'#4dece1');
    jewel.addColorStop(.43,'#13d5bf8f');
    jewel.addColorStop(1,'#37d2df00');
    box(c,-46,-109,92,92,jewel);
    drawSunSeal(c,0,-64,2,'#ffe0a5','#130b0800');
  }
  for (const {x,y} of lamps) {
    if(palace+x<cam.x-29 || palace+x>cam.x+cam.width+29) continue;
    c.globalAlpha=darkness*(.88+.1*Math.sin(t*3+x));
    const pool=c.createRadialGradient(x,y,0,x,y,25);
    pool.addColorStop(0,'#ffbc4e');
    pool.addColorStop(.19,'#ff8f276d');
    pool.addColorStop(1,'#fc6d2100');
    box(c,x-25,y-25,50,50,pool);
    box(c,x-1,y-2,2,4,sun);
  }
  c.restore();
}

// Each terrace releases a small procession on the shared world clock.
// Offsets let the eastern and western neighborhoods take turns.
const terraces = [[-835,105,21],[-553,66,9],[-232,80,6],[229,90,21],[608,97,24],[834,105,5]];
const silks = [
  [rose,'#ff8463','#ff462159'],
  [ochre,'#ffc347','#ffa32d61'],
  [lapis,'#53dec4','#37dfbf54'],
];

export function drawSkyLanterns(c,cam,worldTime,darkness) {
  if (!darkness || !Number.isFinite(worldTime) || cam.y>ground-45 || cam.y+cam.height<ground-310 ||
      cam.x>palace+980 || cam.x+cam.width<palace-980) return;
  c.save();
  for (const [roof,altitude,phase] of terraces) {
    const clock=worldTime+phase;
    const wave=Math.floor(clock/30);
    for (let i=0;i<3;i++) {
      const age=clock-wave*30-i*1.55;
      if (age<=0 || age>=13) continue;
      const wind=age*(roof<0 ? -2.1 : 2.1)+7*Math.sin(age*.7+phase+i);
      const x=Math.round(palace+roof+(i-1)*16+wind);
      const y=Math.round(ground-altitude-age*(11+i*.9)-2*Math.sin(age*1.8+i));
      if (x<cam.x-18 || x>cam.x+cam.width+18 || y<cam.y-18 || y>cam.y+cam.height+18) continue;
      const [edge,silk,light]=silks[((phase+wave+i)%3+3)%3];
      c.globalAlpha=darkness*Math.min(1,age*.7,(13-age)*.36);
      const halo=c.createRadialGradient(x,y,0,x,y,16+Math.sin(age*4));
      halo.addColorStop(0,light);
      halo.addColorStop(1,'transparent');
      box(c,x-17,y-17,34,34,halo);
      box(c,x-2,y-5,5,11,edge);
      box(c,x-3,y-4,7,8,edge);
      box(c,x-2,y-4,5,7,silk);
      box(c,x-1,y-2,3,5,sun);
      box(c,x,y-3,1,5,ivory);
      box(c,x-2,y+4,5,1,gold);
      box(c,x,y+5,1,2,sun);
      box(c,x+Math.round(Math.sin(age*3)),y+7,1,2,silk);
    }
  }
  c.restore();
}

// Shared masonry and textile motifs. Keep each area's lights and banners local.
export { arch, box, cornice, dome, masonry, medallion, pier, silk, vines };
