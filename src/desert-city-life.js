const ink = '#302338', gold = '#efa345', gilt = '#ffdf84', cream = '#fff3cf';
const ruby = '#bc273f', jade = '#219f99', lapis = '#174565';
const robes = [
  [lapis, '#418ab3', ruby, '#d08551'], ['#852a4c', '#e85359', cream, '#b76b47'],
  ['#12606b', '#26b4a0', gilt, '#e99a68'], ['#60316e', '#ae548c', '#53d6cf', '#9e543c'],
  ['#d89761', cream, jade, '#bd6942'], ['#bd552e', '#f39739', '#94405f', '#e6a674'],
];

function box(c,x,y,w,h,color) {
  c.fillStyle = color;
  c.fillRect(Math.round(x),Math.round(y),w,h);
}

// All walkers and tradespeople share the same scale as the explorer. The feet
// stay on the road while the scarf, head and props follow the stride.
export function citizen(c,x,dir,outfit,t,stride=0,role='',attention=0,lamplight=0) {
  const [shade,cloth,scarf,skin] = robes[outfit];
  c.save();
  c.translate(Math.round(x),0);
  c.scale(dir,1);
  box(c,-7,-1,15,1,'#31182996');
  for (const side of [-1,1]) {
    const foot = Math.round(side*(2+stride));
    box(c,foot-1,-5,2,4,shade);
    box(c,foot-1,-2,3,2,ink);
  }
  c.translate(0, Math.round(-Math.abs(stride)*.42 + .38*Math.sin(t*2+x*.02)));
  box(c,-4,-14,9,11,ink);
  box(c,-3,-14,7,10,shade);
  box(c,0,-14,4,10,cloth);
  box(c,-4,-6,9,2,shade);
  box(c,-4,-5,9,1,gold);
  box(c,-3,-10,8,2,scarf);
  box(c,2,-10,2,2,gilt);
  c.save();
  if (role !== 'guard' && attention) c.translate(1,Math.round(2*attention));
  box(c,-3,-21,8,8,ink);
  box(c,-1,-20,6,6,skin);
  box(c,4,-17,2,2,skin);
  box(c,3,-18,1,Math.sin(t*2.5+x)>.985?1:2,ink);
  box(c,1,-15,3,1,'#7b372d');
  box(c,-2,-17,1,2,gilt);
  box(c,-4,-22,10,4,shade);
  box(c,-3,-23,8,3,scarf);
  box(c,-1,-24,5,2,scarf);
  box(c,-4,-21,7,2,scarf);
  box(c,-4,-20,10,1,gilt);
  box(c,3,-21,2,2,cloth);
  box(c,-4,-19,2,6,scarf);
  c.restore();
  box(c,-5,-14,9,2,scarf);
  box(c,-7,-14+Math.sin(t*3+x),3,2,scarf);
  const reach = Math.round(stride*.65);
  box(c,-3+reach,-13,4,5,cloth);
  box(c,-2+reach,-9,3,2,skin);
  if (role === 'guard') {
    box(c,6,-26,1,26,gold);
    box(c,5,-29,3,5,cream);
    box(c,6,-31,1,3,gilt);
    box(c,4,-24,5,1,gold);
    box(c,4,-12,3,3,skin);
    // A guard draws their shield to the chest in greeting.
    c.translate(Math.round(attention*3),-Math.round(attention*3));
    box(c,-6,-13,7,7,ink);
    box(c,-5,-14,5,9,gold);
    box(c,-5,-12,5,5,lapis);
    box(c,-4,-11,3,3,gilt);
  } else if (role === 'lute') {
    box(c,-2,-13,8,7,'#733b30');
    box(c,-1,-14,6,9,gold);
    box(c,-2,-12,8,5,'#ffb652');
    box(c,2,-12,3,3,ink);
    for(let i=0;i<5;i++) box(c,5+i,-12-i,2,2,'#b86836');
    box(c,8,-16,2,2,skin);
    box(c,10,-18,3,3,gilt);
    box(c,0,-12+Math.sin(t*10)*2,3,2,skin);
  } else if (role === 'dance') {
    // The tambourine follows the downbeat of the lute.
    const beat=Math.sin(t*10);
    const y=-18-Math.round(beat*4);
    box(c,3,y,3,-10-y,cloth);
    box(c,5,y,3,2,skin);
    box(c,7,y-3,6,7,'#894338');
    box(c,8,y-4,4,9,gold);
    box(c,6,y-2,8,5,gilt);
    box(c,8,y-2,4,5,'#d5613a');
    box(c,8,y-1,3,3,cream);
    box(c,5,y,2,1,cream);
    box(c,13,y-1,1,2,cream);
  } else if (role === 'basket') {
    box(c,-5,-28,11,4,'#914630');
    box(c,-6,-28,13,2,gold);
    for(let i=-4;i<=4;i+=2) box(c,i,-30+Math.abs(i)*.25,3,3,i%4?ruby:'#ff763d');
  } else if (lamplight > 0) {
    box(c,4,-12,4,2,skin);
    c.globalAlpha *= lamplight;
    const y = -10 + Math.round(stride*.5);
    box(c,7,y-2,1,5,ink);
    box(c,5,y,5,6,'#99402f');
    box(c,6,y+1,3,4,'#ff8b37');
    box(c,6,y+1,2,3,'#fff99c');
    box(c,4,y-1,7,7,'#ff942c38');
  } else if (!stride) {
    const wave = Math.sin(t*2+x);
    box(c,4,-13,2,4,cloth);
    box(c,5,-11-Math.max(0,wave)*3,3,3,skin);
  }
  c.restore();
}

