import { TILE, WATER, WEST_EXTENSION } from './world/generation.js';
import { SAW_WINDUP, VOLT_WINDUP, VOLT_RADIUS } from './gameplay/enemies/open-sea.js';

function halo(ctx, rect, x, y, r, color) {
  const light = ctx.createRadialGradient(x, y, 0, x, y, r);
  light.addColorStop(0, color);
  light.addColorStop(1, 'rgba(45,167,226,0)');
  rect(x - r, y - r, 2 * r, 2 * r, light);
}

function sawfish(ctx, rect, poly, mob, t) {
  const attack = mob.windup > 0 || mob.dash > 0;
  const q = Math.round(Math.sin(t * (attack ? 14 : 6) + mob.phase) * 4);
  const ink = '#0b2339', ridge = attack ? '#ff7950' : '#d69953';
  const gold = attack ? '#fff6b1' : '#f0c675';
  ctx.rotate(attack ? Math.atan2(mob.dashDy, Math.abs(mob.dashDx)) : Math.atan(mob.dy * .003));
  // A segmented ray of light along the committed attack lane.
  if (mob.windup > 0) {
    const charge = 1 - mob.windup / SAW_WINDUP;
    for (let x = 57; x <= 214; x += 13) rect(x, 0, 6, 1, 'rgba(255,196,119,.55)');
    halo(ctx, rect, 33, 0, 16 + charge * 22, 'rgba(255,111,50,.65)');
  }
  if (mob.dash > 0) {
    for (let i = 0; i < 5; i++) rect(-68 + (i % 3) * 10, i * 5 - 9, 24, 1, '#86ced8');
  }
  // Forked tail, high ridged sail and dark-tipped pectoral fins.
  poly([[-20,0],[-34,-4+q],[-46,-18+q],[-44,-6+q],[-39,q],[-45,12+q],[-31,5+q]], ink);
  poly([[-22,1],[-35,-3+q],[-44,-14+q],[-38,q],[-42,8+q],[-32,3+q]], '#387e88');
  poly([[-17,-5],[-21,-17],[-10,-16],[-7,-21],[4,-19],[13,-7]], ink);
  poly([[-15,-5],[-19,-16],[-10,-12],[-6,-19],[2,-17],[11,-7]], ridge);
  for (let i = -14; i <= 6; i += 5) poly([[i,-7],[i-5,-15],[i+2,-6]], '#824e4f');
  poly([[-32,-2],[-13,-8],[5,-10],[18,-8],[26,-3],[25,4],[6,10],[-13,7],[-32,3]], ink);
  poly([[-31,0],[-9,-7],[5,-8],[18,-6],[24,-2],[21,4],[4,8],[-14,5]], '#286877');
  poly([[-23,-1],[0,-7],[14,-6],[20,-4],[4,-4],[-11,0]], '#62b4a7');
  poly([[-26,1],[-4,3],[20,1],[24,3],[6,8],[-11,5]], '#95ccbc');
  for (let i = -17; i <= 2; i += 5) rect(i, -3 + Math.round(Math.abs(i) / 7), 2, 2, gold);
  poly([[2,2],[-19,13],[-11,14],[6,6]], ink);
  poly([[2,3],[-14,12],[-10,12],[4,6]], '#459790');
  for (let x = 7; x < 13; x += 2) rect(x, -2, 1, 5, ink);
  rect(15, -5, 6, 5, ink);
  rect(16, -4, 4, 2, gold);
  rect(19, -4, 1, 2, ink);
  rect(16, 3, 8, 1, ink);
  // Paired ivory teeth taper to a point along the rostrum.
  rect(22, -2, 29, 5, ink);
  rect(22, -1, 30, 3, ridge);
  rect(25, -1, 28, 1, gold);
  for (const sign of [-1, 1]) for (let i = 0; i < 6; i++) {
    const x = 25 + 4 * i;
    poly([[x,0],[x+1,sign*(7-i*.5)],[x+3,0]], attack ? '#fff8da' : '#bde6ce');
  }
}

