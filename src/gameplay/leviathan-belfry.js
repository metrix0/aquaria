import { boneParasiteSpec } from './enemies/bone-parasite.js';
import { audio, playSound } from '../audio/engine.js';
import { catalog } from '../audio/catalog.js';
function sound(howl, position) {
  const id = howl ? 'sfx.world.belfry.howl' : 'sfx.world.belfry.bell';
  if (catalog[id]) playSound(id, { position, emitter: 'leviathan-belfry' });
  else audio.synth(howl ? [48,73,98] : [110,166,241,392], {
    howl, duration: howl ? 3.4 : 3, gain: howl ? .24 : .15,
  });
}
export function ringBelfry(game,bell,emit) {
  const world=game.world;
  if((world.belfryEcho??0)>0)return false;
  if(world.remoteMobAction){world.remoteMobAction('bell',bell.id);return true;}
  world.belfryEcho=5;
  world.belfryAnswered=false;
  world.belfryBell=bell;
  sound(false, { x: bell.x, y: bell.y });
  emit({x:bell.x,y:bell.y,color:'#c3b991',count:30,spread:100,shake:{intensity:7,duration:1.1,frequency:25}});
  if(!world.harvested.has(bell.id)&&!world.mobs.some(m=>m.kind==='bone-parasite'&&!m.testSpawn)) {
    const x=bell.x+250,y=bell.y+65,health=boneParasiteSpec.maxHealth;
    world.mobs.push({id:'belfry-parasite',kind:'bone-parasite',x,y,homeX:x,homeY:y,
      dx:0,dy:0,facing:-1,flee:0,cooldown:0,span:50,speed:66,phase:0,health,maxHealth:health,hurt:0,respawn:0});
  }
  return true;
}
export function stepBelfry(game,dt,emit) {
  const world=game.world;
  if(!(world.belfryEcho>0))return;
  world.belfryEcho=Math.max(0,world.belfryEcho-dt);
  if(world.belfryEcho<=3.85&&!world.belfryAnswered){
    world.belfryAnswered=true;
    sound(true, { x: world.belfryBell.x + 120, y: world.belfryBell.y });
    emit({x:game.player.x+120,y:game.player.y,color:'#90bfc0',count:45,spread:180,
      shake:{intensity:15,duration:2.5,frequency:20},message:'A colossal howl echoes from the east…'});
  }
}
