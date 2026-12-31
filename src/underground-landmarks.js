import { TILE, WEST_EXTENSION } from './world/generation.js';
import { HOLLOW_THRONE, PRISON_CELLS } from './world/island-cave.js';
import { openings } from './underground-vista.js';

const steel = '#445272', rim = '#8794ab', gold = '#cd9153', shadow = '#17172c';
const tx = x => (x + WEST_EXTENSION) * TILE;
const scenes = new WeakMap();

function rect(g,x,y,w,h,c) {
  g.fillStyle = c;
  g.fillRect(x,y,w,h);
}

function poly(g,c,...points) {
  g.fillStyle = c;
  g.beginPath();
  for (let i=0; i<points.length; i+=2) g.lineTo(Math.round(points[i]),Math.round(points[i+1]));
  g.closePath();
  g.fill();
}

function glow(g,x,y,r,c) {
  const light = g.createRadialGradient(x,y,0,x,y,r);
  light.addColorStop(0,c);
  light.addColorStop(1,c.slice(0,7)+'00');
  rect(g,x-r,y-r,r*2,r*2,light);
}

function chain(g,x,start,end) {
  for (let y=start; y<end; y+=12) {
    rect(g,x-4,y,8,9,shadow);
    rect(g,x-2,y+2,4,5,'#43435c');
    rect(g,x-3,y+1,1,5,rim);
    rect(g,x-2,y+6,4,8,shadow);
    rect(g,x-1,y+7,1,5,'#ac8061');
  }
}

// Each cage surrounds a real, mineable walk. Leave a torn opening around
// the doorway and let the original platform read as the solid lower sill.
function prison(g) {
  for (const [i,[column,floor,width]] of PRISON_CELLS.entries()) {
    const w = width*TILE, h = 58 + (i%3)*7;
    g.save();
    g.translate(tx(column),floor*TILE);
    const center = w/2;
    const door = i===1 ? (50.5-column)*TILE : center;
    for (const x of [12,w-12]) chain(g,x,(403-floor)*TILE,-h);
    rect(g,1,-h,w-2,h,'#0c152770');
    poly(g,'#1d1e36',0,-h,center,-h-21,w,-h);
    poly(g,steel,0,-h,center,-h-21,center,-h-17);
    poly(g,'#ac8256',center-6,-h-9,center,-h-17,center+6,-h-9,center,-h-2);
    for (let x=6; x<w; x+=10) {
      const torn = Math.abs(x-door)<16;
      const len = torn ? 11+(x+i)%14 : h;
      rect(g,x-2,-h,4,len,'#141627');
      rect(g,x-1,-h,1,len,'#647088');
      if (torn) poly(g,steel,x-2,-h+len-6,x+1,-h+len-6,x+(x<door?-7:6),-h+len+4);
    }
    for (const x of [1,w-8,door-22,door+15]) {
      rect(g,x,-h,7,h,shadow);
      rect(g,x+1,-h,3,h,steel);
      rect(g,x+1,-h,1,h,rim);
      for (const y of [-h+9,-h+17,-11]) {
        rect(g,x-1,y,9,4,'#785139');
        rect(g,x,y,7,1,gold);
      }
    }
    for (const y of [-h-3,-h+13,-4]) {
      rect(g,-2,y,w+4,5,shadow);
      rect(g,0,y,w,1,rim);
      for (let j=4; j<w; j+=12) rect(g,j,y+2,2,2,gold);
    }
    // A padlock still on a twisted hinge, and tally marks on a scrap of cloth.
    rect(g,door+14,-31,7,10,shadow);
    rect(g,door+15,-30,4,7,rim);
    rect(g,door+11,-26,11,9,'#875840');
    rect(g,door+12,-26,9,2,gold);
    rect(g,door+15,-23,2,4,shadow);
    if (i%2===0) {
      poly(g,'#713b46',8,-h+17,31,-h+17,28,-19,22,-26,13,-16);
      for (let j=0;j<4;j++) rect(g,14+3*j,-h+21,1,10,'#cc9b7c');
      poly(g,'#ddb995',12,-h+29,26,-h+22,26,-h+24,12,-h+31);
      const x=w-23;
      rect(g,x-6,-14,11,8,'#ae967d');
      rect(g,x-4,-7,8,3,'#97877d');
      rect(g,x-5,-11,3,3,shadow);
      rect(g,x,-11,3,3,shadow);
      for(let n=0;n<3;n++) rect(g,x-19+4*n,-9,2,6,'#ae967d');
    }
    for(const x of [12,w-12]) {
      poly(g,shadow,x-7,16,x+7,16,x,34);
      poly(g,'#957455',x-5,16,x-2,16,x,30);
    }
    g.restore();
  }
}

