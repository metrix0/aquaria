import { noise, TILE } from './world/generation.js';
import { CITY_ROADS, CITY_STAIRS, CITY_EXITS, CITY_LIFTS, CITY_SHOPS, cityStreetY } from './world/marble-city.js';
import { arch, box, cornice, dome, masonry, medallion, pier, silk, vines } from './desert-city-art.js';
import { drawSunSeal } from './lost-empire-art.js';

const ivory = '#fff5da', marble = '#f5dbb5', apricot = '#f4bd8c', clay = '#c88262', dusk = '#905258';
const sun = '#ffdf8c', gold = '#eda345', copper = '#bf5540', ruby = '#bc3347';
const pool = '#28baad', jade = '#128788', lapis = '#18536a', ink = '#212740', night = '#111f37';
const sides = [-1, 1];
const X = tx => (tx + .5) * TILE;
const accents = [jade, '#bb412e', '#176451', '#2c4f89', '#176487', jade, '#8b3971', '#9c3d38', '#ac4d31'];

// Reuse one texture per street instead of loading a single city-sized image.
// A street owns *all* the ornaments that move with it, including the lights.
function canvasFor(c, w, h) {
  const surface = c.canvas.ownerDocument.createElement('canvas');
  surface.width = w;
  surface.height = h;
  return surface;
}

function lantern(c, street, x, y, chain = 12, color = gold) {
  box(c,x,y-chain,1,chain,'#733c36');
  box(c,x-4,y-4,9,10,copper);
  box(c,x-3,y-5,7,12,color);
  box(c,x-1,y-4,3,10,'#fff9c4');
  for (const j of [-6,5]) box(c,x-4,y+j,9,2,'#753e39');
  box(c,x,y+7,1,4,color);
  street.lamps.push([x,y,color]);
}

// Shuttered loggias, with each window's night light registered once.
function arcade(c, street, x, y, width, h, bays, lit = false) {
  const pitch = width / bays;
  const r = Math.floor(pitch/2) - 3;
  for (let i = 0; i < bays; i++) {
    const a = Math.round(x - width/2 + pitch*(i+.5));
    arch(c,a,y,r+2,h+2,ivory);
    arch(c,a,y,r+1,h,dusk);
    arch(c,a,y,r,h-1,street.accent);
    arch(c,a,y,r-2,h-4,ink);
    if (r < 8) continue;
    if (lit && i%2 === 0) {
      arch(c,a,y,r-4,h-7,'#492d42');
      box(c,a-r+5,y-h+17,2*r-9,h-19,'#8b4635');
      for (let u = 6-r; u < r-4; u+=5) box(c,a+u,y-h+16,2,h-15,'#542d39');
      if (h>20) street.windows.push([a,y,r-5,h-17]);
    } else {
      arch(c,a+1,y,r-5,h-8,lit ? '#303151' : '#32324a');
      if (r>13) lantern(c,street,a,y-h+24,15);
    }
    box(c,a-r+1,y-4,2*r-2,4,'#693b45');
    box(c,a-r+1,y-4,2*r-2,1,clay);
  }
}

function flowerbox(c, x, y, w) {
  box(c,x-w/2,y,w,6,clay);
  box(c,x-w/2,y,w,2,sun);
  for (let i=0;i<w-4;i+=4) {
    const a=x-w/2+i+2;
    box(c,a-2,y-3,7,4,'#206257');
    box(c,a,y-5-noise(i,x)*4,5,5,'#4a9a5e');
    if (noise(x,i)>.42) {
      box(c,a-3,y-6,4,3,ruby);
      box(c,a-3,y-7,3,2,'#ffa381');
    }
  }
  for(const d of sides) vines(c,x+d*(w/2-6),y-3,9+noise(x*d,y)*21);
}

// A foreground tower can hide the windows and hanging lamps of a side street.
function cover(court,x,r,h) {
  court.lamps=court.lamps.filter(([a,y])=>y < -h || Math.abs(a-x)>r);
  court.windows=court.windows.filter(([a,y,w])=>y < -h || Math.abs(a-x)>r+w);
}

