import { TILE, WEST_EXTENSION, clamp, MOB_HEALTH } from '../../world/generation.js';
import { GATEKEEPER_ARENA as A } from '../../world/island-cave.js';
import { MATERIAL } from '../../content.js';
import { collides, takeDamage } from '../player.js';

export const gatekeeperSpec = Object.freeze({ name:'the gatekeeper', width:102, height:120, centerY:-60, radius:61, maxHealth:MOB_HEALTH.gatekeeper, material:MATERIAL.deepstone, noKnockback:true });
const wx = c => (c + WEST_EXTENSION + .5) * TILE;
const floor = A.floor * TILE;
// Side punches can be jumped. The overhead crush and tall spires demand a sidestep.
const gateAttacks = Object.freeze({
  slam: { reach: 15, height: 24, windup: .64 },
  fist: { reach: 66, height: 30, windup: .64 },
  crush: { reach: 35, height: 72, windup: .72 },
  eruption: { reach: 32, height: 62, windup: .75 },
});
const enragedAttacks = Object.freeze({
  slam: { reach: 15, height: 24, windup: .38 },
  fist: { reach: 78, height: 34, windup: .50 },
  crush: { reach: 35, height: 72, windup: .64 },
  eruption: { reach: 34, height: 80, windup: .64 },
});
export const FIST_OFFSET = 67;
export function gateMoves(mob) {
  return mob.gateEnraged ? enragedAttacks : gateAttacks;
}
const emit = (effects,x,y,color,count,spread,shake,message) => effects?.push({x,y,color,count,spread,shake,message});
export function resetGatekeeper(mob) {
  Object.assign(mob,{ awakened:false, gatePhase:'dormant', gateTimer:0, gateAttack:0, gateTarget:0, gateWaves:[], gateMarks:[], gateEnraged:false, x:mob.homeX,y:mob.homeY });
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
  const tx=target.x;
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
  const moves=gateMoves(mob);
  const waveHit=moves.slam;
  mob.gateWaves ??= [];
  for(const wave of mob.gateWaves) {
    const prev=wave.distance;
    wave.distance+=dt*wave.speed;
    for(const p of targets) {
      const key=p.netPeerId??'local', d=Math.abs(p.x-wave.x);
      if(!wave.hits.includes(key)&&d>=prev-waveHit.reach&&d<=wave.distance+waveHit.reach&&p.y+p.height>=floor-waveHit.height) {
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
    const hitX = kind==='crush' ? mob.gateTarget :
      kind==='fist' ? mob.x + mob.facing*FIST_OFFSET : mob.x;
    const {reach,height}=moves[kind];
    const heavy=kind==='slam'||kind==='crush';
    emit(effects,hitX,floor-10,hot?'#ff9354':'#e0aa6d',heavy?42:25,130,{intensity:heavy?11:7,duration:.45});
    if(kind==='slam') {
      mob.gateWaves.push({x:mob.x,distance:0,speed:hot?440:320,damage:hot?17:12,hits:[]});
    } else if(kind==='eruption') {
      for(const mark of mob.gateMarks) {
        emit(effects,mark,floor-10,'#ffb16b',14,60);
        for(const p of targets) if(Math.abs(p.x-mark)<reach&&p.y+p.height>floor-height)
          hurt(p,hot?20:14,Math.sign(p.x-mark)||1,205);
      }
    } else {
      for(const p of targets) if(Math.abs(p.x-hitX)<reach&&p.y+p.height>floor-height)
        hurt(p,hot?24:17,Math.sign(p.x-mob.x)||1,hot?260:210);
    }
    // Hold both fists down for a full combat snapshot, even when enraged.
    mob.gatePhase='impact';
    mob.gateTimer=hot && kind!=='crush' ? .17 : .25;
    return;
  }
  if(mob.gateTimer>0)return;
  if(mob.gatePhase==='awakening'||mob.gatePhase==='impact'){
    // Take the extra impact time out of recovery to keep the same cadence.
    const crushed=mob.gatePhase==='impact' && mob.gateKind==='crush';
    mob.gatePhase='idle';
    mob.gateTimer=hot ? (crushed ? .06 : .14) : .26;
    return;
  }
  mob.facing=tx>=mob.x?1:-1;
  const attacks=hot?['slam','eruption','fist','slam','fist','eruption']:['slam','fist','eruption','fist'];
  const index=mob.gateAttack||0;
  mob.gateAttack=index+1;
  // At range alternate a jump with a sidestep instead of chaining three eruptions.
  const distance=Math.abs(tx-mob.x);
  const distant=distance>=FIST_OFFSET+moves.fist.reach;
  const attack=distant?(index%2?'eruption':'slam'):attacks[index%attacks.length];
  // Under the armor, bring both fists down together. Lock the aim now so
  // crossing the center or changing targets in co-op never moves the strike.
  const kind = attack==='fist' && distance<gatekeeperSpec.width/2 ? 'crush' : attack;
  mob.gateKind=kind;
  mob.gateTarget = kind==='crush' ? clamp(tx,mob.x-18,mob.x+18) : clamp(tx,wx(A.left),wx(A.right));
  mob.gateMarks=kind==='eruption'?(hot?[-6*TILE,0,6*TILE]:[0])
    .map(offset=>mob.gateTarget+offset).filter(x=>x>=wx(A.left)&&x<=wx(A.right)):[];
  mob.gatePhase='windup';
  // Leave guests time to see the locked position between combat snapshots.
  const syncLead = kind==='crush' && targets.some(p=>p.remoteCombat) ? .2 : 0;
  mob.gateTimer=mob.gateDuration=moves[kind].windup+syncLead;
}
