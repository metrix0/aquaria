import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame} from '../src/gameplay/simulation.js';
import {movePlayer} from '../src/gameplay/player.js';
import {damageMob, resetHostiles} from '../src/gameplay/mobs.js';
import {stepGatekeeper, gatekeeperBypass} from '../src/gameplay/enemies/gatekeeper.js';
import {GATEKEEPER_ARENA as A, isDryIslandCave} from '../src/world/island-cave.js';
import {TILE, WEST_EXTENSION} from '../src/world/generation.js';
import {decodeSave,encodeSave} from '../src/save.js';
test('gatekeeper arena, bypass recovery, permanent defeat',()=>{
 const g=createGame(), w=g.world, m=w.mobs.find(m=>m.kind==='gatekeeper'), p=g.player;
 assert.ok(m);assert.equal(m.health,144);
 assert.ok(isDryIslandCave(A.center,A.floor-1));
 assert.equal(isDryIslandCave(A.center,A.floor),false);
 p.x=(WEST_EXTENSION+25.5)*TILE;p.y=350*TILE-p.height;
 assert.equal(gatekeeperBypass(p),true);
 stepGatekeeper(w,p,m,.1,g.effects);assert.ok(w.gatekeeperGrab);
 stepGatekeeper(w,p,m,.7,g.effects);assert.equal(w.gatekeeperGrab,null);
 assert.equal(gatekeeperBypass(p),false);
 stepGatekeeper(w,p,m,.1,g.effects);assert.equal(m.awakened,true);
 damageMob(w,m,m.health,0,0,g.effects);
 assert.equal(w.gatekeeperDefeated,true);
 resetHostiles(w);assert.ok(!w.mobs.some(m=>m.kind==='gatekeeper'));
 const restored=createGame(decodeSave(encodeSave(g)));
 assert.equal(restored.world.gatekeeperDefeated,true);
 assert.ok(!restored.world.mobs.some(m=>m.kind==='gatekeeper'));
});

test('Gatekeeper overlaps attacks and enrages at half health',()=>{
 const g=createGame(),w=g.world,m=w.mobs.find(m=>m.kind==='gatekeeper'),p=g.player;
 Object.assign(p,{x:m.x+120,y:m.y-p.height,health:1000});
 stepGatekeeper(w,p,m,.01,g.effects);
 for(let i=0;i<160;i++)stepGatekeeper(w,p,m,.02,g.effects);
 assert.ok(m.gateAttack>=2);
 assert.ok(m.gateWaves.length>0);
 m.health=72;
 stepGatekeeper(w,p,m,.02,g.effects);
 assert.equal(m.gateEnraged,true);
 let triple=false;
 for(let i=0;i<120;i++){stepGatekeeper(w,p,m,.02,g.effects);triple ||= m.gateMarks.length===3;}
 assert.ok(m.gateAttack>=2);
 assert.ok(triple);
});

test('Gatekeeper lights its chamber and grows brighter on enrage',async()=>{
 const {gatekeeperLightSources,createUndergroundLight}=await import('../src/world/underground-lighting.js');
 const g=createGame(),w=g.world,m=w.mobs.find(m=>m.kind==='gatekeeper'),p=g.player;
 const col=Math.floor(m.x/TILE),row=Math.floor((m.y-84)/TILE);
 assert.equal(gatekeeperLightSources(w).length,4);
 m.awakened=true;
 const normal=gatekeeperLightSources(w);
 assert.equal(normal.length,8);
 const light=createUndergroundLight();
 light.update(w,p,{left:col-15,right:col+15,top:row-10,bottom:row+10});
 assert.ok(light.colorAt(col,row).strength>0);
 m.gateEnraged=true;
 assert.ok(gatekeeperLightSources(w)[4].emitter.level>normal[4].emitter.level);
});

test('Gatekeeper remains stationary in both combat phases',()=>{
 const g=createGame(),w=g.world,m=w.mobs.find(m=>m.kind==='gatekeeper'),p=g.player;
 const x=m.x,y=m.y;
 Object.assign(p,{x:x+210,y:y-p.height,health:1000});
 for(const health of [144,72]){
   m.health=health;
   for(let i=0;i<300;i++)stepGatekeeper(w,p,m,.02,g.effects);
   assert.equal(m.x,x);assert.equal(m.y,y);
 }
});

test('Gatekeeper punches can be jumped, spires can be sidestepped, and walls are not safe spots', () => {
  const { world, player } = createGame();
  const boss = world.mobs.find(m => m.kind === 'gatekeeper');
  for (const hot of [false, true]) {
    const dodge = (distance, input) => {
      const mob = { ...boss, awakened:true, gateEnraged:hot, gatePhase:'idle',
        gateAttack: hot && distance === 67 ? 2 : 1 };
      const p = { ...player, x:mob.x + distance, y:mob.y - player.height, grounded:true };
      const tick = () => stepGatekeeper(world, p, mob, 1/60, []);
      tick();
      assert.equal(mob.gateKind, distance === 67 ? 'fist' : 'eruption');
      // Start from rest with no special gear and react after 200 ms.
      for (let i=0; i<60 && mob.gatePhase==='windup'; i++) {
        movePlayer(world, p, i < 12 ? {} : input, 1/60);
        tick();
      }
      assert.equal(mob.gatePhase, 'impact');
      return p.health;
    };
    assert.equal(dodge(67, {}), hot ? 76 : 83);
    assert.equal(dodge(67, { jump:true, up:true }), 100);
    assert.equal(dodge(210, { right:true }), 100);
    assert.equal(dodge(-390, {}), hot ? 80 : 86);
    assert.equal(dodge(-390, { right:true }), 100);
  }
});