function tower(c, street, x, y, h, r, copperCap) {
  const top=y-h;
  cover(street,x,r+3,h);
  masonry(c,x,y,r,h,marble);
  box(c,x-r+4,top,2,h,ivory);
  box(c,x+r-6,top,2,h,clay);
  arch(c,x,y-12,r-6,h-27,street.accent);
  arch(c,x,y-14,r-9,h-34,lapis);
  for (const b of [top,top+Math.round(h*.51)]) {
    cornice(c,x,b,r+6,true);
    for (const d of sides) {
      box(c,x+d*r-2,b+10,5,7,clay);
      box(c,x+d*r,b+11,2,3,ivory);
    }
  }
  masonry(c,x,top,r-3,37,ivory);
  arcade(c,street,x,top-3,2*r-6,31,1);
  cornice(c,x,top-39,r+1);
  dome(c,x,top-43,r,copperCap);
  if (r<18) lantern(c,street,x,top-16,14);
}

function sail(c,street,x,y,h,color) {
  box(c,x-12,y-3,24,4,gold);
  for (const d of sides) medallion(c,x+d*13,y-1,2,sun);
  street.silks.push({ x,y,h,color });
}

function house(c, street, x, width, h, seed, cap = false) {
  const r=width/2, color=[marble,apricot,'#ffdfc7','#ebac84'][seed%4];
  cover(street,x,r,h);
  masonry(c,x,0,r,h,color);
  let base = 0;
  for (let floor=0; base<h-40; floor++) {
    const floorH=h-base<96 ? h-base : floor ? 47 : 65;
    const bays=Math.max(1,Math.round((width-12)/(floor ? 22 : 36)));
    arcade(c,street,x,-base-5,width-14,floorH-17,bays,floor>0);
    for (const d of sides) pier(c,x+d*(r-5),-base,floorH-6,3);
    base+=floorH;
    cornice(c,x,-base,r+2,floor===0);
    if (floor && (floor+seed)%2===0) flowerbox(c,x,-base+floorH-6,width-23);
  }
  if (cap) {
    dome(c,x,-h-7,Math.floor(r*.64),seed%2===1);
  } else {
    for(let i=-r+3;i<r-5;i+=12) {
      box(c,x+i,-h-7,7,7,clay);
      box(c,x+i,-h-7,5,7,color);
      box(c,x+i-1,-h-8,9,2,ivory);
    }
    if (seed%3) flowerbox(c,x,-h-1,width-24);
    if (seed%4===0) {
      masonry(c,x,-h-7,r*.66,27,marble);
      arcade(c,street,x,-h-9,width*.6,23,Math.round(width/26),true);
      cornice(c,x,-h-37,r*.68);
    }
  }
  if (seed%3===0) sail(c,street,x-r+8,-h+8,42,seed%2 ? ruby : jade);
}

function mosaic(c,x,y,r,color) {
  medallion(c,x,y,r+3,copper);
  medallion(c,x,y-1,r+2,sun);
  medallion(c,x,y,r,color);
  medallion(c,x,y,r-3,ink);
  for(let j=0;j<16;j++) {
    const a=j*Math.PI/8;
    box(c,x+(r-2)*Math.cos(a)-1,y+(r-2)*Math.sin(a)-1,3,3,j%2 ? gold : ivory);
  }
  drawSunSeal(c,x,y,Math.max(1,Math.floor((r-2)/8)),sun,clay);
}

