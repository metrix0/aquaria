import { drawGemGrowth } from './gem-growth-art.js';
import { UNDERGROUND_TIMING } from './gameplay/enemies/underground.js';

const ink = '#181425', iron = '#39364e', steel = '#676780', rim = '#b5bfd0';
const bronze = '#8b513b', gold = '#ecab55', sun = '#fff1b4', ember = '#ff6537';

function halo(ctx, x, y, radius, color) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, radius);
  g.addColorStop(0, color + '80');
  g.addColorStop(1, color + '00');
  ctx.fillStyle = g;
  ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}

function crystal(ctx, rect, poly, mob, t) {
  const charging = mob.windup > 0, jumping = mob.dash > 0;
  const open = !mob.awakened ? 0 : jumping ? 8 : charging ? 1 : 4;
  if (open) {
    const kick = jumping ? 3 : Math.round(Math.sin(t * 13) * 2);
    for (const d of [-1, 1]) {
      poly([[d*3,-7],[d*9,-8],[d*(11+kick),-2],[d*13,0],[d*8,0],[d*6,-4]], iron);
      rect(d*9-1,-7,2,3,ember);
    }
    rect(-7,-7-open,16,7+open,ink);
    rect(-6,-5-open,14,4+open,'#6c1932');
    rect(-6,-3,15,2,bronze);
    for (let x=-4; x<=8; x+=4) poly([[x,-3],[x+3,-3],[x+2,-6]],gold);
  }
  ctx.save();
  ctx.translate(0, -open);
  drawGemGrowth(poly, rect, {
    gem: 'orange-gem', width: 1, height: 20, leftTx: -.5, tx: Math.floor(mob.homeX / 16), floor: 0
  }, 20);
  if (open) {
    poly([[-8,-6],[0,-10],[10,-7],[8,0],[-7,0]],bronze);
    poly([[-7,-6],[0,-10],[8,-8],[-2,-7]],'#e77b37');
    for (let x=-4; x<=8; x+=4) poly([[x-1,0],[x+2,0],[x+1,Math.min(4,open)]],sun);
    rect(-6,-6,15,5,ink);
    rect(-3,-5,4,2,charging ? sun : ember);
    rect(5,-5,3,2,charging ? sun : ember);
    if (charging) halo(ctx, 4, -4, 16, ember);
  } else if (Math.sin(t*1.8) > .985) rect(1,-4,3,1,sun);
  ctx.restore();
}

function stalker(ctx, rect, poly, mob, t) {
  const hanging = !mob.awakened, striking = mob.biteTimer > 0 || (!hanging && !mob.grounded);
  if (hanging) {
    if (mob.windup > 0) {
      const fall = 1 - mob.windup / .48;
      for (let i=0; i<4; i++) rect((i%2 ? -6 : 4) + i, i*6 + fall*fall*22, 2, 2, i%2 ? rim : ember);
    }
    ctx.translate(0,-14);
    ctx.scale(1,-1);
  }
  const step = hanging ? 0 : Math.sin(t*15)*2;
  // Sickle legs lift away from the roof in pairs before the drop.
  for (const d of [-1,1]) {
    for (let i=0; i<3; i++) {
      const knee = d * (8+i*3);
      const end = knee + d*(striking ? 7 : 3) + (i%2 ? -step : step);
      const lift = mob.windup > 0 ? -i*2 : 0;
      poly([[d*3,-7],[knee,-14+i],[end, lift],[knee,-10+i],[d*3,-4]],i===2 ? '#92778f' : steel);
      rect(knee-1,-13+i,2,2,i===2 ? gold : rim);
    }
  }
  poly([[-11,-9],[-7,-14],[1,-12],[8,-9],[10,-3],[2,-2],[-6,-4]],ink);
  poly([[-10,-9],[-6,-13],[2,-10],[-3,-6]],'#785074');
  poly([[-9,-10],[-6,-12],[-2,-11],[-7,-9]],'#c29ba8');
  rect(-2,-10,12,6,iron);
  rect(0,-9,10,4,ink);
  for (let i=0; i<3; i++) rect(1+i*3,-8,2,2,mob.windup > 0 ? sun : '#ff6149');
  if (mob.windup > 0) halo(ctx, 5, -7, 14, ember);
  for (const x of [2,7]) {
    if (hanging) poly([[x,-9],[x+3,-9],[x+2,-14]],sun);
    else poly([[x,-5],[x+3,-5],[x+(striking ? 6 : 1),0]],sun);
  }
}

