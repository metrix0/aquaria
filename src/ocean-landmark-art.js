import { drawSunBarque, paintSunSeal } from './lost-empire-art.js';

// Submerged architecture and fossil silhouettes. All dimensions below are
// local pixel-art units; the world provides a full seabed profile per site.
const stone = ['#182f37','#304c51','#4a6868','#76918a','#a0b0a0'];
const bone = ['#34464a','#586a67','#87978a','#b0bca4','#d4d5b6'];
const reef = ['#513b59','#996b82','#bd8a91','#dfa9a0'];
const kelp = ['#244d4d','#386e60','#57927a','#81ad88'];
const rand = (n,s=0) => { const v = Math.sin(n*79.17+s*23.49)*43758.5453; return v-Math.floor(v); };

export function landmarkFloorAt(item, worldX) {
  const i = Math.floor(worldX / item.tile) - item.floorStart;
  return item.floorProfile[Math.max(0,Math.min(item.floorProfile.length-1,i))];
}

// Both edges of every rectangle use the same pixel grid, including at
// fractional zoom. Rounding position but retaining fractional size leaves seams.
export function landmarkPixelPainter(context, matrix) {
  return (x,y,w,h,color) => {
    const left=Math.round(matrix.a*x+matrix.e), right=Math.round(matrix.a*(x+w)+matrix.e);
    const top=Math.round(matrix.d*y+matrix.f), bottom=Math.round(matrix.d*(y+h)+matrix.f);
    if(right<=left||bottom<=top)return;
    context.fillStyle=color;
    context.fillRect(left,top,right-left,bottom-top);
  };
}

// Split each painted strip at terrain tile boundaries. Buried bones and
// masonry disappear under the seabed rather than painting over solid blocks.
function terrainPainter(rect,item) {
  return (x,y,w,h,color) => {
    const end=x+w;
    for(let left=x;left<end;) {
      const right=Math.min(end,(Math.floor(left/item.tile)+1)*item.tile);
      const bottom=Math.min(y+h,landmarkFloorAt(item,left));
      if(bottom>y && right>left) rect(left,y,right-left,bottom-y,color);
      if(right<=left) break;
      left=right;
    }
  };
}

// Pixel-stepped filled polygon, layered rather than outlined with disconnected
// squares. A two-unit raster preserves the game's low-resolution art style.
function poly(rect,points,color,step=2) {
  const lo=Math.floor(Math.min(...points.map(p=>p[1]))/step)*step;
  const hi=Math.ceil(Math.max(...points.map(p=>p[1]))/step)*step;
  for(let y=lo;y<hi;y+=step) {
    const scan=y+step*.5, xs=[];
    for(let i=0;i<points.length;i++) {
      const a=points[i],b=points[(i+1)%points.length];
      if((a[1]<=scan&&b[1]>scan)||(b[1]<=scan&&a[1]>scan)) xs.push(a[0]+(scan-a[1])*(b[0]-a[0])/(b[1]-a[1]));
    }
    xs.sort((a,b)=>a-b);
    for(let i=0;i+1<xs.length;i+=2) {
      const x=Math.floor(xs[i]/step)*step, end=Math.ceil(xs[i+1]/step)*step;
      if(end>x) rect(x,y,end-x,step,color);
    }
  }
}

function ribbon(rect,pts,width,palette=bone) {
  function shape(mult,offset) {
    const a=[],b=[];
    pts.forEach(([x,y],i)=>{
      const prev=pts[Math.max(0,i-1)],next=pts[Math.min(pts.length-1,i+1)];
      const dx=next[0]-prev[0],dy=next[1]-prev[1],len=Math.hypot(dx,dy)||1;
      const t=i/(pts.length-1), w=width*(.36+.64*Math.sin(Math.PI*t)**.65)*mult;
      const nx=-dy/len,ny=dx/len;
      a.push([x+nx*w+offset,y+ny*w+offset]);b.push([x-nx*w+offset,y-ny*w+offset]);
    });
    return a.concat(b.reverse());
  }
  poly(rect,shape(1,0),palette[0]);
  poly(rect,shape(.76,-.7),palette[2]);
  poly(rect,shape(.34,-1.2),palette[3]);
}

