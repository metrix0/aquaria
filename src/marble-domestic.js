import { box } from './desert-city-art.js';
import { noise } from './world/generation.js';

// Dust-softened versions of the street's limewash, cedar and woven silk.
const lime = '#fff2cb', peach = '#efba88', clay = '#c87e62', wood = '#995e59';
const shade = '#765462', jade = '#4d8981', leaf = '#759964', tip = '#b1ba68';
const fabrics = ['#c95a61', '#488e97', '#ca8755', '#916381'];
const dye = (seed,i) => fabrics[Math.floor(noise(seed,i)*fabrics.length)];

function herbs(c,x,y,w,seed) {
  box(c,x,y-4,w,4,clay);
  box(c,x+1,y-3,w-2,1,peach);
  for(let i=0;i<=w-5;i+=3) {
    const top=y-7-Math.floor(noise(i,seed)*5);
    box(c,x+i,y-7,5,4,jade);
    box(c,x+i+1,top,4,y-4-top,leaf);
    box(c,x+i+2,top,3,1,tip);
    if(noise(seed,i,3)>.54) {
      box(c,x+i,top-1,3,3,'#d26069');
      box(c,x+i+1,top-1,2,1,'#ffb385');
    }
  }
}

// The floor is the shared baseline. Casting the shadow first leaves the
// edge of the balcony and the individual brackets distinct on pale walls.
export function homeBalcony(c,x,y,w,style,seed) {
  const r=Math.floor(w/2), stone=style%2;
  box(c,x-r,y,2*r-3,5,'#793e502f');
  for(const a of [x-r+4,x+r-7]) {
    box(c,a,y,3,7,wood);
    box(c,a-1,y+2,5,2,clay);
    box(c,a+2,y+3,1,3,peach);
    if(style===2) {
      box(c,a-2,y-18,7,17,wood);
      for(let j=-17;j<-5;j+=3) {
        box(c,a-1,y+j,5,2,shade);
        box(c,a,y+j+1,5,1,peach);
      }
    }
  }
  for(let a=x-r+2;a<=x+r-4;a+=4) {
    box(c,a,y-6,2,6,stone ? peach : wood);
    box(c,a+1,y-5,1,4,stone ? lime : clay);
    box(c,a-1,y-4,4,1,stone ? clay : peach);
  }
  box(c,x-r,y-7,2*r,2,stone ? peach : wood);
  box(c,x-r,y-7,2*r,1,stone ? lime : peach);
  box(c,x-r,y,2*r,3,stone ? clay : wood);
  box(c,x-r,y,2*r,1,lime);
  if(style===0) herbs(c,x-r+2,y-3,2*r-4,seed);
  if(style===3) herbs(c,x-r+1,y-3,r-1,seed);
  if(stone) {
    const a=x+(style===3 ? Math.floor(r/2) : 0);
    box(c,a-5,y-8,11,12,dye(seed,5));
    box(c,a-5,y-8,11,1,peach);
    for(const d of [-1,1]) {
      box(c,a+4*d,y-7,1,10,peach);
      box(c,a+2*d,y-3,1,2,lime);
    }
    box(c,a-1,y-4,3,4,lime);
    box(c,a,y-3,1,2,clay);
    for(let i=-4;i<5;i+=2) box(c,a+i,y+4,1,2,peach);
  }
}

export function homeRoof(c,x,y,w,style,seed) {
  const r=Math.floor(w/2)-3;
  if(style===1) {
    herbs(c,x-r,y,r-5,seed);
    herbs(c,x+4,y,r-5,seed+1);
    const a=x+(noise(seed)>.5 ? 1 : -1)*Math.floor(r*.55);
    box(c,a-1,y-19,2,15,wood);
    for(let i=-2;i<=2;i++) {
      const top=y-23+Math.abs(i)*3;
      box(c,a+3*i-2,top,5,8,jade);
      box(c,a+3*i-2,top,5,5,leaf);
      box(c,a+3*i,top,3,2,tip);
      if(i%2) box(c,a+3*i,top+4,2,2,'#f6ac58');
    }
    return;
  }
  if(style===3) {
    // Limewashed pigeon loft with two rows of nesting holes and perches.
    const a=x+Math.round((noise(seed)-.5)*(r-12));
    box(c,a-10,y-20,20,20,peach);
    box(c,a-10,y-20,5,20,clay);
    box(c,a+8,y-20,2,20,lime);
    for(const h of [6,13]) {
      for(let i=-5;i<=5;i+=5) {
        box(c,a+i-1,y-h-2,3,4,shade);
        box(c,a+i,y-h-3,1,1,shade);
      }
      box(c,a-9,y-h+2,18,2,wood);
      box(c,a-9,y-h+2,18,1,lime);
    }
    box(c,a-12,y-22,24,3,clay);
    box(c,a-12,y-22,24,1,lime);
    for(const d of [-1,1]) {
      box(c,a+d*5-2,y-25,5,3,lime);
      box(c,a+d*7-1,y-27,2,3,lime);
      box(c,a+d*5-1,y-24,3,2,peach);
    }
    return;
  }
  for(const a of [x-r,x+r]) {
    box(c,a-1,y-24,2,24,wood);
    box(c,a,y-24,1,24,peach);
    box(c,a-2,y-25,4,2,clay);
    box(c,a-1,y-25,3,1,lime);
  }
  const sag=i=>Math.round(4*(1-(i/r)**2));
  const cloth=dye(seed,3);
  for(let i=-r;i<=r;i++) {
    const top=y-22+sag(i);
    if(style===2) {
      const fold=(i+r)%8;
      box(c,x+i,top,1,5+Math.min(fold,7-fold),fold<4 ? cloth : peach);
      box(c,x+i,top,1,1,lime);
    } else box(c,x+i,top,1,1,wood);
  }
  if(style===2) {
    herbs(c,x-r+3,y,12,seed);
    return;
  }
  for(let i=-r+3;i<=r-10;i+=10) {
    const top=y-22+sag(i+3), h=7+Math.floor(6*noise(seed,i));
    box(c,x+i,top,7,h,noise(i,seed)>.55 ? lime : dye(seed,i));
    for(const j of [0,5]) box(c,x+i+j,top-1,1,3,clay);
    box(c,x+i,top+h-2,7,1,peach);
    box(c,x+i+5,top+2,1,h-3,'#8f4a573a');
  }
}
