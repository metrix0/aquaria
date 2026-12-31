import test from 'node:test';
import assert from 'node:assert/strict';
import { awardTileAction, useWeapon, createGame, nearestItem, oxygenCapacity, stepGame } from '../src/gameplay/simulation.js';
import { decodeSave, encodeSave } from '../src/save.js';
import { createRuneSync } from '../src/multiplayer/rune-sync.js';
import { renderRuneOffers } from '../src/rune-ui.js';
import { createWorld, tileAt } from '../src/world.js';
import { strikeMob } from '../src/gameplay/class-effects.js';
import { stepPoison, takeDamage, updateOxygen } from '../src/gameplay/player.js';
import { BOW, MATERIAL } from '../src/content.js';
import { PACT_HEALTH_COST, POWERS, RUNE_HALF_WIDTH, runeDistance, runeValue } from '../src/gameplay/runes.js';
import { MIN_RUNE_SPACING, placeRunes, protectedRuneSite } from '../src/world/rune-stones.js';
import { JUNGLE_CAVE, TILE, WEST_EXTENSION } from '../src/world/generation.js';
import { PYRAMIDS, TRAPS } from '../src/world/western-reaches.js';
import { zoneAt } from '../src/world/zones.js';

const fresh = () => createGame({weatherSeed:42,world:{}});

function checkQuotas(world) {
  const stones = [...world.runes.values()];
  const counts = {};
  for (const r of stones) {
    counts[r.area] = (counts[r.area] ?? 0) + 1;
    if (r.area === 'jungle') assert.ok(r.y / TILE < JUNGLE_CAVE.deepstoneRow, 'keep the temple approach clear');
    if (r.area === 'crypt') assert.equal(zoneAt({x:r.x,y:r.y-24,height:24}), 'jungle-temple');
  }
  assert.deepEqual(counts, {mines:2, jungle:2, crypt:2, flooded:2, sea:2, desert:2});
  assert.deepEqual(world.items.filter(item => item.kind === 'rune'), stones);
  assert.deepEqual([...world.fixtureIds].filter(id => id.startsWith('rune-')).sort(), [...world.runes.keys()].sort());
  const desert = stones.filter(r => r.area === 'desert').map(r => Math.floor(r.x/TILE) - WEST_EXTENSION);
  for (const base of PYRAMIDS) assert.equal(desert.filter(x => Math.abs(x-base) < 40).length, 1);
  for (const x of desert) assert.ok(TRAPS.every(([trap]) => Math.abs(trap-x) > 2));
}

test('each biome has exactly two supported stones with headroom, including after reload', () => {
  const g=fresh(), copy=createGame(decodeSave(encodeSave(g)));
  checkQuotas(g.world);
  checkQuotas(copy.world);
  const combinations = new Set();
  const sideCells = Math.ceil((RUNE_HALF_WIDTH - TILE / 2) / TILE);
  const island = [...g.world.runes.values()].filter(r=>r.area==='mines');
  for (const [index,r] of island.entries()) for (const other of island.slice(index+1)) {
    assert.ok(Math.hypot(r.x-other.x,r.y-other.y)>=MIN_RUNE_SPACING);
  }
  for (const [id,r] of g.world.runes) {
    assert.deepEqual(copy.world.runes.get(id),r);
    assert.equal(new Set(r.offers).size,3);
    assert.equal(protectedRuneSite(g.world,r.x,r.y),false,id);
    combinations.add([...r.offers].sort().join(','));
    const tx=Math.floor(r.x/TILE), row=r.y/TILE;
    for (let dx = -sideCells; dx <= sideCells; dx++) assert.ok(tileAt(g.world, tx + dx, row), id);
    for (let dy = 1; dy <= Math.ceil(r.height / TILE); dy++) {
      for (let dx = -sideCells; dx <= sideCells; dx++) assert.equal(tileAt(g.world, tx + dx, row - dy), 0, id);
    }
    assert.equal(runeDistance({ x: r.x + RUNE_HALF_WIDTH, y: r.y - 32, height: 24 }, r), 0, id);
  }
  assert.equal(combinations.size,g.world.runes.size);
});

test('moving a flooded stone off a ledge preserves its choices and the nearby sea stone', () => {
  const game = createGame({ weatherSeed: 561989691, world: {} });
  const { runes } = game.world;
  const moved = runes.get('rune-flooded-1');
  assert.deepEqual(moved.offers, ['scavenger', 'shoal', 'spring']);
  assert.equal([...runes.values()].filter(r => r.area === 'flooded').length, 2);
  const sea = runes.get('rune-sea-0');
  assert.deepEqual(sea.offers, ['fault', 'gill', 'feather']);
  assert.ok(Math.hypot(moved.x - sea.x, moved.y - sea.y) >= MIN_RUNE_SPACING);
  for (const dx of [-1, 0, 1]) {
    assert.ok(tileAt(game.world, Math.floor(moved.x / TILE) + dx, moved.y / TILE));
  }
});