export function silkMarket(c,x,t,attention) {
  c.save();
  c.translate(x,0);
  box(c,-35,-39,70,37,'#412537');
  for (const x of [-36,32]) {
    box(c,x,-48,4,48,'#794035');
    box(c,x+1,-47,1,47,gold);
    box(c,x-1,-48,6,3,gilt);
  }
  for(let i=0;i<6;i++) {
    const x = i<3 ? -29+i*5 : i*5+1;
    box(c,x,-35,4,21,robes[i][1]);
    box(c,x,-31,4,1,gilt);
    box(c,x,-19,4,2,gold);
  }
  c.save();
  c.translate(0,-4);
  citizen(c,8,-1,3,t,0,'seller',attention);
  c.restore();
  box(c,-34,-11,68,11,'#693244');
  box(c,-35,-12,70,3,gold);
  box(c,-35,-12,70,1,cream);
  for(let x=-26;x<30;x+=13) {
    box(c,x-5,-8,11,7,lapis);
    box(c,x-3,-7,7,5,jade);
    box(c,x-1,-7,3,5,gold);
    box(c,x-2,-6,5,3,gilt);
  }
  // Rolled charts, cobalt, a breath flask, kelp and a coil of rope.
  for(let i=0;i<3;i++) {
    box(c,-32+i*3,-18-i,2,6+i,cream);
    box(c,-32+i*3,-15,2,1,ruby);
    box(c,-20+i*3,-15-i%2*2,3,4,'#507cd4');
    box(c,-20+i*3,-15-i%2*2,2,1,'#a1f0ff');
    box(c,14+i*2,-18+i%2*2,2,6,'#7ac565');
  }
  box(c,-8,-17,6,5,jade);
  box(c,-7,-19,4,3,'#97f6ed');
  box(c,-7,-20,4,2,gold);
  box(c,-7,-16,2,2,cream);
  box(c,23,-17,8,5,gold);
  box(c,24,-18,6,7,gold);
  box(c,25,-16,4,3,'#8e4130');
  box(c,-41,-46,82,3,'#772a3b');
  for(let i=0;i<10;i++) {
    const x=-40+i*8, y=-35+Math.round(Math.sin(t*2+i));
    box(c,x,-44,8,10,i%2?ruby:'#fcc476');
    box(c,x+1,-43,6,6,i%2?'#ec4557':cream);
    box(c,x,y-2,8,5,i%2?'#8e2846':'#da8752');
    box(c,x+1,y+2,6,2,i%2?ruby:'#ffda8b');
    box(c,x+3,y+4,2,2,gilt);
  }
  for(const x of [-39,39]) {
    box(c,x,-36,1,12,gold);
    box(c,x-3,-25,7,8,'#7c3430');
    box(c,x-2,-24,5,6,'#ff8532');
    box(c,x-1,-24,2,5,'#fff5a4');
    box(c,x-2,-17,5,1,gold);
  }
  c.restore();
}

