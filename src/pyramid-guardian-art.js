import { PYRAMID_ALTARS, isPyramidGuardian } from './gameplay/enemies/pyramid-guardians.js';
import { TILE } from './world/generation.js';

const floor = PYRAMID_ALTARS[0].y + TILE;
const ink='#171630', gold='#f8b849', light='#fff1a6', blue='#165776', jade='#57ffe1', pink='#ff80aa';
const visible = (cam,x,y,r) => x+r>cam.x && x-r<cam.x+cam.width && y+r>cam.y && y-r<cam.y+cam.height;

function block(c,x,y,w,h,col) {
  c.fillStyle=col;
  c.fillRect(Math.round(x),Math.round(y),w,h);
}

function glow(c,x,y,r,color) {
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,color);
  g.addColorStop(1,color.slice(0,7)+'00');
  block(c,x-r,y-r,2*r,2*r,g);
}

function jewel(c,x,y,r,col) {
  for (let i=0;i<r;i++) block(c,x-i-1,y-r+i,2*(i+1),2*(r-i),col);
  block(c,x-1,y-r+2,2,Math.max(1,r-1),'#ffffff');
}

// Half sprites, mirrored around the central seam. Keep the thorax solid
// against the amber stair treads, even while the thin wings are fluttering.
const carapace = [
  '...###...#','..#aag#.#g#','.#yg#gg#yg#','#g##gbbggg#',
  'gyyyyyggg#','yyygggag#','ggbbbba#','gbttb##',
  'ybtttb#','ygbttbb#','ygbbtbb#','ggbbbbg#','aagbbga#',
  'gyaaga#','ggggg#','aaa##','###',
];
const sunHelm = [
  '.......#','......#g#','.....#yg#','....#yg#',
  '..##ggg#','##yygga#','yyggga##','gagbbba#',
  'bgg##bb#','btbb##a#','bbbbba#','baagga#',
  'bggbga#','ggbbg#','gg#ba#','##.b#',
];
const mask = [
  '........#.','.......#g#','..##..#gg#','.#yg##gg#','yggyggga#',
  'aggyggg#','gbaagga#','b###bbg#','#gwwt#ga#','#gg##ga#',
  'ybgggga#','ybaaab#','ytbbb#','yggg#','gaa#','###',
];
const palette = { '#':ink, a:'#a35437', g:gold, y:light, b:blue, t:'#36c9b9', w:'#fff' };
function stamp(c,rows,y,colors) {
  for (let i=0;i<rows.length;i++) for (let j=0;j<rows[i].length;j++) {
    const color=colors[rows[i][j]];
    if (color) block(c,j*2,y+i*2,2,2,color);
  }
}

function scarab(c,t,lit) {
  const wing=Math.round(5*Math.sin(t*13));
  // Stagger five flight feathers and the shorter, jointed hind legs.
  for(let k=4;k>=0;k--) {
    const x=40-k*4, y=-20+k*8+wing;
    for (let i=0;i<x;i+=2) {
      const top=-6+(y+6)*i/x+2*Math.sin(i*.13);
      const width=i>x-7?3:7;
      block(c,i+5,top-2,3,width+4,ink);
      block(c,i+5,top,3,width,i>x-8?gold:k%2 ? '#197d96':'#259fb0');
      block(c,i+5,top,3,2,i>x-8?light:'#90e6cc');
    }
  }
  for(let i=0;i<17;i+=2) {
    const y=6-i*.5+wing*.16;
    block(c,12+i,y,4,6,ink);
    block(c,12+i,y+1,4,3,gold);
    block(c,28-i*.32,3+i,4,4,ink);
    block(c,29-i*.32,3+i,2,3,i<10?'#b76c38':gold);
  }
  stamp(c,carapace,-11,palette);
  stamp(c,sunHelm,-28,palette);
  block(c,3,-12,6,2,lit?'#ff9b68':'#efffff');
  for(let i=0;i<4;i++) {
    block(c,i*2,19-i,3,5,ink);
    block(c,i*2,19-i,2,3,gold);
  }
}