function masonry(rect,x,y,w,h,seed) {
  if(w<5||h<5) {rect(x,y,w,h,stone[1]);return;}
  rect(x,y,w,h,stone[0]);
  rect(x+1,y+1,w-2,h-2,stone[1+Math.floor(rand(seed)*2)]);
  rect(x+2,y+1,w-4,2,stone[3]);
  rect(x+w-3,y+3,2,h-4,stone[0]);
  if(rand(seed,5)>.48) {
    rect(x+w*.4,y+3,2,Math.max(1,h-5),stone[0]);
    rect(x+w*.4-3,y+h-3,5,1,stone[0]);
  }
  if(rand(seed,1)>.55) rect(x+3,y+2,Math.min(w-4,5+rand(seed,2)*11),2,kelp[2]);
}
function courses(rect,x,y,w,h,seed) {
  for(let row=0;row<h;row+=10) {
    const bh=Math.min(10,h-row);
    for(let dx=0;dx<w;) {
      const bw=Math.min(w-dx,dx===0&&row%20?9:18);
      masonry(rect,x+dx,y+row,bw,bh,seed+row*7+dx);dx+=bw;
    }
  }
}
function pillar(rect,x,base,h,seed,width=20,broken=false) {
  masonry(rect,x-width*.8,base-9,width*1.6,9,seed);
  masonry(rect,x-width*.65,base-15,width*1.3,6,seed+1);
  for(let rise=15;rise<h;rise+=11) {
    const lean=Math.round((rand(seed,3)-.5)*rise*.05);
    const bh=Math.min(11,h-rise);
    masonry(rect,x-width/2+lean,base-rise-bh,width,bh,seed+rise);
    if(bh>5) for(let f=-1;f<=1;f++) rect(x+f*width*.24+lean,base-rise-bh+2,2,bh-4,stone[3]);
  }
  if(!broken) {
    masonry(rect,x-width*.65,base-h-6,width*1.3,6,seed+2);
    masonry(rect,x-width*.85,base-h-12,width*1.7,6,seed+3);
  }
}
function vine(rect,x,y,h,seed,time,hang=false) {
  for(let j=0;j<h;j+=3) {
    const sway=Math.sin(j*.11+seed+time*.8)*Math.min(12,j*.14);
    const px=x+sway, py=y+(hang?j:-j);
    rect(px,py,3,4,kelp[1]);
    if(j%9===0) {
      const d=(j%18===0?1:-1);
      rect(px+(d<0?-9:2),py-1,10,3,kelp[2]);
      rect(px+(d<0?-7:3),py-3,6,2,kelp[3]);
    }
  }
}

