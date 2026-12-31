import { TILE, WEST_EXTENSION } from './world/generation.js';
import { isDryIslandCave } from './world/island-cave.js';
import { pockets } from './world/dungeon-stone.js';

const layers = new Map();
const clips = new WeakMap();

function paintPocket(g, rect, polygon, pocket) {
  const face = (color, ...points) => polygon(points, color, g);
  // A thin angular fault running between broken plates of shale.
  function seam(points) {
    for (let i = 1; i < points.length; i++) {
      const [x,y] = points[i-1], [u,v] = points[i];
      const h = 6 + i%4 * 3;
      face('#211e32', [x,y-5], [u,v-2], [u+9,v+4], [x-7,y+h]);
      face('#41394f', [x-7,y+h], [x,y+1], [u,v], [u-11,v+6]);
      face('#2b293c', [x,y-5], [x+11,y-h], [u,v-2], [x,y]);
      face('#843522', [x,y], [u,v-1], [u,v+1], [x-4,y+3]);
      if (i%3) face('#e57835', [x+2,y], [u,v-1], [x+6,y+1]);
    }
  }
  // Each blade has a split ridge and a splintered root. Work in its own
  // frame so the angled and hanging spears have the same facet proportions.
  function blade(x,y,dx,dy,w) {
    const d = w / Math.hypot(dx,dy);
    const p = (t,a) => [x+t*dx-a*dy*d, y+t*dy+a*dx*d];
    const tip=p(1,0), l=p(.44,-1), r=p(.53,.76), ridge=p(.38,.09);
    face('#592a24',p(0,-.6),l,tip,r,p(.02,.59));
    face('#b94b27',p(.05,-.46),p(.45,-.88),tip,ridge,p(.09,.02));
    face('#843522',p(.13,.1),ridge,tip,r,p(.04,.49));
    face('#e57835',p(.45,-.88),tip,ridge);
    face('#a74429',ridge,tip,p(.54,.53));
    if (w>5) {
      face('#ffac60',p(.22,-.62),p(.44,-.9),p(.82,-.32),p(.46,-.55));
      face('#ffd590',p(.45,-.82),p(.77,-.4),p(.55,-.58));
      face('#f68a42',p(.51,.72),p(.95,.04),p(.54,.46));
      face('#592a24',p(.29,-.81),p(.21,.11),p(.24,-.33));
      face('#41394f',p(-.06,-.84),p(.19,-.53),p(.06,.45),p(.24,.68),p(-.09,1));
    }
  }

  // Broken beds of shale sit behind the mineral veins. Their long edges
  // follow the bedding lines in the cave wall and taper off into the dark.
  function shale(x, y, width, height, offset) {
    const a=[x-width*.55,y-height*.35], b=[x-width*.2,y-height*.9];
    const c=[x+width*.24,y-height], d=[x+width*.48,y-height*.47];
    const e=[x+width*.45+offset,y], notch=[x+width*.23,y-height*.12];
    face('#1d1d30', a,b,c,d,e,notch,[x-width*.39,y]);
    face('#292738', a,b,c,[x+width*.07,y-height*.73]);
    face('#383047', b,c,[c[0]-8,c[1]+4],[b[0]-3,b[1]+1]);
    face('#16192a', c,d,e,notch,[x+width*.26,y-height*.52]);
    for(let i=1;i<height/6;i++){
      const inset = (i*17+offset)%31;
      const line = y-3*i;
      rect(x-width*.32+inset,line,width*.21,1,i%3 ? '#292638' : '#151927',g);
    }
  }
  if (pocket.seam) {
    // Split the stone along the bedding plane. The occupied side of the
    // fissure follows the roots, leaving the other face open above each tip.
    const points = pocket.seam;
    const [index, dx, dy] = pocket.spears[0];
    const direction = Math.sign(dy);
    // Extend the stone under the roots into the actual ceiling or floor.
    // Its edge breaks at different heights and the vein is only exposed
    // where the facing has flaked away.
    const back = direction > 0 ? -pocket.height*TILE : 0;
    const last = points.length-1;
    const [left,ly] = points[0], [right,ry] = points[last];
    face('#201b31', ...points, [right-8,ry-direction*19], [right-39,back],
      [left+38,back], [left+18,ly-direction*31]);
    for (let i=1; i<=last; i++) {
      const [ax,ay] = points[i-1], [bx,by] = points[i];
      const cut = direction * (i===index ? 40 : 15+i%3*7);
      const bevel = [(ax+bx)*.5+4, (ay+by)*.5-cut];
      const notch = [ax+(bx-ax)*.34, ay+(by-ay)*.34+direction*(i%2 ? 6 : -9)];
      face('#171729', [ax,ay], [bx,by], bevel, [ax-8,ay-cut*.64]);
      face('#33273e', [ax,ay],notch,[bx,by],[bx-6,by-cut*.28],bevel);
      face('#453047', [ax,ay],notch,[bx-9,by-cut*.33],[bx,by]);
      face('#281f36', [ax,ay],notch,[bx-7,by-cut*.09],[bx,by]);
      face('#9d422b', [ax,ay],[notch[0],notch[1]-direction*2],notch);
      if (i%2) face('#e57835',notch,[bx-7,by-cut*.09],[notch[0]+5,notch[1]-direction*2]);
      if (i > 1 && i < last) {
        face('#292037',bevel,[bx-4,by-cut*.5],[bx+24,back],[ax+29,back]);
        face('#19162b',bevel,[bx-4,by-cut*.5],[bx+24,back]);
        for (let j=0;j<6;j++) {
          const w = 4+(j*13+i*5)%18;
          rect(ax+4+(j*7)%22,bevel[1]-(j*4+2)*direction,w,1,j%3 ? '#34283c' : '#171728',g);
        }
      }
    }
    for (let i=pocket.spears.length-1; i>=0; i--) {
      const [root, vx, vy, width] = pocket.spears[i];
      const [x,y] = points[root];
      blade(x,y,vx,vy,width);
    }
    const [x,y] = points[index];
    // The nearest splinters cover the squared-off bases of the big blades.
    face('#503343',[x-16,y],[x-5,y+direction*7],[x+4,y],[x+12,y+direction*4],
      [x+20,y-3*direction],[x,y-7*direction]);
    face('#322638',[x-19,y-3*direction],[x+3,y-4*direction],[x+8,y+direction*3],[x-6,y]);
    if (pocket.light[2] > 30) {
      blade(x-8,y,dx*.28-9,dy*.26,3);
      blade(x+5,y,dx*.3+12,dy*.34,4);
      for (let i=0; i<9; i++) {
        const [u,v] = points[(i+index)%points.length];
        rect(u+(i*13)%19-10,v+(i*7)%9-4,1+i%3,1,i%3 ? '#d47344' : '#ffca78',g);
      }
    }
    return;
  }
  if (pocket.side) {
    g.scale(pocket.side,1);
    shale(-30,0,106,pocket.side===1 ? 104 : 87,9);
    shale(-48,-59,72,75,17);
    shale(20,0,93,pocket.side===1 ? 53 : 68,4);
    blade(-54,0,18,-60,9);
    blade(-46,0,33,-23,6);
    blade(9,0,-15,-33,5);
    seam([[-80,-111],[-52,-87],[-33,-91],[-14,-76],[14,-70],[29,-48],[64,-34]]);
    blade(-29,-86,7,39,5);
    if (pocket.side === 1) blade(-19,-76,29,-50,7);
    else {
      blade(-31,-86,17,-64,10);
      blade(-16,-80,-16,-32,6);
    }
    blade(-9,-73,42,-15,6);
    blade(12,-71,10,-20,3);
    return;
  }

  for (const bed of [[-152,0,107,87,7],[-69,0,96,111,8],[11,0,148,103,10],
    [103,0,97,67,3],[163,0,81,46,6],[-54,-54,100,81,1],[23,-54,82,66,9]]) shale(...bed);
  seam([[-225,-70],[-185,-79],[-161,-73],[-117,-96],[-90,-90],[-62,-101],
    [-37,-81],[-3,-67],[25,-77],[56,-61],[80,-66],[112,-45],[148,-48],[184,-27],[232,-32]]);
  seam([[-62,-100],[-37,-136],[-18,-142],[9,-178],[36,-190]]);
  seam([[57,-61],[77,-92],[106,-103],[126,-130],[164,-137],[187,-164]]);
  blade(-118,-95,-32,17,4);
  blade(-93,-92,29,-51,6);
  blade(-61,-99,-26,-21,5);
  blade(-40,-83,-18,-81,11);
  blade(-32,-80,15,-44,6);
  blade(0,-69,-50,-42,9);
  blade(-12,-71,34,-121,17);
  blade(-7,-70,72,-78,13);
  blade(9,-74,39,-14,5);
  blade(18,-74,22,-41,6);
  blade(75,-90,51,-11,6);
  blade(119,-46,16,-29,5);
  blade(152,-48,47,3,4);
  // Occlude the cut ends with the near lip of the rock fracture.
  face('#252235',[-56,-74],[-30,-77],[-21,-71],[-10,-79],[2,-66],[15,-71],[42,-62],[15,-60],[-3,-47],[-28,-55]);
  face('#41394f',[-30,-77],[-21,-71],[-8,-61],[-28,-65]);
  face('#624337',[-21,-71],[-10,-79],[2,-66],[-7,-71]);
  face('#41394f',[-6,-59],[15,-71],[42,-62],[14,-65]);
  face('#342941',[-6,-59],[14,-65],[-3,-47]);
  for (const [x,y] of [[-50,-94],[-35,-65],[-24,-57],[-13,-69],[3,-61],[14,-66],[24,-63],[44,-68]]) {
    rect(x,y,3,1,'#a74429',g);
    rect(x+4,y-2,1,1,'#e57835',g);
  }

  shale(0,0,94,68,4);
  shale(-56,0,64,53,8);
  shale(61,0,83,37,5);
  blade(-35,0,9,-47,8);
  blade(-29,0,17,-21,5);
  blade(42,0,12,-34,5);

  // Hang thin remnants from actual ceiling teeth, clear of the player path.
  for (const [offset,length] of [[-9,29],[-8,16],[-5,43],[4,23],[7,35],[8,19]]) {
    let h = -1;
    while (h > -pocket.height && isDryIslandCave(pocket.x+offset,pocket.floor+h-1)) h--;
    if (h < -7) blade(offset*TILE,h*TILE-3,offset,length,5);
  }
  for (const [x,h] of [[-157,8],[-148,4],[-69,5],[89,6],[97,12],[107,4],[164,7]]) {
    blade(x,1,h*.45,-h,3);
    rect(x-6,-1,4,1,'#624337',g);
  }
}