const veil = { ...palette, a:'#ae4278', g:'#ffb4b5', y:'#fff4da', b:'#5a397a', t:jade };
function wraith(c,t,lit) {
  for(let k=0;k<3;k++) {
    const dx=12+k*7;
    const dy=-31+k*10+Math.sin(t*3+k)*2;
    for(let i=0;i<=12;i++) {
      const u=i/12;
      const x=dx*u+4, y=dy*u;
      const w=2+Math.round(6*Math.sin(u*Math.PI));
      block(c,x-w-1,y-2,w*2+2,6,ink);
      block(c,x-w,y-1,w*2,5,k%2?'#8c326c':'#ca4179');
      block(c,x+w-4,y,4,4,lit?light:pink);
      if(i>6) block(c,x-w,y,2,3,'#ffc094');
    }
  }
  // Glassy tendrils trail off into separate motes.
  for(let k=0;k<3;k++) {
    for(let i=0;i<16-k*2;i++) {
      const x=2+5*k+i*k*.37+Math.sin(t*3-i*.42+k)*i*.33;
      const w=Math.max(2,10-Math.floor(i*.6));
      if(i<13) block(c,x-2,2*i-4,w+4,4,ink);
      block(c,x,2*i-4,w,2,k===1?'#295376':'#139495');
      block(c,x+w-2,2*i-4,2,2,jade);
    }
    block(c,8+9*k,30-4*k+Math.sin(t*4+k)*3,2,2,jade);
  }
  const palm=Math.round(7*Math.cos(t*3))-(lit?10:0);
  for(let i=0;i<16;i+=2) {
    const y=4+i*.4+(palm-6)*i/16;
    block(c,12+i,y-2,5,8,ink);
    block(c,12+i,y,4,4,i%6 ? '#72d4c3':gold);
  }
  for(let k=0;k<3;k++) block(c,25+2*k,palm-3-k,2,7-k,jade);
  jewel(c,28,palm-8,3,pink);
  stamp(c,mask,-20,veil);
  block(c,3,-4,6,2,jade);
  block(c,9,-3,2,4,'#ecfced');
  block(c,13,-1,2,10,gold);
  jewel(c,14,9,3,jade);
}

function figure(c,sun,t,lit) {
  for(const side of [-1,1]) {
    c.save();
    c.scale(side,1);
    if(sun) scarab(c,t,lit);
    else wraith(c,t,lit);
    c.restore();
  }
  const y=sun ? 5:13;
  jewel(c,0,y,8,ink);
  jewel(c,0,y,6,lit?light:sun?'#fe5736':jade);
  if (sun) {
    jewel(c,0,-24,8,ink);
    jewel(c,0,-24,6,gold);
  }
  jewel(c,0,sun?-24:-10,4,sun?'#ff6234':'#b7186b');
}

// The existing steps and stone flower support the sleeping idols.
export function drawPyramidAltars(c,world,cam,t) {
  for (const altar of PYRAMID_ALTARS) {
    const {x,id}=altar;
    if (!visible(cam,x,floor-65,74) || world.mobs.some(m=>m.id===id)) continue;
    const sun=id==='pyramid-sun', spent=world.harvested.has(id);
    const y=floor-(sun?64:80);
    c.save();
    c.translate(x,y);
    if (spent) {
      for (const side of [-1,1]) {
        block(c,side*6-4,7,8,6,ink);
        block(c,side*6-3,7,6,2,sun?'#b08042':'#794571');
      }
    } else {
      glow(c,0,0,48,sun?'#ffad366c':'#6affed67');
      c.scale(.5,.5);
      figure(c,sun,t*.17,false);
      for(let i=0;i<12;i++) {
        const a=t*.73+i*Math.PI/6;
        block(c,51*Math.cos(a),19*Math.sin(a)+3,3,3,sun?light:jade);
      }
    }
    c.restore();
  }
}