function arch(rect,cx,base,width,height,seed,broken=false) {
  const rx=width/2, ry=height, spring=base-height*.66;
  // Stone voussoirs form a true open arch with a continuous stone rim.
  for(let i=0;i<22;i++) {
    if(broken&&i>=9&&i<=14) continue;
    const t0=Math.PI*i/22,t1=Math.PI*(i+1)/22;
    const ring=(t,outer)=>[cx+Math.cos(t)*(rx+(outer?12:0)),spring-Math.sin(t)*(ry*.44+(outer?12:0))];
    const pts=[ring(t0,false),ring(t1,false),ring(t1,true),ring(t0,true)];
    poly(rect,pts,stone[0]);
    const tm=(t0+t1)/2;
    const inner=ring(tm,false),outer=ring(tm,true);
    ribbon(rect,[inner,outer],3,[stone[0],stone[1],stone[2+(i%2)],stone[3]]);
  }
  pillar(rect,cx-rx-7,base,height*.66,seed,15);
  pillar(rect,cx+rx+7,base,height*.66,seed+7,15);
}
function relief(rect,x,y,seed) {
  // Ancient carved sea guardian, weathered crown, eyes and central trident.
  poly(rect,[[x-16,y-18],[x-7,y-25],[x+7,y-25],[x+16,y-18],[x+14,y+12],[x,y+23],[x-14,y+12]],stone[0]);
  poly(rect,[[x-12,y-17],[x,y-21],[x+12,y-17],[x+10,y+9],[x,y+18],[x-10,y+9]],stone[2]);
  rect(x-9,y-5,6,3,stone[0]);rect(x+3,y-5,6,3,stone[0]);
  rect(x-1,y-5,3,12,stone[3]);rect(x-6,y+11,12,2,stone[0]);
  if(seed%2) rect(x-4,y-19,8,3,'#6cae9e');
}
function ruin(rect,floor,v,time) {
  // A level deck on masonry piers follows terrain rather than hanging above it.
  const deck=Math.min(...Array.from({length:13},(_,i)=>floor(-132+i*22)))-5;
  for(let dx=-144;dx<144;dx+=12) {
    const bottom=Math.max(floor(dx),floor(dx+11));
    courses(rect,dx,deck,12,Math.max(5,bottom-deck+3),dx+v*71);
  }
  for(let dx=-140;dx<140;dx+=20) masonry(rect,dx,deck-7,20,8,dx+55);
  const base=deck-7;
  if(v===0) {
    // Grand triple arcade: broken side aisles, roof frieze and central idol.
    arch(rect,0,base,86,139,20);
    arch(rect,-92,base,49,88,31,true);
    arch(rect,92,base,49,100,44);
    for(let i=-3;i<=3;i++) masonry(rect,i*20-10,base-164,20,10,i+79);
    relief(rect,0,base-181,1);
    for(let i=-2;i<=2;i++) masonry(rect,i*19-9,base-194+Math.abs(i)*5,19,8,100+i);
  } else if(v===1) {
    // Drowned shrine: colossal facade, recessed door, pilasters and terraces.
    courses(rect,-118,base-142,52,142,29);
    courses(rect,66,base-142,52,142,93);
    for(const dx of [-116,-78,78,116]) pillar(rect,dx,base,156,dx+141,22,dx===116);
    arch(rect,0,base,90,136,60);
    for(let i=-6;i<=6;i++) masonry(rect,i*20-10,base-168,20,12,i+92);
    for(let j=0;j<4;j++) for(let i=-5+j;i<=5-j;i++) {
      if(j>1&&i===3-j) continue;
      masonry(rect,i*20-10,base-180-j*9,20,9,i+120+j*8);
    }
    relief(rect,0,base-186,2);
  } else {
    // Fragmented palace: half an arch, collapsed tower, and leaning lintel.
    courses(rect,-136,base-108,43,108,68);
    pillar(rect,-101,base,139,18,25,true);
    arch(rect,-36,base,78,118,33,true);
    pillar(rect,51,base,91,91,22,true);
    pillar(rect,111,base,52,76,24,true);
    poly(rect,[[42,base-101],[128,base-63],[132,base-51],[38,base-88]],stone[0]);
    poly(rect,[[46,base-99],[125,base-62],[127,base-58],[44,base-92]],stone[3]);
    relief(rect,-115,base-78,3);
  }
  // Fallen masonry follows the seabed independently of the deck.
  for(let i=0;i<18;i++) {
    const px=(rand(i,17+v)-.5)*288,py=floor(px);
    masonry(rect,px,py-5-rand(i,8)*11,8+rand(i,3)*16,6+rand(i,4)*9,i+160);
  }
  for(const [dx,h] of [[-72,62],[-117,34],[65,51],[107,26]]) {
    vine(rect,dx,base-(v===2?67:113),h,dx+v,time,true);
  }
}
function skull(rect,x,y,form,flip) {
  const put=(x0,y0,w,h,c)=>rect(x+flip*(x0+(flip===-1?w:0)),y+y0,w,h,c);
  const shape=(pts,c)=>poly(rect,pts.map(([px,py])=>[x+px*flip,y+py]),c);
  // Skull is an organic stepped profile: brow, sloping snout, cheek and crest.
  const outer=form===1?[[-49,-66],[-39,-86],[-13,-94],[16,-88],[34,-77],[54,-64],[72,-54],[76,-36],[60,-27],[21,-29],[10,-13],[-15,-15],[-36,-27],[-50,-43]]:
    [[-44,-64],[-31,-79],[-8,-85],[17,-81],[37,-69],[60,-61],[66,-46],[60,-34],[20,-31],[8,-18],[-18,-21],[-35,-35],[-45,-46]];
  shape(outer,bone[0]);
  shape(outer.map(([px,py])=>[px*.91,py*.91-3]),bone[2]);
  shape([[-34,-65],[-20,-76],[0,-81],[22,-73],[35,-65],[5,-67],[-10,-61]],bone[3]);
  shape([[-24,-58],[-9,-65],[7,-58],[12,-43],[-1,-34],[-18,-37],[-27,-45]],bone[0]);
  shape([[-20,-55],[-8,-60],[3,-54],[7,-44],[-3,-39],[-16,-42]],'#1f383f');
  shape([[25,-59],[42,-55],[52,-47],[44,-41],[27,-44]],bone[1]);
  shape([[30,-55],[41,-52],[46,-47],[31,-48]],bone[0]);
  // Jaw hinges join the cranium; teeth overlap the jaw rather than floating.
  shape([[-31,-39],[-16,-26],[0,-13],[32,-10],[62,-14],[70,-8],[62,1],[22,3],[-3,-2],[-23,-15],[-39,-29]],bone[0]);
  shape([[-29,-35],[-13,-23],[2,-10],[32,-6],[62,-10],[65,-4],[25,0],[0,-5],[-20,-17]],bone[2]);
  for(let i=0;i<8;i++) {
    const px=11+i*7, upper=-32-(i>4?1:0),len=8+(i%3)*2;
    shape([[px,upper],[px+5,upper],[px+3,upper+len]],bone[3]);
    if(i!==2&&i!==6) shape([[px-1,-8],[px+4,-9],[px+2,-17-(i%2)*3]],bone[2]);
  }
  put(-27,-70,3,15,bone[1]);put(-29,-55,4,2,bone[1]);
  if(form===1) shape([[-39,-75],[-58,-110],[-38,-96],[-27,-80]],bone[2]);
  if(form===2) shape([[-13,-79],[2,-107],[14,-83]],bone[2]);
}
function skeleton(rect,floor,v) {
  const flip=v===2?-1:1, sx=x=>x*flip;
  const baseAt=x=>floor(sx(x))-7;
  const count=v===1?11:v===2?6:8;
  const tailStart=v===2?-135:-172;
  const neck=79;
  const points=Array.from({length:19},(_,i)=>{
    const t=i/18, x=tailStart+(neck-tailStart)*t;
    return [sx(x),baseAt(x)-Math.sin(Math.PI*t)*10];
  });
  // Connected spinal silhouette, irregular articulated vertebrae, and spines.
  ribbon(rect,points,8);
  points.forEach(([px,py],i)=>{
    const size=5+7*Math.sin(Math.PI*(i+2)/23);
    poly(rect,[[px-size,py-4],[px-3,py-size],[px+5,py-size],[px+size,py-1],[px+5,py+6],[px-size+2,py+5]],bone[1]);
    rect(px-3,py-size+1,6,3,bone[3]);
    if(i%3!==0) ribbon(rect,[[px,py-3],[px-4*flip,py-size-8],[px-5*flip,py-size-13]],3);
  });
  for(let i=0;i<count;i++) {
    const u=i/(count-1), start=-130+u*190;
    const foot=baseAt(start), h=(v===1?133:v===2?91:105)*(.55+.45*Math.sin(Math.PI*(u*.86+.1)));
    const width=24+u*22;
    const pts=Array.from({length:25},(_,j)=>{
      const t=j/24,dx=start+Math.sin(t*Math.PI*.91)*width+t*12;
      return [sx(dx),foot-Math.sin(t*Math.PI*.94)*h+t*(baseAt(dx)-foot)];
    });
    // Broken specimens have missing rib tips; the others curve continuously.
    ribbon(rect,i%5===1&&v!==1?pts.slice(0,17):pts,5.1+u*1.6);
  }
  // Rest the jaw on the actual terrain beneath its footprint, with buried
  // portions clipped by the painter. Skull joins the neck via a curved bone.
  const head=118, headFloor=Math.max(...[-28,0,28,55].map(dx=>baseAt(head+dx)))+5;
  ribbon(rect,[[sx(65),baseAt(65)-3],[sx(81),baseAt(81)-15],[sx(91),headFloor-25]],8);
  skull(rect,sx(head),headFloor,v,flip);
  // Grounded fragments and sediment staining.
  for(let i=0;i<7;i++) {
    const px=sx(-170+rand(i,v+8)*330),py=floor(px)-2;
    ribbon(rect,[[px-8,py],[px,py-4],[px+10,py-2]],2.5);
  }
}
function coralBranch(rect,x,y,h,seed,palette) {
  for(let j=0;j<h;j+=3) {
    const sx=x+Math.sin(j*.1+seed)*j*.12;
    rect(sx-3,y-j,7,4,palette[1]);
    rect(sx-2,y-j,3,3,palette[2]);
    if(j>10&&j%15===0) {
      const side=j%30===0?-1:1;
      for(let k=0;k<15;k+=3) {
        rect(sx+side*k-2,y-j-k*.9,5,4,palette[2]);
        if(k===12) rect(sx+side*k-2,y-j-k*.9-2,5,3,palette[3]);
      }
    }
  }
}
function garden(rect,x,y,v,time,isKelp) {
  for(let i=0;i<9;i++) {
    const px=x-94+i*23, h=36+rand(i,v+3)*89;
    const py=y+5+rand(i,v+7)*10;
    rect(px-11,py-5,22,9,stone[0]);
    rect(px-8,py-7,16,4,stone[1]);
    if(isKelp||i%3===0) vine(rect,px,py,h,i+v*3,time);
    else coralBranch(rect,px,py,h,i+v, i%2?reef:['#3d566b','#517e88','#76b1af','#a3d2c5']);
  }
}

