import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, nearestItem, oxygenCapacity, stepGame } from '../src/gameplay/simulation.js';
import { decodeSave, encodeSave } from '../src/save.js';
import { createRuneSync } from '../src/multiplayer/rune-sync.js';
import { tileAt } from '../src/world.js';
import { TILE } from '../src/world/generation.js';

const fresh = () => createGame({weatherSeed:42,world:{}});
test('each cave biome has two or three stones with headroom and the sea has one', () => {
  const g=fresh(), copy=createGame(decodeSave(encodeSave(g)));
  const counts = new Map();
  for (const [id,r] of g.world.runes) {
    assert.deepEqual(copy.world.runes.get(id),r);
    assert.equal(new Set(r.offers).size,3);
    const tx=Math.floor(r.x/TILE), row=r.y/TILE;
    assert.ok(tileAt(g.world,tx,row));
    for (let i=1;i<=r.height/TILE;i++) assert.equal(tileAt(g.world,tx,row-i),0);
    counts.set(r.area,(counts.get(r.area)||0)+1);
  }
  assert.equal(counts.get('sea'),1);
  for (const id of ['mines','grove','underground','jungle','crypt','flooded']) assert.ok([2,3].includes(counts.get(id)));
});

test('host serializes reservations, releases on cancel, and awards a repeated choice once across retries and reload', () => {
  const games = {host:fresh(),a:fresh(),b:fresh()};
  const clients = {}, panels = {}, notices = {};
  const id = [...games.host.world.runes.values()].find(r=>r.offers.includes('breath')).id;
  const stone = who => games[who].world.runes.get(id);
  const messages=[];
  for (const [self,game] of Object.entries(games)) {
    Object.assign(game.player,{x:stone(self).x,y:stone(self).y-game.player.height});
    assert.equal(nearestItem(game).id,id);
    clients[self]=createRuneSync({game,self,host:self==='host',authority:()=> 'host',
      peer:name=>games[name].player,show:r=>panels[self]=r.id,dismiss:()=>panels[self]=null,
      save:()=>{},notice:n=>notices[self]=n,send:msg=>{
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