function angler(ctx, rect, poly, mob, t) {
  const q = Math.round(3 * Math.sin(t * 4 + mob.phase));
  const charge = mob.shock > 0 ? 1 : mob.windup > 0 ? 1 - mob.windup / VOLT_WINDUP : 0;
  const glow = mob.shock > 0 ? '#fffcee' : '#8bffef';
  const ink = '#131630', blue = '#52b6cc';
  if (mob.windup > 0 || mob.shock > 0) {
    halo(ctx, rect, 0, 0, VOLT_RADIUS, 'rgba(75,223,255,.47)');
    for (let i = 0; i < 64; i++) {
      const a = Math.PI * i / 32;
      const x = Math.cos(a), y = Math.sin(a);
      rect(VOLT_RADIUS * x, VOLT_RADIUS * y, 2, 2, i % 2 ? blue : glow);
      if (i % 8) continue;
      const r = 22 + 55 * charge;
      const j = Math.sin(t * 27 + i) * 7;
      const path = [[12,0],[.52*r,j],[.58*r,-j],[r,0],[.58*r,2-j],[.52*r,j+2],[12,2]];
      poly(path.map(([u,v]) => [x*u-y*v, y*u+x*v]), glow);
    }
  }
  poly([[-12,0],[-28,-5+q],[-36,-14+q],[-34,0+q],[-38,12+q],[-25,6+q]], ink);
  poly([[-14,1],[-33,-9+q],[-31,q],[-35,8+q],[-26,4+q]], '#574589');
  poly([[-16,-7],[-19,-19],[-8,-14],[-6,-21],[4,-13],[12,-18],[14,-9]], '#5d4d93');
  poly([[-24,-3],[-18,-11],[-5,-16],[9,-15],[20,-10],[24,-2],[22,9],[14,15],[-5,17],[-17,10]], ink);
  poly([[-22,-2],[-15,-11],[-2,-14],[11,-12],[20,-8],[21,8],[13,13],[-6,15],[-17,8]], '#383862');
  poly([[-20,-2],[-13,-10],[2,-13],[12,-11],[2,-10],[-8,-6]], '#826aae');
  poly([[-7,9],[18,5],[15,12],[3,14]], '#4186a2');
  poly([[-7,0],[-24,9+q],[-17,12+q],[-7,9],[0,4]], '#252543');
  poly([[-7,2],[-20,8+q],[-11,8],[-3,5]], '#685e9a');
  poly([[2,3],[19,-8],[24,-4],[25,8],[12,13]], '#100f25');
  for (let i = 0; i < 5; i++) {
    const x = 6 + i * 4;
    poly([[x,1-i*2],[x+3,-i*2],[x+2,5-i]], '#bde4ed');
    poly([[x,5+i],[x+3,7+i],[x+3,3-i%2*3]], '#84bed5');
  }
  rect(2,-10,8,7,ink);
  rect(4,-9,5,4,glow);
  rect(6,-8,2,3,ink);
  for (let i = 0; i < 5; i++) rect(-18+4*i, -3-Math.sin(.6*i)*3, 2, 2, i % 2 ? blue : glow);
  const h = -21 + q;
  poly([[-4,-13],[0,-23],[9,-29],[19,-29],[25,h],[22,h],[17,-27],[9,-27],[3,-22],[0,-13]], blue);
  halo(ctx, rect, 23, h, 19 + 22 * charge, 'rgba(75,255,237,.70)');
  rect(20,h-3,7,7,'#47ceeb');
  rect(21,h-2,5,6,glow);
  rect(22,h-1,3,3,'#ffffff');
}

export function drawOpenSeaPredator(ctx, rect, poly, mob, time) {
  ctx.scale(mob.facing || 1, 1);
  if (mob.kind === 'sawfish') sawfish(ctx, rect, poly, mob, time);
  else angler(ctx, rect, poly, mob, time);
}

// A diving mother and calf pass behind the playable water. Their route is
// tied to the world clock so the whole crew sees the same surfacing.
const migration = [-1280, -1910, -2340, -2800, -3540];
export function drawMigration(ctx, rect, poly, camera, time) {
  if (camera.y > WATER + 430 || camera.y + camera.height < WATER - 55) return;
  for (let i = 0; i < migration.length; i++) {
    const progress = ((time + 43 * i) % 153) / 71;
    if (progress > 1) continue;
    const direction = i % 2 ? -1 : 1;
    const x = (migration[i] + WEST_EXTENSION + direction * (progress - .5) * 294) * TILE;
    if (x < camera.x - 260 || x > camera.x + camera.width + 260) continue;
    // A shallow pause at the apex of each arc, followed by a long descent.
    const cycle = progress * 3;
    const depth = Math.sin(cycle * Math.PI) ** 2;
    const y = WATER + 19 + depth * 295;
    const tilt = Math.sin(2 * cycle * Math.PI) * .34;
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    ctx.scale(direction, 1);
    ctx.globalAlpha *= Math.min(1, progress * 16, (1 - progress) * 16) * (.78 - depth * .42);
    const spray = (cycle - Math.round(cycle)) * 20;
    if (Math.abs(spray) <= 1) {
      for (let k = 0; k < 28; k++) {
        const u = (spray + 1 - k % 7 * .06) / 1.6;
        if (u < 0 || u > 1) continue;
        const dx = (k % 2 ? -1 : 1) * (9 + k % 12);
        rect(27 + dx * u - u * 6, -19 - 4 * u * (1 - u) * (24 + k % 11), 2, 3, '#beedef');
      }
      rect(-43, WATER-y, 109, 1, '#d7efde');
    }
    ctx.rotate(tilt);
    whale(rect, poly, time);
    ctx.translate(-104, 48 + Math.sin(time) * 4);
    ctx.scale(.58, .58);
    whale(rect, poly, time * 1.4);
    ctx.restore();
  }
}

function whale(rect, poly, time) {
  const q = Math.round(8 * Math.sin(time * 1.65));
  const hide = '#123653', silver = '#6ba2b0';
  poly([[-77,q],[-92,-18+q],[-110,-21+q],[-102,-12+q],[-96,q],[-104,13+q],[-107,18+q],[-92,16+q]], hide);
  poly([[-98,q],[-53,-6],[-44,-18],[-30,-13],[-7,-17],[27,-21],[60,-17],[73,-11],[79,-2],[77,9],[56,18],[23,24],[-11,20],[-58,6]], hide);
  poly([[-67,1],[-25,-12],[20,-19],[53,-16],[67,-11],[24,-13],[-12,-8]], '#365e7b');
  poly([[-45,6],[14,10],[50,5],[76,1],[73,8],[49,18],[18,22],[-11,17]], silver);
  for (let x = 25; x < 64; x += 7) poly([[x,9],[x+7,7],[x-6,20-(x-25)*.2]], '#4c788c');
  rect(31,-2,4,4,'#0b1f32');
  rect(32,-2,2,1,'#f9e9bc');
  poly([[11,5],[-21,24],[-36,35+q],[-16,32+q],[19,12]], '#224461');
  poly([[-36,35+q],[-17,28+q],[9,16],[-14,33+q]], '#98caca');
  for (let k = 0; k < 9; k++) rect(-46+k*7, 2-4*Math.sin(k*2.1), k%3+1, 1, silver);
}