// Salt-blackened wreck timber, exposed end grain, rusty fittings and algae.
const wreckWood = ['#283c3b','#473e37','#6a5241','#8e7252','#b49a71'];
function wreckBeam(rect, x1, y1, x2, y2, width, seed) {
  const dx=x2-x1,dy=y2-y1,length=Math.hypot(dx,dy)||1,nx=-dy/length,ny=dx/length;
  const shape=(w,offset=0)=>[
    [x1+nx*(-w+offset),y1+ny*(-w+offset)],
    [x2+nx*(-w+offset),y2+ny*(-w+offset)],
    [x2+dx/length*4+nx*offset,y2+dy/length*4+ny*offset],
    [x2+nx*(w+offset),y2+ny*(w+offset)],
    [x1+nx*(w+offset),y1+ny*(w+offset)],
    [x1-dx/length*3,y1-dy/length*3],
  ];
  poly(rect,shape(width/2),wreckWood[0],1);
  poly(rect,shape(Math.max(1,width/2-1)),wreckWood[2],1);
  poly(rect,shape(1,-width*.28),wreckWood[3],1);
  for(let t=7;t<length-4;t+=9) {
    const x=x1+dx*t/length,y=y1+dy*t/length;
    rect(x-1,y-1,2,2,rand(seed,t)>.5?wreckWood[1]:'#89948a');
  }
}
function debris(rect,floor,variant,seed,time) {
  const f=x=>floor(x);
  if(variant==='hull') {
    // Broken, sloping hull with the lower frame buried on the local seabed.
    const base=Math.min(...[-58,-35,-12,10,32,56].map(f))-4;
    const top=base-39;
    const silhouette=[[-66,top-12],[-49,top-4],[-39,top-11],[-26,top+7],[-8,top+3],[5,top+12],[22,top+6],[47,top+22],[64,base-6],[47,base+7],[16,base+14],[-19,base+10],[-48,base-3]];
    poly(rect,silhouette,wreckWood[0]);
    for(let i=0;i<5;i++) {
      const y=top+i*9, start=-57+i*3, end=4+i*11;
      wreckBeam(rect,start,y,end,y+10,7,seed+i);
    }
    for(const x of [-51,-26,0,25,47]) {
      wreckBeam(rect,x,base-24+(x+50)*.16,x+6,f(x+6)+5,7,seed+x);
    }
    wreckBeam(rect,-67,top-9,-45,base-1,6,seed);
    wreckBeam(rect,-45,base-1,5,base+10,7,seed+1);
    wreckBeam(rect,5,base+10,57,base-2,7,seed+2);
    vine(rect,-23,base-3,24,seed,time);
  } else if(variant==='mast') {
    const root=f(24);
    wreckBeam(rect,24,root+3,-43,root-69,10,seed);
    wreckBeam(rect,-51,root-46,-2,root-80,6,seed+1);
    wreckBeam(rect,28,root+2,59,f(59)+2,7,seed+2);
    // Ragged sail still tangled around the broken spar.
    poly(rect,[[-44,root-62],[-6,root-78],[-12,root-50],[-20,root-54],[-24,root-40],[-31,root-46]],'#4b6560');
    poly(rect,[[-38,root-61],[-12,root-73],[-19,root-58],[-24,root-62],[-29,root-49]],'#74857a');
    for(let i=0;i<9;i++) rect(-30+i*3,root-58+i*3,2,2,'#a39170');
  } else if(variant==='cargo') {
    // Split barrel and a broken ship's wheel amongst the planks.
    const bx=-28,by=f(bx)-3;
    poly(rect,[[bx-15,by-27],[bx+12,by-27],[bx+17,by-14],[bx+11,by+4],[bx-13,by+4],[bx-18,by-13]],wreckWood[0]);
    for(let i=0;i<5;i++) rect(bx-13+i*5,by-24,4,27,wreckWood[2+i%2]);
    for(const y of [-21,-5]) {rect(bx-17,by+y,34,3,'#485653');rect(bx-16,by+y,32,1,'#88938a');}
    const cx=27,cy=f(cx)-23;
    for(let i=0;i<7;i++) {
      const a=i*Math.PI*2/8,b=(i+1)*Math.PI*2/8;
      wreckBeam(rect,cx+Math.cos(a)*20,cy+Math.sin(a)*20,cx+Math.cos(b)*20,cy+Math.sin(b)*20,4,seed+i);
      if(i%2===0) wreckBeam(rect,cx,cy,cx+Math.cos(a)*25,cy+Math.sin(a)*25,3,seed+i);
    }
    rect(cx-3,cy-3,6,6,wreckWood[3]);
    wreckBeam(rect,43,f(43)-9,63,f(63)+2,5,seed);
  } else {
    // A ragged cluster of loose planks, with each end resting on its own floor.
    for(let i=0;i<5;i++) {
      const x=-55+i*22+rand(i,seed)*9, end=x+18+rand(i,seed+2)*16;
      wreckBeam(rect,x,f(x)-3-rand(i,seed+3)*14,end,f(end)+2,5+rand(i,seed+1)*4,seed+i);
    }
    wreckBeam(rect,-27,f(-27)-16,14,f(14)+2,5,seed+9);
  }
  // Tiny splinters and barnacles mark the trail without obstructing movement.
  for(let i=0;i<6;i++) {
    const px=-62+rand(i,seed+41)*124,py=f(px)-1;
    rect(px,py-2,3+rand(i,seed+15)*5,3,i%2?wreckWood[3]:'#657b67');
  }
}