function cityGate(c,street,x) {
  cover(street,x,49,141);
  for (const d of sides) tower(c,street,x+d*60,0,159,17,d===1);
  masonry(c,x,0,49,141,marble);
  cornice(c,x,-142,57,true);
  dome(c,x,-151,40,true);
  for (const [r,color] of [[46,clay],[43,ivory],[40,street.accent],[36,sun],[34,ink]]) {
    arch(c,x,0,r,r+72,color);
  }
  // The desert is visible past the open portico.
  const sky=c.createLinearGradient(0,-99,0,-10);
  sky.addColorStop(0,'#539ecd');
  sky.addColorStop(.7,'#ffdfa1');
  sky.addColorStop(1,'#f09448');
  arch(c,x,0,30,98,sky);
  for(let i=-29;i<30;i++) {
    const h=Math.round(16+6*Math.sin(i/14)+3*Math.cos(i/6));
    box(c,x+i,-h,1,h,'#c17552');
    box(c,x+i,-h,1,2,sun);
  }
  for (let i=0;i<5;i++) box(c,x-10-4*i,-14+3*i,20+8*i,2,apricot);
  for (const d of sides) {
    pier(c,x+d*44,0,114,6);
    lantern(c,street,x+d*28,-58,27);
    sail(c,street,x+d*59,-129,64,ruby);
  }
  mosaic(c,x,-113,16,jade);
}

function liftDock(c,street,x) {
  // Open central shaft so the approaching carriage isn't hidden by a roof.
  for (const d of sides) {
    const a=x+d*36;
    pier(c,a,0,40,5);
    medallion(c,a,-45,6,copper);
    medallion(c,a,-46,5,gold);
    medallion(c,a-1,-47,3,'#fff3ad');
    street.lamps.push([a,-46,gold]);
    for(let j=0;j<3;j++) box(c,a-3,-33+j*9,6,5,lapis);
  }
}

function shopFront(c,street,x) {
  const tavern=street.index===7, tailor=street.index===6;
  const color=tavern ? '#924232' : tailor ? '#6b386b' : jade;
  const roof=tavern ? 164 : 211;
  cover(street,x,130,roof);
  masonry(c,x,0,130,roof,tavern ? '#af7359' : apricot);
  for (const d of sides) {
    const a=x+d*117;
    tower(c,street,a,0,roof-11,15,!tailor);
    sail(c,street,a,-107,65,tailor ? '#ac255c' : ruby);
  }
  if (!tavern) {
    dome(c,x,-roof-2,63,!tailor);
    arcade(c,street,x,-164,188,38,9,true);
    flowerbox(c,x,-165,157);
  }
  cornice(c,x,-roof,120,true);
  for (const [r,h,paint] of [[112,151,ivory],[110,149,gold],[106,144,color],[102,139,ink]]) {
    arch(c,x,0,r,h,paint);
  }
  // Keep the counter, clothing racks and merchant silhouettes on a quiet ground.
  const light=c.createLinearGradient(0,-134,0,0);
  light.addColorStop(0,tavern ? '#733f35' : '#455062');
  light.addColorStop(1,tavern ? '#492431' : '#1b223a');
  arch(c,x,0,98,134,light);
  for(const d of sides) {
    pier(c,x+d*103,0,82,5);
    lantern(c,street,x+d*84,-60,23);
    if (!tavern) vines(c,x+d*87,-118,48);
  }
  mosaic(c,x,-146,13,color);
}

// The four upper precincts have individual facades rather than recolored stalls.
function pavilion(c,street,x,kind) {
  const baths=kind===5, glass=kind===2, theatre=kind===1;
  const h=theatre ? 104 : glass ? 161 : 191;
  for (const d of sides) {
    house(c,street,x+d*119,92,h-24,kind+3,d>0);
    tower(c,street,x+d*153,0,h+19,13,baths);
  }
  if (glass || baths) {
    dome(c,x,-h,78,baths);
    if (glass) {
      for(let j=0;j<74;j+=9) {
        const r=Math.round(Math.sqrt(78*78-j*j));
        box(c,x-r,-h-j,2*r,2,'#17595cb4');
      }
    }
  }
  cover(street,x,92,h);
  masonry(c,x,0,92,h,marble);
  arcade(c,street,x,-9,172,h-31,5,true);
  for (const d of sides) {
    pier(c,x+d*90,0,h,7);
    sail(c,street,x+d*80,-h+10,58,street.accent);
  }
  cornice(c,x,-h,101,true);
  if (theatre) {
    for(let u=-3;u<=3;u++) {
      const w=78-Math.abs(u)*7;
      box(c,x-w,-h-10+u,2*w,2,clay);
    }
    mosaic(c,x,-h-20,23,ruby);
  } else if (kind===3) {
    // A bronze astrolabe carried by concentric rings, rising above the library.
    const y=-h-62;
    for(let a=0;a<378;a++) {
      const t=a/60;
      for (const r of [62,58,39,26]) {
        box(c,x+r*Math.cos(t)-1,y+r*Math.sin(t)-1,3,3,r===58 ? sun : gold);
      }
      box(c,x+49*Math.sin(t)-1,y+39*Math.sin(t)+19*Math.cos(t),2,2,lapis);
    }
    for(let i=0;i<12;i++) medallion(c,x+59*Math.cos(i*Math.PI/6),y+59*Math.sin(i*Math.PI/6),4,ink);
    mosaic(c,x,y,17,lapis);
  }
  for (let i=-2;i<=2;i++) {
    const a=x+i*34;
    if (glass || baths) {
      flowerbox(c,a,-h+7,29);
      if (glass) vines(c,a,-h+10,65+noise(i)*47);
    }
    pier(c,a+17,0,h-9,3);
  }
  cornice(c,x,-9,97);
}