function keeper(ctx, rect, poly, mob, t) {
  const lift = mob.windup > 0 ? Math.round(12*(1-mob.windup/.72)) : 0;
  const sway = Math.round(Math.sin(t*4)*2), bright = lift > 4 || mob.shock > 0;
  const x = 15+sway, y = -14-lift;
  const flame = bright ? sun : '#71ffe9';
  if (mob.shock > 0) {
    const radius = UNDERGROUND_TIMING.pulseRadius*(1-mob.shock/UNDERGROUND_TIMING.pulseDuration);
    ctx.beginPath();
    ctx.arc(0,-17,Math.max(0,radius),0,Math.PI*2);
    ctx.fillStyle = '#a0ffe823';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#9affdf';
    ctx.stroke();
    for (let i=0; i<12; i++) rect(Math.cos(i* Math.PI/6)*radius-1, Math.sin(i*Math.PI/6)*radius-18, 2, 2, sun);
  }
  const step = Math.abs(mob.dx)>2 ? Math.round(Math.sin(t*9)*3) : 0;
  rect(-6+step,-7,5,7,iron);
  rect(1-step,-7,6,7,steel);
  poly([[-7,-23],[6,-23],[10,-3],[5,-5],[2,-2],[-4,-5],[-12+sway,-2],[-8,-12]],'#222039');
  poly([[-6,-21],[4,-23],[1,-14],[-8+sway,-6]],'#365865');
  poly([[1,-21],[5,-21],[7,-5],[0,-8]],'#468381');
  poly([[-7,-18],[-3,-16],[-10+sway,-6]],'#51867e');
  poly([[-7,-20],[-4,-19],[-5,-14],[-7,-10],[-9,-13]],iron);
  rect(-8,-14,3,2,bronze);
  rect(-9,-12,3,3,rim);
  rect(2,-18,1,10,gold);
  rect(-6,-14,12,2,bronze);
  rect(1,-14,3,2,gold);
  // Hooked hood with a hollow brass mask.
  poly([[-10,-22],[-6,-31],[1,-35],[9,-28],[8,-22],[-2,-19]],'#457177');
  poly([[-8,-23],[-6,-31],[1,-35],[-3,-29]],'#80aa9d');
  poly([[-11,-22],[-4,-27],[-5,-22],[1,-20],[-5,-19]],'#284358');
  poly([[-4,-24],[1,-32],[8,-28],[7,-21],[1,-19]],ink);
  rect(-1,-28,9,1,gold);
  rect(1,-26,2,2,flame);
  rect(6,-26,2,2,flame);
  rect(1,-22,6,2,bronze);
  rect(-7,-22,4,4,gold);
  poly([[5,-21],[x,-24-lift],[x,-21-lift],[7,-17]],steel);
  rect(x-2,y-11,4,4,sun);
  rect(x,y-7,1,5,gold);
  halo(ctx,x,y,bright ? 31 : 20,bright ? gold : '#43f4ce');
  rect(x-5,y-5,11,2,bronze);
  rect(x-3,y-6,7,1,gold);
  rect(x-4,y-4,9,8,iron);
  rect(x-3,y-3,7,6,bright ? gold : '#21aaaa');
  rect(x-2,y-2,5,4,flame);
  rect(x,y-3,1,6,'#fffce2');
  rect(x-4,y+4,9,1,gold);
  rect(x-1,y+5,3,2,bronze);
  rect(x,y+7,1,2,flame);
}

// A common suit of ribbed plate connects the living jailers to their monarch.
function plate(rect, poly, mob, t, royal) {
  const stride = mob.dash > 0 && royal ? 7 : Math.abs(mob.dx)>2 ? Math.round(Math.sin(t*9)*4) : 0;
  const trim = royal ? gold : rim;
  for (const d of [-1,1]) {
    const x = d*(6+stride);
    rect(x-4,-13,8,12,ink);
    rect(x-3,-12,6,9,steel);
    rect(x-2,-9,4,3,iron);
    rect(x+2,-9,1,5,trim);
    rect(x-4,-4,10,4,iron);
    rect(x-2,-3,8,1,steel);
  }
  poly([[-11,-30],[11,-30],[9,-18],[13,-9],[2,-12],[-13,-8],[-9,-18]],ink);
  poly([[-10,-29],[11,-29],[8,-17],[1,-14],[-8,-17]],iron);
  for (let i=0; i<3; i++) {
    const y = -28+i*4;
    poly([[-7,y],[3,y+2],[9,y-1],[8,y+1],[3,y+5],[-7,y+2]],steel);
    rect(3,y+2,3,1,trim);
  }
  rect(-8,-16,17,3,bronze);
  rect(0,-16,5,4,trim);
  rect(1,-15,3,2,ink);
  for (const d of [-1,1]) {
    const x = d*10;
    rect(x-3,-26,6,11,iron);
    poly([[x-6,-24],[x-4,-30],[x+2,-33],[x+6,-29],[x+6,-24]],ink);
    poly([[x-5,-25],[x-3,-30],[x+2,-32],[x+5,-29],[x+5,-25]],steel);
    rect(x-4,-26,9,2,trim);
    rect(x,-30,4,1,rim);
    rect(x-2,-27,2,2,bronze);
  }
}

