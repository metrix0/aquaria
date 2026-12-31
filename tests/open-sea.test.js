import assert from 'node:assert/strict';
import test from 'node:test';
import { createWorld, editTile, setDoor } from '../src/world.js';
import { TILE, WATER, WEST_EXTENSION } from '../src/world/generation.js';
import { CORAL_COLUMN, CORAL_OPEN_ID } from '../src/world/ocean-layout.js';
import { seaWeight } from '../src/world/western-reaches.js';
import { MATERIAL } from '../src/content.js';
import { fishCollides } from '../src/gameplay/friends/fish.js';
import { mobSpec, stepMobs } from '../src/gameplay/mobs.js';
import { spawn } from '../src/gameplay/player.js';

const ocean = createWorld();
const predators = ocean.mobs.filter(m => m.kind === 'sawfish' || m.kind === 'volt-angler');

test('open-sea packs spawn in deep water, away from islets, oases and the green sea', () => {
  assert.ok(predators.length > 35);
  assert.equal(new Set(predators.map(m => m.id)).size, predators.length);
  for (const m of predators) {
    const { width, height } = mobSpec(m);
    assert.ok(seaWeight(m.x / TILE - WEST_EXTENSION) > .5);
    assert.equal(fishCollides(ocean, {}, m.x, m.y, width, height), false, m.id);
  }
  assert.ok(predators.some(m => m.y > WATER + 180 * TILE));
  for (const m of ocean.mobs.filter(m => ['squid', 'shark', 'jellyfish'].includes(m.kind))) {
    assert.ok(m.x / TILE - WEST_EXTENSION > -1000, m.id);
  }
});

test('swimmer footprints follow tile bounds, edits, coral and player-dependent barriers', () => {
  const world = createWorld(), mob = Object.freeze({});
  const tx = WEST_EXTENSION + CORAL_COLUMN, ty = 20;
  const x = (tx + .5) * TILE, y = (ty + .5) * TILE;
  const blocked = (viewer = {}, dx = 0) => fishCollides(world, viewer, x + dx, y, 12, 8, mob);
  world.harvested.add(CORAL_OPEN_ID);
  assert.equal(blocked(), false);
  world.recentChunk = null;
  assert.equal(blocked({}, 1), false);
  assert.equal(world.recentChunk, null, 'unchanged footprint requires no chunk lookup');
  world.harvested.delete(CORAL_OPEN_ID);
  assert.equal(blocked(), true);
  world.harvested.add(CORAL_OPEN_ID);
  editTile(world, tx + 1, ty, MATERIAL.stone);
  assert.equal(blocked(), false);
  assert.equal(blocked({}, 4), true);
  setDoor(world, tx, ty, true);
  assert.equal(blocked({x, y, height: 23}), false);
  assert.equal(blocked({x: x + 80, y, height: 23}), true);
  setDoor(world, tx, ty, false);
  assert.equal(blocked(), false);
  editTile(world, tx, ty, MATERIAL.stone);
  assert.equal(blocked(), true);
});

test('swimmers recheck moving gates and mutable water grids', () => {
  const cols = 4, rows = 24, tx = 2, ty = 20;
  const world = { cols, rows, grid: new Uint8Array(cols * rows), flooded: new Uint8Array(cols * rows).fill(1) };
  const mob = {};
  const blocked = () => fishCollides(world, {}, (tx + .5) * TILE, (ty + .5) * TILE, 12, 8, mob);
  assert.equal(blocked(), false);
  world.templeGate = { tx, topRow: ty, widthTiles: 1, heightTiles: 1, status: 'closed' };
  assert.equal(blocked(), true);
  world.templeGate.status = 'open';
  assert.equal(blocked(), false);
  world.flooded[ty * cols + tx] = 0;
  assert.equal(blocked(), true);
});

function encounter(kind, range) {
  const world = createWorld();
  const mob = world.mobs.find(m => m.kind === kind && m.x < WEST_EXTENSION * TILE && m.y < WATER + 16 * TILE);
  world.mobs = [mob];
  const player = spawn(world, 90);
  Object.assign(player, { x: mob.x + range, y: mob.y - 11 });
  const initial = player.health;
  const enemies = { spawnIn: 999, hitCooldown: 0 };
  let t = 0;
  function advance(frames) {
    while (frames--) stepMobs(world, player, 1 / 60, ++t / 60, false, false, enemies, []);
  }
  return { world, player, mob, advance, initial };
}

test('a sawfish commits before lunging so a late dive can dodge it', () => {
  for (const dodge of [false, true]) {
    const { player, mob, advance, initial } = encounter('sawfish', 118);
    advance(20);
    assert.ok(mob.windup > 0);
    assert.equal(player.health, initial);
    if (dodge) player.y += 44;
    advance(57);
    assert.equal(player.health < initial, !dodge);
  }
});

test('a volt angler warns, discharges once and cannot strike through a wall', () => {
  for (const obstacle of [false, true]) {
    const { world, player, mob, advance, initial } = encounter('volt-angler', 55);
    if (obstacle) editTile(world, Math.floor((mob.x + 34) / TILE), Math.floor(mob.y / TILE), MATERIAL.stone);
    advance(48);
    assert.ok(mob.windup > 0);
    assert.equal(player.health, initial);
    advance(21);
    assert.ok(mob.shock > 0);
    assert.equal(player.health < initial, !obstacle);
    const after = player.health;
    player.hurt = 0;
    advance(5);
    assert.equal(player.health, after);
  }
});

test('a helm shelters a short dive at anchor, and deck passengers stay safe', () => {
  for (const mode of ['helm', 'onRaft', 'isSailingOnRaft']) {
    const { world, player, mob, advance, initial } = encounter('sawfish', 90);
    if (mode === 'helm') world.rafts.push({ x: player.x, y: WATER, helm: { c: 0 }, anchored: true });
    else player[mode] = true;
    advance(120);
    assert.equal(player.health, initial);
    assert.equal(mob.windup + mob.dash, 0);
  }
});