export function drawDungeonCrystals(ctx, rect, polygon, world, bounds, time, reducedMotion) {
  if (world.grid || bounds.bottom <= 439 || bounds.top >= 612 ||
      bounds.right <= WEST_EXTENSION-32 || bounds.left >= WEST_EXTENSION+183 ||
      !ctx.canvas?.ownerDocument || typeof Path2D !== 'function') return;
  const {left,right,top,bottom,materials} = bounds;
  for (const pocket of pockets) {
    const {floor,radius,height} = pocket;
    const col = WEST_EXTENSION+pocket.x, first = col-radius, last = col+radius+1;
    if (bottom <= floor-height || top >= floor || right <= first || left >= last) continue;
    // The renderer replaces bounds on block edits or changes to visible tiles.
    let masks = clips.get(bounds);
    if (!masks) clips.set(bounds,masks=new Map());
    if (!masks.has(pocket)) {
      let path = null;
      for (let x=Math.max(first,left); x<Math.min(last,right); x++) {
        let start = -1;
        const end = Math.min(floor,bottom);
        for (let y=Math.max(floor-height,top); y<=end; y++) {
          if (y<end && !materials[(x-left)*(bottom-top)+y-top] && isDryIslandCave(x-WEST_EXTENSION,y)) {
            if (start<0) start=y;
          } else if (start>=0) {
            path ??= new Path2D();
            path.rect(x*TILE,start*TILE,TILE,(y-start)*TILE);
            start=-1;
          }
        }
      }
      masks.set(pocket,path);
    }
    const path = masks.get(pocket);
    if (!path) continue;
    let layer = layers.get(pocket);
    if (!layer) {
      layer = ctx.canvas.ownerDocument.createElement('canvas');
      layer.width = (last-first)*TILE;
      layer.height = height*TILE;
      const g = layer.getContext('2d');
      g.translate(layer.width/2,layer.height);
      paintPocket(g,rect,polygon,pocket);
      layers.set(pocket,layer);
    }
    ctx.save();
    ctx.clip(path);
    ctx.globalAlpha *= pocket.seam ? Math.min(.82, (pocket.light[2]-8)/44) : pocket.side ? .67 : .8;
    ctx.drawImage(layer,first*TILE,(floor-height)*TILE);
    // Ember flecks drift off the warmest seam, confined to its own opening.
    if (!pocket.side && !pocket.seam && !reducedMotion) {
      for (let i = 0; i < 12; i++) {
        const age = (time * (.12 + (i%3)*.026) + i*.381) % 1;
        ctx.globalAlpha = .58*Math.sin(Math.PI*age);
        const x = (col+.5)*TILE + (i*71)%143 - 72 + Math.sin(age*5+i)*5;
        rect(x,floor*TILE-48-age*105,1,1,'#ffb46c');
      }
    }
    ctx.restore();
  }
}