const fossilIvory=['#263e42','#4f6663','#87998c','#c2c9ad','#e0dbc0'];
const distantIvory=['#213b44','#37535a','#587573','#77938a','#9fae9b'];
const bronze=['#263e3b','#4c6b5d','#777f60','#ac9869','#d8c08a'];

// The joints have a porous core, dense exterior rim and radial fractures.
function fossilJoint(rect,x,y,rx,ry,seed) {
  const shape=(scale,dx=0,dy=0)=>Array.from({length:12},(_,i)=>{
    const t=i*Math.PI/6, jag=.9+rand(i,seed)*.16;
    return [x+dx+Math.cos(t)*rx*scale*jag,y+dy+Math.sin(t)*ry*scale*jag];
  });
  poly(rect,shape(1),fossilIvory[0],1);
  poly(rect,shape(.89,-.5,-1),fossilIvory[2],1);
  poly(rect,shape(.62,-1,-1),fossilIvory[3],1);
  poly(rect,shape(.43,1,1),fossilIvory[1],1);
  poly(rect,shape(.25,1,1),fossilIvory[0],1);
  for(let i=0;i<8;i++){
    const t=i*Math.PI/4+seed,dx=Math.cos(t),dy=Math.sin(t);
    ribbon(rect,[[x+dx*rx*.42,y+dy*ry*.42],[x+dx*rx*.64+1,y+dy*ry*.66],[x+dx*rx*.88,y+dy*ry*.88]],.65,[fossilIvory[1],fossilIvory[1],fossilIvory[1],fossilIvory[2]]);
  }
}
function fossilTooth(rect,x,y,h,lean,seed) {
  const width=h*.27;
  const outline=[[-width,y-2],[-width*.9,y-h*.35],[lean*.35-width*.58,y-h*.64],[lean,y-h],[lean+width*.48,y-h*.63],[width*.85+lean*.25,y-h*.22],[width,y+3]];
  const shape=(pts,c)=>poly(rect,pts.map(([px,py])=>[x+px,py]),c,1);
  shape(outline,fossilIvory[0]);
  shape(outline.map(([px,py])=>[px*.81, y+(py-y)*.94]),fossilIvory[2]);
  shape([[-width*.58,y-5],[lean*.28-width*.44,y-h*.56],[lean,y-h+3],[lean*.48-width*.13,y-h*.45],[-width*.12,y-5]],fossilIvory[3]);
  for(let i=0;i<3;i++) rect(x-width*.47+i*width*.3,y-4-rand(i,seed)*4,2,3,fossilIvory[1]);
}
function fossilFragment(rect,floor,variant,seed,time) {
  if(variant==='teeth'){
    for(let i=0;i<5;i++){
      const x=-51+i*25+rand(i,seed)*8,h=16+rand(i,seed+2)*32;
      fossilTooth(rect,x,floor(x)+3,h,(rand(i,seed+5)-.5)*h*.8,seed+i);
    }
  }else if(variant==='vertebrae'){
    for(let i=0;i<3;i++){
      const x=-42+i*39,y=floor(x)-10,rx=15+rand(i,seed)*6;
      ribbon(rect,[[x-10,y],[x,y-13],[x-4,y-31],[x-9,y-41]],6,fossilIvory);
      fossilJoint(rect,x,y,rx,14,seed+i);
    }
  }else if(variant==='rib'||variant==='ribs'||variant==='tusk'){
    const count=variant==='ribs'?3:1;
    for(let i=0;i<count;i++){
      const x=(i-(count-1)/2)*39,base=floor(x)+3,h=57+rand(i,seed)*25;
      const dir=variant==='tusk'?-1:1,pts=Array.from({length:20},(_,j)=>{
        const t=j/19;
        return [x+dir*(Math.sin(t*Math.PI*.85)*31+t*13),base-Math.sin(t*Math.PI*.71)*h];
      });
      ribbon(rect,pts,8-i*.6,fossilIvory);
      fossilJoint(rect,x,base-6,10,9,seed+i);
      // Jagged fracture at the broken end.
      const [ex,ey]=pts.at(-1);
      poly(rect,[[ex-4,ey+3],[ex-6,ey-3],[ex-1,ey-1],[ex+2,ey-5],[ex+5,ey+3]],fossilIvory[3],1);
    }
  }else{
    for(let i=0;i<6;i++){
      const x=-57+i*21,y=floor(x)-3,end=x+9+rand(i,seed)*12;
      ribbon(rect,[[x,y],[x+4,y-8-rand(i,seed+2)*9],[end,floor(end)+2]],3+rand(i,seed+4)*2,fossilIvory);
    }
  }
  for(let i=0;i<8;i++){
    const x=-67+rand(i,seed+90)*134,y=floor(x);
    if(i%3===0) fossilTooth(rect,x,y,6+rand(i,seed)*10,-2,seed+i);
    else rect(x,y-3,3+rand(i,seed+3)*4,3,fossilIvory[1+i%2]);
  }
  if(seed%2===0) coralBranch(rect,-47,floor(-47),14,seed,reef);
}

