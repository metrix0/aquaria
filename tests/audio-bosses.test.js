import test from 'node:test';
import assert from 'node:assert/strict';
import { bossEncounter, bossIds, musicEncounter } from '../src/gameplay/boss-encounter.js';
import { GATEKEEPER_ARENA } from '../src/world/island-cave.js';
import { TILE, WEST_EXTENSION } from '../src/world/generation.js';
import { catalog } from '../src/audio/catalog.js';
import { musicFor } from '../src/audio/director.js';

function fixture(kind) {
  const player = { x: 100, y: 100, height: 23 };
  const mob = { kind, x: 160, y: 100, health: 100, maxHealth: 100 };
  const game = { player, world: { mobs: [mob] } };
  return { player, mob, game };
}

test('Gatekeeper music covers the grab and entire arena without forcing the HUD', () => {
  const { player, mob, game } = fixture('gatekeeper');
  const floor = GATEKEEPER_ARENA.floor * TILE;
  mob.x = (WEST_EXTENSION + GATEKEEPER_ARENA.center) * TILE;
  mob.y = floor;
  player.x = (WEST_EXTENSION + 25) * TILE;
  player.y = floor - player.height;
  assert.equal(musicEncounter(game), null);
  game.world.gatekeeperGrab = { x: player.x, y: player.y };
  assert.equal(musicEncounter(game, null).id, 'gatekeeper');
  game.world.gatekeeperGrab = null;
  player.flightOrigin = { x: player.x, y: player.y };
  assert.equal(musicEncounter(game), null);
  for (const column of [GATEKEEPER_ARENA.left, GATEKEEPER_ARENA.center, GATEKEEPER_ARENA.right]) {
    player.x = (WEST_EXTENSION + column + .5) * TILE;
    assert.equal(bossEncounter(game), null);
    assert.equal(musicEncounter(game, null).id, 'gatekeeper');
  }
  mob.health = 50;
  assert.equal(musicEncounter(game, null).phase, 2);
  game.world.gatekeeperDefeated = true;
  assert.equal(musicEncounter(game, null), null);
});

test('every boss preview has two different playable scores and respects defeat and distance', () => {
  const files = new Set();
  for (const id of bossIds) {
    const { game, mob, player } = fixture(id === 'captain-ghost' ? 'ghost' : id);
    mob.testSpawn = true;
    mob.resident = id === 'captain-ghost';
    player.flightOrigin = { x: player.x, y: player.y };
    for (const phase of [1, 2]) {
      mob.health = phase === 1 ? 100 : 25;
      const boss = musicEncounter(game, null);
      const score = musicFor({ area: 'cave', combat: true, boss });
      assert.equal(score, 'music.boss.' + id + (phase === 2 ? '.phase2' : ''));
      files.add(catalog[score].files[0]);
    }
    mob.x += 2000;
    assert.equal(musicEncounter(game, null), null);
    mob.x -= 2000;
    player.downed = {};
    assert.equal(musicEncounter(game, null), null);
    player.downed = null;
    mob.health = 0;
    assert.equal(musicEncounter(game, null), null);
  }
  assert.equal(files.size, bossIds.length * 2);
});

test('chases and long range attacks keep their own music between attacks', () => {
  for (const [id, range, flags] of [
    ['jade-serpent', 190, { engaged: true }],
    ['bone-parasite', 300, { parasiteMode: 'circle' }],
    ['temple-priest', 600, { cultAggro: true }],
    ['kraken', 650, { engaged: true }],
  ]) {
    const { game, mob, player } = fixture(id);
    Object.assign(mob, flags, { x: player.x + range });
    assert.equal(musicEncounter(game, null).id, id);
    mob.x = player.x + 1000;
    assert.equal(musicEncounter(game, null), null);
  }
});
