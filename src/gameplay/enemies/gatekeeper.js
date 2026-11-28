import { TILE, WEST_EXTENSION, clamp, MOB_HEALTH } from '../../world/generation.js';
import { GATEKEEPER_ARENA as A } from '../../world/island-cave.js';
import { MATERIAL } from '../../content.js';
import { collides, takeDamage } from '../player.js';

export const gatekeeperSpec = Object.freeze({ name:'the gatekeeper', width:102, height:120, centerY:-60, radius:61, maxHealth:MOB_HEALTH.gatekeeper, material:MATERIAL.deepstone, noKnockback:true });
const wx = c => (c + WEST_EXTENSION + .5) * TILE;
const floor = A.floor * TILE;
const emit = (effects,x,y,color,count,spread,shake,message) => effects?.push({x,y,color,count,spread,shake,message});
export function resetGatekeeper(mob) {
  Object.assign(mob,{ awakened:false, gatePhase:'dormant', gateTimer:0, gateAttack:0, gateTarget:0, gateWave:0, gateHit:false, gateEnraged:false, x:mob.homeX,y:mob.homeY });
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
export function stepGatekeeper(world, player, mob, dt, effects) {
  if (!player.height || player.godMode || player.flightOrigin || player.downed || world.gatekeeperDefeated) {
    world.gatekeeperGrab = null;
    return;
  }
  const px=player.x, py=player.y+player.height, col=px/TILE-WEST_EXTENSION;
  const inside=col>=A.left && col<=A.right+1 && py>=A.top*TILE && py<=floor+2;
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
  if (!inside) {
    if (mob.awakened) { mob.gatePhase='idle';mob.gateTimer=1.1;mob.gateWave=0; }
    return;
  }
  if (!mob.awakened) {
    mob.awakened=true;mob.gatePhase='awakening';mob.gateTimer=1.5;mob.gateAttack=0;
    emit(effects,mob.x,mob.y-65,'#c9b78a',70,190,{intensity:12,duration:1.4,frequency:25},'THE GATEKEEPER AWAKENS');
    return;
  }
  if (!mob.gateEnraged && mob.health<=mob.maxHealth*.4) {
    mob.gateEnraged=true;mob.gatePhase='awakening';mob.gateTimer=1;mob.gateWave=0;
    emit(effects,mob.x,mob.y-70,'#ffab55',65,180,{intensity:10,duration:.85},'The ancient armor fractures.');
  }
  mob.gateTimer=Math.max(0,(mob.gateTimer||0)-dt);
  if (mob.gatePhase==='wave') {
    const prev=mob.gateWave||0;mob.gateWave=prev+dt*(mob.gateEnraged?225:175);
    const d=Math.abs(px-mob.x);
    if(!mob.gateHit && d>=prev-15 && d<=mob.gateWave+15 && py>=floor-24) {mob.gateHit=true;hurt(player,8,Math.sign(px-mob.x)||1,150);}
    if(mob.gateWave> (A.right-A.left)*TILE) {mob.gatePhase='idle';mob.gateTimer=.85;}
    return;
  }
  if(mob.gatePhase==='windup') {
    if(mob.gateTimer>0)return;
    const kind=mob.gateKind;
    const hitX=kind==='fist'?mob.x+mob.facing*67:mob.gateTarget;
    emit(effects,kind==='slam'?mob.x:hitX,floor-10,'#e0aa6d',kind==='slam'?42:25,130,{intensity:kind==='slam'?11:7,duration:.45});
    if(kind==='slam') {mob.gatePhase='wave';mob.gateWave=0;mob.gateHit=false;return;}
    if(Math.abs(px-hitX)<(kind==='fist'?58:28) && py>floor-(kind==='fist'?85:56))hurt(player,kind==='fist'?12:10,Math.sign(px-mob.x)||1,175);
    mob.gatePhase='impact';mob.gateTimer=.32;return;
  }
  if(mob.gateTimer>0)return;
  if(mob.gatePhase==='awakening'||mob.gatePhase==='impact'){mob.gatePhase='idle';mob.gateTimer=.65;return;}
  mob.gatePhase='idle';
  mob.facing=px>=mob.x?1:-1;
  if(Math.abs(px-mob.x)>90){
    mob.x=clamp(mob.x+mob.facing*dt*(mob.gateEnraged?47:32),wx(53),wx(83));
  }
  const attacks=['slam','fist','eruption'];
  const kind=attacks[(mob.gateAttack||0)%3];mob.gateAttack=(mob.gateAttack||0)+1;
  mob.gateKind=kind;mob.gateTarget=clamp(px,wx(45),wx(91));
  mob.gatePhase='windup';mob.gateTimer=mob.gateEnraged?.58:.95;mob.gateDuration=mob.gateTimer;
}