function knight(ctx, rect, poly, mob, t) {
  const charging = mob.windup > 0, casting = mob.dash > 0;
  // Broken plume, visor and a single shackled pauldron.
  poly([[1,-38],[-5,-43],[-12,-42],[-17,-34],[-9,-38],[-4,-36]],'#973b46');
  rect(-10,-42,6,1,'#e46653');
  plate(rect,poly,mob,t,false);
  rect(-5,-39,15,11,ink);
  rect(-4,-40,13,5,steel);
  rect(-2,-41,9,1,rim);
  rect(-4,-37,15,2,rim);
  rect(-3,-40,3,11,iron);
  rect(1,-34,8,2,charging ? sun : '#ff6045');
  rect(5,-39,2,10,bronze);
  for (let x=1; x<=9; x+=2) rect(x,-31,1,3,steel);
  for (let i=0; i<5; i++) {
    rect(-12+i*4,-26+i*2,5,4,ink);
    rect(-11+i*4,-25+i*2,3,2,gold);
  }

  const dx = (mob.dashDx ?? 0)*(mob.facing || 1), dy = mob.dashDy ?? 0;
  const extension = casting ? Math.sin(Math.PI*mob.dash/UNDERGROUND_TIMING.chainDuration) : 0;
  const x = casting ? dx*extension : charging ? 11 : 17;
  const y = casting ? dy*extension : charging ? -4 : 10+Math.sin(t*3);
  ctx.translate(0,-20.5);
  if (charging) {
    // A few sparks following the locked trajectory show which way to dodge.
    for (let i=1; i<=9; i++) {
      const p = i/10;
      rect(dx*p,dy*p,2,1,p<1-mob.windup/.62 ? sun : '#db8d6177');
    }
  }
  const links = Math.max(2,Math.ceil(Math.hypot(x-9,y)/4));
  for (let i=0; i<links; i++) {
    const u = i/links, sx = 9+(x-9)*u, sy = u*y+Math.sin(u*Math.PI)*(casting ? 2 : 7);
    rect(sx-2,sy-2,5,4,ink);
    rect(sx-1,sy-1,3,2,i%2 ? rim : gold);
    if (i%2) rect(sx,sy,1,1,iron);
  }
  ctx.translate(Math.round(x),Math.round(y));
  ctx.rotate(charging || casting ? Math.atan2(dy,dx) : Math.PI/2);
  if (charging || casting) halo(ctx,0,0,14,ember);
  poly([[-8,-8],[2,-6],[10,0],[2,6],[-8,8],[-3,3],[-6,0],[-3,-3]],iron);
  poly([[-8,-8],[2,-5],[10,0],[1,-2],[-3,-2]],rim);
  poly([[-8,8],[-3,2],[2,2],[10,0],[1,5]],gold);
  rect(-3,-2,6,4,charging || casting ? sun : ember);
}

