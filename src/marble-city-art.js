import { noise, TILE } from './world/generation.js';
import { CITY_ROADS, CITY_STAIRS, CITY_EXITS, CITY_SHOPS, cityStreetY } from './world/marble-city.js';
import { arch, box, cornice, dome as roof, masonry as blocks, medallion, pier as column, silk, vines } from './desert-city-art.js';
import { drawSunSeal } from './lost-empire-art.js';

const ivory = '#fffef3', marble = '#fff3df', apricot = '#f4bd8c', clay = '#c88262', dusk = '#905258';
const sun = '#ffdf8c', gold = '#eda345', copper = '#bf5540', ruby = '#bc3347';
const pool = '#28baad', jade = '#128788', lapis = '#18536a', ink = '#212740', night = '#111f37';
const sides = [-1, 1];
const accents = [jade, '#bb412e', '#176451', '#2c4f89', '#176487', jade, '#8b3971', '#9c3d38', '#ac4d31'];

// Reuse one texture per street instead of loading a single city-sized image.
// A street owns *all* the ornaments that move with it, including the lights.
function canvasFor(c, w, h) {
  const surface = c.canvas.ownerDocument.createElement('canvas');
  surface.width = w;
  surface.height = h;
  return surface;
}

// The sun is above the right-hand roofs. Keep the plaster in the alleys
// warm, with a softer blue return on the shaded edge of the cut stone.
function masonry(c,x,y,r,h,paint) {
  if (paint !== marble && paint !== ivory) return blocks(c,x,y,r,h,paint);
  const face = c.createLinearGradient(x-r,y,x+r,y-h);
  face.addColorStop(0,'#d7b4aa');
  face.addColorStop(.36,'#f6dcc4');
  face.addColorStop(.6,paint);
  face.addColorStop(.84,'#fffff7');
  face.addColorStop(1,'#ffedc8');
  blocks(c,x,y,r,h,face);
  const edge = Math.min(7,r-1);
  box(c,x-r,y-h,edge,h,'#63477749');
  box(c,x-r+1,y-h,1,h,'#f1daad');
  box(c,x+r-edge,y-h,edge,h,ivory);
  box(c,x+r-2,y-h,2,h,'#ffffff');
  // Hairline mineral veins, interrupted at each block joint.
  for(let j=9;j<h-2;j+=19) {
    const a=x-r+noise(x,j)*Math.max(0,2*r-18);
    for(let k=0;k<5;k++) box(c,a+3*k,y-j-k-(k>2?2:0),4,1,'#945c7026');
  }
}

function pier(c,x,y,h,r) {
  column(c,x,y,h,r);
  const top=y-h+8;
  box(c,x-r,top,2,h-16,'#b0888a');
  box(c,x-r+2,top,2*r-2,h-16,marble);
  box(c,x+r-3,top,3,h-16,'#ffffff');
  box(c,x-r,top,2*r,3,'#8c536b4f');
  box(c,x-r,top+h-19,2*r,3,'#e4a77545');
  for(let j=11;j<h-22;j+=18) {
    const a=top+j+Math.floor(noise(x,j)*4);
    box(c,x-r+2,a,3,1,'#d4a39f76');
    box(c,x-r+4,a-1,r,1,'#d4a39f66');
  }
}

