import { CITY_EXITS, MARBLE_CITY_ZONE } from '../src/world/marble-city.js';
import { CITY_GATES } from '../src/gameplay/city-gates.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { mapParty } from '../src/world-map-peers.js';
import { COLS, TILE } from '../src/world/generation.js';
import { OVERWORLD_ZONE, WATER_TEMPLE_ZONE, createOverworldTempleDoors } from '../src/world/water-temple-interior.js';

const player = { x: 45.75, y: -14.5 };
const peer = id => ({ id, x: 30, y: 20, seenAt: 100 });

test('the world map tracks the player and fresh room poses across the entire world', () => {
  const game = { player: { ...player } };
  const [you] = mapParty(game);
  assert.equal(you.name, 'You');
  assert.equal(you.self, true);
  assert.equal(you.x, player.x);
  assert.equal(you.y, player.y);
  game.localPeerId = 'me';
  const far = { ...peer('other'), targetX: (COLS - 1) * TILE, targetY: 0, member: 'private' };
  game.wayfarerPeersAll = [peer('me'), far];
  const party = mapParty(game, 200);
  assert.equal(party.length, 2);
  assert.equal(party[1].x, far.targetX);
  assert.equal(party[1].y, far.targetY);
  assert.equal(party[1].name, 'Friend 1');
  assert.equal(party[1].self, false);
  assert.equal('member' in party[1], false);
  far.targetX -= 32;
  far.downed = { remaining: 12 };
  game.player.x += 128;
  game.player.health = 0;
  const updated = mapParty(game, 300);
  assert.equal(updated[0].x, game.player.x);
  assert.equal(updated[1].x, far.targetX);
  assert.ok(updated.every(marker => marker.downed));
});

test('temple visitors appear at the entrance, with the exact return point for the local player', () => {
  const [door] = createOverworldTempleDoors();
  const visitor = { ...peer('visitor'), zone: WATER_TEMPLE_ZONE };
  const outside = peer('outside');
  const game = { player, zone: OVERWORLD_ZONE, wayfarerPeers: [outside], wayfarerPeersAll: [visitor, outside] };
  const [, friend] = mapParty(game, 100);
  assert.equal(friend.x, door.x);
  assert.equal(friend.y, door.y);
  assert.equal(friend.zone, WATER_TEMPLE_ZONE);
  game.zone = WATER_TEMPLE_ZONE;
  game.wayfarerPeers = [visitor];
  game.overworldReturn = { x: door.x - 8, y: door.y + 4 };
  const [you, , other] = mapParty(game, 100);
  assert.equal(you.x, game.overworldReturn.x);
  assert.equal(you.y, game.overworldReturn.y);
  assert.equal(other.x, outside.x);
  assert.equal(other.zone, OVERWORLD_ZONE);
});

test('joins, departures and expired poses leave remaining labels and colors unchanged', () => {
  const game = { player, wayfarerPeersAll: [peer('a'), peer('b')] };
  const [, first, second] = mapParty(game, 110);
  game.wayfarerPeersAll = [peer('b'), peer('c')];
  const next = mapParty(game, 120);
  assert.ok(!next.some(marker => marker.id === first.id));
  assert.deepEqual(next.find(marker => marker.id === 'b'), second);
  assert.equal(next.find(marker => marker.id === 'c').name, first.name);
  assert.equal(mapParty(game, 5101).length, 1);
  game.wayfarerPeersAll = [];
  assert.equal(mapParty(game, 5102).length, 1);
});

test('a full room has distinct marker colors and labels', () => {
  const game = { player, wayfarerPeersAll: Array.from({ length: 64 }, (_, i) => peer(String(i))) };
  const party = mapParty(game, 100);
  assert.ok(party.every(marker => /^#[0-9a-f]{6}$/.test(marker.color)));
  assert.equal(new Set(party.map(marker => marker.color)).size, 65);
  assert.equal(new Set(party.map(marker => marker.name)).size, 65);
});

test('city visitors keep live street positions and appear at their nearer gate on the chart', () => {
  const [west,east] = CITY_EXITS;
  const traveler = { ...peer('traveler'), zone: MARBLE_CITY_ZONE, targetX: east.x, targetY: east.y-23 };
  const outside = peer('outside');
  const game = { player: { x: west.x, y: west.y-23 }, zone: MARBLE_CITY_ZONE, wayfarerPeersAll:[traveler, outside] };
  const [you,friend,third] = mapParty(game,120);
  assert.deepEqual(you.street,game.player);
  assert.deepEqual(friend.street,{x: traveler.targetX,y: traveler.targetY});
  assert.deepEqual([you.x,friend.x],CITY_GATES.map(gate=>gate.x));
  assert.equal(third.street,undefined);
  game.zone = OVERWORLD_ZONE;
  traveler.targetX = west.x+16;
  const [back,other] = mapParty(game,200);
  assert.equal(back.street,undefined);
  assert.equal(other.x,CITY_GATES[0].x);
  assert.equal(other.street.x,traveler.targetX);
});