// Purpose-built sea-beast anatomy; the rear cage is muted to leave a deep,
// readable chamber behind the brighter foreground bones and the masonry.
function leviathanBelfry(rect,floor,time) {
  const base=x=>floor(x)-8;
  const spine=Array.from({length:29},(_,i)=>{
    const t=i/28,x=-211+t*302;
    return [x,base(x)-10-Math.sin(t*Math.PI)*11-28*(1-t)**3];
  });
  ribbon(rect,spine,12,distantIvory);
  const ribs=Array.from({length:9},(_,i)=>{
    const t=i/8,x=-143+t*206,h=90+68*Math.sin(Math.PI*(.12+t*.74)),w=29+19*t;
    return {x,h,w};
  });
  for(const {x,h,w} of ribs){
    const y=base(x);
    const pts=Array.from({length:28},(_,i)=>{
      const t=i/27,px=x+Math.sin(t*Math.PI)*w+t*18;
      return [px,y-Math.sin(t*Math.PI*.95)*(h+8)+t*(base(px)-y)];
    });
    ribbon(rect,pts,6,distantIvory);
  }
  // Ruined sanctuary: a broken stone plinth, wide open central arch, offset
  // buttresses and carved sea-creature reliefs. Never fill the swim-through bay.
  const foundation=Math.min(...[-66,-40,0,40,66].map(floor))-5;
  for(let x=-72;x<72;x+=12){
    courses(rect,x,foundation,12,Math.max(5,floor(x)-foundation+4),200+x);
    masonry(rect,x,foundation-8,12,8,300+x);
  }
  for(const [x,top,width] of [[-68,-127,18],[57,-149,17],[-46,-160,20],[46,-164,20]]){
    const y=floor(x);
    pillar(rect,x,y,Math.max(20,y-top),x+216,width,x===-68);
  }
  // Tall pointed arch assembled from individual voussoirs, with a dark rear
  // rim and a weathered highlight. The bell hangs in genuinely open water.
  for(const side of [-1,1]){
    const edge=t=>[side*(44*(1-t)), -113-55*t-11*Math.sin(t*Math.PI)];
    for(let i=0;i<14;i++){
      const p=edge(i/14),q=edge((i+1)/14);
      const outer=r=>[r[0]+side*(11-5*i/14),r[1]-10];
      poly(rect,[p,q,outer(q),outer(p)],stone[0],1);
      ribbon(rect,[[p[0]+side*3,p[1]-2],[q[0]+side*5,q[1]-5]],2.8,[stone[0],stone[1],stone[3],stone[4]]);
    }
  }
  for(let i=-3;i<=3;i++) masonry(rect,i*15-7,-176,15,8,401+i);
  for(let i=-3;i<=3;i++){
    if(i===2)continue;
    const y=-184-Math.round((3-Math.abs(i))*7);
    courses(rect,i*15-7,y,15,-176-y,490+i);
  }
  relief(rect,0,-187,2);
  for(const side of [-1,1]){
    const x=side*43;
    relief(rect,x,-140,side+2);
    for(let i=0;i<4;i++)masonry(rect,x-13,-113+i*22,26,5,550+i+side);
    vine(rect,x+side*4,-128,35+side*8,side+15,time,true);
  }
  // Articulated bronze links, ornamental crown and broad flared bell.
  for(let i=0;i<9;i++){
    const y=-167+i*8;
    rect(-4,y,8,6,bronze[0]);rect(-3,y+1,6,4,bronze[2]);rect(-1,y+1,2,3,bronze[0]);
  }
  const b=(x,y,w,h,c)=>rect(x,y-83,w,h,c);
  const bell=[[-12,-24],[12,-24],[17,-17],[19,-5],[23,7],[30,14],[31,20],[-31,20],[-30,14],[-23,7],[-19,-5],[-17,-17]];
  poly(b,bell,bronze[0],1);
  poly(b,bell.map(([x,y])=>[x*.91,y*.91]),bronze[2],1);
  poly(b,[[-12,-19],[-5,-20],[-6,-8],[-10,5],[-17,13],[-24,13],[-17,3],[-15,-10]],bronze[4],1);
  poly(b,[[7,-20],[12,-17],[16,-5],[22,10],[25,15],[12,13],[6,2]],bronze[1],1);
  for(const y of [-21,-14,11,15,19]){const width=y<0?(y===-21?25:33):y===11?50:59;b(-width/2,y,width,2,bronze[3]);}
  for(let i=0;i<5;i++){
    const x=-13+i*6;
    poly(b,[[x,-10],[x+3,-6],[x,0],[x-3,-6]],bronze[1],1);
    b(x-1,-7,2,2,bronze[4]);
  }
  b(-26,21,52,3,bronze[0]);b(-4,22,8,10,bronze[1]);b(-6,30,12,5,bronze[3]);
  for(let i=0;i<7;i++){
    const x=-22+rand(i,82)*44,y=-11+rand(i,84)*25;
    b(x,y,3,2,'#628d75');
  }
  // Front bones are broken and offset so the bell is not obscured.
  for(const [i,p] of spine.entries()){
    if(i%2===0)fossilJoint(rect,p[0],p[1],8+Math.sin(i*.12)*5,7+Math.sin(i*.13)*3,600+i);
    if(i%3===1)ribbon(rect,[p,[p[0]-7,p[1]-14],[p[0]-13,p[1]-23]],4,fossilIvory);
  }
  for(const [i,{x,h,w}] of ribs.entries()){
    const y=base(x),pts=Array.from({length:26},(_,j)=>{
      const t=j/25,px=x-5+Math.sin(t*Math.PI*.87)*w+t*25;
      return [px,y-Math.sin(t*Math.PI*.92)*h+t*(base(px)-y)];
    });
    const open=i===5||i===6;
    if(open)ribbon(rect,pts.slice(0,7),7,fossilIvory);
    else ribbon(rect,i%3===1?pts.slice(0,20):pts,7+i*.16,fossilIvory);
    fossilJoint(rect,x-5,y,9,8,650+i);
    for(let k=3;k<Math.min(pts.length-4,open?5:17);k+=5){
      const [px,py]=pts[k];rect(px-2,py,4,2,fossilIvory[1]);
    }
  }
  // Long sea-dragon skull, jagged crown and a genuinely open lower jaw.
  const sx=135,sy=Math.max(...[-28,0,32,57].map(dx=>floor(sx+dx)))-4;
  const shape=(points,color)=>poly(rect,points.map(([x,y])=>[sx+x,sy+y]),color,1);
  const upper=[[-48,-68],[-39,-102],[-15,-119],[10,-116],[31,-103],[55,-85],[88,-71],[98,-52],[79,-41],[26,-45],[9,-24],[-20,-25],[-43,-44]];
  shape(upper,fossilIvory[0]);
  shape(upper.map(([x,y])=>[x*.94,y*.96-2]),fossilIvory[2]);
  shape([[-35,-94],[-15,-111],[9,-109],[28,-99],[49,-83],[10,-94],[-18,-87]],fossilIvory[3]);
  shape([[-27,-80],[-10,-90],[10,-82],[21,-64],[9,-49],[-12,-49],[-30,-61]],fossilIvory[0]);
  shape([[-19,-77],[-9,-83],[7,-78],[13,-67],[6,-55],[-8,-55],[-20,-64]],'#192e36');
  shape([[-38,-91],[-62,-147],[-37,-132],[-19,-107]],fossilIvory[0]);
  shape([[-35,-99],[-58,-140],[-38,-125],[-24,-106]],fossilIvory[3]);
  shape([[0,-111],[3,-144],[15,-130],[24,-109]],fossilIvory[2]);
  shape([[37,-85],[58,-77],[76,-68],[70,-60],[45,-64]],fossilIvory[1]);
  paintSunSeal(rect, sx + 30, sy - 67, 1, '#654a36', '#bba879');
  shape([[-33,-56],[-20,-36],[4,-12],[40,-5],[77,-12],[92,-26],[98,-18],[83,0],[43,8],[1,1],[-27,-19],[-46,-43]],fossilIvory[0]);
  shape([[-30,-49],[-17,-31],[4,-8],[42,0],[76,-7],[88,-20],[91,-16],[78,-3],[44,5],[0,-3],[-25,-21]],fossilIvory[2]);
  for(let i=0;i<8;i++){
    const x=22+i*8,y=-45+(i>5?-2:0);
    shape([[x,y],[x+6,y],[x+2,y+12-i*.6]],fossilIvory[3]);
    if(i!==3)shape([[x-2,-5],[x+3,-6],[x+1,-16+i*.5]],fossilIvory[3]);
  }
  ribbon(rect,[[76,base(76)-8],[94,sy-34],[108,sy-48]],10,fossilIvory);
  // Fossil chips, rubble, encrusting barnacles and sparse coral keep it ancient.
  for(let i=0;i<25;i++){
    const x=-205+rand(i,92)*425,y=floor(x);
    if(i%4===0)fossilTooth(rect,x,y,10+rand(i,94)*14,(rand(i,95)-.5)*8,i);
    else if(i%4===1)masonry(rect,x,y-5,8+rand(i,93)*9,7,700+i);
    else rect(x,y-3,5+rand(i,96)*7,3,fossilIvory[i%2+1]);
  }
  for(const [i,x] of [-173,-121,-74,64,101,192].entries()){
    coralBranch(rect,x,floor(x),16+rand(i,89)*27,i+80,i%2?reef:kelp);
    if(i%2===0)vine(rect,x-10,floor(x),22+rand(i,100)*21,i,time);
  }
}