// Leaded rose. Nested rings of lancets leave dark, stepped tracery against
// the warm cave rather than painting a solid disk over the parallax.
function rose(g,x,y,r) {
  glow(g,x,y,r*1.8,'#ffa34b6b');
  g.save();
  g.translate(x,y);
  for (let n=0; n<16; n++) {
    const glass = n%2===0 ? '#e89052' : '#98639b';
    poly(g,shadow,0,-r-9,r*.22,-r*.86,0,0,-r*.22,-r*.86);
    poly(g,glass,0,-r+1,r*.15,-r*.82,0,-r*.28,-r*.15,-r*.82);
    poly(g,'#ffcc78',0,-r*.93,r*.06,-r*.8,0,-r*.69,-r*.06,-r*.8);
    poly(g,'#45324f',0,-r*.68,r*.09,-r*.56,0,-r*.3,-r*.09,-r*.56);
    poly(g,'#75aac3',0,-r*.63,r*.05,-r*.55,0,-r*.42,-r*.05,-r*.55);
    g.rotate(Math.PI/8);
  }
  poly(g,shadow,0,-r*.37,r*.3,0,0,r*.37,-r*.3,0);
  poly(g,'#ffa458',0,-r*.28,r*.19,0,0,r*.28,-r*.19,0);
  poly(g,'#ffebad',0,-r*.17,r*.09,0,0,r*.17,-r*.09,0);
  g.restore();
}

function steeple(g,x,top,w,h) {
  const eave = top+Math.round(h*.52);
  const tip=top+h;
  rect(g,x-w,top,w*2,eave-top,'#252039');
  rect(g,x-w,top,4,eave-top,'#64516a');
  rect(g,x+w-7,top,7,eave-top,'#18162c');
  for (let n=0;n<3;n++) {
    const dx=x+(n-1)*Math.floor(w*.55);
    const y=eave-40-(n===1?0:14);
    const pane=n===1?'#e49c61':'#9576a0';
    rect(g,dx-6,y-60,12,62,shadow);
    rect(g,dx-4,y-58,8,58,pane);
    poly(g,pane,dx-4,y,dx+4,y,dx,y+12);
    rect(g,dx-1,y-58,2,57,'#523b52');
    for(let j=0;j<3;j++) rect(g,dx-5,y-14-j*14,10,2,shadow);
  }
  for (const y of [eave-111,eave-104,eave-5]) {
    rect(g,x-w-4,y,2*w+8,7,shadow);
    rect(g,x-w-3,y+4,2*w+6,2,'#a67253');
  }
  poly(g,'#1b192f',x-w-4,eave,x+w+4,eave,x,tip);
  poly(g,'#61435e',x-w,eave,x,eave,x,tip);
  poly(g,'#a56956',x-w,eave,x-w+4,eave,x,tip);
  for(let j=10;j<tip-eave-14;j+=14) {
    const dx=Math.round((1-j/(tip-eave))*w);
    rect(g,x-dx,eave+j,dx*2,2,'#362942');
    rect(g,x-dx,eave+j,dx,1,'#95635d');
  }
  rect(g,x-2,tip-12,4,27,gold);
  rect(g,x-7,tip+2,14,3,gold);
  poly(g,'#ffda83',x,tip+8,x+3,tip+14,x,tip+20,x-3,tip+14);
}