function palace(c,street,x) {
  for(const d of sides) {
    const a=x+d*210;
    house(c,street,a,126,141,d<0?5:6,false);
    tower(c,street,x+d*259,0,243,18,false);
    tower(c,street,x+d*171,0,318,21,true);
    house(c,street,x+d*136,100,180,d<0?2:5,true);
    sail(c,street,x+d*172,-249,78,ruby);
  }
  masonry(c,x,-190,115,96,apricot);
  arcade(c,street,x,-221,209,58,11,true);
  cornice(c,x,-293,121,true);
  dome(c,x,-302,110);
  for(let j=0;j<9;j++) {
    box(c,x-10+j,-418-j*3,21-j*2,4,j%2 ? copper : gold);
  }
  medallion(c,x,-450,10,gold);
  medallion(c,x,-451,7,sun);
  street.lamps.push([x,-451,gold]);
  cover(street,x,130,214);
  masonry(c,x,0,111,208,marble);
  for(const [i,color] of [clay,ivory,gold,lapis,pool,sun,jade,lapis,ink].entries()) {
    arch(c,x,0,100-i*4,195-i*4,color);
  }
  for (const d of sides) {
    pier(c,x+d*109,0,204,11);
    pier(c,x+d*128,0,204,6);
    sail(c,street,x+d*106,-190,98,ruby);
    lantern(c,street,x+d*52,-73,47);
    flowerbox(c,x+d*143,-78,44);
    lantern(c,street,x+d*133,-110,43);
  }
  cornice(c,x,-213,145,true);
  mosaic(c,x,-123,38,jade);
  arch(c,x,0,43,75,gold);
  arch(c,x,0,40,72,'#653843');
  arch(c,x,0,38,69,'#342739');
  for(let dx=-34;dx<=34;dx+=4) {
    const h=Math.round(25+35*Math.sqrt(1-(dx/36)**2));
    box(c,x+dx,-h,3,h,'#974f41');
    box(c,x+dx,-h,1,h,'#ca7852');
  }
  for(let j=0;j<3;j++) {
    box(c,x-34,-20-j*12,68,3,ink);
    box(c,x-34,-20-j*12,68,1,gold);
  }
  box(c,x-1,-57,2,52,gold);
  for(let i=0;i<4;i++) cornice(c,x,-15+i*4,49+i*6);
  street.windows.push([x,-123,30,0]);
}