test('thirty distinct powers scale with rank and appear across seeds', () => {
  assert.equal(Object.keys(POWERS).length,30);
  assert.equal(new Set(Object.values(POWERS).map(p=>p.glyph.join(''))).size,30);
  for (const [id,power] of Object.entries(POWERS)) {
    assert.ok(runeValue({[id]:2},id)>runeValue({[id]:1},id),id);
    assert.notEqual(power.effect(1),power.effect(2),id);
  }
  const world = createWorld(), discovered=new Set();
  for (let seed=0;seed<100;seed++) {
    placeRunes(world,seed*352787);
    checkQuotas(world);
    const main=[...world.runes.values()].filter(r=>r.area==='mines');
    for (let i=0;i<main.length;i++) for (const r of main.slice(i+1)) assert.ok(Math.hypot(main[i].x-r.x,main[i].y-r.y)>=MIN_RUNE_SPACING);
    for (const r of world.runes.values()) {
      assert.ok(!protectedRuneSite(world,r.x,r.y));
      const tx = Math.floor(r.x / TILE);
      for (const dx of [-1, 0, 1]) assert.ok(tileAt(world, tx + dx, r.y / TILE), `${r.id} overhangs at seed ${seed}`);
      r.offers.forEach(id=>discovered.add(id));
    }
  }
  assert.equal(discovered.size,30);
});

test('retired third stones still count toward their biome without repeating shared rewards', () => {
  const id = crypto.randomUUID(), token = crypto.randomUUID();
  const old = {weatherSeed:42, progress:{runes:{pulse:1,stone:2},
    crew:{id, picks:{'rune-crypt-2':{token,power:'pulse'}}}}, world:{runes:{
    'rune-crypt-2':{token,power:'fault',party:[id]},
    'rune-jungle-1':{token:'one',power:'stone'},
    'rune-jungle-2':{token:'two',power:'stone'},
  }}};
  let game = createGame(old);
  for (let i=0; i<2; i++) {
    checkQuotas(game.world);
    const client = createRuneSync({game,self:'guest',host:false,
      show:()=>assert.fail('already claimed this stone'),save:()=>{}});
    client.tick(100);
    const available = area => [...game.world.runes.values()].filter(r => r.area === area && !r.receipt).length;
    assert.equal(available('crypt'),1);
    assert.equal(available('jungle'),0);
    assert.deepEqual(game.progress.runes, {pulse:1,stone:2});
    game = createGame(decodeSave(encodeSave(game)));
  }
});

test('opening a stone by touch requires a separate tap to choose a power', t => {
  const list = {replaceChildren(...cards) { this.children = cards; }};
  globalThis.document = {
    getElementById: () => list,
    createElement: () => ({style:{setProperty(){}}, append(){}, setAttribute(){}, getContext:()=>({fillRect(){}})}),
  };
  t.after(() => { delete globalThis.document; });
  const picks = [];
  const open = () => renderRuneOffers({offers:['pulse','shoal','pact']}, {}, id => picks.push(id));
  open();
  const card = list.children[1];
  card.onclick({detail:1}); // The tap started on the canvas.
  assert.deepEqual(picks, []);
  card.onpointerdown();
  card.onclick({detail:1});
  assert.deepEqual(picks, ['shoal']);
  open();
  list.children[0].onclick({detail:0}); // Keyboard activation.
  assert.deepEqual(picks, ['shoal','pulse']);
});

test('legacy spent grove and underground stones occupy main cave slots without deleting earned powers', () => {
  const snapshot={weatherSeed:42,progress:{runes:{pact:1,breath:2}},world:{runes:{
    'rune-grove-0':{token:'a',power:'pact'},
    'rune-underground-0':{token:'b',power:'breath'},
  }}};
  const game=createGame(snapshot);
  const spent=[...game.world.runes.values()].filter(r=>r.area==='mines' && r.receipt);
  assert.equal(spent.length,2);
  assert.deepEqual(game.progress.runes,snapshot.progress.runes);
  const restored=createGame(decodeSave(encodeSave(game)));
  assert.deepEqual([...restored.world.runes.values()].filter(r=>r.area==='mines' && r.receipt),spent);
});

