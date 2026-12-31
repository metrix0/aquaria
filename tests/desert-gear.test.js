import assert from 'node:assert/strict';
import test from 'node:test';
import { RELICS, RELIC_CHANCE, relicDrop } from '../src/relics.js';
import { isStackable } from '../src/inventory.js';
import { createGame, stepGame, useUtilityItem, useWeapon } from '../src/gameplay/simulation.js';
import { damageMob, stepMobs } from '../src/gameplay/mobs.js';
import { stepRelics } from '../src/gameplay/relic-effects.js';
import { movePlayer, toggleGodMode } from '../src/gameplay/player.js';
import { decodeSave, encodeSave } from '../src/save.js';
import { WATER, WEST_EXTENSION, TILE } from '../src/world/generation.js';

const dt = 1 / 60;
function emptyGame() {
  const game = createGame();
  game.world.mobs = [];
  return game;
}

test('relic odds stay low, repeatable and evenly split, with a boost for mapped treasure', () => {
  for (const treasure of [false, true]) {
    const chest = { id: 'cache-123', treasure }, counts = new Map();
    const runs = 50000;
    for (let seed = 0; seed < runs; seed++) {
      const drop = relicDrop(chest, seed);
      if (!drop) continue;
      assert.deepEqual(drop, relicDrop(chest, seed));
      assert.equal(drop.count, 1);
      counts.set(drop.id, (counts.get(drop.id) || 0) + 1);
    }
    const expected = runs * (treasure ? RELIC_CHANCE.treasure : RELIC_CHANCE.ordinary) / 6;
    assert.equal(counts.size, 6);
    for (const [id] of RELICS) {
      assert.equal(isStackable(id), false);
      assert.ok(Math.abs(counts.get(id) - expected) < expected * .3, id);
    }
  }
});

test('hourglass rewinds position and health only, and reloading cannot reset it', () => {
  const game = emptyGame(), p = game.player;
  game.inventory.hotbar[1] = { id: 'hourglass-of-regret', count: 1 };
  const x = p.x;
  p.health = 85;
  assert.match(useUtilityItem(game, 1).message, /memories/);
  for (let i = 0; i < 242; i++) stepGame(game, {}, dt);
  p.x += 32;
  p.health = 6;
  p.oxygen = 12;
  p.lives = 2;
  assert.match(useUtilityItem(game, 1).message, /rewound/);
  assert.deepEqual([p.x, p.health, p.oxygen, p.lives], [x, 85, 12, 2]);
  const reloaded = createGame(decodeSave(encodeSave(game)));
  assert.match(useUtilityItem(reloaded, 1).message, /recharging/);
});

test('Sandwalker momentum holds only at the calm surface', () => {
  const { world, player } = emptyGame();
  player.addons.feet = 'sandwalkers-boots';
  const tryStride = (column, dx, rain = 0) => {
    Object.assign(player, { x: (WEST_EXTENSION + column) * TILE, y: WATER - player.height, dy: 3, dx });
    movePlayer(world, player, { right: true, conditions: { rain } }, dt);
    return player.sandStride;
  };
  assert.ok(tryStride(-100, 108));
  assert.equal(player.y + player.height, WATER);
  assert.equal(tryStride(-100, 20), false);
  assert.equal(tryStride(-100, 108, 1), false);
  assert.equal(tryStride(-2150, 108), false);
});

test('Scarab shatters once and cannot be recovered by reloading', () => {
  const game = emptyGame(), p = game.player;
  p.addons.chest = 'scarab-brooch';
  p.health = 0;
  assert.match(stepGame(game, {}, dt), /shattered/);
  assert.equal(p.health, 15);
  assert.equal(p.addons.chest, null);
  assert.equal(createGame(decodeSave(encodeSave(game))).progress.addons.chest, null);
  p.health = 0;
  stepGame(game, {}, dt);
  assert.ok(p.downed);
});

test('mask can raise one nearby hostile, which attacks and expires', () => {
  const game = createGame(), { player, world, effects } = game;
  const spider = world.mobs.find(m => m.kind === 'spider');
  const fallen = { ...spider, x: player.x, y: player.y + 12, health: 1 };
  const target = { ...fallen, x: player.x + 9, health: 12 };
  world.mobs = [fallen, target];
  player.addons.head = 'pharaohs-mask';
  stepRelics(game, {}, dt);
  damageMob(world, fallen, 10, 0, 0, effects, { attacker: player, random: () => .1 });
  assert.equal(player.shade?.kind, 'spider');
  stepRelics(game, {}, .5);
  assert.equal(target.health, 10);
  stepRelics(game, {}, 12);
  assert.equal(player.shade, null);
});

test('Sunforged stores daylight across saves and consumes a charge only on a night hit', () => {
  const game = createGame();
  game.inventory.hotbar[1] = { id: 'sunforged-scimitar', count: 1 };
  stepRelics(game, { night: false }, 70);
  assert.equal(game.sunCharge, 6);
  assert.equal(createGame(decodeSave(encodeSave(game))).sunCharge, 6);
  const { world, player } = game;
  toggleGodMode(world, player);
  const target = { ...world.mobs.find(m => m.kind === 'crab'), health: 20, maxHealth: 20 };
  world.mobs = [target];
  for (const night of [false, true]) {
    useWeapon(game, 1, player.x + 72, player.y + 12);
    for (let i = 0; i < 40; i++) {
      Object.assign(target, { x: player.x + 12, y: player.y + 3 });
      stepGame(game, { night }, dt);
    }
    assert.equal(game.sunCharge, night ? 5 : 6);
  }
  assert.equal(target.health, 10);
  assert.ok(target.sunBurn > 0);
  for (let i = 0; i < 180; i++) stepMobs(world, player, dt, i * dt, null, true, game.enemies, game.effects);
  assert.equal(target.health, 7);
});

test('Mirage dodge requires two taps, leaves a decoy and respects its cooldown', () => {
  const game = emptyGame(), { world, player } = game;
  player.addons.legs = 'mirage-cloak';
  const tap = () => {
    movePlayer(world, player, { right: true }, dt);
    movePlayer(world, player, {}, dt);
  };
  tap();
  assert.ok(!player.mirage);
  const origin = player.x;
  tap();
  assert.equal(player.mirage?.x, origin);
  assert.ok(player.dx > 200 && player.hurt > 0);
  for (let i = 0; i < 181; i++) movePlayer(world, player, {}, dt);
  assert.ok(!player.mirage);
  tap(); tap();
  assert.ok(!player.mirage);
});

test('nearby fighters chase the mirage and reacquire the wearer when it fades', () => {
  const game = createGame(), { player, world } = game;
  const spider = world.mobs.find(m => m.kind === 'spider');
  Object.assign(spider, { x: player.x + 12, y: player.y + player.height });
  world.mobs = [spider];
  player.mirage = { x: player.x + 40, y: player.y, life: 3, facing: -1 };
  stepMobs(world, player, dt, 0, null, false, game.enemies, game.effects);
  assert.equal(spider.lastSeenPlayer.x, player.mirage.x);
  player.mirage = null;
  stepMobs(world, player, dt, dt, null, false, game.enemies, game.effects);
  assert.equal(spider.lastSeenPlayer.x, player.x);
});
