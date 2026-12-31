import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, nearestItem, stepGame } from '../src/gameplay/simulation.js';
import { collides, playerInWater } from '../src/gameplay/player.js';
import { MARBLE_CITY_ZONE } from '../src/world/marble-city.js';
import { SPAWN, TILE, WEST_EXTENSION } from '../src/world/generation.js';
import { desertCavity, PYRAMIDS } from '../src/world/western-reaches.js';
import { TELEPORT_DESTINATIONS, teleportPlayer } from '../src/gameplay/teleport.js';
import { krakenDeckAt } from '../src/gameplay/kraken-rafts.js';
import { zoneAt } from '../src/world/zones.js';
import { encodeSave, decodeSave } from '../src/save.js';
import { CORAL_OPEN_ID } from '../src/world/ocean-layout.js';

test('all teleport destinations are accessible without clipping or changing progress', () => {
  const game = createGame();
  const world = game.world;
  world.coralMarks = [1,2,3,4];
  for (const d of TELEPORT_DESTINATIONS) {
    game.player.dx = 120;
    game.player.dy = 90;
    assert.equal(teleportPlayer(game,d.id),true,d.id);
    assert.equal(game.zone,d.zone);
    assert.equal(collides(game.world,game.player.x,game.player.y,game.player.height),false,d.id);
    assert.equal(game.player.dx,0);
    assert.equal(game.player.dy,0);
    if(d.id === 'undergrounds') assert.equal(zoneAt(game.player),null); // arrival is before the lower galleries
    if(d.id === 'mermaid-puzzle') assert.ok(game.world.items.some(i=>i.kind==='coral-dial' && Math.abs(i.x-game.player.x)<64 && Math.abs(i.y-game.player.y)<64));
    if(d.id === 'statues') assert.ok(game.world.items.some(i=>i.kind==='temple-sign' && Math.abs(i.x-game.player.x)<64));
    if(d.id === 'kraken') assert.equal(krakenDeckAt(game.world, game.player.x).top, game.player.y + game.player.height);
  }
  assert.deepEqual(world.coralMarks,[1,2,3,4]);
  assert.equal(world.harvested.has(CORAL_OPEN_ID),false);
  assert.deepEqual(decodeSave(encodeSave(game)).world.coralMarks,[1,2,3,4]);
  assert.equal(teleportPlayer(game,'cave-1'),true);
  assert.equal(game.world,world);
  assert.equal(teleportPlayer(game,'bad'),false);
});

test('T then 7 skips targeted and broken decks and respects a defeated Kraken', () => {
  const game = createGame();
  const boss = game.world.mobs.find(m => m.id === 'kraken-east');
  assert.equal(TELEPORT_DESTINATIONS[6].id, 'kraken');
  boss.breakTarget = 1;
  boss.brokenDecks = { 2: 7 };
  assert.equal(teleportPlayer(game, 'kraken'), true);
  assert.equal(krakenDeckAt(game.world, game.player.x).index, 0);
  boss.health = 0;
  assert.equal(teleportPlayer(game, 'kraken'), false);
});

test('teleporting between islands and caverns does not trigger a boss pull on the next frame', () => {
  const game = createGame();
  const kraken = game.world.mobs.find(m => m.id === 'kraken-east');
  stepGame(game,{},1/60);
  for (const id of ['jungle','undergrounds','starting-island']) {
    assert.ok(teleportPlayer(game,id));
    const x = game.player.x;
    stepGame(game,{},1/60);
    assert.equal(game.player.x,x);
    assert.ok(!game.world.gatekeeperGrab);
    assert.ok(!kraken.devour);
  }
});

test('Starting Island always returns to the original spawn from either world and releases the helm', () => {
  const game = createGame();
  const raft = {id:'test-raft',driver:'local',cells:[]};
  game.world.rafts.push(raft);
  Object.assign(game.player, {isSailingOnRaft:true, onRaft:true, raftId:raft.id});
  assert.equal(teleportPlayer(game,'missing'),false);
  assert.equal(raft.driver,'local');
  assert.ok(teleportPlayer(game,'starting-island'));
  assert.equal(raft.driver,null);
  assert.equal(game.player.isSailingOnRaft,false);
  assert.equal(game.player.raftId,null);
  assert.ok(teleportPlayer(game,'statues'));
  assert.ok(teleportPlayer(game,'starting-island'));
  assert.equal(game.world,game.worlds.overworld);
  assert.equal(game.player.x,SPAWN.x);
  assert.equal(game.player.y,SPAWN.y);
  assert.equal(decodeSave(encodeSave(game)).player.x,SPAWN.x);
});

test('desert destinations land on dry floors with the gate and market ready to use', () => {
  const g = createGame();
  for (const id of ['desert','oasis','west-pyramid','east-pyramid','pyramid-entrance','buried-ship','city-gate']) {
    assert.ok(teleportPlayer(g,id));
    const {x,y} = g.player;
    stepGame(g,{},1/60);
    assert.equal(zoneAt(g.player),'desert',id);
    assert.equal(playerInWater(g.world,g.player),false,id);
    assert.ok(g.player.grounded,id);
    assert.ok(Math.abs(g.player.y - y) <= .01, id); // Collision skin at the floor.
    if (id.endsWith('-pyramid')) {
      const col = Math.floor(x/TILE)-WEST_EXTENSION;
      assert.ok(Math.abs(col-PYRAMIDS[Number(id==='east-pyramid')]) < 40);
      assert.equal(desertCavity(col,Math.floor(y/TILE)),1);
    }
  }
  assert.equal(nearestItem(g)?.kind,'city-gate');
  assert.equal(nearestItem(g)?.targetZone,undefined);
  assert.ok(teleportPlayer(g,'marble-city'));
  assert.equal(nearestItem(g)?.id,'marble-market');
  assert.ok(teleportPlayer(g,'upper-city'));
  assert.equal(g.zone,MARBLE_CITY_ZONE);
  assert.equal(nearestItem(g)?.shop,'trader');
  assert.equal(nearestItem(g)?.kind,'merchant');
  assert.ok(teleportPlayer(g,'leviathan-bell'));
  assert.equal(nearestItem(g)?.kind,'leviathan-bell');
  assert.ok(teleportPlayer(g,'open-ocean'));
  assert.equal(zoneAt(g.player),'ocean');
});

test('god-mode teleport keeps flight active and moves the safe save origin', () => {
  const game=createGame();
  game.player.flightOrigin={x:game.player.x,y:game.player.y,height:game.player.height};
  assert.equal(teleportPlayer(game,'statues'),true);
  assert.equal(game.player.flightOrigin.x,game.player.x);
  assert.equal(teleportPlayer(game,'undergrounds'),true);
  assert.equal(game.player.flightOrigin.y,game.player.y);
  assert.equal(decodeSave(encodeSave(game)).player.x,game.player.x);
});
