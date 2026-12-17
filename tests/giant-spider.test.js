import test from 'node:test';
import assert from 'node:assert/strict';

import { MATERIAL } from '../src/content.js';
import {
  GIANT_SPIDER_WEB_WINDUP,
  giantSpiderSpec,
  stepGiantSpider,
} from '../src/gameplay/enemies/giant-spider.js';
import { SPAWN_CATEGORIES, spawnEnemyNear } from '../src/gameplay/enemy-spawner.js';
import { playerImmobilized, playerStatusEffects } from '../src/gameplay/player.js';
import { createGame, stepGame } from '../src/gameplay/simulation.js';
import { editTile, solidAt } from '../src/world.js';
import { JUNGLE_CAVE, TILE, WEST_EXTENSION } from '../src/world/generation.js';

const NO_INPUT = { left: false, right: false, up: false, down: false, jump: false };

test('giant spiders inhabit the jungle underground and Spawn menu', () => {
  const { world, player } = createGame();
  const spiders = world.mobs.filter((m) => m.kind === 'giant-spider');
  assert.ok(spiders.length >= 3, `expected >= 3 jungle giant spiders, got ${spiders.length}`);
  const minX = (JUNGLE_CAVE.center - JUNGLE_CAVE.halfSpan + WEST_EXTENSION) * TILE;
  const maxX = (JUNGLE_CAVE.center + JUNGLE_CAVE.halfSpan + WEST_EXTENSION) * TILE;
  for (const s of spiders) {
    assert.ok(s.x >= minX && s.x <= maxX, `${s.id} should be inside jungle cave span`);
    assert.ok(s.y >= 23 * TILE, `${s.id} should be underground`);
  }

  const jungleCat = SPAWN_CATEGORIES.find((c) => c.name === 'Jungle');
  assert.ok(jungleCat.entries.some(([id]) => id === 'giant-spider'));

  player.x = (JUNGLE_CAVE.center + WEST_EXTENSION) * TILE;
  player.y = (JUNGLE_CAVE.entryFloor - 2) * TILE;
  const spawned = spawnEnemyNear(world, player, 'giant-spider');
  assert.ok(spawned.mob && spawned.mob.kind === 'giant-spider');
});

test('giant spider moves through solid walls like the giant worm toward jungle cavern players', () => {
  const { world, player, effects } = createGame();
  const cx = JUNGLE_CAVE.center + WEST_EXTENSION;
  const floor = JUNGLE_CAVE.entryFloor;
  player.x = cx * TILE;
  player.y = (floor - 2) * TILE;

  // Place giant spider deep inside solid rock wall adjacent to cavern
  const spiderTx = cx - 4;
  const spiderTy = floor + 3;
  editTile(world, spiderTx, spiderTy, MATERIAL.stone);
  assert.equal(solidAt(world, spiderTx, spiderTy), true);

  const spider = {
    id: 'test-giant-spider-wall',
    kind: 'giant-spider',
    x: (spiderTx + 0.5) * TILE,
    y: (spiderTy + 0.5) * TILE,
    homeX: (spiderTx + 0.5) * TILE,
    homeY: (spiderTy + 0.5) * TILE,
    health: giantSpiderSpec.maxHealth,
    maxHealth: giantSpiderSpec.maxHealth,
    dx: 0,
    dy: 0,
    hurt: 0,
    phase: 0.4,
  };

  const startX = spider.x;
  const startY = spider.y;
  for (let i = 0; i < 30; i++) {
    stepGiantSpider(world, player, spider, 1 / 60, effects);
  }
  assert.ok(spider.x > startX && spider.y < startY, 'giant spider burrows straight through solid stone toward player');
});

test('giant spider shoots spider web that damages and locks player until continuous movement key presses', () => {
  const game = createGame();
  const { world, player, effects } = game;
  const cx = JUNGLE_CAVE.center + WEST_EXTENSION;
  const floor = JUNGLE_CAVE.entryFloor;
  player.x = (cx + 4) * TILE;
  player.y = floor * TILE - player.height;
  player.hurt = 0;

  // Clear direct line of sight across entry cavern
  for (let tx = cx - 2; tx <= cx + 6; tx++) {
    for (let ty = floor - 4; ty < floor; ty++) {
      editTile(world, tx, ty, MATERIAL.air);
    }
    editTile(world, tx, floor, MATERIAL.stone);
  }

  const spider = {
    id: 'test-giant-spider-web',
    kind: 'giant-spider',
    x: (cx - 1) * TILE,
    y: (floor - 2) * TILE,
    homeX: (cx - 1) * TILE,
    homeY: (floor - 2) * TILE,
    health: giantSpiderSpec.maxHealth,
    maxHealth: giantSpiderSpec.maxHealth,
    dx: 0,
    dy: 0,
    facing: 1,
    hurt: 0,
    phase: 0.2,
    spiderClock: 0,
    webCooldown: 0,
    windup: 0,
    wasInSolid: false,
    burrowFxTimer: 0,
    aggroTimer: 4,
  };
  world.mobs = [spider];

  // Enter rapid windup and fire spider-web projectile
  stepGiantSpider(world, player, spider, 1 / 60, effects);
  assert.ok(spider.windup > 0);
  stepGiantSpider(world, player, spider, GIANT_SPIDER_WEB_WINDUP + 0.02, effects);
  const web = world.projectiles.find((p) => p.kind === 'spider-web');
  assert.ok(web, 'fires a fast spider-web projectile');

  // Step game until web strikes the player
  const startHp = player.health;
  for (let i = 0; i < 40 && !player.webbed; i++) {
    stepGame(game, NO_INPUT, 1 / 60);
  }
  assert.ok(player.health < startHp, 'spider web deals damage on impact');
  assert.equal(player.webbed, true, 'spider web locks the player');
  assert.equal(playerImmobilized(player), true, 'webbed player is immobilized');
  assert.ok(playerStatusEffects(player).some((e) => e.id === 'webbed'));

  // Holding one movement key statically without pressing continuously does NOT free player
  const lockedX = player.x;
  for (let i = 0; i < 120; i++) {
    stepGame(game, { ...NO_INPUT, right: true }, 1 / 60);
  }
  assert.equal(player.webbed, true, 'passive hold or waiting out time does not break the web');
  assert.equal(player.x, lockedX, 'player stays locked in place while webbed');

  // Release and press movement keys continuously -> progress fills and player breaks free
  stepGame(game, NO_INPUT, 1 / 60);
  for (let press = 0; press < 10 && player.webbed; press++) {
    const dirInput = press % 2 === 0 ? { ...NO_INPUT, left: true } : { ...NO_INPUT, right: true };
    stepGame(game, dirInput, 1 / 60);
    stepGame(game, NO_INPUT, 1 / 60);
  }
  assert.equal(player.webbed, false, 'continuous movement button presses free the player from web');
  assert.equal(playerImmobilized(player), false);

  // Player can move normally again after breaking free
  const freedX = player.x;
  for (let i = 0; i < 10; i++) {
    stepGame(game, { ...NO_INPUT, right: true }, 1 / 60);
  }
  assert.ok(player.x > freedX, 'player moves freely once out of the web');
});