export function drawOceanLandmark(rect,item,time) {
  const {x,y,style,variant,scale=1}=item;
  const clipped=terrainPainter(rect,item);
  const local=(px,py,w,h,c)=>clipped(x+px*scale,y+py*scale,w*scale,h*scale,c);
  const floor=px=>(landmarkFloorAt(item,x+px*scale)-y)/scale;
  if(style==='ruin') ruin(local,floor,variant,time);
  else if(style==='belfry') leviathanBelfry(local,floor,time);
  else if(style==='sun-barque') drawSunBarque(local,floor,time,poly);
  else if(style==='fossil-fragment') fossilFragment(local,floor,variant,item.seed ?? 0,time);
  else if(style==='bones') skeleton(local,floor,variant);
  else if(style==='wreck-debris') debris(local,floor,variant,item.seed ?? 0,time);
  else {
    // Ground each individual plant; no shared floating baseline.
    for(let i=0;i<9;i++) {
      const px=-94+i*23,py=floor(px),h=36+rand(i,variant+3)*89;
      if(style==='kelp'||i%3===0) vine(local,px,py,h,i+variant*3,time);
      else coralBranch(local,px,py,h,i+variant,i%2?reef:['#3d566b','#517e88','#76b1af','#a3d2c5']);
    }
  }
}
