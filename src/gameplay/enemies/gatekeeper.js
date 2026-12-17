import { TILE, WEST_EXTENSION, clamp, MOB_HEALTH } from '../../world/generation.js';
import { GATEKEEPER_ARENA as A } from '../../world/island-cave.js';
import { MATERIAL } from '../../content.js';
import { collides, takeDamage } from '../player.js';

export const gatekeeperSpec = Object.freeze({ name:'the gatekeeper', width:102, height:120, centerY:-60, radius:61, maxHealth:MOB_HEALTH.gatekeeper, material:MATERIAL.deepstone, noKnockback:true });
const wx = c => (c + WEST_EXTENSION + .5) * TILE;
const floor = A.floor * TILE;
const emit = (effects,x,y,color,count,spread,shake,message) => effects?.push({x,y,color,count,spread,shake,message});
export function resetGatekeeper(mob) {
  Object.assign(mob,{ awakened:false, gatePhase:'dormant', gateTimer:0, gateAttack:0, gateTarget:0, gateWaves:[], gateMarks:[], gatePulls:[], gateEnraged:false, x:mob.homeX,y:mob.homeY });
}
function hurt(player, damage, direction, force) {
  if (player.hurt > 0 || player.flightOrigin || player.godMode || player.downed) return;
  takeDamage(player, damage);
  player.hurt = .85;
  player.dx = direction * force;
  player.dy = -130;
}
export function gatekeeperBypass(player) {
  const col = Math.floor(player.x / TILE) - WEST_EXTENSION;
  const row = (player.y + player.height) / TILE;
  return col >= -51 && col <= 177 && (row > A.floor + .1 || (row >= A.boundary && (col < A.left || col > A.right)));
}
function returnSpot(world, player) {
  for (const col of [53,55,58,51,60,64,70,76,82,86]) {
    for (let dy=0;dy<5;dy++) {
      const x=wx(col),y=floor-player.height-dy*TILE;
      if (!collides(world,x,y,player.height)) return {x,y};
    }
  }
  return null;
}
// Pull players towards the rooted guardian without passing through terrain.
function pullTowardGatekeeper(world, player, mob, dt) {
  const delta=mob.x-player.x;
  const distance=Math.abs(delta);
  if(distance<=55)return false;
  let remaining=Math.min(distance-55,dt*(mob.gateEnraged?330:230));
  const direction=Math.sign(delta);
  const oldX=player.x;
  while(remaining>0.001){
    const step=Math.min(3,remaining);
    if(collides(world,player.x+direction*step,player.y,player.height))break;
    player.x+=direction*step;
    remaining-=step;
  }
  return Math.abs(player.x-oldX)>0.001;
}
export function stepGatekeeper(world, player, mob, dt, effects) {
  mob.gatePulls=[];
  if ((!player.height || player.godMode || player.flightOrigin || player.downed) && world.combatTargets?.length) {
    player=world.combatTargets.find(p=>p.height&&!p.godMode&&!p.flightOrigin&&!p.downed&&p.health>0)??player;
  }
  if (!player.height || player.godMode || player.flightOrigin || player.downed || world.gatekeeperDefeated) {
    world.gatekeeperGrab = null;
    return;
  }
  const px=player.x, py=player.y+player.height;
  if (!mob.testSpawn && !world.gatekeeperGrab && gatekeeperBypass(player)) {
    world.gatekeeperGrab={x:px,y:py,time:0};
    emit(effects,px,py,'#b49b75',28,120,{intensity:9,duration:.75},'The Gatekeeper will not let you pass.');
  }
  const grab=world.gatekeeperGrab;
  if (grab) {
    grab.time+=dt;
    player.x=grab.x;player.y=grab.y-player.height;
    player.dx=player.dy=0;player.hook=null;player.climb=null;
    player.stun=Math.max(player.stun||0,.12);
    if (grab.time>=.65) {
      const spot=returnSpot(world,player);
      if (spot) Object.assign(player,spot,{dx:0,dy:0,stun:.2});
      world.gatekeeperGrab=null;
      if (spot) emit(effects,spot.x,spot.y,'#b49b75',28,110,{intensity:7,duration:.45});
    }
    return;
  }
  const eligible = p => p.height && !p.godMode && !p.flightOrigin && !p.downed && p.health > 0 &&
    p.x >= wx(A.left)-TILE/2 && p.x <= wx(A.right)+TILE/2 &&
    p.y+p.height >= A.top*TILE && p.y+p.height <= floor+2;
  const targets = (world.combatTargets ?? [player]).filter(eligible);
  if (!targets.length) {
    if (mob.awakened) { mob.gatePhase='idle';mob.gateTimer=.4;mob.gateWaves=[];mob.gateMarks=[]; }
    return;
  }
  const target=eligible(player)?player:targets[0];
  if (!mob.awakened) {
    mob.awakened=true;mob.gatePhase='awakening';mob.gateTimer=1.05;mob.gateAttack=0;
    emit(effects,mob.x,mob.y-65,'#c9b78a',70,190,{intensity:12,duration:1.4,frequency:25},'THE GATEKEEPER AWAKENS');
    return;
  }
  if (!mob.gateEnraged && mob.health<=mob.maxHealth*.5) {
    mob.gateEnraged=true;mob.gatePhase='awakening';mob.gateTimer=.75;mob.gateWaves=[];mob.gateMarks=[];mob.gateAttack=0;
    emit(effects,mob.x,mob.y-70,'#ffab55',65,180,{intensity:10,duration:.85},'The ancient armor fractures.');
  }
  const hot=mob.gateEnraged;
  // A fist windup draws players in; the short idle window also creates pressure.
  // Keep player input, jumps, and dodging intact.
  if(mob.gatePhase==='idle'||(mob.gatePhase==='windup'&&mob.gateKind==='fist')){
    for(const p of targets){
      if(mob.gatePhase==='windup'&&Math.sign(p.x-mob.x)!==mob.facing)continue;
      if(pullTowardGatekeeper(world,p,mob,dt))mob.gatePulls.push({x:p.x,y:p.y+p.height/2});
    }
  }
  const tx=target.x;
  mob.gateWaves ??= [];
  for(const wave of mob.gateWaves) {
    const prev=wave.distance;
    wave.distance+=dt*wave.speed;
    for(const p of targets) {
      const key=p.netPeerId??'local', d=Math.abs(p.x-wave.x);
      if(!wave.hits.includes(key)&&d>=prev-15&&d<=wave.distance+15&&p.y+p.height>=floor-24) {
        wave.hits.push(key);
        hurt(p,wave.damage,Math.sign(p.x-wave.x)||1,hot?220:180);
      }
    }
  }
  mob.gateWaves=mob.gateWaves.filter(w=>w.distance<(A.right-A.left)*TILE);
  mob.gateTimer=Math.max(0,(mob.gateTimer||0)-dt);
  if(mob.gatePhase==='windup') {
    if(mob.gateTimer>0)return;
    const kind=mob.gateKind;
    const hitX=mob.x+mob.facing*67;
    emit(effects,kind==='fist'?hitX:mob.x,floor-10,hot?'#ff9354':'#e0aa6d',kind==='slam'?42:25,130,{intensity:kind==='slam'?11:7,duration:.45});
    if(kind==='slam') {
      mob.gateWaves.push({x:mob.x,distance:0,speed:hot?440:320,damage:hot?17:12,hits:[]});
    } else if(kind==='eruption') {
      for(const mark of mob.gateMarks) {
        emit(effects,mark,floor-10,'#ffb16b',14,60);
        for(const p of targets) if(Math.abs(p.x-mark)<(hot?38:32)&&p.y+p.height>floor-(hot?80:62))
          hurt(p,hot?20:14,Math.sign(p.x-mark)||1,205);
      }
    } else {
      for(const p of targets) if(Math.abs(p.x-hitX)<(hot?78:66)&&p.y+p.height>floor-100)
        hurt(p,hot?24:17,Math.sign(p.x-mob.x)||1,hot?260:210);
    }
    mob.gatePhase='impact';mob.gateTimer=hot?.17:.25;return;
  }
  if(mob.gateTimer>0)return;
  if(mob.gatePhase==='awakening'||mob.gatePhase==='impact'){
    mob.gatePhase='idle';mob.gateTimer=hot?.14:.26;return;
  }
  mob.facing=tx>=mob.x?1:-1;
  const attacks=hot?['slam','eruption','fist','slam','fist','eruption']:['slam','fist','eruption','fist'];
  const kind=attacks[(mob.gateAttack||0)%attacks.length];
  mob.gateAttack=(mob.gateAttack||0)+1;
  mob.gateKind=kind;mob.gateTarget=clamp(tx,wx(45),wx(91));
  mob.gateMarks=kind==='eruption'?(hot?[-92,0,92]:[0]).map(offset=>clamp(mob.gateTarget+offset,wx(45),wx(91))).filter((x,i,a)=>i===0||Math.abs(x-a[i-1])>35):[];
  mob.gatePhase='windup';mob.gateTimer=hot?(kind==='eruption'?.48:.38):(kind==='eruption'?.75:.64);mob.gateDuration=mob.gateTimer;
}
