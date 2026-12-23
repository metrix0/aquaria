import test from 'node:test';
import assert from 'node:assert/strict';
import { audio } from '../src/audio/engine.js';
import pack from '../src/audio/packs/movement.js';
import { MATERIAL } from '../src/content.js';
import { useGrapplingHook } from '../src/gameplay/hook.js';
import { movePlayer, PLAYER_SIZE, playPistonMovement, updateOxygen } from '../src/gameplay/player.js';
import { HOOKS } from '../src/inventory.js';
import { TILE } from '../src/world/generation.js';

const floor = 20 * TILE;
function makeWorld(material = MATERIAL.stone, wet = false) {
  const cols = 140, rows = 50;
  const grid = new Uint8Array(cols * rows), flooded = new Uint8Array(cols * rows);
  grid.fill(material, 20 * cols);
  if (wet) flooded.fill(1, 5 * cols, 20 * cols);
  return { cols, rows, grid, flooded, doors: new Map(), vents: [], caveClimbs: [], mineDecks: [], rafts: [] };
}

const playerAt = (patch = {}) => ({
  x: 10.5 * TILE, y: floor - PLAYER_SIZE.height - .01, ...PLAYER_SIZE,
  dx: 0, dy: 0, fallDistance: 0, grounded: true, jumpGrace: 0,
  facing: 1, walkPhase: 0, oxygen: 32, health: 100, hook: null, ...patch,
});

function simulate(world, player, seconds, input = {}, hz = 60) {
  for (let n = 0; n < Math.round(seconds * hz); n++) movePlayer(world, player, input, 1 / hz);
}

