// Asymmetric mineral growths: inclined prisms with distinct faces and fractured roots.
import { noise } from './world/generation.js';

const yellow = ['#65451e','#936221','#b68a2d','#d9b14a','#f6d777','#fff0ae','#ad7a29','#74634a'];
const orange = ['#592a24','#843522','#b94b27','#e57835','#ffac60','#ffd99b','#a74429','#624337'];

// The underground mineral grows as tapered spears rather than broad quartz prisms.
function drawOrangeSpears(polygon, rect, gem, tile) {
  const floor = gem.floor * tile;
  const left = gem.leftTx * tile, width = gem.width * tile;
  const random = i => noise(gem.tx, gem.floor, 851+i);
  const mirror = random(0) < .5;
  const point = (u,v) => [Math.round(left + Math.max(0,Math.min(1-1/width,mirror ? 1-u : u))*width), Math.round(floor-v*gem.height)];
  const draw = (vertices,color) => polygon(vertices.map(([u,v])=>point(u,v)),color);
  const [edge, dark, side, face, cap, shine, fracture, rock] = orange;
  // A low jagged mineral matrix, with gaps and small embers instead of a pedestal.
  draw([[.08,0],[.15,.10],[.25,.07],[.34,.16],[.46,.07],[.60,.12],[.71,.055],[.83,.10],[.94,0]],edge);
  draw([[.14,.02],[.20,.08],[.32,.035],[.38,.10],[.49,.025],[.65,.07],[.82,.015]],rock);

  function spear(root, tip, h, size, key) {
    // The sharp termination occupies most of the upper half of each spear.
    const shoulder=h*(.44+random(key)*.13);
    const sx=root+(tip-root)*(shoulder/h);
    const ridge=sx+size*.12;
    const bL=root-size*.76, bR=root+size*.67;
    const sL=sx-size, sR=sx+size*.83;
    const crown=[tip,h];
    draw([[bL,0],[sL,shoulder],crown,[sR,shoulder*.94],[bR,0]],edge);
    const inset=Math.min(.025,.7/width);
    draw([[bL+inset,.025],[sL+inset,shoulder],crown,[ridge,shoulder*.89],[root,.025]],face);
    draw([[root,.025],[ridge,shoulder*.89],crown,[sR-inset,shoulder*.94],[bR-inset,.025]],side);
    draw([[ridge,shoulder*.89],crown,[sR-inset,shoulder*.94],[root+size*.31,.04]],dark);
    draw([[sL+inset,shoulder],crown,[ridge,shoulder*.89]],cap);
    if(gem.height*h>=18) {
      const t=.18+random(key+1)*.13;
      const hx=root+(sx-root)*t;
      draw([[hx-size*.57,shoulder*t],[sL+inset,shoulder],[sx-size*.49,shoulder*.92],[hx-size*.34,shoulder*t]],shine);
      draw([[root-size*.35,.15],[root+size*.44,.22],[root+size*.32,.15]],fracture);
    }
  }

  // A spreading fan of pointed, unequal, aggressively inclined needles.
  spear(.34,.035,.53+random(1)*.13,.085,11);
  spear(.65,.96,.47+random(2)*.18,.075,14);
  if(gem.width>1) {
    spear(.45,.16,.78+random(3)*.08,.075,17);
    spear(.61,.87,.82+random(4)*.09,.085,20);
  }
  spear(.47,.55+random(5)*.13,1,.13,23);
  spear(.42,.19,.39+random(6)*.08,.082,26);
  spear(.61,.80,.32+random(7)*.12,.075,29);
  if(gem.width===3) {
    spear(.25,.09,.29,.045,32);
    spear(.74,.97,.33,.05,35);
  }
  // Tiny chips catch the light along the root of the formation.
  for(let i=0;i<gem.width+2;i++) {
    const u=.18+random(40+i)*.65;
    const [x,y]=point(u,.035+random(50+i)*.035);
    rect(x,y,1,1,i%2?cap:side);
  }
}