function king(ctx, rect, poly, mob, t) {
  const waiting = !mob.awakened, enraged = mob.health <= mob.maxHealth/2;
  const charging = mob.windup > 0, lunging = mob.dash > 0, slamming = mob.shock > 0;
  const fire = enraged ? '#ff453d' : '#ffb84e';
  const tail = lunging ? -32 : -20+Math.round(Math.sin(t*3)*2);
  poly([[-15,-32],[8,-32],[14,-4],[1,-8],[-11,-2],[tail+4,-6],[tail,-3]],'#46203d');
  poly([[-13,-30],[-6,-23],[tail+4,-7],[tail,-3]],'#a53746');
  poly([[-15,-30],[-13,-28],[tail+1,-6],[tail,-4]],bronze);
  ctx.save();
  if (waiting) ctx.scale(1,.8);
  else if (lunging) ctx.rotate(.12);
  plate(rect,poly,mob,t,true);
  poly([[-17,-32],[-10,-39],[0,-34],[13,-38],[17,-30],[3,-24]],'#9e3742');
  poly([[-17,-32],[-3,-29],[3,-26],[17,-30],[4,-24]],gold);
  poly([[-16,-32],[-10,-38],[-8,-36],[-11,-31]],'#de5750');
  poly([[-10,-34],[-6,-36],[8,-34],[4,-30]],'#672342');
  rect(-15,-29,2,2,sun);
  rect(-12,-27,2,2,gold);
  rect(12,-28,2,2,sun);
  poly([[-5,-30],[-1,-26],[-8,-17],[-12,-11]],'#922b49');
  rect(0,-29,6,6,bronze);
  rect(1,-28,4,4,waiting ? steel : fire);
  rect(-8,-44,19,11,ink);
  rect(-7,-41,4,8,iron);
  rect(-2,-40,12,2,waiting ? iron : fire);
  rect(4,-42,2,6,ink);
  for (let i=0; i<4; i++) rect(3*i,-36,1,3,bronze);
  if (!waiting) halo(ctx,4,-38,charging || enraged ? 21 : 9,fire);
  // The middle point of the crown is a separate, floating shard.
  const float = waiting ? 0 : Math.round(1.5*Math.sin(t*3));
  poly([[-9,-40],[-13,-52],[-4,-45],[0,-51],[5,-45],[13,-52],[10,-41]],bronze);
  poly([[-9,-43],[-12,-51],[-5,-45],[0,-50],[5,-45],[13,-52],[9,-44],[0,-42]],gold);
  poly([[-3,-45],[0,-50],[0,-42]],sun);
  poly([[0,-42],[0,-50],[4,-45]],bronze);
  rect(-7,-45,2,2,sun);
  rect(7,-45,2,2,sun);
  rect(-9,-43,20,1,sun);
  poly([[0,-57+float],[3,-54+float],[0,-51+float],[-3,-54+float]],waiting ? bronze : fire);
  if (enraged && !waiting) for (let i=0; i<6; i++) {
    const v = (t*.9+i*.31)%1;
    rect(-13+i*5,-36-23*v,1,2,i%2 ? gold : fire);
  }
  ctx.restore();

  if (slamming || (charging && mob.pendingBurst)) {
    const r = slamming ? UNDERGROUND_TIMING.waveRadius*(1-mob.shock/UNDERGROUND_TIMING.waveDuration) : 0;
    for (const d of [-1,1]) {
      if (slamming) {
        const x = d*r;
        halo(ctx,x,-3,18,fire);
        poly([[x-d*13,0],[x-d*6,-9],[x-d*3,-4],[x+d*3,-15],[x+d*6,-4],[x+d*11,-7],[x+d*9,0]],fire);
        poly([[x-d*6,0],[x+d*2,-10],[x+d*4,0]],sun);
      } else for (let i=1; i<=5; i++) rect(d*i*9, -2, 6, 2, i%2 ? fire : gold);
    }
  }
  // Plant or raise the sword for the fissures. Draw it back for the running cut.
  ctx.translate(waiting ? 5 : charging && !mob.pendingBurst ? -9 : 11,
    waiting || slamming ? -23 : charging && mob.pendingBurst ? -34 : -19);
  ctx.rotate(lunging ? -1.6 : charging && !mob.pendingBurst ? 1.95 : waiting || charging || slamming ? 0 : -.65);
  rect(-2,-10,4,12,ink);
  rect(-1,-10,2,11,bronze);
  rect(-3,-7,6,5,steel);
  rect(-6,-2,13,3,gold);
  rect(-1,-2,3,3,bronze);
  rect(0,-1,1,1,sun);
  poly([[-4,1],[4,1],[3,16],[0,23],[-4,13]],steel);
  poly([[0,1],[4,1],[3,16],[0,23]],charging || lunging ? sun : rim);
  rect(-1,1,2,15,waiting ? iron : fire);
  if (charging || lunging) halo(ctx,0,9,15,fire);
}

const painters = {
  'crystal-mimic': crystal, 'ceiling-stalker': stalker, 'lantern-keeper': keeper,
  'chained-knight': knight, 'hollow-king': king,
};

export function drawUndergroundEnemy(ctx, rect, polygon, mob, time, reducedMotion) {
  const paint = painters[mob.kind];
  if (!paint) return false;
  ctx.save();
  ctx.scale(mob.facing || 1,1);
  paint(ctx,rect,polygon,mob,reducedMotion ? 0 : time+(mob.phase ?? 0));
  ctx.restore();
  return true;
}