// The same metalwork is lit from the opposite side at the desert gate.
function dome(c,x,y,r,bronze) {
  c.save();
  c.translate(x,y);
  c.scale(-1,1);
  roof(c,0,0,r,bronze);
  c.restore();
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
    if (lit) {
      const pane=Math.max(1,r-4);
      const top=y-h+8+pane;
      const open=noise(a,y)>.32;
      arch(c,a,y,pane,h-7,open ? '#91483e' : '#453049');
      for(let u=2-pane;u<pane;u+=4) box(c,a+u,top,1,y-top-3,'#542d39');
      box(c,a-pane,top+5,pane*2,1,clay);
      if(open && y-top>7) street.windows.push([a,y,pane,y-top]);
    } else if (r>9) {
      // Return walls and receding paving beyond the front arcade. Through
      // occasional open doors the sun catches the walls on the next lane.
      const alley=noise(a,10)<.3;
      arch(c,a+1,y,r-5,h-8,alley ? '#724858' : '#32324a');
      arch(c,a+2,y-3,r-7,h-14,alley ? '#e69c69' : '#70424a');
      arch(c,a+2,y-3,r-8,h-16,alley ? '#f7be83' : '#37283f');
      if (alley) {
        const w=r-8;
        for(const d of sides) {
          const u=a+2+(d<0 ? -w : 2);
          box(c,u,y-20+d*4,w-2,16-d*4,'#aa5953');
          box(c,u,y-20+d*4,w-2,1,sun);
          box(c,u+1,y-17+d*4,2,4,'#713744');
        }
      } else if(r>12) lantern(c,street,a-2,y-h+23,16);
      for(let j=0;j<3;j++) box(c,a-r+10-2*j,y-10+j*2,2*r-17+j*4,1,'#95555a');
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
  court.silks=court.silks.filter(b=>b.y < -h || Math.abs(b.x-x)>r);
  court.sunlit=court.sunlit.filter(([a,y])=>y < -h || Math.abs(a-x)>r);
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
  lantern(c,street,x,top-16,14);
  street.sunlit.push([x+r,top-39]);
}

function sail(c,street,x,y,h,color) {
  box(c,x-12,y-3,24,4,gold);
  for (const d of sides) medallion(c,x+d*13,y-1,2,sun);
  street.silks.push({ x,y,h,color });
}

// Bellied jars, drying cloth, carved timber screens and small roof gardens
// give the homes between the monuments a scale set by the people outside.
function jar(c,x,y,paint) {
  medallion(c,x,y-6,6,'#713743');
  medallion(c,x-1,y-7,5,paint);
  box(c,x-3,y-11,2,5,sun);
  box(c,x-4,y-14,9,3,paint);
  box(c,x-5,y-14,10,1,ivory);
  box(c,x-5,y-5,11,1,sun);
}

function citrus(c,street,x,h) {
  street.lamps=street.lamps.filter(([a,y])=>Math.abs(a-x)>20 || Math.abs(y+h)>17);
  box(c,x-3,-h,6,h,dusk);
  box(c,x-2,-h,2,h,clay);
  for(const d of sides) {
    for(let i=0;i<13;i++) box(c,x+d*i-2,-h+16-i,4,4,copper);
  }
  for(let i=0;i<32;i++) {
    const a=x+Math.round(noise(x,i)*36-18);
    const y=-h+Math.round(noise(i,x)*21)-12+Math.abs(a-x)*.4;
    medallion(c,a,y,7,'#154e49');
    medallion(c,a-1,y-2,6,i%2?'#278158':'#397744');
    box(c,a-5,y-7,6,3,i%3?'#60ab58':'#a7c94d');
    if(i%3===0) {
      medallion(c,a,y,3,'#bf4c30');
      medallion(c,a-1,y-1,2,gold);
      box(c,a-2,y-3,2,2,sun);
    }
  }
  for(let i=0;i<4;i++) {
    box(c,x-9-i,-4-i*4,18+i*2,4,clay);
    box(c,x+5,-4-i*4,4+i,4,dusk);
  }
  box(c,x-13,-17,26,4,copper);
  box(c,x-13,-17,26,1,sun);
  box(c,x-10,-10,20,3,jade);
  box(c,x-1,-10,3,3,sun);
}

function shade(c,x,y,r,paint) {
  for(let dx=-r;dx<r;dx++) {
    const fold=(dx+r)%12;
    const drop=Math.round(6*(1-(dx/r)**2));
    const h=13+drop+Math.min(fold,11-fold,3);
    box(c,x+dx,y,1,h+3,'#3b1c3445');
    box(c,x+dx,y,1,h,Math.floor((dx+r)/12)%2 ? paint : '#f9b867');
    box(c,x+dx,y+7+drop,1,2,'#64213488');
    box(c,x+dx,y+h-2,1,2,sun);
    if(fold===2) box(c,x+dx,y,1,8+drop,'#ffedcd77');
    if(fold===5) box(c,x+dx,y+h,1,4,gold);
  }
  box(c,x-r-2,y-2,r*2+4,3,dusk);
  box(c,x-r-3,y-2,r*2+6,1,sun);
}

function screen(c,street,x,y,r) {
  street.windows=street.windows.filter(([a,b])=>b!==y || Math.abs(x-a)>r);
  box(c,x-r+3,y-32,r*2+2,37,'#59183956');
  box(c,x-r,y-32,2*r,30,'#652f38');
  for(let a=x-r+3;a<x+r-4;a+=6) {
    box(c,a,y-30,4,19,'#bc6139');
    box(c,a,y-29,1,17,gold);
    for(let j=0;j<3;j++) box(c,a+1,y-28+j*5,2,3,'#3a2637');
  }
  for(const j of [-33,-10,-4]) {
    box(c,x-r-2,y+j,r*2+4,4,'#753537');
    box(c,x-r-2,y+j,r*2+4,1,apricot);
  }
  flowerbox(c,x,y-6,r*2-5);
  for(const d of sides) lantern(c,street,x+d*(r-5),y+14,13);
}

function house(c,street,x,width,h,seed,cap=0) {
  const r=width/2, paint=[marble,ivory,marble,'#df9676'][seed%4];
  const deck=h>=94 ? h-39 : h;
  cover(street,x,r,h);
  if(h>deck) {
    const setback=seed%2 ? 6 : 14;
    masonry(c,x,-deck,r-setback,39,marble);
    arcade(c,street,x,-deck-3,width-2*setback-3,30,Math.round((width-2*setback)/21),true);
    cornice(c,x,-h,r-setback+2);
    if(seed%3===0) screen(c,street,x,-deck-3,Math.min(32,r-14));
  }
  if(cap) dome(c,x,-h-4,Math.abs(cap),cap<0);
  else if(seed%3===2) {
    for(let i=-r+10;i<r-9;i+=12) {
      box(c,x+i,-h-7,7,7,clay);
      box(c,x+i,-h-7,5,7,paint);
      box(c,x+i-1,-h-8,9,2,ivory);
    }
  } else {
    flowerbox(c,x-6,-h+1,width-35);
    jar(c,x+r-14,-h-1,copper);
  }
  masonry(c,x,0,r,deck,paint);
  const bays=Math.max(1,Math.round((width-9)/39));
  arcade(c,street,x,-1,width-9,deck-12,bays);
  for(let i=0;i<=bays;i++) pier(c,x-r+5+(width-10)*i/bays,0,deck-6,3);
  cornice(c,x,-deck,r+2,seed%3!==0);
  street.sunlit.push([x+r-3,-deck-1]);
  if(seed%3===2) shade(c,x,-deck+10,Math.min(r-4,48),street.accent);
  else {
    const a=x+(seed%2 ? 1 : -1)*(r-12);
    for(let i=0;i<4;i++) vines(c,a+noise(i,x)*12-5,-deck+3,8+noise(x,i)*23);
  }
  if(seed%2===1) {
    jar(c,x-r+13,0,copper);
    jar(c,x-r+22,0,jade);
  }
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

function cedarDoors(c,x,r,h) {
  arch(c,x,0,r+4,h+5,gold);
  arch(c,x,0,r+2,h+3,'#572d3d');
  arch(c,x,0,r+1,h+2,'#301e33');
  for(let dx=-r+1;dx<r;dx+=4) {
    const a=(Math.abs(dx)+1)/r;
    const top=Math.round(h-r+r*Math.sqrt(1-a*a));
    box(c,x+dx,-top,3,top,'#9b4939');
    box(c,x+dx,-top,1,top,'#d77a49');
  }
  box(c,x-1,-h,3,h,ink);
  for(const d of sides) {
    box(c,x+d*2,-h,1,h,gold);
    for(let j=0;j<3;j++) {
      const y=-11-j*Math.floor((h-r-8)/2);
      box(c,x+(d<0?-r:3),y,r-3,4,ink);
      box(c,x+(d<0?-r:3),y,r-3,1,gold);
      for(let i=6;i<r;i+=7) box(c,x+i*d,y+1,2,2,apricot);
    }
    medallion(c,x+d*6,-21,4,gold);
    medallion(c,x+d*6,-21,2,ink);
  }
}

function cityGate(c,street,x) {
  const facing=street.index===0 ? -1 : 1;
  cover(street,x,75,133);
  tower(c,street,x+facing*59,0,133,14,true);
  tower(c,street,x-facing*59,0,105,13,false);
  masonry(c,x,0,47,122,marble);
  masonry(c,x,-119,39,28,apricot);
  arcade(c,street,x,-123,70,21,4,true);
  cornice(c,x,-123,51,true);
  dome(c,x,-150,28,false);
  for(const [r,color] of [[42,clay],[40,ivory],[38,jade],[35,sun],[34,ink]]) {
    arch(c,x,0,r,r+68,color);
  }
  cedarDoors(c,x,25,74);
  for(const d of sides) {
    pier(c,x+d*43,0,110,5);
    lantern(c,street,x+d*31,-51,24);
    sail(c,street,x+d*59,-91,51,ruby);
    vines(c,x+d*38,-118,25);
  }
  mosaic(c,x,-94,15,jade);
}

// The ceiling has a solid beam at walking height. The emblem, counters,
// clothing and people in the open shop below belong to marble-stores.
function shopFront(c,street,x,shop) {
  const tavern=shop==='tavern', tailor=shop==='tailor';
  const paint=tavern ? '#a65032' : tailor ? '#94335c' : jade;
  cover(street,x,115,128);
  if(tavern) {
    // The kitchen sits under the western chimney, guest rooms to the east.
    masonry(c,x-76,-128,12,61,clay);
    masonry(c,x-76,-128,10,61,apricot);
    cornice(c,x-76,-190,15);
    masonry(c,x+43,-128,65,43,'#e1a271');
    arcade(c,street,x+43,-131,118,33,5,true);
    cornice(c,x+43,-172,67);
    screen(c,street,x+68,-132,27);
  } else if(tailor) {
    // The dyer's drying terrace.
    for (const d of sides) {
      pier(c,x+d*79,-128,48,4);
      box(c,x+d*79-2,-188,4,14,copper);
      medallion(c,x+d*79,-190,4,gold);
    }
    box(c,x-86,-178,172,4,dusk);
    box(c,x-86,-178,172,1,sun);
    shade(c,x,-176,84,paint);
    for(let i=-2;i<=2;i++) sail(c,street,x+i*29,-167,28+i*2,[jade,lapis,ruby,'#84335d',jade][i+2]);
  } else {
    tower(c,street,x+52,0,135,13,true);
    masonry(c,x-36,-122,57,39,marble);
    arcade(c,street,x-36,-131,107,26,5,true);
    dome(c,x-36,-162,37,false);
  }
  masonry(c,x,0,114,128,tavern ? '#ad6850' : marble);
  // A broad lintel, twin shallow arches behind the exhibits and a darker
  // back wall keep the shops readable against bright afternoon stone.
  box(c,x-102,-120,204,120,ink);
  const light=c.createLinearGradient(0,-111,0,0);
  light.addColorStop(0,tavern ? '#914733' : tailor ? '#7b4061' : '#395975');
  light.addColorStop(1,tavern ? '#411e31' : '#22203a');
  box(c,x-98,-111,196,111,light);
  for(const d of sides) {
    const a=x+d*49;
    arch(c,a,0,45,100,'#230e2645');
    arch(c,a,0,41,96,'#f094663b');
    arch(c,a,0,37,91,'#1f102f64');
    pier(c,x+d*103,0,122,6);
    lantern(c,street,x+d*85,-74,37);
    vines(c,x+d*111,-121,33);
    jar(c,x+d*112,0,copper);
  }
  cornice(c,x,-128,118);
  box(c,x-98,-121,196,4,paint);
  for(let i=-92;i<=92;i+=8) {
    box(c,x+i,-117,5,4,paint);
    box(c,x+i,-113,4,1,gold);
  }
}

function theatre(c,street,x) {
  masonry(c,x,0,106,103,marble);
  arch(c,x,0,96,100,sun);
  arch(c,x,0,92,95,'#702038');
  const backdrop=c.createLinearGradient(0,-93,0,0);
  backdrop.addColorStop(0,'#372041');
  backdrop.addColorStop(1,'#933d55');
  arch(c,x,0,86,92,backdrop);
  for(let i=0;i<32;i++) {
    const a=x-54+noise(i,23)*108, y=-62+noise(i,5)*50;
    box(c,a,y,1,2,sun);
  }
  // Gathered velvet wings with a gold cord at each waist.
  for (const d of sides) {
    for(let j=0;j<94;j++) {
      const w=Math.round(13+.012*(j-33)**2);
      for(let i=0;i<w;i+=2) {
        const paint=['#761939',ruby,'#e75549','#af233b'][i/2%4];
        box(c,x+d*(91-i),-j-1,2,1,i>=w-2?gold:paint);
      }
    }
    box(c,x+(d<0?-92:75),-37,20,4,sun);
    pier(c,x+d*100,0,97,7);
    lantern(c,street,x+d*47,-46,38);
  }
  for(let i=-2;i<=2;i++) {
    medallion(c,x+i*36,-97,21,gold);
    medallion(c,x+i*36,-98,20,ruby);
    medallion(c,x+i*36,-97,15,'#991d3a');
  }
  cornice(c,x,-106,111,true);
  mosaic(c,x,-106,16,ruby);
  for(let i=0;i<3;i++) box(c,x-88,-8+i*3,176,3,[gold,copper,dusk][i]);
}

function observatory(c,street,x) {
  masonry(c,x,0,100,98,marble);
  for(let i=-2;i<=2;i++) {
    const a=x+i*38;
    arch(c,a,0,18,84,ivory);
    arch(c,a,0,16,81,lapis);
    arch(c,a,0,14,77,ink);
    if(i!==0) {
      // Leather-bound atlases, rolled charts and two reading alcoves.
      for(let y=-14;y>=-53;y-=13) {
        box(c,a-13,y,26,3,copper);
        box(c,a-13,y,26,1,gold);
        for(let j=0;j<6;j++) {
          const h=5+Math.round(noise(a+j,y)*5);
          box(c,a-11+j*4,y-h,3,h,[clay,jade,ruby,marble,lapis][(i+2+j)%5]);
          box(c,a-11+j*4,y-h+2,3,1,sun);
        }
      }
    } else lantern(c,street,a,-41,30);
    pier(c,a+19,0,89,3);
  }
  pier(c,x-95,0,89,3);
  cornice(c,x,-100,104,true);
  // Bronze armillary, held in a fork above the reading room.
  for(const d of sides) {
    pier(c,x+d*49,-101,47,4);
    medallion(c,x+d*47,-148,6,copper);
    sail(c,street,x+d*76,-89,43,lapis);
  }
  const y=-148;
  for(let i=0;i<320;i++) {
    const a=i*Math.PI/160;
    for(const r of [46,42,30,17]) {
      box(c,x+r*Math.cos(a)-1,y+r*Math.sin(a)-1,3,3,r===42?sun:gold);
    }
    box(c,x+45*Math.sin(a)-1,y+23*Math.sin(a)+10*Math.cos(a),2,2,lapis);
  }
  for(let i=0;i<12;i++) medallion(c,x+44*Math.cos(i*Math.PI/6),y+44*Math.sin(i*Math.PI/6),3,ink);
  mosaic(c,x,y,13,lapis);
}

function pavilion(c,street,x) {
  const baths=street.index===5, height=baths ? 143 : 128;
  if(baths) {
    for(const d of sides) {
      masonry(c,x+d*81,-130,17,42,marble);
      arcade(c,street,x+d*81,-140,30,29,1);
      dome(c,x+d*81,-174,15);
    }
    dome(c,x,-height-3,50,true);
  } else {
    dome(c,x,-height-4,57,false);
    for(let j=0;j<57;j+=8) {
      const r=Math.round(Math.sqrt(57*57-j*j));
      box(c,x-r,-height-j-4,2*r,2,'#17595c9e');
    }
  }
  masonry(c,x,0,95,height,marble);
  const glass=c.createLinearGradient(0,-height,0,-12);
  glass.addColorStop(0,baths ? '#215372' : '#75dbb6');
  glass.addColorStop(.49,baths ? '#197b93' : '#1d9077');
  glass.addColorStop(1,'#143552');
  for(let i=-2;i<=2;i++) {
    const a=x+i*34;
    arch(c,a,0,17,height-9,ivory);
    arch(c,a,0,16,height-12,lapis);
    arch(c,a,0,13,height-16,glass);
    for(let j=-11;j<12;j+=7) box(c,a+j,32-height,1,height-32,'#3b4e5e5e');
    for(let j=32-height;j<0;j+=22) box(c,a-13,j,26,2,'#22486572');
    if(!baths) {
      for(let j=0;j<23;j++) box(c,a-12+j,33-height+Math.abs(i)*16-j*.45,1,11,'#dfefbb66');
      vines(c,a+7,12-height,27+noise(i,6)*27);
    }
  }
  for(let i=-85;i<=85;i+=34) pier(c,x+i,0,height-7,4);
  cornice(c,x,-height,98,true);
  for(const d of sides) {
    lantern(c,street,x+d*68,-73,39);
    if(!baths) flowerbox(c,x+d*72,-128,43);
  }
}

function palace(c,street,x) {
  for(const d of sides) {
    const a=x+d*112;
    tower(c,street,a,0,172,15,true);
    house(c,street,x+d*183,110,99,d<0?2:7,d>0?23:0);
    house(c,street,x+d*111,99,77,d<0?4:1);
    flowerbox(c,a,-78,61);
    sail(c,street,a,-151,55,ruby);
    lantern(c,street,x+d*88,-57,23);
  }
  masonry(c,x,-146,64,51,apricot);
  arcade(c,street,x,-152,122,37,7,true);
  cornice(c,x,-200,69,true);
  dome(c,x,-205,67);
  medallion(c,x,-287,7,gold);
  medallion(c,x,-288,5,sun);
  street.lamps.push([x,-288,gold]);
  street.sunlit.push([x+67,-201],[x+91,-151]);
  masonry(c,x,0,76,151,marble);
  for(const [i,color] of [clay,ivory,gold,lapis,pool,sun,jade,lapis,ink].entries()) {
    arch(c,x,0,66-i*2,137-i*2,color);
  }
  for(const d of sides) {
    pier(c,x+d*70,0,139,8);
    pier(c,x+d*87,0,139,5);
    sail(c,street,x+d*70,-131,73,ruby);
    lantern(c,street,x+d*41,-57,37);
    vines(c,x+d*84,-143,44);
  }
  cornice(c,x,-151,96,true);
  mosaic(c,x,-91,26,jade);
  cedarDoors(c,x,23,52);
  for(let i=0;i<3;i++) cornice(c,x,-8+i*3,33+i*6);
  street.windows.push([x,-91,24,0]);
}

// Measured from the start of each terrace in pixels, from the rear row
// forward. [centre, frontage, wall height, finish, signed dome radius].
// Lower homes open up the view at each landing.
const homes=[
  [[44,76,79,4],[300,124,124,3,26],[405,110,69,7],[269,80,62,2],
   [514,99,82,2],[615,76,112,7,-24],[704,102,96,0],[814,114,71,5]],
  [[132,98,117,3,-22],[54,82,68,2],[188,81,78,7],[484,128,99,4],
   [578,88,69,5,25],[455,71,76,6]],
  [[55,91,67,6],[165,103,106,4],[206,86,62,3],[477,94,113,0],[568,109,76,2],[439,67,69,1]],
  [[93,87,123,0,28],[176,118,65,7],[43,64,71,5],[473,102,123,2,-24],
   [576,86,76,5],[459,71,67,1]],
  [[50,79,78,4],[147,105,107,5],[241,68,73,7],[805,88,109,6,-21],[882,74,81,4],[964,99,66,2]],
  [[73,111,70,7],[164,92,107,5,25],[459,94,74,6],[556,122,109,3],[592,66,65,4]],
  [[81,123,71,5],[178,104,111,3,-20],[207,68,67,4],[494,70,82,7],[578,97,62,5]],
  [[62,86,76,4],[155,106,113,3],[191,76,63,5],[499,126,128,1],
   [540,97,71,5],[596,67,68,6]],
  [[42,72,66,4],[133,99,97,6],[213,51,75,2],[527,110,112,6,27],[616,78,77,7],
   [484,65,68,1],[847,78,98,2]],
];

function buildings(c,street) {
  const { left, width, index }=street;
  const center=width/2;
  for(const home of homes[index]) house(c,street,...home);
  if(index===1) {
    theatre(c,street,center);
    citrus(c,street,center+109,46);
  }
  if(index===2 || index===5) pavilion(c,street,center);
  if(index===3) observatory(c,street,center);
  if(index===4) {
    palace(c,street,center);
    for(const d of sides) citrus(c,street,center+d*158,45+d*3);
  }
  if(index===5) for(const d of sides) citrus(c,street,center+d*103,49-d*4);
  for(const shop of CITY_SHOPS) {
    if(shop.x>left && shop.x<left+width) shopFront(c,street,shop.x-left,shop.shop);
  }
  for(const gate of CITY_EXITS) {
    if(gate.x>left && gate.x<left+width) cityGate(c,street,gate.x-left);
  }
}

const roads=CITY_ROADS.map(([a,b,y],index) => ({
  index, accent:accents[index], left:a*TILE, width:(b+1-a)*TILE, y:y*TILE,
  rise:0, top:index===4 ? 300 : 224, lamps:[], silks:[], windows:[], sunlit:[],
}));
const stairs=CITY_STAIRS.map(([a,b,y,end],index)=>({
  index, accent:accents[index], left:a*TILE, width:(b+1-a)*TILE, y:Math.min(y,end)*TILE,
  rise:Math.abs(y-end)*TILE, top:104, lamps:[], silks:[], windows:[], sunlit:[],
}));
const sections=[...roads,...stairs];

function railing(c,street,floor) {
  for(let x=0;x<street.width;x+=2) {
    const y=floor(x+1);
    if((x+8)%16===0) {
      box(c,x-2,y-21,5,24,clay);
      box(c,x-1,y-21,4,24,ivory);
      box(c,x-1,y-20,4,3,'#bf898e78');
      box(c,x+2,y-17,1,15,'#ffffff');
      box(c,x-3,y-5,7,4,marble);
      box(c,x-3,y-5,7,1,ivory);
    }
    box(c,x,y-24,2,5,clay);
    box(c,x,y-24,2,3,marble);
    box(c,x,y-25,2,2,'#ffffff');
  }
  // Pairs of lanterns frame the entry and the foot of each stairway.
  for(const x of [10,132,252,street.width-10]) {
    const y=floor(x);
    pier(c,x,y,52,4);
    street.sunlit.push([x+5,y-53],[x+8,y-25]);
    lantern(c,street,x,y-59,0);
    if(x===132 || x===252) {
      flowerbox(c,x,y-27,25);
      box(c,x-5,y-21,10,2,gold);
    }
  }
}

function pave(c,street) {
  const {rise,width,left,index}=street;
  const floor=x=>Math.round(cityStreetY(left+x)-street.y);
  // The incline runs from the centre of the last flat tile to the centre
  // of the next. Carry the fine treads across both joins to match the feet.
  const start=floor(0), end=floor(width);
  const stepAt=x=>rise || (x<TILE && start) || (x>=width-TILE && end) ? 4 : TILE;
  if(rise) railing(c,street,floor);
  const depth=rise+224;
  c.save();
  c.beginPath();
  for(let x=0;x<width;) {
    const step=stepAt(x);
    c.rect(x,floor(x+step/2),step,depth);
    x+=step;
  }
  c.clip();

  // Sandstone retaining walls and shuttered cellars. The shadow follows
  // the stair slope so the terrace and the incline share a continuous base.
  box(c,0,0,width,depth,'#ba7557');
  for(let j=1;j<Math.ceil(depth/9);j++) {
    const y=j*9;
    for(let x=(j%2)*13-26;x<width;x+=26) {
      const n=noise(left+x,y);
      if(n>.55) box(c,x,y,25,8,'#f9b26d45');
      if(n<.36) box(c,x,y,25,8,'#86454755');
      if(n<.15) box(c,x+3,y+1,13,1,'#efb67080');
      box(c,x,y+8,26,1,'#612c4933');
      box(c,x-1,y,1,8,'#632f4633');
    }
  }
  const pitch=rise ? 128 : 96;
  for(let x=pitch/2;x<=width-pitch/2;x+=pitch) {
    const top=floor(x)+(rise ? 52 : 35);
    const r=rise ? 37 : 22;
    for(const [inset,color] of [[0,'#e4a26a'],[2,'#985147'],[5,'#743e42'],[7,'#39293b']]) {
      arch(c,x,depth,r-inset,depth-top-inset,color);
    }
    if(!rise) {
      for(let i=-12;i<=12;i+=6) {
        box(c,x+i,top+23,3,38,'#a55a41');
        box(c,x+i,top+23,1,38,apricot);
      }
      box(c,x-15,top+22,30,3,'#7f4844');
      box(c,x-15,top+37,30,2,clay);
    }
    for(const d of sides) {
      box(c,x+d*r-3,top+r-2,6,depth,'#844246');
      box(c,x+d*r-3,top+r-3,3,depth,'#ec9967');
      box(c,x+d*r-5,top+r-3,10,4,clay);
      box(c,x+d*r-5,top+r-4,10,1,apricot);
    }
  }
  for(let x=0;x<width;) {
    const step=stepAt(x);
    const y=floor(x+step/2);
    box(c,x,y,step,19,'#99544c');
    box(c,x,y+4,step-1,12,clay);
    box(c,x,y+6,step,4,lapis);
    box(c,x,y+11,step,1,sun);
    box(c,x,y+15,step,1,'#e3965e');
    box(c,x,y,step,5,marble);
    box(c,x,y,step,2,'#ffffff');
    box(c,x,y+3,step,2,'#f6ceab');
    if(step===TILE) {
      box(c,x+6,y+5,5,6,jade);
      box(c,x+7,y+7,3,2,sun);
      box(c,x+step-1,y+2,1,4,clay);
    }
    x+=step;
  }
  const slope=rise ? (end-start)/width : 0;
  const reach=136/(1+slope*slope);
  const shadow=c.createLinearGradient(0,start+15,-slope*reach,start+15+reach);
  shadow.addColorStop(0,'#27133011');
  shadow.addColorStop(.35,'#29192eb3');
  shadow.addColorStop(1,night);
  box(c,0,0,width,depth,shadow);
  c.restore();
  if(!rise) for(let x=94;x<width-16;x+=96) {
    if(noise(left+x,index)<.32) continue;
    vines(c,x,12,14+noise(x,left)*26);
    vines(c,x-6,13,9+noise(left,x)*13);
  }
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

// The halo texture is shared by every street. Only the exposed rims catch
// direct sun. At dusk the light falls away before the lamps come on.
let reflection;
function sunlight(c,cam,street,darkness) {
  if (!reflection) {
    reflection=canvasFor(c,54,34);
    const g=reflection.getContext('2d');
    g.scale(27,17);
    const light=g.createRadialGradient(1,1,0,1,1,1);
    light.addColorStop(0,'#fffadddd');
    light.addColorStop(.25,'#ffec9b55');
    light.addColorStop(1,'#ffbb5a00');
    g.fillStyle=light;
    g.fillRect(0,0,2,2);
  }
  c.save();
  c.globalCompositeOperation='lighter';
  c.globalAlpha=.45*(1-darkness)**2;
  for(const [u,v] of street.sunlit) {
    const x=street.left+Math.round(u), y=street.y+v;
    if(x<cam.x-27 || x>cam.x+cam.width+27 || y<cam.y-17 || y>cam.y+cam.height+17) continue;
    c.drawImage(reflection,x-27,y-17);
  }
  c.restore();
}

export function drawMarbleCity(c,cam,t,darkness=0) {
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
  // Reflections can extend beyond a section even when the wall itself
  // has just scrolled offscreen. Blend them after adjoining walls are in.
  if(darkness<1) for(const street of sections) {
    if(street.image && visible(street,cam,27)) sunlight(c,cam,street,darkness);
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
        drawSunSeal(c,x,y,3,'#7affed','#00474080');
      } else {
        c.globalAlpha=darkness*(.4+noise(x,y)*.29);
        box(c,x-r,y-h,2*r,h-4,'#ffa652');
        for(let i=-r;i<r-1;i+=4) box(c,x+i,y-h+1,2,h-6,'#ffb34d');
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
