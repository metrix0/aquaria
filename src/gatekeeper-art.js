import { TILE, WEST_EXTENSION } from './world/generation.js';
import { GATEKEEPER_ARENA as A } from './world/island-cave.js';
const wx=c=>(c+WEST_EXTENSION+.5)*TILE, floor=A.floor*TILE;
function poly(ctx,points,fill,stroke){ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.fillStyle=fill;ctx.fill();if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=1.5;ctx.stroke();}}
function rect(ctx,x,y,w,h,c){ctx.fillStyle=c;ctx.fillRect(Math.round(x),Math.round(y),w,h);}
function visible(camera,x,y,r){return x+r>=camera.x&&x-r<=camera.x+camera.width&&y+r>=camera.y&&y-r<=camera.y+camera.height;}
function stone(ctx,p,x,y,w,h,highlight='#71695d'){ctx.save();ctx.translate(x,y);poly(ctx,p.map(([a,b])=>[a*w,b*h]),'#332f31','#1d1b22');poly(ctx,[[0,0],[w*.65,0],[w*.82,h*.22],[w*.25,h*.35],[0,h*.22]],highlight);poly(ctx,[[w*.25,h*.35],[w*.82,h*.22],[w*.93,h*.7],[w*.3,h*.88]],'#4d4644');ctx.restore();}
export function drawGatekeeperArena(ctx,world,camera,time){
 if(!visible(camera,wx(A.center),floor-120,520))return;
 ctx.save();
 for(const [i,c] of [48,56,79,88].entries()){
  const x=wx(c), h=[132,192,174,111][i];ctx.translate(x,floor);
  poly(ctx,[[-21,0],[-17,-9],[-12,-h+10],[-17,-h+7],[-9,-h-4],[11,-h-1],[17,-h+12],[12,-h+18],[15,-12],[25,0]],'#302e32','#1e1d24');
  for(let y=-13;y>-h+14;y-=19){rect(ctx,-12,y-14,4,12,'#62554e');rect(ctx,-8,y-13,15,2,'#494145');rect(ctx,8,y-14,3,11,'#242229');}
  rect(ctx,-22,-10,44,5,'#50443f');
  const gy=-h*.52;ctx.strokeStyle=world.gatekeeperDefeated?'#695d4b':'#ffd38b';ctx.fillStyle=world.gatekeeperDefeated?'#50443f':'#bd7740';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(-5,gy-10);ctx.lineTo(6,gy);ctx.lineTo(-5,gy+10);ctx.lineTo(1,gy);ctx.closePath();ctx.fill();ctx.stroke();
  ctx.translate(-x,-floor);
 }
 for(const [i,c] of [46,52,60,74,84,91].entries()){
  const x=wx(c);poly(ctx,[[x-9,floor],[x-3,floor-5-i%3*3],[x+7,floor-3],[x+13,floor]],'#514944','#27252a');
 }
 ctx.restore();
}
export function drawGatekeeper(ctx,mob,camera,time){
 if(mob.health<=0||!visible(camera,mob.x,mob.y-70,900))return;
 const x=mob.x,y=mob.y,active=mob.awakened,hot=mob.gateEnraged,phase=mob.gatePhase,kind=mob.gateKind;
 const glow=hot?'#ff894a':'#d5a86b',bright=hot?'#ffdf9d':'#f9dfae';
 ctx.save();ctx.translate(x,y);
 for(const wave of mob.gateWaves??[]){for(const side of [-1,1]){const a=wave.x-x+side*wave.distance;poly(ctx,[[a-24,0],[a-16,-14],[a-5,-28],[a+5,-12],[a+22,0]],glow,'#5c493e');rect(ctx,a-15,-3,30,3,bright);}}
 if(phase==='windup'&&(kind==='slam'||kind==='fist')){
   const reach=kind==='slam'?90:hot?78:66, center=kind==='slam'?0:mob.facing*67;
   ctx.globalAlpha=.45+.3*Math.sin(time*18);rect(ctx,center-reach,-3,reach*2,3,glow);ctx.globalAlpha=1;
 }
 if((phase==='windup'||phase==='impact')&&kind==='eruption'){
   for(const mark of mob.gateMarks??[]){
     const tx=mark-x, reach=hot?38:32;
     if(phase==='windup'){ctx.globalAlpha=.55+.25*Math.sin(time*16);rect(ctx,tx-reach,-3,reach*2,3,glow);for(let i=-2;i<=2;i++)rect(ctx,tx+i*13,-8,2,5,bright);ctx.globalAlpha=1;}
     else for(let i=-2;i<=2;i++){const b=tx+i*13;poly(ctx,[[b-11,0],[b-3,-(hot?65:45)+Math.abs(i)*8],[b+6,-10],[b+11,0]],'#66564e',glow);}
   }
 }
 // Inward-moving flecks make the guardian's attraction readable without obscuring attacks.
 for(const pull of mob.gatePulls??[]){
   const dx=pull.x-x,dy=pull.y-y+84;
   ctx.save();ctx.globalAlpha=.68;ctx.strokeStyle=glow;ctx.lineWidth=2;
   for(let i=0;i<7;i++){
     const t=1-((time*1.8+i/7)%1), tail=Math.min(1,t+.075);
     const bend=Math.sin(t*Math.PI)*12;
     ctx.beginPath();ctx.moveTo(dx*tail,-84+dy*tail+bend);
     ctx.lineTo(dx*t,-84+dy*t+bend);ctx.stroke();
     rect(ctx,dx*t,-84+dy*t+bend,2,2,bright);
   }
   ctx.restore();
 }
 const dormant=active?0:9, rise=phase==='awakening'?Math.min(1,(mob.gateTimer||0)/1.5)*12:0;
 ctx.translate(0,dormant+rise);
 // Angular, layered basalt armor, uneven silhouette and deep cracks.
 const shape=[[0,.12],[.23,0],[.72,.04],[1,.28],[.87,.81],[.51,1],[.08,.82]];
 for(const s of [-1,1]){
  ctx.save();ctx.scale(s,1);
  stone(ctx,shape,8,-46,29,45);
  stone(ctx,shape,3,-63,43,28,'#817462');
  let ax=34,ay=-95,handY=-48,handX=51;
  if(phase==='windup'&&kind==='slam')handY=-128;
  if((phase==='windup'||phase==='impact')&&kind==='fist'&&s===mob.facing){handX=phase==='impact'?95:66;handY=phase==='impact'?-45:-80;}
  poly(ctx,[[ax,ay],[ax+17,ay-8],[handX+14,handY-12],[handX,handY+11],[ax-7,ay+31]],'#3d3839','#201e25');
  stone(ctx,shape,ax-5,ay-9,35,33,'#817362');
  stone(ctx,shape,handX-13,handY-16,30,32,'#887766');
  for(let i=0;i<3;i++)rect(ctx,handX-10+i*8,handY+7,5,12,'#60534a');
  if(active){poly(ctx,[[ax+9,ay-3],[ax+15,ay+5],[ax+9,ay+14],[ax+3,ay+5]],glow);rect(ctx,ax+8,ay+3,2,5,bright);}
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
 if(active){ctx.shadowColor=glow;ctx.shadowBlur=hot?14:7;poly(ctx,[[0,-94],[8,-84],[0,-69],[-8,-84]],glow);poly(ctx,[[0,-90],[3,-84],[0,-76],[-3,-84]],bright);ctx.shadowBlur=0;}
 const cracks=[[[-27,-103],[-18,-100],[-22,-92],[-12,-88]],[[23,-110],[17,-99],[24,-93],[18,-84]], [[-10,-63],[-4,-58],[-7,-52]],[[14,-135],[7,-130],[9,-125]]];
 ctx.strokeStyle=hot?glow:'#29262d';ctx.lineWidth=2;for(const pts of cracks){ctx.beginPath();pts.forEach(([a,b],i)=>i?ctx.lineTo(a,b):ctx.moveTo(a,b));ctx.stroke();}
 ctx.restore();
 if(active){ctx.save();ctx.translate(x,y-163);rect(ctx,-61,0,122,7,'#211d24');rect(ctx,-59,2,118,3,'#554449');rect(ctx,-59,2,118*mob.health/mob.maxHealth,3,glow);ctx.restore();}
}
export function drawGatekeeperGrab(ctx,world,player){
 const g=world.gatekeeperGrab;if(!g)return;
 const k=Math.min(1,g.time/.23),x=g.x,y=g.y,glow='#aa8f6a';ctx.save();ctx.translate(x,y);
 poly(ctx,[[-20,30],[-23,12],[-19,-12*k],[-12,-21*k],[-7,-10*k],[8,-9*k],[15,-20*k],[23,-15*k],[24,12],[19,30]],'#494347','#211f28');
 for(const s of [-1,1])for(let i=0;i<3;i++){const a=s*(8+i*5);poly(ctx,[[a,9],[a+s*7,-14*k],[a+s*2,-24*k],[a-s*4,-18*k],[a-s*4,5]],'#75665a','#362f34');}
 rect(ctx,-14,12,28,3,glow);ctx.restore();
}
