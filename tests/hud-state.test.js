import test from 'node:test';
import assert from 'node:assert/strict';
import { MIN_DEPTH_METERS, hudVisibility } from '../src/hud-state.js';
import { areaDepth, createGame, resetRoomProgress, transitionZone } from '../src/gameplay/simulation.js';
import { decodeSave, encodeSave } from '../src/save.js';
import { WATER_TEMPLE_ZONE } from '../src/world/water-temple-interior.js';

test('full oxygen stays hidden while health remains independent', () => {
  assert.deepEqual(hudVisibility(100, 100, 0), { oxygenPercent: 100, showOxygen: false, showDepth: false });
  assert.equal(hudVisibility(120, 120, 40).showOxygen, false);
});

test('any oxygen consumption reveals the meter, including fractional consumption', () => {
  assert.deepEqual(hudVisibility(99.99, 100, 0), { oxygenPercent: 99, showOxygen: true, showDepth: false });
  assert.deepEqual(hudVisibility(0, 100, 0), { oxygenPercent: 0, showOxygen: true, showDepth: false });
  assert.equal(hudVisibility(119, 120, 0).showOxygen, true);
});

test('depth only appears after descending sufficiently', () => {
  assert.equal(hudVisibility(100, 100, MIN_DEPTH_METERS - 1).showDepth, false);
  assert.equal(hudVisibility(100, 100, MIN_DEPTH_METERS).showDepth, true);
  assert.equal(hudVisibility(100, 100, MIN_DEPTH_METERS + 50).showDepth, true);
});

test('depth stays hidden inside the water temple', () => {
  const game = createGame();
  assert.equal(transitionZone(game, WATER_TEMPLE_ZONE), true);
  game.player.y = 5000;
  const depth = areaDepth(game);
  assert.equal(depth, 0);
  assert.equal(hudVisibility(100, 100, depth).showDepth, false);
});

test('crafting hint dismissal survives saving and resetting room progress', () => {
  const game = createGame();
  assert.equal(game.progress.craftHintDismissed, false);
  assert.equal(createGame(decodeSave(encodeSave(game))).progress.craftHintDismissed, false);

  game.progress.craftHintDismissed = true;
  const restored = createGame(decodeSave(encodeSave(game)));
  assert.equal(restored.progress.craftHintDismissed, true);
  assert.equal(resetRoomProgress(restored).progress.craftHintDismissed, true);
});