test('local movement events use confirmed movement and registered cues', async t => {
  const calls = [];
  const originalPlay = audio.play;
  audio.play = async id => {
    assert.ok(pack[id], id);
    calls.push(id);
    return true;
  };
  t.after(() => { audio.play = originalPlay; });
  const clear = () => { calls.length = 0; };
  const count = text => calls.filter(id => id.includes(text)).length;

  await t.test('all terrain materials distinguish walking, running and crawling', () => {
    for (const surface of ['sand', 'stone', 'wood', 'soil', 'reef', 'deepstone']) {
      const world = makeWorld(MATERIAL[surface]);
      clear();
      simulate(world, playerAt(), 1.8, { right: true });
      assert.ok(count('footstep.' + surface) >= 3, surface);
      clear();
      simulate(world, playerAt({ carrotTime: 10 }), 1.8, { right: true });
      assert.ok(count('run.' + surface) >= 3, surface);
      clear();
      simulate(world, playerAt(), 1.8, { right: true, down: true });
      assert.ok(count('crawl.' + surface) >= 2, surface);
    }
  });

  await t.test('distance cadence is stable across simulation rates and inactive players are silent', () => {
    const counts = [];
    for (const hz of [30, 60, 120]) {
      clear();
      simulate(makeWorld(), playerAt(), 2, { right: true }, hz);
      counts.push(count('footstep.'));
    }
    assert.ok(Math.max(...counts) - Math.min(...counts) <= 1, counts.join(', '));
    for (const patch of [{}, { downed: {} }, { flightOrigin: { x: 0, y: 0 } }]) {
      clear();
      simulate(makeWorld(), playerAt(patch), 1, patch.downed || patch.flightOrigin ? { right: true } : {});
      assert.equal(calls.length, 0);
    }
  });

  await t.test('accepted jumps and landings distinguish impact', () => {
    clear();
    const world = makeWorld(), player = playerAt();
    movePlayer(world, player, { jump: true, up: true }, 1 / 60);
    simulate(world, player, .9);
    assert.equal(count('movement.jump'), 1);
    assert.equal(count('land.'), 1);
    clear();
    simulate(world, playerAt({ y: floor - PLAYER_SIZE.height - 72, grounded: false, dy: 350 }), .5);
    assert.equal(count('land.heavy'), 1);
  });

  await t.test('exertion breaths are reserved for sustained running', () => {
    const world = makeWorld(), player = playerAt({ carrotTime: 20 });
    clear();
    simulate(world, player, 5, { right: true });
    assert.ok(count('run.') > 0);
    assert.equal(count('breath.exertion'), 0);
    simulate(world, player, 5.5, { right: true });
    assert.equal(count('breath.exertion'), 1);
    simulate(world, player, 2);
    assert.equal(count('breath.exertion'), 1);
  });

  await t.test('climbing and moving-piston support produce confirmed footsteps', () => {
    for (const kind of ['rope', 'ladder']) {
      clear();
      const world = makeWorld();
      world.caveClimbs = [{ tx: 10, top: 3, bottom: 19, kind }];
      simulate(world, playerAt({ y: 12 * TILE, grounded: false }), 1.3, { up: true });
      assert.ok(count('climb.' + kind) >= 2);
    }
    clear();
    const world = makeWorld(), player = playerAt({ y: 8 * TILE });
    for (let i = 0; i < 120; i++) {
      const previousX = player.x;
      player.x += 1.8;
      playPistonMovement(world, player, {
        supported: true, previousX, previousY: player.y, wasGrounded: true, impact: 0, dt: 1 / 60,
      });
    }
    assert.ok(count('footstep.stone') >= 5);
    clear();
    playPistonMovement(world, player, {
      supported: false, previousX: player.x - 50, previousY: player.y, wasGrounded: true, impact: 0, dt: 1 / 60,
    });
    assert.equal(calls.length, 0);
  });

  await t.test('swim strokes, bubbles and oxygen pressure follow actual movement and breath state', () => {
    const world = makeWorld(MATERIAL.reef, true);
    clear();
    simulate(world, playerAt({ y: 8 * TILE, grounded: false }), 2, { right: true });
    assert.ok(count('swim.stroke') >= 3);
    assert.ok(count('bubbles') >= 1);
    assert.equal(count('water-enter'), 0); // Director-owned.
    clear();
    simulate(world, playerAt({ y: 5 * TILE - 12, grounded: false }), .8, { right: true });
    assert.ok(count('swim.surface') >= 1);
    clear();
    const player = playerAt({ y: 8 * TILE, oxygen: 7 });
    for (let i = 0; i < 32; i++) updateOxygen(world, player, .1, 32, false);
    assert.ok(count('oxygen.low') >= 1);
    player.oxygen = 3;
    for (let i = 0; i < 14; i++) updateOxygen(world, player, .1, 32, false);
    assert.ok(count('oxygen.critical') >= 1);
    player.y = 2 * TILE;
    updateOxygen(world, player, .1, 32, false);
    assert.equal(count('breath.recovery'), 1);
    assert.equal(count('water-exit'), 0);
    const refilling = playerAt({ y: 8 * TILE, oxygen: 4 });
    world.vents = [{ x: refilling.x, y: refilling.y + 5 + TILE }];
    clear();
    updateOxygen(world, refilling, .15, 32, false);
    assert.equal(count('bubbles'), 1);
    assert.equal(count('oxygen.'), 0);
  });

  await t.test('grapples latch, reel and release exactly once', () => {
    const world = makeWorld(), player = playerAt();
    for (let y = 0; y < 20; y++) world.grid[y * world.cols + 17] = MATERIAL.stone;
    clear();
    assert.equal(useGrapplingHook({ world, player, progress: { offhand: Object.keys(HOOKS)[0] } },
      17 * TILE, player.y + 5), true);
    simulate(world, player, .6);
    assert.equal(count('grapple.launch'), 1);
    assert.equal(count('grapple.attach'), 1);
    assert.ok(count('grapple.reel') > 0);
    movePlayer(world, player, { jump: true }, 1 / 60);
    simulate(world, player, .2);
    assert.equal(count('grapple.release'), 1);
  });
});
