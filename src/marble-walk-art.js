import { CITY_WALKS } from './world/city-walks.js';
import { box, medallion, vines } from './desert-city-art.js';

const ink='#25233d', lapis='#12455c', jade='#119b92', mint='#94f8d4';
const cedar='#743749', copper='#be6041', gold='#f6af42', ivory='#fff4cb';
const sides=[-1,1];

// The back posts sit in the overlap shared by two landings. Leave the
// space underneath the lowest plank clear for the street-level route.
function bracket(c,x,y,h) {
  box(c,x-3,y,7,h,cedar);
  box(c,x-2,y,4,h,copper);
  box(c,x-1,y,1,h,gold);
  for(const d of sides) {
    for(let i=0;i<10;i++) {
      box(c,x+d*(12-i)-1,y+5+i,3,4,cedar);
      box(c,x+d*(12-i),y+5+i,1,3,gold);
    }
  }
  box(c,x-5,y+h-4,11,4,lapis);
  box(c,x-4,y+h-4,9,1,gold);
  medallion(c,x,y+13,4,cedar);
  medallion(c,x,y+13,2,gold);
}

function finial(c,x,y) {
  box(c,x-2,y-8,5,8,cedar);
  box(c,x-1,y-8,2,8,gold);
  medallion(c,x,y-8,5,cedar);
  medallion(c,x,y-8,4,gold);
  medallion(c,x,y-8,3,jade);
  medallion(c,x,y-9,2,mint);
  box(c,x-1,y-10,2,2,ivory);
}

function plank(c,{left,right,y,kind}) {
  const w=right-left;
  box(c,left+3,y+3,w-3,6,'#1f12396e');
  box(c,left,y-1,w,8,ink);
  box(c,left,y,w,2,ivory);
  box(c,left,y+2,w,1,gold);
  box(c,left+1,y+3,w-2,3,cedar);
  for(let x=left+6;x<right-6;x+=8) {
    box(c,x-1,y+3,6,3,copper);
    box(c,x,y+3,2,2,gold);
  }
  // Repeating brass caps distinguish every usable ledge from a cornice.
  for(const x of [left,right-6]) {
    box(c,x,y,6,6,copper);
    box(c,x,y,5,5,gold);
    box(c,x+1,y,3,2,ivory);
  }
  finial(c,left+3,y);
  finial(c,right-4,y);
  if(kind==='step') return;
  for(let x=left+10;x<right-10;x+=32) {
    box(c,x,y-10,2,10,cedar);
    box(c,x-1,y-10,4,2,gold);
  }
  box(c,left+10,y-8,w-20,2,cedar);
  box(c,left+10,y-9,w-20,1,gold);
}

function planter(c,x) {
  box(c,x-12,-8,24,8,cedar);
  box(c,x-10,-8,20,6,copper);
  box(c,x-13,-10,26,3,gold);
  for(let i=-3;i<=3;i++) {
    const a=x+i*3, y=-14-Math.round(3*Math.cos(i*3+x));
    box(c,a-3,y,7,-9-y,'#157053');
    box(c,a-2,y-1,4,3,'#71b653');
    if(i%2) {
      box(c,a-2,y-4,5,4,'#d12954');
      box(c,a-1,y-5,3,3,'#ff8b87');
      box(c,a,y-3,1,2,ivory);
    }
  }
}

