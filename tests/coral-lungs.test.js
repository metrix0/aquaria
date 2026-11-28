import test from 'node:test';
import assert from 'node:assert/strict';
import { CORAL_LUNG_CENTER, CORAL_LUNG_RADIUS, coralLungBreath, coralLungContains, coralLungIntact } from '../src/world/coral-lungs.js';
import { createWorld, inWater, tileAt } from '../src/world.js';
import { updateOxygen } from '../src/gameplay/player.js';
import { TILE } from '../src/world/generation.js';

test('coral lungs breathe in a repeating cycle and only refill inside the halo', () => {
  const lung = { x: 100, y: 200, phase: 0 };
  assert.equal(coralLungBreath(lung, 0).active, false);
  assert.equal(coralLungBreath(lung, 3).active, true);
  assert.equal(coralLungBreath(lung, 6).active, false);
  assert.equal(coralLungBreath(lung, 11).active, true);
  assert.equal(coralLungContains(lung, 100, 200 - CORAL_LUNG_CENTER), true);
  assert.equal(coralLungContains(lung, 100 + CORAL_LUNG_RADIUS + 1, 200 - CORAL_LUNG_CENTER), false);
  assert.equal(coralLungIntact(lung, () => true, () => false), false);
});

test('coral lungs are submerged and replenish oxygen only while exhaling', () => {
  const world = createWorld();
  assert.ok(world.coralLungs.length >= 5);
  for (const lung of world.coralLungs) {
    assert.ok(inWater(world, lung.x, lung.y - CORAL_LUNG_CENTER));
    assert.ok(tileAt(world, Math.floor(lung.x / TILE), Math.floor(lung.y / TILE)));
    assert.ok(world.vents.every(vent => Math.abs(vent.x - lung.x) >= 7 * TILE));
  }
  const lung = world.coralLungs[0];
  const player = { x: lung.x, y: lung.y - CORAL_LUNG_CENTER - 5, oxygen: 5, health: 100 };
  updateOxygen(world, player, 1, 18, true, (3 - lung.phase + 8) % 8);
  assert.equal(player.oxygen, 18);
  player.oxygen = 5;
  updateOxygen(world, player, 1, 18, true, (1 - lung.phase + 8) % 8);
  assert.equal(player.oxygen, 4);
});