function buildings(c,street) {
  const { left, width, index }=street;
  const local=site=>site.x-left;
  const end=index===0 || index===8;
  const center=width/2;
  const shop=CITY_SHOPS.find(s=>local(s)>0 && local(s)<width);
  // Side streets step down at the edges to keep the staircase profile legible.
  if (end) {
    for(const [tx,span,h] of (index===0 ?
      [[2,73,111],[20,115,168],[26,77,89],[40,112,146],[48,134,84]] :
      [[553,56,95],[585,99,104],[605,70,95]])) {
      house(c,street,X(tx)-left,span,h,tx,tx%2===0);
    }
  } else if (index===4) {
    for (const d of sides) house(c,street,center+d*449,109,133,5,d<0);
  } else {
    for (const d of sides) {
      const a=(shop ? local(shop) : center)+d*222;
      house(c,street,a,105,116+index*6,index+(d===1?1:0),d>0);
      const space=d<0 ? a-59 : width-a-59;
      if(space>25) house(c,street,d<0 ? space/2 : width-space/2,space-5,78,index+1,false);
    }
  }
  if(index===4) palace(c,street,center);
  else if(!end && !shop) pavilion(c,street,center,index);
  if (shop) shopFront(c,street,local(shop));
  for(const gate of CITY_EXITS) {
    if(local(gate)>0 && local(gate)<width) cityGate(c,street,local(gate));
  }
  for (const {lower,upper} of CITY_LIFTS) {
    for(const stop of [lower,upper]) if(local(stop)>0 && local(stop)<width) liftDock(c,street,local(stop));
  }
}

const roads=CITY_ROADS.map(([a,b,y],index) => ({
  index, accent:accents[index], left:a*TILE, width:(b+1-a)*TILE, y:y*TILE,
  rise:0, top:index===4 ? 464 : 332, lamps:[], silks:[], windows:[],
}));
const stairs=CITY_STAIRS.map(([a,b,y,end],index)=>({
  index, accent:accents[index], left:a*TILE, width:(b+1-a)*TILE, y:Math.min(y,end)*TILE,
  rise:Math.abs(y-end)*TILE, top:104, lamps:[], silks:[], windows:[],
}));
const sections=[...roads,...stairs];

function pave(c,street) {
  const {rise,width,left}=street;
  const floor=x=>Math.round(cityStreetY(left+x)-street.y);
  const ramp=rise>0;
  // Four 4px treads per tile, sharing the same incline as the avatar's feet.
  // Slopes start at the centre of the last street tile.
  const stepAt=x=>ramp || (x>=width-TILE && floor(width)!==0) ? 4 : TILE;
  if(ramp) {
    for (let x=8;x<width;x+=16) {
      const y=floor(x);
      box(c,x-2,y-21,5,26,clay);
      box(c,x-2,y-21,3,26,ivory);
      for (let i=-8; i<8; i+=2) {
        const yy=floor(x+i+1);
        box(c,x+i,yy-24,2,5,clay);
        box(c,x+i,yy-24,2,2,sun);
      }
      if ((x-8)%96===0) {
        pier(c,x+2,y,54,4);
        lantern(c,street,x+2,y-61,0);
      }
    }
  }
  const depth=rise+234;
  c.save();
  c.beginPath();
  for(let x=0;x<width;) {
    const step=stepAt(x);
    c.rect(x,floor(x+step/2),step,depth);
    x+=step;
  }
  c.clip();
  box(c,0,0,width,depth,'#ae6e57');
  for (let u=0;u<width;u+=128) {
    const x=u+64, y=floor(x)+(ramp ? 84 : 36);
    // Deep recessed vaults below each terrace. Darker than traversable space.
    arch(c,x,depth,57,depth-y+5,'#e5a26b');
    arch(c,x,depth,54,depth-y+1,'#7f4e4e');
    arch(c,x,depth,51,depth-y-2,'#543a48');
    arch(c,x,depth,48,depth-y-7,ink);
    arch(c,x,depth,44,depth-y-11,'#161e36');
    for (const d of sides) {
      box(c,x+d*58-3,y+48,7,depth,'#855048');
      box(c,x+d*58-4,y+48,4,depth,'#e0a26c');
      box(c,x+d*58-6,y+44,12,5,clay);
      box(c,x+d*58-6,y+44,12,2,sun);
    }
    for(let j=0;j<5;j++) {
      const a=x-35+j*15;
      const h=14+noise(left+a,49)*66;
      box(c,a,y+144-h,14,h,'#28314c');
      box(c,a,y+144-h,14,2,'#483c52');
      for(let k=0;k<5;k++) {
        if(noise(k,left+a)<.4) box(c,a+3+k%2*6,y+148-h+Math.floor(k/2)*9,2,5,'#d38453');
      }
    }
  }
  for (let x=0;x<width;) {
    const step=stepAt(x);
    const y=floor(x+step/2);
    box(c,x,y,step,27,'#99544c');
    box(c,x,y+6,step-1,14,clay);
    box(c,x,y+10,step,4,lapis);
    box(c,x,y+15,step,1,sun);
    box(c,x,y+22,step,2,'#e3965e');
    box(c,x,y,step,7,apricot);
    box(c,x,y,step,3,ivory);
    box(c,x,y+3,step,2,gold);
    if(step===TILE) {
      box(c,x+6,y+9,5,6,jade);
      box(c,x+7,y+11,3,2,sun);
      box(c,x+step-1,y+2,1,6,clay);
    }
    const fade=c.createLinearGradient(0,y+25,0,y+205);
    fade.addColorStop(0,'#19132d15');
    fade.addColorStop(.58,'#191933b8');
    fade.addColorStop(1,night);
    box(c,x,y+24,step,depth-y-24,fade);
    x+=step;
  }
  c.restore();
  if (!ramp) for(let x=30;x<width-16;x+=128) vines(c,x,15,21+noise(x,left)*25);
}