export function drawGemGrowth(polygon, rect, gem, tile) {
  if (gem.gem === 'orange-gem') return drawOrangeSpears(polygon, rect, gem, tile);
  const [edge, dark, side, face, cap, glint, fracture, rock] = yellow;
  const floor = gem.floor * tile;
  const left = gem.leftTx * tile, width = gem.width * tile, right = left + width;
  const rand = i => noise(gem.tx, gem.floor, 483+i);
  const dir = rand(0) < .5 ? -1 : 1;
  const px = (u,v) => [Math.round(Math.max(left,Math.min(right-1,left+u*width))), Math.round(floor-v*gem.height)];
  const draw = (vertices, color) => polygon(vertices.map(([u,v])=>px(u,v)),color);
  const flip = u => dir > 0 ? u : 1-u;

  // Small, broken rock fragments at the base, not a straight pedestal.
  for (let i=0;i<gem.width*3+1;i++) {
    const x = Math.round(left+2+rand(10+i)*(width-5));
    const h = 1+Math.floor(rand(20+i)*3);
    polygon([[x-2,floor],[x-1,floor-h],[x+1,floor-h-1],[x+3,floor]],edge);
    rect(x-1,floor-h,2,1,rock);
  }

  function prism(root, tip, h, size, baseY, key) {
    const x = flip(root), t = flip(tip);
    const lean = t-x;
    const shoulder = h-Math.min(h*.34, size*width/gem.height*.95);
    const shoulderX = x+lean*(shoulder/h);
    const ridge = (rand(key)<.5 ? -.16 : .18)*size;
    const l = x-size*.68, r=x+size*.72;
    const sl = shoulderX-size, sr=shoulderX+size;
    const topRidge=shoulderX+ridge;
    const rootRidge=x+ridge;
    // A six-sided silhouette, with an angled crown and a tapered root.
    draw([[l,baseY],[sl,shoulder+baseY],[t,h+baseY],[sr,shoulder+baseY-.035],[r,baseY],[rootRidge,baseY]],edge);
    const inset=Math.min(.04,1/width);
    draw([[l+inset,baseY+.025],[sl+inset,shoulder+baseY],[topRidge,shoulder+baseY-.025],[rootRidge,baseY+.025]],face);
    draw([[rootRidge,baseY+.025],[topRidge,shoulder+baseY-.025],[sr-inset,shoulder+baseY-.035],[r-inset,baseY+.025]],side);
    // Dark outer facet and luminous triangular termination.
    draw([[r-inset,baseY+.025],[sr-inset,shoulder+baseY-.035],[sr-size*.38,shoulder+baseY-.10],[r-size*.23,baseY+.025]],dark);
    draw([[sl+inset,shoulder+baseY],[t,h+baseY-.025],[topRidge,shoulder+baseY-.025]],cap);
    draw([[topRidge,shoulder+baseY-.025],[t,h+baseY-.025],[sr-inset,shoulder+baseY-.035]],face);
    // Narrow, broken specular streak along the lit face; no neon border.
    const q=sl+inset*1.3;
    draw([[q,shoulder+baseY-.02],[q+size*.22,shoulder+baseY-.01],
      [l+inset+size*.22,baseY+h*.38],[l+inset,baseY+h*.34]],glint);
    if(h*gem.height>24) {
      const v=baseY+h*(.28+rand(key+1)*.18);
      const u=x+lean*(v-baseY)/h;
      draw([[u-size*.55,v],[u+size*.12,v+.06],[u+size*.36,v+.035],[u+size*.1,v+.025]],fracture);
    }
  }

  // Different inclinations, heights, and widths; overlap the prisms near the roots.
  const mainRoot=.48+rand(1)*.12;
  const mainTip=.69+rand(2)*.12;
  prism(.28,.08,.57+rand(3)*.15,.13,0,51);
  if(gem.width>1) prism(.75,.94,.40+rand(4)*.22,.095,0,54);
  prism(mainRoot,mainTip,1,.19,0,57);
  prism(.58,.37,.43+rand(5)*.16,.12,0,60);
  if(gem.width===3) prism(.82,.67,.29+rand(6)*.10,.07,0,63);
  // A couple of bright chips at the root add a natural broken silhouette.
  const x = Math.round(left+width*.34);
  polygon([[x-3,floor],[x-2,floor-3],[x+1,floor-5],[x+3,floor-1]],side);
  rect(x-1,floor-3,2,1,cap);
}
