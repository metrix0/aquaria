import { TILE, WEST_EXTENSION } from './world/generation.js';
import { GATEKEEPER_ARENA as A } from './world/island-cave.js';
import { FIST_OFFSET, gateMoves } from './gameplay/enemies/gatekeeper.js';
const wx=c=>(c+WEST_EXTENSION+.5)*TILE, floor=A.floor*TILE;
function poly(ctx,points,fill,stroke){ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.fillStyle=fill;ctx.fill();if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=1.5;ctx.stroke();}}
function rect(ctx,x,y,w,h,c){ctx.fillStyle=c;ctx.fillRect(Math.round(x),Math.round(y),w,h);}
function visible(camera,x,y,r){return x+r>=camera.x&&x-r<=camera.x+camera.width&&y+r>=camera.y&&y-r<=camera.y+camera.height;}
function stone(ctx,p,x,y,w,h,highlight='#71695d'){ctx.save();ctx.translate(x,y);poly(ctx,p.map(([a,b])=>[a*w,b*h]),'#332f31','#1d1b22');poly(ctx,[[0,0],[w*.65,0],[w*.82,h*.22],[w*.25,h*.35],[0,h*.22]],highlight);poly(ctx,[[w*.25,h*.35],[w*.82,h*.22],[w*.93,h*.7],[w*.3,h*.88]],'#4d4644');ctx.restore();}
export function drawGatekeeperArena(ctx,world,camera,time){
 if(!visible(camera,wx(A.center),floor-120,520))return;
 const keeper=world.mobs?.find(m=>m.kind==='gatekeeper'&&m.health>0);
 const hot=keeper?.gateEnraged;
 const pulse=hot&&keeper.gatePhase==='awakening'?Math.sin(Math.PI*keeper.gateTimer/.75):0;
 ctx.save();
 for(const [i,c] of [48,56,79,88].entries()){
  const x=wx(c), h=[132,192,174,111][i];ctx.translate(x,floor);
  poly(ctx,[[-21,0],[-17,-9],[-12,-h+10],[-17,-h+7],[-9,-h-4],[11,-h-1],[17,-h+12],[12,-h+18],[15,-12],[25,0]],'#302e32','#1e1d24');
  for(let y=-13;y>-h+14;y-=19){rect(ctx,-12,y-14,4,12,'#62554e');rect(ctx,-8,y-13,15,2,'#494145');rect(ctx,8,y-14,3,11,'#242229');}
  rect(ctx,-22,-10,44,5,'#50443f');
  ctx.save();
  ctx.translate(0,-h*.52);
  ctx.scale(c<A.center?1:-1,1);
  if(hot){
    // The armor and the chamber fracture on the same beat.
    const r=48+pulse*62;
    const aura=ctx.createRadialGradient(0,0,4,0,0,r);
    aura.addColorStop(0,'#ff943bcc');
    aura.addColorStop(1,'#ff712000');
    ctx.globalAlpha=.44+.54*pulse;
    rect(ctx,-r,-r,r*2,r*2,aura);
    ctx.globalAlpha=1;
    for(const side of [-1,1]){
      const bend=(i%2?1:-1)*side;
      poly(ctx,[[-4,side*9],[bend*4,side*17],[-bend*3,side*21],
        [bend*7,side*34],[-bend,side*21],[bend*6,side*17]],'#ff9050');
    }
  }
  poly(ctx,[[-5,-10],[6,0],[-5,10],[1,0]],
    world.gatekeeperDefeated?'#50443f':hot?'#ff8b3d':'#bd7740',
    world.gatekeeperDefeated?'#695d4b':hot?'#ffedbc':'#ffd38b');
  ctx.restore();
  ctx.translate(-x,-floor);
 }
 for(const [i,c] of [46,52,60,74,84,91].entries()){
  const x=wx(c);poly(ctx,[[x-9,floor],[x-3,floor-5-i%3*3],[x+7,floor-3],[x+13,floor]],'#514944','#27252a');
 }
 ctx.restore();
}
// The bright seam fills to both edges as the rock breaks. Its width stays
// fixed, so a player can pick a gap as soon as the warning appears.
function drawFault(ctx, x, move, charge, erupt, glow, bright) {
 const {reach, height} = move;
 const lit = Math.round(reach * charge);
 ctx.save();
 ctx.translate(x, 0);
 const heat = ctx.createLinearGradient(0, 0, 0, -height);
 heat.addColorStop(0, glow + '9a');
 heat.addColorStop(1, glow + '00');
 rect(ctx, -reach, -height, 2*reach, height, heat);
 rect(ctx, -reach, -4, 2*reach, 4, '#3a2425');
 rect(ctx, -reach, -3, 2*reach, 2, glow);
 rect(ctx, -lit, -3, 2*lit, 2, bright);
 for (const side of [-1,1]) {
   const edge = side * (reach - 2);
   rect(ctx, edge-1, -9, 3, 9, bright);
   for (let i=0; i<4; i++) {
     const fx = side * Math.round((i+.5)*reach/4);
     const lift = charge * charge * height * (.28 + (i*7%5)*.1);
     rect(ctx, fx-1, -6-lift, 3, erupt ? 5 : 2, i%2 ? glow : bright);
   }
 }
 ctx.restore();
}
function drawGateAttacks(ctx, mob, charge, glow, bright) {
 const {gatePhase:phase, gateKind:kind} = mob;
 const moves = gateMoves(mob);
 const {height, reach} = moves.slam;
 for (const wave of mob.gateWaves ?? []) {
   for (const side of [-1,1]) {
     ctx.save();
     ctx.translate(wave.x-mob.x+side*wave.distance, 0);
     ctx.scale(side, 1);
     // A broken wake and a lit leading edge show the direction of travel.
     for (let i=1; i<=3; i++) {
       const x=-i*13, h=(4-i)*4;
       poly(ctx, [[x-13,0],[x,-h],[x+4,0]], '#685247', glow);
     }
     poly(ctx, [[-reach,0],[0,-height],[reach,-6],[reach,0]], glow, '#422e31');
     poly(ctx, [[0,-height],[reach,-6],[reach,0],[9,-6]], bright);
     rect(ctx, -reach,-3,2*reach,3,bright);
     ctx.restore();
   }
 }
 if (phase==='windup' && kind==='slam') {
   for (const side of [-1,1]) {
     for (let i=0; i<3; i++) {
       const x=side*(44+charge*38+i*16);
       poly(ctx, [[x,-6],[x-side*9,-12],[x-side*5,-6],[x-side*9,0]], i===0 ? bright : glow);
     }
   }
 }
 if (phase==='windup' && kind==='fist') {
   drawFault(ctx, mob.facing*FIST_OFFSET, moves.fist, charge, false, glow, bright);
 }
 if (phase==='windup' && kind==='crush') {
   const x=mob.gateTarget-mob.x;
   drawFault(ctx, x, moves.crush, charge, false, glow, bright);
   // Falling sparks trace both limits of the strike, even over the bright armor.
   for(const side of [-1,1]){
     const edge=x+side*(moves.crush.reach-2);
     const tip=-moves.crush.height*(1-charge);
     poly(ctx,[[edge-3,tip-8],[edge,tip-22],[edge+3,tip-8],[edge,tip]],bright,'#713d27');
   }
 }
 if (kind!=='eruption' || (phase!=='windup' && phase!=='impact')) return;
 const spire = moves.eruption;
 for (const mark of mob.gateMarks ?? []) {
   const x = mark - mob.x;
   if (phase==='windup') {
     drawFault(ctx, x, spire, charge, true, glow, bright);
     continue;
   }
   const r=spire.reach/5;
   for (let i=-2; i<=2; i++) {
     const b=x+i*r*2, tip=b+i*2;
     const h=(spire.height-Math.abs(i)*12)*Math.min(1, mob.gateTimer*12);
     poly(ctx, [[b-r,0],[tip,-h],[b+r,-8],[b+r,0]], '#534244', glow);
     poly(ctx, [[b-r,0],[tip,-h],[b+1,-h*.35]], '#a36a52');
     poly(ctx, [[b+1,-h*.35],[tip,-h],[b+4,-h*.4]], bright);
   }
 }
}
// Build along the wrist axis so the elbow never folds inside out as the
// fist passes shoulder height. The cuff follows the hand on the way down.
function forearm(ctx, x, y) {
 const length=Math.hypot(x-42,y+89);
 ctx.save();
 ctx.translate(42,-89);
 ctx.rotate(Math.atan2(y+89,x-42));
 poly(ctx,[[0,-12],[length,-10],[length,11],[0,15]],'#3d3839','#201e25');
 rect(ctx,0,-6,length,3,'#716355');
 rect(ctx,length-18,-11,5,23,'#332f31');
 rect(ctx,length-18,-11,2,17,'#817362');
 ctx.restore();
}
function impactChips(ctx, x, age, light) {
 // A short fan of fragments leaves each contact point, on both clients.
 for (let i=0; i<6; i++) {
   const dx=(i%2?1:-1)*(12+age*(18+i*5));
   const y=(4*age*(age-1))*(9+(i*7)%15);
   rect(ctx,x+dx,y-2,i%3+2,2,i%3 ? '#887766' : light);
 }
}
function gauntlet(ctx, shape, x, y, light) {
 stone(ctx,shape,x-13,y-16,30,32,'#887766');
 for(let i=0;i<3;i++){
   const finger=x-10+i*8;
   rect(ctx,finger,y+7,5,12,'#60534a');
   if(light)rect(ctx,finger,y+15,5,3,light);
 }
}
// Bring the hands together above the crown, then drive them down in front
// of the armor. The body stays planted even when the aim is off-center.
function drawCrush(ctx, mob, shape, charge, glow, bright, compact) {
 const impact=mob.gatePhase==='impact';
 const recover=impact ? Math.max(0,1-mob.gateTimer/.12)**2 : 0;
 const lift=1-(1-Math.min(1,charge/.52))**3;
 const drop=impact ? 1 : Math.max(0,(charge-.76)/.24)**2;
 // On short screens, cock the fists beside the head, clear of the boss meter.
 const raise=compact ? 70 : 101;
 const gather=compact ? Math.sqrt(drop) : Math.min(1,Math.max(0,(charge-.27)/.35));
 const close=impact ? 1-recover : gather;
 const y=impact ? -19-29*recover : -48-raise*lift+(raise+29)*drop;
 for(const side of [-1,1]){
   ctx.save();
   ctx.scale(side,1);
   const openX=51+(compact ? -7 : 13)*lift;
   const strikeX=16+side*(mob.gateTarget-mob.x);
   const x=openX+(strikeX-openX)*close;
   forearm(ctx,x,y);
   if(drop>0 && !recover){
     const trail=ctx.createLinearGradient(0,y-65,0,y);
     trail.addColorStop(0,glow+'00');
     trail.addColorStop(1,glow+'aa');
     rect(ctx,x-12,y-65,25,65,trail);
   }
   gauntlet(ctx,shape,x,y,charge>.5 || impact ? bright : glow);
   ctx.restore();
 }
 if(impact)impactChips(ctx,mob.gateTarget-mob.x,1-mob.gateTimer/.25,bright);
}
export function drawGatekeeper(ctx,mob,camera,time,showBar=true){
 if(mob.health<=0||!visible(camera,mob.x,mob.y-70,900))return;
 const x=mob.x,y=mob.y,active=mob.awakened,hot=mob.gateEnraged,phase=mob.gatePhase,kind=mob.gateKind;
 const glow=hot?'#ff894a':'#d5a86b',bright=hot?'#ffdf9d':'#f9dfae';
 ctx.save();ctx.translate(x,y);
 const charge=phase==='windup'?1-mob.gateTimer/mob.gateDuration:0;
 const crushing=kind==='crush'&&(phase==='windup'||phase==='impact');
 const lift=1-(1-charge)**3;
 const drop=Math.max(0,(charge-.76)/.24)**2;
 ctx.save();
 const dormant=active?0:9, rise=phase==='awakening'?Math.min(1,(mob.gateTimer||0)/1.5)*12:0;
 ctx.translate(0,dormant+rise);
 // Angular, layered basalt armor, uneven silhouette and deep cracks.
 const shape=[[0,.12],[.23,0],[.72,.04],[1,.28],[.87,.81],[.51,1],[.08,.82]];
 for(const s of [-1,1]){
  ctx.save();ctx.scale(s,1);
  stone(ctx,shape,8,-46,29,45);
  stone(ctx,shape,3,-63,43,28,'#817462');
  const ax=34,ay=-95;
  let handY=-48,handX=51;
  const striking=kind==='slam'||(kind==='fist'&&s===mob.facing);
  if(striking){
    const height=kind==='slam'?88:55;
    handX+=16*lift;
    handY+=-height*lift+(height+29)*drop;
    if(phase==='impact'){
      // Hold the contact, then ease the fist back into its idle pose.
      const recover=Math.max(0,1-mob.gateTimer/.12);
      const pull=recover*recover*(3-2*recover);
      handX=FIST_OFFSET+(51-FIST_OFFSET)*pull;
      handY=-19-29*pull;
    }
  }
  if(!crushing)forearm(ctx,handX,handY);
  stone(ctx,shape,ax-5,ay-9,35,33,'#817362');
  if(active){poly(ctx,[[ax+9,ay-3],[ax+15,ay+5],[ax+9,ay+14],[ax+3,ay+5]],glow);rect(ctx,ax+8,ay+3,2,5,bright);}
  if(!crushing)gauntlet(ctx,shape,handX,handY,striking && (charge>.55 || phase==='impact') ? bright : null);
  if(striking && phase==='impact')impactChips(ctx,FIST_OFFSET,1-mob.gateTimer/(hot ? .17 : .25),bright);
  ctx.restore();
 }
 poly(ctx,[[-35,-91],[-29,-111],[-18,-119],[17,-118],[32,-106],[37,-88],[25,-65],[19,-49],[-20,-49],[-30,-66]],'#51484a','#1e1c25');
 poly(ctx,[[-29,-110],[-17,-117],[18,-116],[28,-106],[13,-94],[-17,-94]],'#7f7063','#332d30');
 poly(ctx,[[-33,-87],[-19,-90],[-9,-71],[-18,-54],[-29,-65]],'#766558','#312c30');
 poly(ctx,[[33,-87],[19,-90],[9,-71],[18,-54],[29,-65]],'#6a5a50','#312c30');
 poly(ctx,[[-21,-121],[-20,-135],[-10,-145],[0,-140],[9,-146],[21,-134],[22,-119],[13,-108],[-13,-108]],'#69605a','#221f28');
 poly(ctx,[[-18,-134],[-10,-141],[0,-136],[8,-141],[18,-132],[13,-126],[-13,-126]],'#92816d');
 poly(ctx,[[-17,-126],[-5,-123],[0,-116],[5,-123],[17,-126],[15,-115],[5,-111],[-5,-111],[-15,-115]],'#24242c');
 for(const s of [-1,1]){rect(ctx,s===1?5:-15,-124,10,3,active?glow:'#403835');if(active)rect(ctx,s===1?6:-14,-124,7,1,bright);}
 poly(ctx,[[0,-98],[13,-84],[0,-63],[-13,-84]],'#25242b','#9b805f');
 if(active){
   const core=3+Math.round(3*charge);
   ctx.shadowColor=glow;ctx.shadowBlur=hot?14:7;
   poly(ctx,[[0,-94],[8,-84],[0,-69],[-8,-84]],glow);
   poly(ctx,[[0,-87-core],[core,-84],[0,-79+core],[-core,-84]],bright);
   ctx.shadowBlur=0;
 }
 const cracks=[[[-27,-103],[-18,-100],[-22,-92],[-12,-88]],[[23,-110],[17,-99],[24,-93],[18,-84]], [[-10,-63],[-4,-58],[-7,-52]],[[14,-135],[7,-130],[9,-125]]];
 ctx.strokeStyle=hot?glow:'#29262d';ctx.lineWidth=2;for(const pts of cracks){ctx.beginPath();pts.forEach(([a,b],i)=>i?ctx.lineTo(a,b):ctx.moveTo(a,b));ctx.stroke();}
 if(crushing)drawCrush(ctx,mob,shape,charge,glow,bright,camera.height<380);
 ctx.restore();
 drawGateAttacks(ctx, mob, charge, glow, bright);
 ctx.restore();
 if(active&&showBar){ctx.save();ctx.translate(x,y-163);rect(ctx,-61,0,122,7,'#211d24');rect(ctx,-59,2,118,3,'#554449');rect(ctx,-59,2,118*mob.health/mob.maxHealth,3,glow);ctx.restore();}
}
export function drawGatekeeperGrab(ctx,world,player){
 const g=world.gatekeeperGrab;if(!g)return;
 const k=Math.min(1,g.time/.23),x=g.x,y=g.y,glow='#aa8f6a';ctx.save();ctx.translate(x,y);
 poly(ctx,[[-20,30],[-23,12],[-19,-12*k],[-12,-21*k],[-7,-10*k],[8,-9*k],[15,-20*k],[23,-15*k],[24,12],[19,30]],'#494347','#211f28');
 for(const s of [-1,1])for(let i=0;i<3;i++){const a=s*(8+i*5);poly(ctx,[[a,9],[a+s*7,-14*k],[a+s*2,-24*k],[a-s*4,-18*k],[a-s*4,5]],'#75665a','#362f34');}
 rect(ctx,-14,12,28,3,glow);ctx.restore();
}
