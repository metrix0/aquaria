import assert from 'node:assert/strict';
import test from 'node:test';
import { MATERIAL } from '../src/content.js';
import { clearPath } from '../src/gameplay/enemies/cave-shared.js';
import { skeletalMinerSpec } from '../src/gameplay/enemies/skeletal-miner.js';
import { stepCaveEnemy } from '../src/gameplay/mobs.js';
import { TILE } from '../src/world/generation.js';

function steppedCave(stepHeight, playerX, mobX) {
  const cols = 32;
  const rows = 24;
  const world = { cols, rows, grid: new Uint8Array(cols * rows), flooded: new Uint8Array(cols * rows) };
  const floor = (x) => 10 + (x < 16 ? stepHeight : 0);
  for (let x = 0; x < cols; x++) {
    for (let y = floor(x); y < rows; y++) world.grid[y * cols + x] = MATERIAL.stone;
  }
  const mobY = floor(mobX / TILE) * TILE;
  const mob = {
    kind: 'miner', x: mobX, y: mobY, homeX: mobX, homeY: mobY,
    dx: 0, dy: 0, grounded: true, facing: 1, attackTimer: 0, windup: 0, flee: 0, phase: 0,
  };
  const player = {
    x: playerX, y: floor(playerX / TILE) * TILE - 23, width: 12, height: 23, health: 100, hurt: 0,
  };
  return { world, mob, player };
}

test('cave miners keep pursuing when a ledge briefly blocks sight', () => {
  for (const [stepHeight, playerX, mobX] of [[1, 329, 223], [2, 293, 191], [1, 247, 265]]) {
    const { world, mob, player } = steppedCave(stepHeight, playerX, mobX);
    const direction = Math.sign(playerX - mobX);
    let obstructed = false;
    for (let frame = 0; frame < 480; frame++) {
      obstructed ||= !clearPath(world, mob.x, mob.y + skeletalMinerSpec.centerY, player.x, player.y + player.height / 2);
      const previousX = mob.x;
      stepCaveEnemy(world, player, mob, 1 / 60, []);
      assert.ok((mob.x - previousX) * direction >= -0.01, 'miner should not repeatedly retreat toward home');
    }
    if (direction > 0) assert.ok(obstructed, 'stepping up should briefly obscure the player');
    assert.equal(mob.y, player.y + player.height, 'miner reaches the player’s floor');
    assert.ok(player.health < 100, 'miner can attack when it reaches the player');
  }
});

test('cave miners wait at an impassable ledge and return home when the player moves away', () => {
  const { world, mob, player } = steppedCave(3, 269, 199);
  for (let frame = 0; frame < 480; frame++) stepCaveEnemy(world, player, mob, 1 / 60, []);
  const stoppedX = mob.x;
  assert.ok(stoppedX > mob.homeX);
  assert.equal(player.health, 100, 'an obscured player cannot be attacked');
  for (let frame = 0; frame < 180; frame++) stepCaveEnemy(world, player, mob, 1 / 60, []);
  assert.equal(mob.x, stoppedX);

  player.x += 8 * TILE;
  for (let frame = 0; frame < 240; frame++) stepCaveEnemy(world, player, mob, 1 / 60, []);
  assert.ok(Math.abs(mob.x - mob.homeX) <= 3, 'miner returns to spawn after losing the player');
});

test('cave miners settle horizontally beneath an elevated player', () => {
  const { world, mob, player } = steppedCave(0, 162, 160);
  player.y -= 5 * TILE;
  for (let frame = 0; frame < 60; frame++) stepCaveEnemy(world, player, mob, 1 / 60, []);
  const stoppedX = mob.x;
  assert.ok(Math.abs(stoppedX - player.x) <= 1);
  for (let frame = 0; frame < 180; frame++) stepCaveEnemy(world, player, mob, 1 / 60, []);
  assert.equal(mob.x, stoppedX);
});
