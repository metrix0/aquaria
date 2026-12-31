// The same solar eye appears as a stamp in bronze, a cut in bone and a
// carving in marble. Keep it on the same pixel grid as the host material.
const eye = [
  '.......#.......',
  '...#...#...#...',
  '....#.....#....',
  '......###......',
  '....##...##....',
  '..##...#...##..',
  '##....###....##',
  '..##...#...##..',
  '....##...##....',
  '......###......',
  '.......#.......',
  '.....#####.....',
  '.......#.......',
  '......###......',
  '.......#.......',
];
const strokes = eye.flatMap((row, y) => Array.from(row.matchAll(/#+/g), m => [m.index - 7, y - 7, m[0].length]));

export function paintSunSeal(rect, x, y, size, gold, shade) {
  for (const [dx, dy, n] of strokes) rect(x+dx*size, y+(dy+1)*size, n*size, size, shade);
  for (const [dx, dy, n] of strokes) rect(x+dx*size, y+dy*size, n*size, size, gold);
}

export function drawSunSeal(ctx, x, y, size = 1, gold = '#efcb79', shade = '#523a29') {
  const previous = ctx.fillStyle;
  paintSunSeal((l,t,w,h,c) => {
    ctx.fillStyle = c;
    ctx.fillRect(l,t,w,h);
  }, x, y, size, gold, shade);
  ctx.fillStyle = previous;
}

// Wreck of a reed barque. Its upturned bow and split sun sail look unlike
// the plank ship near home. The swimmer can pass behind the broken spars.
export function drawSunBarque(rect, floor, time, poly) {
  const ink = '#162e3a', pitch = '#263e49', teal = '#347174', clay = '#785547';
  const ochre = '#af8055', gold = '#c7ad72', pale = '#ded0a1';
  const shape = (points, color) => poly(rect, points, color, 1);
  // Spar snapped at the deck, yard trailing below a strip of gold edging.
  shape([[-34,-14],[-66,-143],[-62,-140],[-59,-149],[-24,-15]],ink);
  shape([[-31,-26],[-62,-138],[-58,-131],[-26,-24]],ochre);
  shape([[-126,-110],[21,-144],[23,-140],[-124,-105]],ink);
  shape([[-125,-110],[21,-144],[22,-142],[-123,-108]],gold);
  shape([[-106,-109],[10,-136],[-6,-116],[-2,-110],[-20,-109],[-36,-92],
    [-21,-96],[-26,-82],[-53,-71],[-74,-55],[-69,-72],[-83,-63],[-79,-83],
    [-94,-78],[-89,-95]],teal);
  shape([[-105,-109],[9,-136],[4,-130],[-99,-105]],gold);
  shape([[-81,-110],[-84,-100],[-72,-80],[-80,-89],[-91,-99],[-90,-108]],'#54918a');
  shape([[-37,-121],[-5,-128],[-21,-119],[-28,-106],[-32,-115]],'#286065');
  paintSunSeal(rect,-55,-99,2,gold,ink);
  // Fragmented hull and lashings. Ends of the ribs protrude from the silt.
  for (let i=0;i<9;i++) {
    const x = i*16-117, top = -26 - Math.round(15*Math.sin(i*4)) - i*2;
    shape([[x,40],[x-7,top],[x-3,top+3],[x+1,top-1],[x+8,40]],pitch);
    rect(x-4,top+5,6,2,ochre);
  }
  shape([[-148,-47],[-138,-48],[-122,-18],[-82,-12],[-42,-28],[-16,-26],
    [-29,-14],[-6,-14],[-15,-9],[10,1],[-52,33],[-120,51],[-143,18]],ink);
  for (let i=0;i<6;i++) {
    const y = -14+i*8;
    shape([[-138,y-11],[-102,y],[-45,y-11],[-23-i*5,y-9],[-49,y-5],[-103,y+6],[-137,y-5]],i%2?clay:ochre);
    rect(-103,y+1,3,3,ink);
  }
  shape([[-143,-52],[-128,-40],[-127,-19],[-102,-9],[-46,-25],[-18,-25],[-47,-19],[-104,-2],[-136,-14]],gold);
  // Sun-bird figurehead with a stone eye and a hooked bill.
  shape([[-129,-12],[-144,-31],[-151,-57],[-166,-54],[-162,-65],[-141,-74],[-125,-82],
    [-130,-70],[-117,-72],[-140,-53]],ink);
  shape([[-132,-20],[-141,-34],[-148,-60],[-163,-57],[-158,-64],[-141,-70],[-130,-76],[-133,-65],[-141,-58]],ochre);
  shape([[-164,-57],[-158,-64],[-148,-66],[-149,-61]],pale);
  rect(-145,-66,6,5,ink);
  rect(-144,-65,3,2,'#92e9d3');
  for (const x of [-132,-115,-80,-58,-41]) {
    const y = floor(x);
    for (let j=0;j<3;j++) {
      const h = 12+((x*x+j*13)%20);
      for (let k=0;k<h;k+=2) rect(x+j*3+Math.round(3*Math.sin(k*.19+j+time*.6)),y-k-2,3,3,j===1?'#33706b':'#255658');
    }
  }

  // A collapsed explorer in a faded red mantle, still holding a split blade.
  const y = floor(48), x = 48;
  const box = (dx,dy,w,h,c) => rect(x+dx,y+dy,w,h,c);
  box(-10,-3,29,4,ink);
  box(-8,-12,10,10,'#6f3741');
  box(-6,-14,7,12,'#ac5950');
  box(-4,-12,7,10,ink);
  for(let i=0;i<3;i++) box(-4+i,-11+i*3,7,1,pale);
  box(-7,-20,8,8,ink);
  box(-6,-20,8,6,pale);
  box(-4,-14,5,2,gold);
  box(-5,-18,2,2,ink);
  box(-1,-18,2,2,ink);
  box(-8,-21,8,2,teal);
  box(-10,-20,12,1,gold);
  box(2,-5,7,2,pale);
  box(8,-4,7,2,gold);
  box(14,-5,4,4,clay);
  box(1,-10,2,4,pale);
  box(2,-8,5,2,gold);
  // Prongs converge around a loose turquoise shard suspended in the fork.
  for(let i=0;i<16;i++) {
    const spread = i<5?0:Math.round(3*Math.sin((i-5)*.27));
    const dx=i+3, dy=-2-2*i;
    for(const side of [-1,1]) {
      box(dx+spread*side,dy,3,3,ink);
      box(dx+spread*side,dy,1,2,i<5?ochre:gold);
    }
  }
  box(14,-25,2,5,'#78e3d0');
  box(5,-10,6,2,pale);
  box(6,-8,2,2,pale);
  for(const dx of [29,36,76,84,97]) rect(dx,floor(dx)-2,4,2,ochre);
}

// The silhouettes sit in parallax, never on a player's collision layer.
// Both depend on world time, so crews can see the same sighting.
const fade = t => Math.max(0, Math.min(1, t));
export function drawFarIsland(ctx, rect, width, surface, column, time, conditions) {
  if (surface < 0 || column > -190 || conditions.night || !['sunny','clear'].includes(conditions.atmosphere)) return;
  const mist = fade((Math.cos(time*.052)-.42)*2) * fade((-190-column)/80);
  const alpha = .48*mist*(1-conditions.rain)*(1-conditions.darkness);
  if (!(alpha>.005)) return;
  const anchor = width*.27 - (column+380)*.16;
  if (anchor > width+150) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  for (let i=-134;i<134;i+=2) {
    const dunes = 11+8*Math.sin(i*.04)+2*Math.sin(i*.17);
    const tall = 55-Math.abs(i+21)*1.23, small = 38-Math.abs(i-28)*1.2;
    const h = Math.round(Math.max(tall,small,dunes)*Math.min(1,(134-Math.abs(i))/35));
    if (h>0) rect(anchor+i,surface-h,2,h+1, tall>=dunes && i< -21 || small>=dunes && small>tall && i<28 ? '#997966' : '#605f65');
  }
  ctx.globalAlpha *= .7;
  for(const i of [-76,69,75,84]) {
    const h = 21 + Math.abs(i)%10;
    rect(anchor+i,surface-h,3,h,'#5c5761');
    rect(anchor+i-1,surface-h-2,5,3,'#5c5761');
    rect(anchor+i+1,surface-h-6,1,4,'#5c5761');
  }
  ctx.restore();
}

export function drawPassingGiant(ctx, polygon, rect, width, height, surface, column, time) {
  if (!time || column>790 || (column>-100 && column<175)) return;
  const t = time%107;
  if (t>22) return;
  const alpha = .43 * fade(t/3) * fade((22-t)/3) * fade(Math.max(-100-column,column-175)/50) * fade((790-column)/50);
  const y = surface+119+Math.sin(time*.4)*10;
  if (y+100<0 || y-100>height || alpha<.005) return;
  const dir = Math.floor(time/107)%2===0?1:-1;
  const x = width/2 + dir*(t/22-.5)*(width+590);
  const wave = dx => Math.sin(time*1.45 + dx*.019) * (2+32*(Math.max(0,-dx)/270)**2);
  const body = [[202,1],[178,-13],[162,-29],[132,-43],[88,-49],[0,-37],[-24,-62],
    [-65,-77],[-52,-47],[-54,-29],[-97,-19],[-152,-11],[-195,-9],[-232,-56],
    [-274,-76],[-247,-31],[-232,2],[-265,53],[-230,41],[-193,7],[-130,10],
    [-40,32],[13,36],[-16,61],[-70,82],[-10,77],[48,56],[78,35],[132,30],[177,12]];
  ctx.save();
  ctx.globalAlpha = alpha;
  polygon(body.map(([dx,dy])=>[x+dx*dir,y+dy+wave(dx)]),'#0b2e41');
  ctx.globalAlpha *= .48;
  for(let i=0;i<6;i++) {
    const dx=72+i*7;
    rect(x+dx*dir,y+wave(dx)+3-i,2,13-i,'#6bafab');
  }
  rect(x+150*dir,y-9+wave(150),4,2,'#c1efda');
  ctx.restore();
}