// Give each balcony a use at the scale of the characters. The shop's own
// awning, cloth and chimney rise above these low tables and railings.
function terrace(c,{road,left,right,y}) {
  c.save();
  c.translate(0,y);
  if(road===0) {
    planter(c,left+18);
    vines(c,left+9,7,18);
    vines(c,left+15,7,28);
  } else if(road===2) {
    for(const x of [left+22,left+49,right-23]) {
      planter(c,x);
      vines(c,x-6,7,22);
      vines(c,x+5,7,34);
    }
  } else if(road===6) {
    // Spools of dyed thread, with their wooden end caps.
    for(let i=0;i<4;i++) {
      const x=right-19-i*8,h=i%2?10:14;
      box(c,x-2,-h,5,h,['#d92d55','#26c3ba','#993d78',gold][i]);
      for(const b of [-h,-2]) box(c,x-3,b,7,2,gold);
      box(c,x-1,3-h,1,h-6,'#fff6af94');
    }
  } else if(road===7) {
    const a=right-87;
    for(const d of sides) {
      box(c,a+26*d-7,-6,15,6,cedar);
      box(c,a+26*d-6,-7,13,4,'#d43d50');
      box(c,a+26*d-5,-6,11,1,gold);
      box(c,a+d*12-1,-10,3,10,cedar);
      box(c,a+d*9-2,-19,5,7,jade);
      box(c,a+d*9-2,-19,5,2,mint);
    }
    box(c,a-16,-13,33,4,cedar);
    box(c,a-16,-13,33,1,ivory);
    medallion(c,a,-17,4,copper);
    medallion(c,a,-18,3,gold);
    box(c,a-7,-20,6,2,gold);
    box(c,a-2,-22,5,2,ivory);
    planter(c,right-20);
  } else {
    // A high brass perch above the spice dealer.
    const x=right-21;
    box(c,x-2,-29,5,29,cedar);
    box(c,x-1,-28,2,28,gold);
    box(c,x-12,-30,25,3,copper);
    box(c,x-12,-30,25,1,ivory);
    planter(c,left+17);
  }
  c.restore();
}

const balconies=CITY_WALKS.filter(w=>w.kind==='roof').map(roof=>{
  const levels=CITY_WALKS.filter(w=>w.road===roof.road);
  return {
    roof, levels,
    left:Math.min(...levels.map(w=>w.left))-2,
    right:Math.max(...levels.map(w=>w.right))+2,
    top:roof.y-40, bottom:roof.y+roof.rise,
  };
});

function paint(c,{roof,levels,left,right,top,bottom}) {
  const image=c.canvas.ownerDocument.createElement('canvas');
  image.width=right-left;
  image.height=bottom-top;
  const g=image.getContext('2d');
  g.translate(-left,-top);
  for(let i=1;i<levels.length;i++) {
    const a=levels[i-1], b=levels[i];
    const x=(Math.max(a.left,b.left)+Math.min(a.right,b.right))/2;
    bracket(g,x,b.y,a.y-b.y);
  }
  for(const walk of levels) plank(g,walk);
  terrace(g,roof);
  return image;
}

export function drawMarbleWalks(c,camera,t,darkness=0) {
  c.save();
  c.imageSmoothingEnabled=false;
  for(const balcony of balconies) {
    const {left,right,top,bottom,roof}=balcony;
    if(left>=camera.x+camera.width || right<=camera.x ||
        top>=camera.y+camera.height || bottom<=camera.y) continue;
    balcony.image ??= paint(c,balcony);
    c.drawImage(balcony.image,left,top);
    if(roof.road===7) {
      // Tea on the inn's eastern terrace.
      for(let i=0;i<5;i++) {
        const f=(i*.2+t*.57)%1;
        box(c,roof.right-88+Math.sin(7*f)*2,roof.y-24-10*f,2,2,'#fff5da86');
      }
    }
    if(roof.road===8 && darkness<.8) {
      c.save();
      c.globalAlpha*=Math.min(1,(.8-darkness)*4);
      const x=roof.right-21, y=roof.y-30;
      const d=Math.sin(t*.6)<0?-1:1;
      box(c,x-4,y-6,9,5,lapis);
      box(c,x-5,y-7,10,4,mint);
      box(c,x+3*d-2,y-10,5,5,ivory);
      box(c,x+4*d,y-9,1,1,ink);
      box(c,x+6*d-1,y-8,3,2,gold);
      box(c,x-6*d-2,y-6+Math.sin(3*t),5,3,jade);
      c.restore();
    }
  }
  c.restore();
}
