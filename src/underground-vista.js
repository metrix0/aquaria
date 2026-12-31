import { TILE, WEST_EXTENSION, noise } from './world/generation.js';
import { isDryIslandCave } from './world/island-cave.js';

const first = 348, last = 610;
const originX = (WEST_EXTENSION - 52) * TILE;
const originY = first * TILE;
const masks = new WeakMap();
const layers = new WeakMap();

// tileBounds is reused until the camera crosses a tile or a block changes.
// Keep the vista behind the original cave openings, including their ledges.
// Tunnels carved by the player retain the rock wall and its mineral seams.
export function openings(bounds) {
  if (typeof Path2D !== 'function') return null;
  if (masks.has(bounds)) return masks.get(bounds);
  const { left, right, top, bottom, materials } = bounds;
  const start = Math.max(left, WEST_EXTENSION - 52);
  const end = Math.min(right, WEST_EXTENSION + 178);
  let mask = null;
  for (let y = Math.max(first, top); y < Math.min(bottom, last + 1); y++) {
    let run = -1;
    for (let x = start; x <= end; x++) {
      if (x < end && !materials[(x-left)*(bottom-top) + y-top] && isDryIslandCave(x-WEST_EXTENSION, y)) {
        if (run === -1) run = x;
      } else if (run !== -1) {
        mask ??= new Path2D();
        mask.rect(run*TILE, y*TILE, (x-run)*TILE, TILE);
        run = -1;
      }
    }
  }
  masks.set(bounds, mask);
  return mask;
}

function polygon(g, color, ...points) {
  g.fillStyle = color;
  g.beginPath();
  for (let i = 0; i < points.length; i += 2) g.lineTo(Math.round(points[i]), Math.round(points[i+1]));
  g.closePath();
  g.fill();
}

function halo(g, x, y, r, color) {
  const light = g.createRadialGradient(x, y, 0, x, y, r);
  light.addColorStop(0, color);
  light.addColorStop(1, color.slice(0,7) + '00');
  g.fillStyle = light;
  g.fillRect(x-r, y-r, 2*r, 2*r);
}

// Stepped arch intrados, broken parapets, paired lancets and a few surviving
// votive lights. The piers continue into the atmospheric haze below the span.
function arcade(g, left, y, count, span, drop, far) {
  const stone = far ? '#34395a' : '#1b1a32';
  const lip = far ? '#52608a' : '#444365';
  const pier = Math.round(span*.11);
  const rise = Math.round(span*.62);
  for (let i = 0; i <= count; i++) {
    const x = left + i*span;
    if (i !== count) {
      g.fillStyle = stone;
      g.fillRect(x,y,span,5);
      for (let j = 0; j < span/2; j += 2) {
        // Segment a lancet vault into two-pixel courses.
        const t = 1 - 2*j/span;
        const h = Math.round(rise * (1-Math.sqrt(1-t*t)));
        g.fillRect(x+j,y+5,2,h);
        g.fillRect(x+span-j-2,y+5,2,h);
      }
      g.fillStyle = lip;
      g.fillRect(x,y,span,1);
      for (let j = 1; j < span; j += 4) {
        if (noise(x+j,y) > .3) g.fillRect(x+j,y-2,2,2);
      }
    }
    const height = drop + Math.floor(noise(x,y)*19);
    const shaft = g.createLinearGradient(0,y,0,y+height);
    shaft.addColorStop(.46,stone);
    shaft.addColorStop(1,stone+'00');
    g.fillStyle = shaft;
    g.fillRect(x-pier,y-6,2*pier,height+6);
    g.fillStyle = stone;
    g.fillRect(x-pier-2,y-5,2*pier+4,3);
    g.fillRect(x-pier-2,y+rise-10,2*pier+4,4);
    g.fillStyle = lip;
    g.fillRect(x-pier,y-6,1,rise);
    g.fillRect(x-pier-2,y+rise-10,2*pier+4,1);
    if (far) continue;
    polygon(g, stone, x-pier,y-6, x,y-19, x+pier,y-6);
    for (const dx of [-3,1]) {
      g.fillStyle = '#49456c';
      g.fillRect(x+dx,y+6,2,12);
    }
    if (noise(x,y,54) > .52) {
      halo(g,x,y-6,16,'#faaf6c80');
      g.fillStyle = '#ffc383';
      g.fillRect(x-1,y-8,2,4);
    }
  }
}

function spire(g, x, y, height, w, lean, far) {
  const tip = x+lean, apex = y-height;
  const ridge = x+lean*.65, shoulder = apex+height*.34;
  const glow = !far && noise(x,y,816) > .53;
  const face = far ? '#754254' : glow ? '#ab5545' : '#663946';
  const cap = far ? '#a25756' : glow ? '#ee955b' : '#985257';
  polygon(g, far ? '#46304a' : '#281d39',
    x-w,y, ridge-w,shoulder, tip,apex, ridge+w,shoulder+5, x+w,y);
  polygon(g, face, x-w,y, ridge-w,shoulder, tip,apex, ridge,shoulder+5, x-2,y);
  polygon(g, cap, ridge-w,shoulder, tip,apex, ridge,shoulder+5);
  polygon(g, '#27183186', x-w,y, ridge,shoulder+5, x-2,y);
  if (glow) {
    halo(g,tip,apex,2*w,'#ff952f43');
    polygon(g,'#ffbf73',ridge-w,shoulder, tip,apex, ridge-w+2,shoulder-1);
    polygon(g,'#db7851',x-2,y, ridge,shoulder+5, ridge+2,shoulder+6);
  }
}