function danger(c,m,sun,t) {
  const charge=m.phase==='aim', color=sun?'#ffad37':jade;
  const h=sun?104:62;
  for(const x of m.marks) {
    block(c,x-15,floor-h,30,h,sun?'#ff5c173f':'#fa548450');
    for (const side of [-1,1]) {
      block(c,x+side*14-1,floor-h,2,h,color);
      block(c,x+side*12-3,floor-h,6,2,light);
    }
    if(charge) {
      const w=Math.round(15*m.progress);
      block(c,x-15,floor-4,30,4,ink);
      block(c,x-w,floor-3,2*w,3,light);
      for (let j=0;j<6;j++) {
        const u=(j/6+m.progress)%1;
        block(c,x+Math.sin(j*7+t*4)*10,floor-h*u-3,2,4,color);
      }
    } else {
      block(c,x-13,floor-h,26,h,sun?'#ff8324de':'#29efcbd9');
      for (let i=0;i<h;i+=2) {
        const w=sun?5+3*Math.sin(i*.24+t*26):2+8*Math.sin(i*Math.PI/h);
        block(c,x-w,floor-h+i,Math.round(w*2),2,sun?'#fffddb':'#ffe8fc');
      }
      if(!sun) for(const dx of [-10,0,10]) jewel(c,x+dx,floor-h+9+Math.abs(dx),5,pink);
    }
  }
  if(charge && m.attack==='flare') {
    for(const d of [-1,1]) {
      for(let i=0;i<6;i++) {
        const x=m.x+d*(12+12*i+12*m.progress);
        for(let j=0;j<=5;j++) block(c,x-2-Math.abs(j-3)*d*2,floor-14+j*2,3,3,color);
      }
    }
  }
  if(charge && m.attack==='petals') {
    for(const a of m.angles) for(let j=0;j<14;j++) {
      const r=32+9*j+Math.round(m.progress*9), y=m.y+r*Math.sin(a);
      if(y>floor-2) break;
      block(c,m.x+r*Math.cos(a)-1,y,3,3,j%3?jade:pink);
    }
  }
  for(const b of m.bolts) {
    for(let i=5;i>0;i--) {
      block(c,b.x-b.vx*i*.025-2,b.y-b.vy*i*.025-2,4,4,sun?'#ff5a32ae':'#c5549dba');
    }
    jewel(c,b.x,b.y,b.r+1,ink);
    jewel(c,b.x,b.y,b.r,sun?'#ff7826':pink);
    jewel(c,b.x,b.y,b.r-2,sun?light:jade);
  }
}

export function drawPyramidGuardian(c,m,cam,t) {
  if (m.health<=0 || !visible(cam,m.homeX,floor,340)) return;
  const sun=m.kind==='pyramid-sun', charging=m.phase==='aim' || m.phase==='strike';
  c.save();
  if (charging) danger(c,m,sun,t);
  c.translate(Math.round(m.x),Math.round(m.y));
  if(m.phase==='rise') {
    const scale=.55+.45*Math.min(1,m.progress*2);
    c.scale(scale,scale);
  }
  glow(c,0,0,58,sun?'#ff932973':'#4afff657');
  if(m.enraged || charging) {
    for(let i=0;i<16;i++) {
      const a=i*Math.PI/8+t*(sun?1:-1);
      const r=34+3*Math.sin(t*6+i);
      const x=r*Math.cos(a),y=r*Math.sin(a);
      jewel(c,x,y,m.enraged?3:2,sun?gold:jade);
    }
  }
  figure(c,sun,t,charging || m.enraged);
  if(m.hurt>0) glow(c,0,0,34,'#fff7ddcc');
  c.restore();
}

// Preserve the strike silhouettes in unlit parts of the vault.
export function drawGuardianLight(c,world,cam,t) {
  for(const altar of PYRAMID_ALTARS) {
    if (!visible(cam,altar.x,floor,360)) continue;
    const m=world.mobs.find(candidate=>candidate.id===altar.id && isPyramidGuardian(candidate));
    const sun=altar.id==='pyramid-sun', glowColor=sun?'#ff7a2444':'#20e8c744';
    c.save();
    c.globalCompositeOperation='lighter';
    if (!m && !world.harvested.has(altar.id)) glow(c,altar.x,floor-(sun?64:80),42+Math.round(Math.sin(t*3)*3),glowColor);
    if (m?.health>0) {
      glow(c,m.x,m.y,75,glowColor);
      for (const x of m.marks) {
        const h=sun?104:62;
        block(c,x-15,floor-h,30,h,m.phase==='strike'?glowColor:'#fffcdb0a');
        block(c,x-15,floor-2,30,2,sun?'#ffd566':'#77f6dd');
      }
      for (const b of m.bolts) glow(c,b.x,b.y,b.r*3,sun?'#ffae42bb':'#74ffeeaa');
      c.globalCompositeOperation='source-over';
      const x=Math.round(m.x), y=Math.round(m.y)-47;
      block(c,x-30,y,60,5,ink);
      block(c,x-29,y+1,Math.ceil(58*m.health/m.maxHealth),3,m.enraged?'#ff695a':sun?gold:jade);
      for(const d of [-1,1]) jewel(c,x+d*31,y+2,3,light);
    }
    c.restore();
  }
}