export function caravan(c,x,t,dir,attention) {
  c.save();
  c.translate(x,0);
  c.scale(dir,1);
  box(c,-20,-1,46,1,'#271b3b80');
  for (const leg of [-14,-9,9,14]) {
    box(c,leg,-20,3,19,leg%2?'#a06543':'#da8b47');
    box(c,leg,-9,4,3,'#a25a37');
    box(c,leg,-2,5,2,ink);
  }
  box(c,-18,-27,36,11,'#a25a37');
  box(c,-16,-29,34,11,'#e49951');
  box(c,-11,-33,18,9,'#de8743');
  box(c,-6,-35,10,4,'#fbb557');
  box(c,-19,-26,2,13,'#a25a37');
  box(c,-20,-15,3,6,ink);
  box(c,-13,-29,24,13,ruby);
  box(c,-12,-27,22,9,gold);
  box(c,-11,-26,20,7,lapis);
  for(let i=-10;i<11;i+=5) {
    box(c,i,-25,3,5,jade);
    box(c,i+1,-24,1,3,gilt);
    box(c,i,-16,2,3,gold);
  }
  box(c,-9,-36,7,12,'#a56033');
  box(c,-9,-34,7,2,gilt);
  box(c,1,-35,8,11,'#edb162');
  box(c,1,-33,8,2,'#914330');
  const bend=Math.round(2*Math.sin(t*1.4)+4*attention);
  for(let i=0;i<10;i++) {
    box(c,12+i,-26-i+bend*i/9,7,9,'#c37840');
    box(c,13+i,-26-i+bend*i/9,5,7,'#f3b066');
  }
  c.translate(23,-34+bend);
  box(c,-1,-5,3,5,'#fbb661');
  box(c,-2,-2,9,7,'#f1ac5b');
  box(c,4,1,9,5,'#e8b278');
  box(c,10,2,2,1,ink);
  box(c,3,0,2,2,ink);
  box(c,6,5,6,1,'#925239');
  box(c,6,0,2,6,ruby);
  box(c,-3,5,10,2,jade);
  box(c,-4,7,8,2,ruby);
  box(c,3,8,3,4,gilt);
  c.restore();
}

// Share one detailed date palm across the approaches, gardens and baths.
let palm;
export function pottedPalm(c,x) {
  palm ??= paintPalm(c.canvas);
  c.drawImage(palm,x-32,-62);
}
function paintPalm(canvas) {
  const layer=canvas.ownerDocument.createElement('canvas');
  layer.width=64; layer.height=62;
  const c=layer.getContext('2d');
  c.translate(32,62);
  for(let j=0;j<16;j++) {
    const x=Math.sin(j*.24)*3;
    box(c,x-2,-12-j*2,5,3,'#88402f');
    box(c,x-2,-12-j*2,3,2,'#e4a357');
  }
  for(const d of [-1,1]) for(let j=0;j<4;j++) {
    for(let i=0;i<14;i++) {
      const x=d*i*(2.1-j*.34);
      const y=-41-Math.sin(i*.18)*(9+j*3)+i*(1.3-j*.57);
      box(c,x-1,y,4,4,'#0b534c');
      box(c,x,y,3,3,j%2?'#27894c':'#1e7360');
      box(c,x,y,2,1,j%2?'#a2c55e':'#58ac65');
      if(i%2) box(c,x,y+3,2,2,'#216c51');
    }
    box(c,d*3+j,-41+j,3,3,j%2?'#bb522d':'#f3a537');
  }
  box(c,-7,-12,14,11,'#87372f');
  box(c,-6,-11,9,11,'#d9663a');
  box(c,-9,-13,18,4,gold);
  box(c,-8,-12,16,2,gilt);
  box(c,-7,-7,14,3,lapis);
  for(let i=-5;i<6;i+=4) box(c,i,-7,2,3,jade);
  return layer;
}

export function cat(c,x,t,viewer) {
  c.save();
  c.translate(x,0);
  const alert=Math.abs(viewer-x)<52;
  if (alert && viewer<x) c.scale(-1,1);
  box(c,-5,-5,11,4,'#ffc978');
  box(c,-4,-2,8,2,'#c06b38');
  c.translate(0,alert?-1:1);
  box(c,2,-8,6,6,cream);
  box(c,2,-10,2,3,'#f19852');
  box(c,6,-10,2,3,'#f19852');
  box(c,4,-6,1,1,ink);
  box(c,7,-6,1,1,ink);
  for(let i=0;i<5;i++) box(c,-5-i,-5-i*(alert?1.5:.6)+Math.sin(t*3)*i*.5,2,2,'#f59842');
  c.restore();
}