function prepare(c,street) {
  if (street.image) return;
  street.image=canvasFor(c,street.width,street.top+street.rise+224);
  const g=street.image.getContext('2d');
  g.translate(0,street.top);
  if (!street.rise) buildings(g,street);
  pave(g,street);
}

function visible({left,width},cam,margin=0) {
  return left<cam.x+cam.width+margin && left+width>cam.x-margin;
}

export function drawMarbleCity(c,cam,t) {
  c.save();
  c.imageSmoothingEnabled=false;
  for(const street of sections) {
    if (!visible(street,cam,128) || street.y-street.top>=cam.y+cam.height) continue;
    const bottom=street.y+street.rise+220;
    if(bottom<cam.y+cam.height) box(c,street.left,bottom,street.width,cam.y+cam.height-bottom+1,night);
    if(bottom<cam.y) continue;
    prepare(c,street);
    if(!visible(street,cam)) continue;
    c.drawImage(street.image,street.left,street.y-street.top);
    if(street.silks.length) {
      c.save();
      c.translate(street.left,street.y);
      for (const banner of street.silks) silk(c,banner,t);
      c.restore();
    }
  }
  c.restore();
}

export function drawMarbleLights(c,cam,t,darkness) {
  if(!darkness) return;
  c.save();
  c.globalCompositeOperation='lighter';
  for (const street of sections) {
    if (!street.image || !visible(street,cam,32)) continue;
    c.save();
    c.translate(street.left,street.y);
    const left=cam.x-street.left, top=cam.y-street.y;
    for (const [x,y,r,h] of street.windows) {
      if (x<left-r || x>left+cam.width+r || y<top || y>top+cam.height+h) continue;
      if (!h) {
        c.globalAlpha=darkness*(.64+.12*Math.sin(t*2));
        drawSunSeal(c,x,y,4,'#7affed','#00474080');
      } else {
        c.globalAlpha=darkness*(.24+noise(x,y)*.26);
        box(c,x-r,y-h,2*r,h-4,'#ffa652');
        for(let i=-r+2;i<r;i+=5) box(c,x+i,y-h+1,2,h-6,'#ffb34d');
      }
    }
    for (const [x,y,color] of street.lamps) {
      if (x<left-27 || x>left+cam.width+27 || y<top-27 || y>top+cam.height+27) continue;
      c.globalAlpha=darkness*(.85+.08*Math.sin(t*3+x));
      const glow=c.createRadialGradient(x,y,0,x,y,26);
      glow.addColorStop(0,color);
      glow.addColorStop(.25,'#ff882363');
      glow.addColorStop(1,'#f5611000');
      box(c,x-26,y-26,52,52,glow);
      box(c,x-1,y-3,3,6,sun);
    }
    c.restore();
  }
  c.restore();
}
