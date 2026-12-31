import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame} from '../src/gameplay/simulation.js';
import {TILE,WEST_EXTENSION} from '../src/world/generation.js';
import {stepBoneParasite,resetBoneParasite} from '../src/gameplay/enemies/bone-parasite.js';
function fixture(){
  const game=createGame(),{world,player}=game,x=(WEST_EXTENSION+294)*TILE,y=36*TILE;
  Object.assign(player,{x:x+70,y:y-11,height:23,health:100,oxygen:32,hurt:0,flightOrigin:null,downed:null,dx:0,dy:0});
  const mob={kind:'bone-parasite',x,y,homeX:x,homeY:y,dx:0,dy:0,facing:1,flee:0,health:12,maxHealth:12,phase:0};
  world.mobs=[mob];resetBoneParasite(mob);mob.parasiteMode='circle';mob.parasiteNext=0;
  let time=0;
  return {player,mob,tick(n=1){for(let i=0;i<n;i++){time+=1/60;stepBoneParasite(world,player,mob,1/60,time,game.effects,{px:player.x,py:player.y+11,playerInWater:true});}}};
}
test('telegraphed bite hits once and enters recovery',()=>{
  const {player,mob,tick}=fixture();tick();assert.equal(mob.parasiteMode,'windup');
  tick(12);assert.equal(player.health,100);
  for(let i=0;i<120&&mob.parasiteMode!=='recover';i++)tick();
  assert.equal(mob.parasiteMode,'recover');assert.equal(player.health,76);assert.equal(player.oxygen,28);
  tick(30);assert.equal(player.health,76);
});
test('locked lunge can be dodged vertically',()=>{
  const {player,mob,tick}=fixture();mob.parasiteMode='windup';mob.parasiteTimer=.12;mob.parasiteAngle=0;player.y+=85;
  tick(39);assert.equal(player.health,100);
});
test('below half health the parasite chains a faster rake with a full warning',()=>{
  function rakeDelay(health){
    const {mob,tick}=fixture();
    mob.health=health;
    for(let i=0;i<120&&mob.parasiteMode!=='recover';i++)tick();
    assert.equal(mob.parasiteMode,'recover');
    let frames=0;
    while(mob.parasiteMode!=='windup'&&frames<180){tick();frames++;}
    assert.equal(mob.parasiteMode,'windup');
    assert.equal(mob.parasiteAttack,'slash');
    assert.ok(mob.parasiteTimer>=.6);
    return frames;
  }
  assert.ok(rakeDelay(5)<rakeDelay(12));
});
