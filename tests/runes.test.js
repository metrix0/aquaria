import test from 'node:test';
import assert from 'node:assert/strict';
import { awardTileAction, useWeapon, createGame, nearestItem, oxygenCapacity, stepGame } from '../src/gameplay/simulation.js';
import { decodeSave, encodeSave } from '../src/save.js';
import { createRuneSync } from '../src/multiplayer/rune-sync.js';
import { tileAt } from '../src/world.js';
import { BOW, MATERIAL } from '../src/content.js';
import { POWERS } from '../src/gameplay/runes.js';
import { protectedRuneSite } from '../src/world/rune-stones.js';
import { TILE } from '../src/world/generation.js';

const fresh = () => createGame({weatherSeed:42,world:{}});
test('each cave biome has two or three stones with headroom and the sea has one', () => {
  const g=fresh(), copy=createGame(decodeSave(encodeSave(g)));
  const counts = new Map(), combinations = new Set(), powers = new Set();
  for (const [id,r] of g.world.runes) {
    assert.deepEqual(copy.world.runes.get(id),r);
    assert.equal(new Set(r.offers).size,3);
    assert.equal(protectedRuneSite(g.world,r.x,r.y),false,id);
    combinations.add([...r.offers].sort().join(','));
    r.offers.forEach(power => powers.add(power));
    const tx=Math.floor(r.x/TILE), row=r.y/TILE;
    assert.ok(tileAt(g.world,tx,row));
    for (let i=1;i<=r.height/TILE;i++) assert.equal(tileAt(g.world,tx,row-i),0);
    counts.set(r.area,(counts.get(r.area)||0)+1);
  }
  assert.equal(combinations.size,g.world.runes.size);
  assert.deepEqual([...powers].sort(),Object.keys(POWERS).sort());
  assert.equal(counts.get('sea'),1);
  for (const id of ['mines','grove','underground','jungle','crypt','flooded']) assert.ok([2,3].includes(counts.get(id)));
});

test('a full draw spends one arrow and produces two independent spectral shots', () => {
  const game=fresh();
  game.progress.runes.shoal=2;
  game.inventory.hotbar[0]={id:'bow',count:1};
  game.inventory.add('arrow',3);
  useWeapon(game,0,game.player.x+100,game.player.y,{elapsed:BOW.drawTime});
  assert.equal(game.inventory.count('arrow'),2);
  const [original,left,right]=game.projectiles;
  assert.ok(left.ghost && right.ghost && left.dy < right.dy);
  assert.equal(left.damage,original.damage*.9);
  assert.notEqual(left.hitMobs,right.hitMobs);
});

test('Ghost Fin spends one jump per press and recharges on landing', () => {
  const game=fresh(), p=game.player;
  game.progress.runes.skyfin=2;
  p.y -= 72; p.grounded=false; p.jumpGrace=0;
  for (let i=0;i<3;i++) stepGame(game,{jump:true,up:true},1/60);
  assert.equal(p.skyfinSpent,2);
  for (let i=0;i<180 && !p.grounded;i++) stepGame(game,{},1/60);
  assert.ok(p.grounded);
  stepGame(game,{jump:true,up:true},1/60);
  assert.equal(p.skyfinSpent,0);
});

test('Stormvein discharges from the mined ore and Falling Star bursts on impact', () => {
  const game=fresh(), p=game.player;
  game.progress.runes={fault:2,comet:1};
  const tx=Math.floor(p.x/TILE),ty=Math.floor(p.y/TILE)-1;
  const mob=game.world.mobs.find(m=>m.kind==='crab');
  Object.assign(mob,{x:(tx+2)*TILE,y:(ty+.5)*TILE,health:50,respawn:0});
  game.world.mobs=[mob];
  awardTileAction(game,{tx,ty,before:MATERIAL.copper,item:'copper',amount:1});
  assert.equal(mob.health,32);
  assert.ok(game.projectiles.some(p=>p.spellFx==='beam'));
  game.world.mobs=[];
  p.y-=24*TILE;
  for(let i=0;i<240 && !game.projectiles.some(p=>p.spellFx==='tidal-pulse');i++) stepGame(game,{},1/60);
  assert.ok(game.projectiles.some(p=>p.spellFx==='tidal-pulse'));
});

test('Abyssal Bargain buys air at exhaustion and leaves other deaths intact', () => {
  const game=fresh(), p=game.player, r=game.world.runes.get('rune-sea-0');
  Object.assign(p,{x:r.x,y:r.y-50,oxygen:.001,mana:16});
  game.progress.runes.pact=2;
  stepGame(game,{},1/60);
  assert.equal(p.oxygen,12);assert.equal(p.mana,8);assert.ok(!p.downed);
  p.health=0; stepGame(game,{},1/60);
  assert.ok(p.downed);assert.equal(p.mana,8);
});

test('host serializes reservations, releases on cancel, and awards a repeated choice once across retries and reload', () => {
  const games = {host:fresh(),a:fresh(),b:fresh()};
  const clients = {}, panels = {}, notices = {}, awakenings = {};
  const id = [...games.host.world.runes.values()].find(r=>r.offers.includes('breath')).id;
  const stone = who => games[who].world.runes.get(id);
  const messages=[];
  for (const [self,game] of Object.entries(games)) {
    Object.assign(game.player,{x:stone(self).x,y:stone(self).y-game.player.height});
    assert.equal(nearestItem(game).id,id);
    clients[self]=createRuneSync({game,self,host:self==='host',authority:()=> 'host',
      peer:name=>games[name].player,show:r=>panels[self]=r.id,dismiss:()=>panels[self]=null,
      save:()=>{},awaken:()=>awakenings[self]=(awakenings[self]??0)+1,notice:n=>notices[self]=n,send:msg=>{
        messages.push(msg);
        for(const [other,client] of Object.entries(clients)) if(other!==self) client.receive(self,msg);
      }});
  }
  clients.a.open(stone('a')); clients.b.open(stone('b'));
  assert.equal(panels.a,id);assert.ok(!panels.b);assert.match(notices.b,/in use/);
  clients.a.cancel();clients.b.open(stone('b'));assert.equal(panels.b,id);
  games.b.progress.runes.breath=1;
  const before=oxygenCapacity(games.b);
  clients.b.choose('breath');
  assert.equal(oxygenCapacity(games.b),before+6);
  clients.host.receive('b',messages.find(m=>m.action==='claim'));
  clients.host.tick(2000);
  assert.deepEqual(awakenings,{host:1,a:1,b:1});
  assert.equal(games.b.progress.runes.breath,2);
  assert.equal(games.a.progress.runes.breath,undefined);
  assert.equal(games.host.progress.runes.breath,undefined);
  for(const who of Object.keys(games)) assert.equal(stone(who).receipt.power,'breath');
  const loaded=createGame(decodeSave(encodeSave(games.b)));
  assert.equal(loaded.progress.runes.breath,2);
  assert.equal(loaded.world.runes.get(id).receipt.power,'breath');
  const oldPlayer=loaded.player;
  oldPlayer.downed={id:'test',remaining:.01,progress:0};oldPlayer.lives=3;
  stepGame(loaded,{},.05);
  assert.notEqual(loaded.player,oldPlayer);
  assert.equal(loaded.progress.runes.breath,2);
});