test('a full draw spends one arrow and produces two independent spectral shots', () => {
  const game=fresh();
  game.progress.runes.shoal=2;
  game.progress.runes.longshot=1;
  game.progress.runes.swift=1;
  game.inventory.hotbar[0]={id:'bow',count:1};
  game.inventory.add('arrow',3);
  useWeapon(game,0,game.player.x+100,game.player.y,{elapsed:BOW.drawTime});
  assert.equal(game.inventory.count('arrow'),2);
  const [original,left,right]=game.projectiles;
  assert.ok(left.ghost && right.ghost && left.dy < right.dy);
  assert.equal(left.damage,original.damage*runeValue(game.progress.runes,'shoal'));
  assert.notEqual(left.hitMobs,right.hitMobs);
  assert.ok(Math.abs(Math.hypot(original.dx,original.dy)-240*1.12)<1e-7);
  assert.ok(game.attack.duration<BOW.cooldown);
});

test('new defensive, retaliatory and resource powers work on an ordinary diver', t => {
  const game=fresh(), p=game.player;
  Object.assign(game.progress.runes,{shell:1,riposte:1,razor:1,desperate:1,execution:1,lung:1,gill:1,purifier:1,pulse:2,scavenger:1});
  p.health=50;
  assert.equal(takeDamage(p,20),19);
  assert.ok(p.runeRiposteReady);
  const mob=game.world.mobs.find(m=>m.kind==='crab');
  Object.assign(mob,{health:25,maxHealth:100,respawn:0});
  strikeMob(game,mob,10,0,65,false,'sword');
  assert.ok(Math.abs(mob.health-8.4)<1e-7);
  assert.equal(p.runeRiposteReady,false);

  const stone=game.world.runes.get('rune-sea-0');
  Object.assign(p,{x:stone.x,y:stone.y-50,oxygen:20});
  updateOxygen(game.world,p,1,oxygenCapacity(game));
  assert.ok(Math.abs(p.oxygen-19.1)<1e-7);
  Object.assign(p,{poison:5,poisonTick:1});
  stepPoison(p,.5,game.effects);
  assert.ok(Math.abs(p.poison-4.4)<1e-7);
  t.mock.method(Math,'random',()=>.01);
  const before=game.inventory.count('copper'), health=p.health;
  awardTileAction(game,{tx:Math.floor(p.x/TILE),ty:Math.floor(p.y/TILE),before:MATERIAL.copper,item:'copper',amount:1});
  assert.equal(game.inventory.count('copper'),before+2);
  assert.equal(p.health,health+3);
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
  assert.equal(mob.health,40);
  assert.ok(game.projectiles.some(p=>p.spellFx==='beam'));
  game.world.mobs=[];
  p.y-=24*TILE;
  for(let i=0;i<240 && !game.projectiles.some(p=>p.spellFx==='tidal-pulse');i++) stepGame(game,{},1/60);
  assert.ok(game.projectiles.some(p=>p.spellFx==='tidal-pulse'));
});

test('Abyssal Bargain uses health even with no mana and never prevents a non-drowning death', () => {
  const game=fresh(), p=game.player, r=game.world.runes.get('rune-sea-0');
  Object.assign(p,{x:r.x,y:r.y-50,oxygen:.001,mana:0});
  game.progress.runes.pact=2;
  stepGame(game,{},1/60);
  assert.equal(p.oxygen,12);assert.equal(p.health,100-PACT_HEALTH_COST);assert.equal(p.mana,0);assert.ok(!p.downed);
  p.health=PACT_HEALTH_COST; p.oxygen=.001;
  stepGame(game,{},1/60);
  assert.ok(p.downed);assert.equal(p.mana,0);
  const unharmed=fresh(); unharmed.progress.runes.pact=1; unharmed.player.health=0;
  stepGame(unharmed,{},1/60); assert.ok(unharmed.player.downed);
});

