import { MATERIAL } from '../../content.js';
import { stepSeaEnemy } from './sea-shared.js';
export const boneParasiteSpec={name:'bone parasite',width:42,height:18,radius:19,centerY:0,maxHealth:12,damage:3,healthDamage:24,message:'Bitten by a bone parasite!',material:MATERIAL.stone};
export function stepBoneParasite(world,player,mob,dt,time,effects,ctx) {
  stepSeaEnemy(world,player,mob,boneParasiteSpec,dt,effects,ctx,({dist,playerInWater,toPlayerX,toPlayerY})=>{
    const near=playerInWater && dist<220 && Math.abs(player.x-mob.homeX)<440;
    const dx=near?toPlayerX:mob.homeX+Math.sin(time*.7)*38-mob.x;
    const dy=near?toPlayerY:mob.homeY+Math.cos(time)*12-mob.y;
    const d=Math.max(1,Math.hypot(dx,dy)),speed=near?66:26;
    return {targetDx:dx/d*speed,targetDy:dy/d*speed,accel:5};
  });
}
