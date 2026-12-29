import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame } from '../src/gameplay/simulation.js';
import { collides } from '../src/gameplay/player.js';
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

test('god-mode teleport keeps flight active and moves the safe save origin', () => {
  const game=createGame();
  game.player.flightOrigin={x:game.player.x,y:game.player.y,height:game.player.height};
  assert.equal(teleportPlayer(game,'statues'),true);
  assert.equal(game.player.flightOrigin.x,game.player.x);
  assert.equal(teleportPlayer(game,'undergrounds'),true);
  assert.equal(game.player.flightOrigin.y,game.player.y);
  assert.equal(decodeSave(encodeSave(game)).player.x,game.player.x);
});