test('shared activations give independent choices to everyone present exactly once, even after reconnect', () => {
  const games = {host:fresh(),a:fresh(),b:fresh()};
  const clients = {}, panels = {}, notices = {}, awakenings = {};
  const id = [...games.host.world.runes.values()].find(r=>r.offers.includes('breath')).id;
  const stone = who => games[who].world.runes.get(id);
  const messages=[];
  function bind(self) {
    const game=games[self];
    game.progress.crew ??= {id:crypto.randomUUID()};
    game.player.member=game.progress.crew.id;
    clients[self]=createRuneSync({game,self,host:self==='host',authority:()=> 'host',
      peer:name=>games[name]?.player,show:r=>panels[self]=r.id,dismiss:()=>panels[self]=null,
      save:()=>{},awaken:()=>awakenings[self]=(awakenings[self]??0)+1,notice:n=>notices[self]=n,send:msg=>{
        messages.push(msg);
        for(const [other,client] of Object.entries(clients)) if(other!==self) client.receive(self,msg);
      }});
  }
  for (const self of Object.keys(games)) bind(self);
  games.host.wayfarerPeersAll=[games.a.player,games.b.player];
  // The initiator must be close. Companions can be on the other side of
  // the world, including inside the separate temple zone.
  games.b.world=games.b.worlds['water-temple'];
  games.b.zone='water-temple';
  clients.a.open(stone('a'));
  assert.deepEqual(panels,{});
  Object.assign(games.a.player,{x:stone('a').x,y:stone('a').y-games.a.player.height});
  assert.equal(nearestItem(games.a).id,id);
  clients.a.open(stone('a'));
  assert.deepEqual(panels,{host:id,a:id,b:id});
  const broadcast=messages.find(m=>m.type==='spent');
  clients.host.receive('a',messages.find(m=>m.type==='request'));
  games.b.progress.runes.breath=1;
  const before=oxygenCapacity(games.b);
  const other=stone('a').offers.find(power=>power!=='breath');
  clients.a.choose(other);
  assert.equal(games.a.progress.runes[other],1);
  assert.equal(panels.b,id);
  clients.b.choose('breath');
  assert.equal(oxygenCapacity(games.b),before+4);
  assert.equal(games.b.progress.runes.breath,2);
  assert.equal(games.a.progress.runes.breath,undefined);
  assert.equal(games.host.progress.runes.breath,undefined);
  assert.deepEqual(awakenings,{a:1});
  assert.equal(games.b.worlds.overworld.runes.get(id).receipt.power,'breath');
  clients.host.cancel();
  games.host=createGame(decodeSave(encodeSave(games.host)));
  panels.host=null;
  bind('host');
  clients.host.tick(2000);
  assert.equal(panels.host,id,'a deferred pick survives reload');
  clients.host.choose(other);
  assert.equal(games.host.progress.runes[other],1);
  games.b=createGame(decodeSave(encodeSave(games.b)));
  bind('b');
  clients.b.receive('host',broadcast);
  clients.host.tick(4000);
  clients.b.choose('breath');
  assert.equal(panels.b,null);
  const loaded=games.b;
  assert.equal(loaded.progress.runes.breath,2);
  assert.equal(loaded.world.runes.get(id).receipt.power,'breath');
  games.late=fresh();
  bind('late');
  clients.host.tick(6000);
  assert.equal(panels.late,undefined);
  assert.ok(stone('late').receipt,'late joiners see a spent stone');
  const oldPlayer=loaded.player;
  oldPlayer.downed={id:'test',remaining:.01,progress:0};oldPlayer.lives=3;
  stepGame(loaded,{},.05);
  assert.notEqual(loaded.player,oldPlayer);
  assert.equal(loaded.progress.runes.breath,2);
});

test('a downed crewmate can finish a shared choice after revival, even if the panel was interrupted',()=>{
  const game=fresh(), rune=game.world.runes.values().next().value;
  const id=crypto.randomUUID();
  game.progress.crew={id};
  let opened=0, dismissed=0;
  const client=createRuneSync({game,self:'guest',host:false,authority:()=> 'host',peer:()=>null,
    show:()=>opened++,dismiss:()=>dismissed++,save:()=>{},notice:()=>{},send:()=>{}});
  const receipt={token:crypto.randomUUID(),party:[id],power:rune.offers[0]};
  const message={type:'spent',id:rune.id,receipt};
  game.player.downed={id:'rescue'};
  client.receive('host',message);
  assert.equal(opened,0);
  game.player.downed=null;
  client.tick(100);
  assert.equal(opened,1);
  game.player.downed={id:'rescue-again'};
  client.tick(200);
  assert.equal(dismissed,1);
  game.player.downed=null;
  client.tick(300);
  assert.equal(opened,2);
  client.choose(rune.offers[2]);
  client.receive('host',message);
  assert.equal(opened,2);
  assert.equal(game.progress.runes[rune.offers[2]],1);
});

test('solo cancellation does not spend the stone and confirming twice only consumes one choice',()=>{
  const game=fresh(), rune=game.world.runes.values().next().value;
  Object.assign(game.player,{x:rune.x,y:rune.y-game.player.height});
  const noop=()=>{};
  const client=createRuneSync({game,self:'solo',host:true,show:noop,dismiss:noop,save:noop,notice:noop});
  client.open(rune);
  client.cancel();
  assert.ok(!rune.receipt);
  client.open(rune);
  client.choose(rune.offers[2]);
  client.choose(rune.offers[2]);
  assert.equal(game.progress.runes[rune.offers[2]],1);
});