function throne(g,x,y) {
  g.save();
  g.translate(x,y);
  glow(g,0,-51,88,'#ff973d75');
  for(const side of [-1,1]) {
    g.save();
    g.scale(side,1);
    for(let n=0;n<4;n++) {
      const dx=1+n*6, peak=-85+n*7;
      poly(g,shadow,dx-4,-7,dx-4,peak+11,dx,peak,dx+4,peak+11,dx+4,-7);
      rect(g,dx-2,peak+10,3,-peak-22,steel);
      rect(g,dx-1,peak+7,1,9,gold);
    }
    g.restore();
  }
  poly(g,'#7b4a54',-16,-13,-16,-56,0,-69,16,-56,16,-13);
  poly(g,'#462546',-14,-13,-14,-54,0,-65,14,-54,14,-13);
  for(const dx of [-25,16]) {
    rect(g,dx,-24,9,24,shadow);
    rect(g,dx+1,-21,5,21,steel);
    rect(g,dx,-24,9,4,gold);
    rect(g,dx+2,-23,4,2,'#ffdc95');
  }
  rect(g,-16,-13,32,13,'#262444');
  rect(g,-17,-13,34,2,gold);
  rect(g,-30,-4,60,4,'#5e5061');
  rect(g,-30,-4,60,1,rim);
  g.restore();
}

function cathedral(g) {
  const x=tx(HOLLOW_THRONE.column+.5), y=HOLLOW_THRONE.floor*TILE;
  // Broken double arcade hanging from the vault, with the lower rose
  // framed in the gap between the climbable choir and the throne.
  for (const col of [43,51,59,67,75]) {
    const cx=tx(col);
    rect(g,cx-64,523*TILE,128,145,'#1b1933bb');
    rose(g,cx,530*TILE,43);
    steeple(g,cx-64,523*TILE,31,col===59 ? 390 : 301);
  }
  for(const side of [-1,1]) {
    g.save();
    g.translate(x,y);
    g.scale(side,1);
    poly(g,'#231a38',26,-388,234,-388,234,-123,191,-230,119,-302,26,-359);
    poly(g,'#8f6056',26,-359,119,-302,191,-230,234,-123,187,-223,116,-297);
    steeple(g,190,-430,35,327);
    steeple(g,116,-400,25,245);
    // Torn votive standards on each side of the seat.
    for (const dx of [80,154]) {
      rect(g,dx-19,-131,38,4,gold);
      poly(g,'#732f49',dx-15,-127,dx+15,-127,dx+15,-59,dx+6,-66,dx,-49,dx-15,-73);
      rect(g,dx-12,-126,2,54,'#b57257');
      rect(g,dx+11,-126,1,62,'#b57257');
      poly(g,gold,dx,-115,dx+8,-95,dx,-78,dx-8,-95);
      poly(g,'#502344',dx,-108,dx+5,-95,dx,-86,dx-5,-95);
    }
    g.restore();
  }
  rose(g,x,y-184,77);
  throne(g,x,y);
}

const prisonScene = {left:28,top:403,width:76,height:32,paint:prison};
const cathedralScene = {left:32,top:521,width:58,height:64,paint:cathedral};

export function drawUndergroundLandmarks(ctx,world,camera,time,reducedMotion,economy,bounds) {
  const scene = bounds.bottom>403 && bounds.top<435 ? prisonScene :
    bounds.bottom>521 && bounds.top<585 ? cathedralScene : null;
  if (!scene || bounds.right<=WEST_EXTENSION+scene.left ||
      bounds.left>=WEST_EXTENSION+scene.left+scene.width || !ctx.canvas?.ownerDocument) return;
  const mask = openings(bounds);
  if (!mask) return;
  // The detailed engraving is static. Clip its cached bitmap against current
  // terrain each frame, so newly placed blocks always cover the architecture.
  let layer = scenes.get(scene);
  const x=tx(scene.left), y=scene.top*TILE;
  if (!layer) {
    layer=ctx.canvas.ownerDocument.createElement('canvas');
    layer.width=scene.width*TILE;
    layer.height=scene.height*TILE;
    const g=layer.getContext('2d');
    g.translate(-x,-y);
    scene.paint(g);
    scenes.set(scene,layer);
  }
  ctx.save();
  ctx.clip(mask);
  ctx.drawImage(layer,x,y);
  if (!reducedMotion && !economy && scene===cathedralScene) {
    const cx=tx(HOLLOW_THRONE.column+.5), cy=HOLLOW_THRONE.floor*TILE-184;
    ctx.globalAlpha *= .35+.15*Math.sin(time*1.3);
    glow(ctx,cx,cy,109,'#ffba653b');
    for (let i=0; i<17; i++) {
      const rise=(i*23+time*(7+i%4))%178;
      rect(ctx,cx+Math.round(69*Math.sin(i*8+rise*.017)),cy+178-Math.floor(rise),1,2,'#ffc470');
    }
  }
  ctx.restore();
}
