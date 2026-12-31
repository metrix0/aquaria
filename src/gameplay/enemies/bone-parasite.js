import { MATERIAL } from '../../content.js';
import { fishCollides } from '../friends/fish.js';
import { takeDamage } from '../player.js';
export const boneParasiteSpec={name:'bone parasite',width:50,height:24,radius:25,centerY:0,maxHealth:12,damage:3,healthDamage:24,material:MATERIAL.stone,color:'#d4c8a1'};
const WINDUP={"bite":0.48,"slash":0.65},DURATION={"bite":0.48,"slash":0.4},SPEED={"bite":218,"slash":185};
export function resetBoneParasite(mob) {
  Object.assign(mob,{parasiteMode:'patrol',parasiteTimer:0,parasiteNext:.65,parasiteCombo:0,parasiteHit:false,
    parasiteTurn:mob.facing<0?-1:1,parasiteAttack:'bite',parasiteAngle:mob.facing<0?Math.PI:0,parasiteStroke:0});
}
function enter(mob,mode,timer=0){mob.parasiteMode=mode;mob.parasiteTimer=timer;}
function unit(x,y){const d=Math.hypot(x,y)||1;return [x/d,y/d];}
function move(world,player,mob,dt,vx,vy,accel){
  const k=Math.min(1,dt*accel);mob.dx+=(vx-mob.dx)*k;mob.dy+=(vy-mob.dy)*k;
  let blocked=false;
  const steps=Math.max(1,Math.ceil(Math.max(Math.abs(mob.dx),Math.abs(mob.dy))*dt/4));
  for(let i=0;i<steps;i++){
    const x=mob.x+mob.dx*dt/steps,y=mob.y+mob.dy*dt/steps;
    if(!fishCollides(world,player,x,mob.y,36,18))mob.x=x;
    else {mob.dx=0;blocked=true;}
    if(!fishCollides(world,player,mob.x,y,36,18))mob.y=y;
    else {mob.dy=0;blocked=true;}
  }
  return blocked;
}
function strike(mob,player,ctx,x,y,effects){
  if(mob.parasiteHit||!ctx.playerInWater||player.flightOrigin||player.downed||(player.hurt??0)>0)return;
  const a=mob.parasiteAngle,ux=Math.cos(a),uy=Math.sin(a);
  const x0=x+ux*13,y0=y+uy*13,dx=mob.x-x,dy=mob.y-y;
  const t=Math.max(0,Math.min(1,((ctx.px-x0)*dx+(ctx.py-y0)*dy)/(dx*dx+dy*dy||1)));
  const bite=mob.parasiteAttack==='bite';
  if(Math.hypot(ctx.px-x0-dx*t,ctx.py-y0-dy*t)>(bite?17:23))return;
  mob.parasiteHit=true;
  const loss=takeDamage(player,bite?24:17);
  if(loss<=0)return;
  player.hurt=1.15;player.oxygen=Math.max(0,player.oxygen-(bite?4:2));
  player.dx=ux*115;player.dy=uy*90-12;
  effects.push({x:ctx.px,y:ctx.py,color:'#d9a17c',count:12,spread:62,
    message:(bite?'Bone parasite bite!':'Raking claws!')+' −'+loss+' health',
    shake:{intensity:bite?4:2,duration:.22,frequency:36}});
}
export function stepBoneParasite(world,player,mob,dt,time,effects,ctx){
  if(!mob.parasiteMode||!Number.isFinite(mob.parasiteStroke))resetBoneParasite(mob);
  const {px,py,playerInWater}=ctx,tx=px-mob.x,ty=py-mob.y,dist=Math.hypot(tx,ty)||1;
  const [ux,uy]=unit(tx,ty);
  const enraged=mob.health<=mob.maxHealth/2;
  const engaged=playerInWater&&!player.downed&&dist<310&&(Math.abs(px-mob.homeX)<480||mob.wardenTaunt>0)&&Math.hypot(mob.x-mob.homeX,mob.y-mob.homeY)<560;
  mob.parasiteTimer=Math.max(0,mob.parasiteTimer-dt);mob.parasiteNext=Math.max(0,mob.parasiteNext-dt);
  let vx=0,vy=0,accel=6;
  if(mob.flee>0){
    if(mob.parasiteMode!=='stagger')enter(mob,'stagger',.38);
    vx=-ux*45;vy=-uy*34;accel=4;
  }else{
    if(!engaged&&mob.parasiteMode!=='patrol'){enter(mob,'patrol');mob.parasiteNext=.65;}
    switch(mob.parasiteMode){
      case 'stagger':
        if(!mob.parasiteTimer){enter(mob,engaged?'circle':'patrol');mob.parasiteNext=.55;}
        break;
      case 'patrol':{
        const p=time*.8+(mob.phase??0),[x,y]=unit(mob.homeX+Math.sin(p)*68-mob.x,mob.homeY+Math.sin(p*1.4)*26-mob.y);
        const pulse=31+Math.sin(time*5)*9;vx=x*pulse;vy=y*pulse;
        if(engaged){enter(mob,'circle');mob.parasiteNext=.5;}break;
      }
      case 'circle':{
        const turn=mob.parasiteTurn,pull=Math.max(-1,Math.min(1,(dist-65)/45)),tangent=dist<145?.8:.25;
        const orbit=enraged?98:78;
        vx=(ux*pull-uy*turn*tangent)*orbit;vy=(uy*pull+ux*turn*tangent)*orbit;
        if(mob.parasiteNext<=0&&dist<88){
          mob.parasiteAttack=mob.parasiteCombo%2===0?'bite':'slash';mob.parasiteAngle=Math.atan2(ty,tx);
          mob.parasiteHit=false;enter(mob,'windup',WINDUP[mob.parasiteAttack]);
          effects.push({x:mob.x,y:mob.y,color:'#c8d4b7',count:5,spread:26});
        }break;
      }
      case 'windup':{
        if(mob.parasiteTimer>.30)mob.parasiteAngle=Math.atan2(ty,tx);
        vx=-Math.cos(mob.parasiteAngle)*22;vy=-Math.sin(mob.parasiteAngle)*22;accel=10;
        if(!mob.parasiteTimer){
          enter(mob,'strike',DURATION[mob.parasiteAttack]);
          vx=Math.cos(mob.parasiteAngle)*SPEED[mob.parasiteAttack];vy=Math.sin(mob.parasiteAngle)*SPEED[mob.parasiteAttack];
          mob.dx=vx;mob.dy=vy;accel=18;
          effects.push({x:mob.x,y:mob.y,color:'#c0d5ce',count:11,spread:64});
        }break;
      }
      case 'strike':
        vx=Math.cos(mob.parasiteAngle)*SPEED[mob.parasiteAttack];vy=Math.sin(mob.parasiteAngle)*SPEED[mob.parasiteAttack];accel=18;break;
      case 'recover':
        vx=-Math.cos(mob.parasiteAngle)*20;vy=-Math.sin(mob.parasiteAngle)*20;accel=7;
        if(!mob.parasiteTimer){mob.parasiteCombo++;mob.parasiteTurn*=-1;mob.parasiteNext=enraged?.22:.38;enter(mob,'circle');}break;
    }
  }
  const x=mob.x,y=mob.y,blocked=move(world,player,mob,dt,vx,vy,accel);
  if(mob.parasiteMode==='strike'){
    strike(mob,player,ctx,x,y,effects);
    if(blocked||!mob.parasiteTimer||mob.parasiteHit){
      // Chain a faster rake after the bite, then leave the full punish window.
      const recovery=mob.parasiteAttack==='bite'?(enraged?.42:.92):.78;
      enter(mob,'recover',recovery);
    }
  }else if(blocked&&mob.parasiteMode==='circle')mob.parasiteTurn*=-1;
  if(mob.parasiteMode==='windup'||mob.parasiteMode==='strike')mob.facing=Math.cos(mob.parasiteAngle)<0?-1:1;
  else if(Math.abs(mob.dx)>8)mob.facing=mob.dx<0?-1:1;
  mob.parasiteStroke+=(3+Math.hypot(mob.dx,mob.dy)*.07)*dt;
}
