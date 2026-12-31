import { TILE, WEST_EXTENSION, WATER, groundAt, noise } from './world/generation.js';
import { DESERT, OASES, PYRAMIDS } from './world/western-reaches.js';
import { hasTileEdit } from './world.js';
import { drawSunSeal } from './lost-empire-art.js';

const ivory = '#fff0c0', gold = '#ffb448', clay = '#b95b3e', red = '#ca3447';
const brown = '#673840', dark = '#2f3043', jade = '#20777a', mint = '#5ad1a5';
const sides = [-1, 1];
const px = col => (WEST_EXTENSION + col + .5) * TILE;
const floor = col => groundAt(WEST_EXTENSION + col) * TILE;

function box(c,x,y,w,h,color) {
  c.fillStyle = color;
  c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

function lamp(c,x,y,t,night,size=1) {
  const r = (10 + 21 * night + 2 * Math.sin(4*t+x)) * size;
  const glow = c.createRadialGradient(x,y,0,x,y,r);
  glow.addColorStop(0,'#ffce54d9');
  glow.addColorStop(.35,'#ff963b60');
  glow.addColorStop(1,'#ff811800');
  box(c,x-r,y-r,2*r,2*r,glow);
  box(c,x-3*size,y-5*size,6*size,10*size,brown);
  box(c,x-4*size,y-4*size,8*size,8*size,gold);
  box(c,x-2*size,y-3*size,4*size,6*size,'#fffbb8');
}

function blossom(c,x,y,color) {
  box(c,x-3,y-1,7,2,color);
  box(c,x-2,y-3,2,2,color);
  box(c,x+1,y-3,2,2,color);
  box(c,x,y-4,1,3,ivory);
  box(c,x-1,y-1,3,1,gold);
}

function rushes(c,x,y,t,seed,bloom) {
  for (let i=-3;i<=3;i++) {
    const h = Math.floor(5 + noise(seed,i,51)*14);
    const sway = i*3 + Math.sin(t*1.5+seed)*2;
    const shade = i%2 ? '#42754a' : '#1c5e56';
    for(let j=0;j<h;j+=2) {
      const u=j/h, a=x+sway*u*u;
      box(c,a-2,y-j-2,u>.7?2:4,3,shade);
      if (u<.82) box(c,a-1,y-j-2,1,2,i%2?'#8aba52':'#70d17c');
    }
    if (i===0 || i===2) {
      if (bloom) blossom(c,x+sway,y-h,bloom);
      else box(c,x+sway-2,y-h-4,3,6,clay);
    }
  }
}

// A dark-tipped white ibis wades between the lilies and dips its bill.
function ibis(c,x,t) {
  const dip = Math.pow((1+Math.sin(t*1.3+x))*.5,6);
  const y = WATER-13;
  for (const d of sides) box(c,x+d*3,y,1,17,clay);
  box(c,x-10,y-5,18,6,'#b7c6c5');
  box(c,x-8,y-7,15,6,ivory);
  box(c,x-12,y-5,7,3,dark);
  box(c,x-8,y-3,8,2,'#dd995e');
  for(let i=0;i<14;i++) box(c,x+5+dip*i*.77+Math.sin(i*.4)*2,y-4-i+dip*i*1.9,3,3,ivory);
  const a=x+4+10*dip, b=y-17+25*dip;
  box(c,a-2,b,8,5,ivory);
  box(c,a+2,b+1,2,2,dark);
  for(let i=0;i<9;i++) box(c,a+5+i,b+2+i*i*.055,1,2,i>6?dark:clay);
  box(c,x-9,WATER+1,18,1,'#aff6cf');
}

function column(c,x,y,w,h) {
  box(c,x-w,y-h,2*w,h+5,'#a85845');
  box(c,x-w+1,y-h,w*1.45,h+5,'#eda76a');
  box(c,x-w+2,y-h,2,h,ivory);
  for(let u=14;u<h;u+=14) {
    box(c,x-w,y-u,2*w,1,'#84403999');
    box(c,x-w+2,y-u+1,w,1,'#ffd890');
  }
  for(const top of [y-8,y-h]) {
    box(c,x-w-4,top,2*w+8,8,brown);
    box(c,x-w-3,top,2*w+6,6,jade);
    box(c,x-w-4,top,2*w+8,2,ivory);
    box(c,x-w-1,top+4,2*w+2,1,gold);
  }
}

function pennant(c,x,y,t,color) {
  box(c,x-1,y-1,2,31,brown);
  box(c,x-2,y-4,4,5,gold);
  for(let i=0;i<31;i++) {
    const b=y+Math.sin(t*2.4-i*.23)*i*.09;
    box(c,x+i+1,b,1,14-i*.34,color);
    box(c,x+i+1,b+2,1,1,gold);
    if (i<11) box(c,x+i+1,b+10,1,1,ivory);
  }
}

function beacon(c,x,y,t,night) {
  for(let k=0;k<3;k++) {
    const a=y-k*52, w=25-k*6;
    column(c,x,a,w,56);
    box(c,x-5,a-35,10,18,brown);
    box(c,x-3,a-38,6,21,dark);
    if (k===0) drawSunSeal(c,x,a-26,1,ivory,brown);
    else lamp(c,x,a-25,t,night,.65);
  }
  const top=y-162;
  box(c,x-25,top,50,7,brown);
  box(c,x-24,top,48,3,ivory);
  for(const d of sides) {
    box(c,x+d*15,top-26,3,28,clay);
    box(c,x+d*15,top-26,1,28,ivory);
  }
  for(let i=0;i<19;i++) {
    box(c,x-i-3,top-44+i,i*2+7,1,jade);
    box(c,x-i-3,top-44+i,i+2,1,mint);
    if (i%5===0) box(c,x-i-4,top-44+i,i*2+9,1,gold);
  }
  lamp(c,x,top-13,t,night,2.3);
  pennant(c,x,top-69,t,red);
}

// A wooden noria at the eastern pool turns slowly, spilling a trail of water.
function wheel(c,x,t) {
  const y=WATER-34, r=47;
  for(let i=0;i<12;i++) {
    const a=t*.24+i*Math.PI/6, dx=Math.cos(a), dy=Math.sin(a);
    for(let k=6;k<r;k+=2) box(c,x+k*dx-1,y+k*dy-1,3,3,'#915037');
    const bx=x+r*dx, by=y+r*dy;
    box(c,bx-5,by-4,10,9,brown);
    box(c,bx-4,by-4,7,6,clay);
    box(c,bx-4,by-3,7,2,gold);
    if (dx<-.6 && dy>-.5 && dy<.65) {
      for(let k=0;k<7;k++) {
        const f=(t*1.3+k/7)%1;
        box(c,bx-2-f*4,by+3+f*f*(WATER-by),2,4,'#c2ffea');
      }
    }
  }
  for(let i=0;i<220;i++) {
    const a=i*2*Math.PI/220, dx=Math.cos(a), dy=Math.sin(a);
    box(c,x+dx*42-2,y+dy*42-2,5,5,brown);
    box(c,x+dx*42-1,y+dy*42-1,2,2,'#e0a161');
  }
  for (const d of sides) {
    for(let i=0;i<103;i+=2) box(c,x+i*.45*d-3,y+i,6,4,'#81503c');
  }
  box(c,x-8,y-8,16,16,brown);
  box(c,x-6,y-6,12,12,gold);
  box(c,x-3,y-3,6,6,jade);
}

function oasis(c,col,index,t,night,world,left,right) {
  const x=px(col);
  const color=['#ff919d','#ffcb48','#f678b6','#fff3ca'][index];
  const reeds=index===2;
  if (index===0) {
    for (const d of sides) {
      const a=x+72*d;
      column(c,a,WATER+64,10,132);
      lamp(c,a,WATER-76,t,night,1.5);
    }
    for(let i=-72;i<=72;i+=2) {
      const y=WATER-60+15*(1-i*i/5184);
      box(c,x+i,y,2,2,brown);
      if (!(i%12)) box(c,x+i,y+2,6,8+i%5,i%24?red:jade);
    }
    box(c,x-1,WATER-46,2,16,brown);
    for(let i=-16;i<=16;i++) {
      const r=Math.round(Math.sqrt(256-i*i));
      box(c,x-r,WATER-26+i,2*r+1,1,gold);
      if (r>4) box(c,x-r+2,WATER-26+i,2*r-3,1,jade);
    }
    drawSunSeal(c,x,WATER-26,1,ivory,brown);
  } else if (index===1) {
    for(let i=-2;i<=2;i++) {
      const a=x+72*i;
      column(c,a,WATER+64,8,154);
      if(i===2) break;
      for(let j=0;j<72;j+=2) {
        const h=39-Math.round(Math.sqrt(36*36-(j-36)**2));
        box(c,a+j,WATER-90,2,h+10,'#ac6247');
        box(c,a+j,WATER-90,2,h+6,'#e79c5f');
        box(c,a+j,WATER-88+h,2,2,ivory);
      }
    }
    box(c,x-158,WATER-95,315,8,jade);
    box(c,x-158,WATER-96,315,3,'#90efe1');
    for(let i=0;i<8;i++) {
      const dy=(i*13+t*80)%101;
      box(c,x+157+Math.sqrt(dy)*2,WATER-95+dy,3,12,'#abf9df');
      box(c,x+175+Math.sin(i*8+t)*9,WATER-dy%5,4,2,ivory);
    }
  } else if (index===3) wheel(c,x+43,t);

  for(let a=Math.max(col-24,left);a<=Math.min(col+24,right);a++) {
    const y=floor(a);
    if (hasTileEdit(world,a+WEST_EXTENSION,y/TILE)) continue;
    if (y<=WATER+16 && noise(a,9)<.83) {
      rushes(c,px(a),y,t,a,noise(a,2)<.33?color:null);
      if (noise(a,5)<.5) {
        for(const d of sides) {
          const length=15+noise(a,d,52)*21;
          for(let i=0;i<length;i+=2) {
            const bend=i*(.3+i*.003)*d+Math.sin(t+a)*i*.05;
            const w=2+4*Math.sin(i/length*Math.PI);
            box(c,px(a)+bend-w*.5,y-i-2,w,3,d===1?'#3d9066':'#217571');
            box(c,px(a)+bend,y-i-2,1,3,'#7ed889');
          }
          blossom(c,px(a)+length*(.3+length*.003)*d+Math.sin(t+a)*length*.05,y-length,color);
        }
      }
    }
    if (y<WATER+32 || (index===3 && a>=col && a<=col+6) || (index===0 && Math.abs(Math.abs(col-a)-4)<2) || noise(a,3)>(reeds ? .45 : .25)) continue;
    const b=WATER+Math.sin(a+t*1.4);
    box(c,px(a)-8,b-2,17,4,'#1f6960');
    box(c,px(a)-6,b-2,10,2,'#97ce65');
    blossom(c,px(a),b-3,color);
  }
  if(reeds || index===1) ibis(c,x-102,t);
  if(reeds) ibis(c,x+65,t+2);
  if(night>.05) {
    c.save();
    c.globalAlpha=night;
    for(let i=0;i<21;i++) {
      const a=x+noise(col,i)*440-220;
      box(c,a+Math.sin(t+i)*8,WATER-13-noise(i,5)*42+Math.sin(t*.8+i)*7,2,2,'#fff09c');
    }
    c.restore();
  }
}

const ruins=[-5064,-4974,-4819,-4542,-4387,-4019];
const protectedSite = col => Math.abs(col-DESERT.city)<=66 || Math.abs(col-DESERT.wreck)<=41 ||
  PYRAMIDS.some(p=>Math.abs(col-p)<=56);

export function drawDesertWilds(c,cam,t,night,world) {
  if (cam.y>WATER+66 || cam.y+cam.height<-100 ||
      cam.x>px(DESERT.east)+32 || cam.x+cam.width<px(DESERT.west)-32) return;
  const left=Math.floor(cam.x/TILE)-WEST_EXTENSION-2;
  const right=Math.ceil((cam.x+cam.width)/TILE)-WEST_EXTENSION+2;
  c.save();
  const light=DESERT.east-11;
  if (left<=light+4 && right>=light-4) beacon(c,px(light),floor(light),t,night);
  for (const [i,col] of ruins.entries()) {
    if (col<left-6 || col>right+6) continue;
    const y=floor(col), x=px(col), h=47+i%3*17;
    column(c,x,y,10,h);
    column(c,x-48,floor(col-3),8,30+i%2*57);
    if(i%2) pennant(c,x,y-h-28,t,i===5?red:jade);
    else lamp(c,x,y-h-6,t,night);
    if(i%3) drawSunSeal(c,x,y-h+19);
  }
  for(let col=Math.max(left,DESERT.west);col<=Math.min(right,DESERT.east);col++) {
    if(protectedSite(col) || OASES.some(o=>Math.abs(o-col)<25)) continue;
    const seed=noise(col,67), y=floor(col), x=px(col);
    if(seed>.31 || hasTileEdit(world,col+WEST_EXTENSION,y/TILE)) continue;
    if(seed<.19) {
      box(c,x-6,y-4,12,4,'#ad6846');
      box(c,x-4,y-6,8,3,'#da8150');
      box(c,x-4,y-6,5,1,'#ffc078');
      continue;
    }
    const h=12+Math.floor(22*noise(col,41));
    box(c,x-4,y-h,8,h,'#1f604d');
    box(c,x-3,y-h,4,h,'#60a75a');
    box(c,x-2,y-h,1,h,'#9ec65f');
    for (const d of sides) {
      const a=y-Math.floor(h*(d===1 ? .4 : .65));
      box(c,x+Math.min(0,9*d),a,10,4,'#31825b');
      box(c,x+9*d-2,a-6,5,10,'#388a5a');
      box(c,x+9*d-2,a-6,2,8,'#91be55');
    }
    if (seed<.27) blossom(c,x,y-h,'#ff6e65');
  }
  OASES.forEach((col,i)=>{
    if (col>=left-24 && col<=right+24) oasis(c,col,i,t,night,world,left,right);
  });
  c.restore();
}