// Painted once at half resolution. A single continuous panorama per plane
// avoids texture seams, random changes on resize and hard biome switches.
function panorama(canvas, far) {
  const depth = far ? .28 : .56;
  const vertical = far ? .44 : .74;
  const pad = far ? 210 : 128;
  const image = canvas.ownerDocument.createElement('canvas');
  const width = image.width = Math.ceil(230*TILE*depth/2) + 2*pad;
  const height = image.height = Math.ceil((last-first+1)*TILE*vertical/2) + 2*pad;
  const g = image.getContext('2d');
  const row = r => pad + Math.round((r-first)*TILE*vertical/2);
  if (far) {
    const mist = g.createLinearGradient(0,row(348),0,row(610));
    for (const [r,c] of [[348,'#282745'],[388,'#48567c'],[441,'#393d62'],[465,'#494268'],
        [490,'#612f49'],[535,'#391e40'],[578,'#643446'],[610,'#2b203e']]) {
      mist.addColorStop((r-first)/(last-first),c);
    }
    g.fillStyle = mist;
    g.fillRect(0,0,width,height);
    // Light leaks through fractures high above the colonnades.
    for (let x = 0; x < width; x += 103) {
      const y = row(351 + noise(x,37)*95);
      halo(g,x,y,138,'#88b1f067');
      for (let j = 0; j < 3; j++) {
        const edge = x+j*13;
        polygon(g,'#b3dbff14',edge+68,y-153, edge+72+5*j,y-153, edge-37+8*j,y+155, edge-49,y+155);
      }
    }
    for (let x = 0; x < width; x += 18) {
      const y = row(353+noise(x,44)*99);
      const w = 3+Math.floor(noise(x,47)*6);
      const tower = g.createLinearGradient(0,y,0,y+111);
      tower.addColorStop(0,'#353559bb');
      tower.addColorStop(1,'#35355900');
      g.fillStyle = tower;
      g.fillRect(x-w,y,2*w,112);
      polygon(g,'#373c64aa',x-w,y,x,y-4*w,x+w,y);
      g.fillStyle = '#9fb8d995';
      g.fillRect(x-2,y+3,1,5);
      g.fillRect(x+1,y+3,1,5);
    }
    for (const r of [361,394,425,457]) arcade(g,-11,row(r),Math.ceil(width/30)+1,30,106,true);
  } else {
    // Split and offset the nearer spans to leave long views into the valley.
    arcade(g,180,row(366),8,65,153,false);
    arcade(g,806,row(413),7,69,161,false);
    arcade(g,72,row(390),10,56,148,false);
    arcade(g,603,row(443),12,65,179,false);
    arcade(g,124,row(458),7,63,151,false);
  }
  for (let i = 0; i < 5; i++) {
    const y = row(493 + i*32);
    const spacing = far ? 61 : 154;
    const reef = [];
    for (let x = 0; x < width; x += spacing) {
      const root = x + Math.floor((.24+.52*noise(i,x))*spacing);
      const base = y+Math.round(26*noise(x,i,30));
      const lip = Math.floor(spacing*.22);
      reef.push(root-lip,base-13, root-8,base-19, root,base-32, root+lip,base-17);
      if (far) halo(g,root,base,85,'#f778434f');
      const size = far ? 60 : 98;
      for (let j = -1; j <= 1; j++) {
        const h = size*(.96 + noise(x,i,j)*.68 - Math.abs(j)*.46);
        spire(g,root+j*9,base,h,Math.round(h*.117),j*h*.36+(noise(x,i)-.5)*24,far);
      }
    }
    if (!far) {
      // Landmark spires rise through the haze between the smaller growths.
      const giants = [[], [[94,32,-35]], [[4,39,28],[116,35,41]], [[33,36,-49]], []];
      for (const [col, reach, lean] of giants[i]) {
        const x = pad + Math.round((col+52)*TILE*depth/2);
        spire(g,x,y+16,Math.round(reach*TILE*vertical/2),21,lean,false);
      }
    }
    // Shafts of orange mist separate overlapping tiers of rock.
    const haze = g.createLinearGradient(0,y-8,0,y+75);
    haze.addColorStop(.26,far ? '#50253f' : '#291a30');
    haze.addColorStop(.61,far ? '#a85243bc' : '#7035437a');
    haze.addColorStop(1,'#98434500');
    polygon(g,haze,0,y-22,...reef,width,y-23,width,y+97,0,y+97);
  }
  return { image, pad, depth, vertical };
}

export function drawUndergroundVista(ctx, world, camera, bounds) {
  if (bounds.bottom <= first || bounds.top > last || bounds.left >= WEST_EXTENSION+178 ||
      bounds.right <= WEST_EXTENSION-52 || typeof Path2D !== 'function' || !ctx.canvas?.ownerDocument) return;
  const mask = openings(bounds);
  if (!mask) return;
  let planes = layers.get(ctx.canvas);
  if (!planes) {
    planes = [panorama(ctx.canvas,true), panorama(ctx.canvas,false)];
    layers.set(ctx.canvas, planes);
  }
  const cx = camera.x + camera.width*.5 - originX;
  const cy = camera.y + camera.height*.5 - originY;
  ctx.save();
  ctx.clip(mask);
  ctx.imageSmoothingEnabled = false;
  for (const { image, pad, depth, vertical } of planes) {
    const x = originX + Math.round(cx*(1-depth)) - 2*pad;
    const y = originY + Math.round(cy*(1-vertical)) - 2*pad;
    ctx.globalAlpha = .75;
    ctx.drawImage(image,x,y,image.width*2,image.height*2);
  }
  ctx.restore();
}
