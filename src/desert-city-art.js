import { TILE, WEST_EXTENSION, noise } from './world/generation.js';
import { DESERT } from './world/western-reaches.js';
import { CITY_GATES } from './gameplay/city-gates.js';
import { CITY_ROADS } from './world/marble-city.js';
import { drawSunSeal } from './lost-empire-art.js';
import { tileAt } from './world.js';
import { MATERIAL } from './content.js';

// Only the fortified outer wall is visible from the desert.
const palace = (WEST_EXTENSION + DESERT.city + .5) * TILE;
const ground = 8 * TILE;
const ivory = '#fff4d6', marble = '#f4d6ae', sand = '#dfaa84', dusk = '#a06b61';
const ink = '#282b43', lapis = '#18546c', jade = '#1d9395', glint = '#78f3cc';
const ochre = '#bd6436', gold = '#efa844', sun = '#ffe593', rose = '#bc364c';
const lamps = [];
const banners = [];
const sides = [-1, 1];
let facades;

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
  // Two banded cedar leaves remain shut even as another visitor enters.
  for (let a=-18;a<18;a+=4) {
    const h = 51 + Math.round(Math.sqrt(19*19 - (a+1)**2));
    box(c,x+a,-h,4,h,ink);
    box(c,x+a,-h,3,h,a<0 ? '#994839' : '#80373a');
    box(c,x+a,-h,1,h,'#e88647');
  }
  box(c,x-1,-70,2,70,ink);
  for (const d of sides) {
    for (let j=0;j<3;j++) {
      const y=-10-j*19;
      const edge=x+(d<0?-18:1);
      box(c,edge,y,17,5,lapis);
      box(c,edge,y,17,1,gold);
      for(let i=4;i<=16;i+=6) box(c,x+d*i,y+1,2,2,sun);
    }
    medallion(c,x+d*6,-21,4,gold);
    medallion(c,x+d*6,-21,2,ink);
  }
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

function ramparts(canvas) {
  const art = canvas.ownerDocument.createElement('canvas');
  art.width = 2048;
  art.height = 256;
  const c = art.getContext('2d');
  c.translate(1024,256);
  const radius = CITY_GATES[1].x - palace;
  masonry(c,0,0,radius,88,'#cb8b6d');
  cornice(c,0,-87,radius,true);
  for(let x=-radius+12;x<radius;x+=24) {
    box(c,x-8,-100,16,11,sand);
    box(c,x-9,-101,18,3,ivory);
    box(c,x+3,-98,5,9,dusk);
  }
  for(let x=-radius+96;x<radius-60;x+=100) {
    pier(c,x,0,92,10);
    vines(c,x+18,-82,20+noise(x,62)*26);
    vines(c,x+24,-82,14+noise(x,37)*12);
    arch(c,x+50,-25,5,40,dusk);
    arch(c,x+51,-25,3,37,ink);
    banners.push({x,y:-73,h:43,color:lapis});
  }
  for (const gate of CITY_GATES) gateHouse(c,gate.x-palace);
  return art;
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

export function fountain(c,x,t) {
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

export function drawDesertCity(c,cam,t) {
  if (!visible(cam)) return;
  facades ??= ramparts(c.canvas);
  c.save();
  c.translate(palace,ground);
  c.imageSmoothingEnabled=false;
  c.drawImage(facades,-1024,-256);
  for (const b of banners) if (palace+b.x>cam.x-20 && palace+b.x<cam.x+cam.width+20) silk(c,b,t);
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
const terraces = CITY_ROADS.map(([left,right,floor],i) => ({
  x:(left+right+1)*TILE/2, y:floor*TILE, phase:(i*13+5)%30,
}));
const silks = [
  [rose,'#ff8463','#ff462159'],
  [ochre,'#ffc347','#ffa32d61'],
  [lapis,'#53dec4','#37dfbf54'],
];

export function drawSkyLanterns(c,cam,worldTime,darkness) {
  if (!darkness || !Number.isFinite(worldTime)) return;
  c.save();
  for (const {x:roof,y:base,phase} of terraces) {
    if (roof<cam.x-84 || roof>cam.x+cam.width+84) continue;
    const clock=worldTime+phase;
    const wave=Math.floor(clock/30);
    for (let i=0;i<3;i++) {
      const age=clock-wave*30-i*1.55;
      if (age<=0 || age>=13) continue;
      const wind=age*(phase%2 ? -2.1 : 2.1)+7*Math.sin(age*.7+phase+i);
      const x=Math.round(roof+(i-1)*16+wind);
      const y=Math.round(base-122-age*(11+i*.9)-2*Math.sin(age*1.8+i));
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
