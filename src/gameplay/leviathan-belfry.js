import { boneParasiteSpec } from './enemies/bone-parasite.js';
let audio;
function sound(howl=false) {
  try {
    const Audio=globalThis.AudioContext||globalThis.webkitAudioContext;
    if(!Audio)return;
    audio??=new Audio();
    if(audio.state==='suspended')audio.resume().catch(()=>{});
    const t=audio.currentTime, length=howl?3.4:3;
    const gain=audio.createGain(), pan=audio.createStereoPanner?.();
    gain.gain.setValueAtTime(.001,t);gain.gain.exponentialRampToValueAtTime(howl?.24:.15,t+.09);
    gain.gain.exponentialRampToValueAtTime(.001,t+length);
    if(pan){pan.pan.value=howl?.9:0;gain.connect(pan);pan.connect(audio.destination);}else gain.connect(audio.destination);
    const freqs=howl?[48,73,98]:[110,166,241,392];
    freqs.forEach((f,i)=>{
      const osc=audio.createOscillator(),part=audio.createGain();
      osc.type=howl?'triangle':'sine';osc.frequency.setValueAtTime(f,t);
      if(howl){osc.frequency.exponentialRampToValueAtTime(f*1.55,t+.8);osc.frequency.exponentialRampToValueAtTime(f*.65,t+length);}
      part.gain.value=1/(i+1)/freqs.length;osc.connect(part);part.connect(gain);osc.start(t);osc.stop(t+length);
    });
  }catch{/* audio may be unavailable; visuals still play */}
}
export function ringBelfry(game,bell,emit) {
  const world=game.world;
  if((world.belfryEcho??0)>0)return false;
  if(world.remoteMobAction){world.remoteMobAction('bell',bell.id);return true;}
  world.belfryEcho=5;
  world.belfryAnswered=false;
  world.belfryBell=bell;
  sound();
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
    sound(true);
    emit({x:game.player.x+120,y:game.player.y,color:'#90bfc0',count:45,spread:180,
      shake:{intensity:15,duration:2.5,frequency:20},message:'A colossal howl echoes from the east…'});
  }
}
