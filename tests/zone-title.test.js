import test from 'node:test';
import assert from 'node:assert/strict';
import { createZoneTracker, ENTRY_DELAY, titleZoneAt } from '../src/zone-title.js';
import { zoneAt, ZONES } from '../src/world/zones.js';
import { SPAWN, TILE, WEST_EXTENSION, JUNGLE_ISLAND, JUNGLE_CAVE } from '../src/world/generation.js';
import { GATEKEEPER_ARENA } from '../src/world/island-cave.js';
import { coralWallBounds } from '../src/world/ocean-layout.js';

const at = (column, row) => zoneAt({ x: (column + WEST_EXTENSION) * TILE + 8, y: row * TILE - 11, height: 23 });
test('only major regions have titles', () => {
  assert.deepEqual(Object.values(ZONES).map(z => z.name), ['The Undergrounds', 'The Jungle', 'The Jungle Temple', "The Great Desert", "Open Ocean", "Mermaids' Lair"]);
  assert.equal(at(-4250,7),'desert');
  assert.equal(at(-2200,15),'ocean');
  assert.equal(at(-1230,16),'ocean');
  assert.equal(zoneAt({ ...SPAWN, height: 23 }), null);
  assert.equal(at(100, 20), null);
  assert.equal(at(55, 29), null);
  assert.equal(at(-36, 188), null);
  assert.equal(at(-412, 90), null);
  assert.equal(at(60, 350), 'underground');
  for (const col of [25, 53, 67, 83, 115]) {
    for (const row of [330, 335, 340, GATEKEEPER_ARENA.floor - 1, GATEKEEPER_ARENA.floor + 2]) {
      assert.equal(at(col, row), null, `${col}, ${row} is still the approach`);
    }
  }
  assert.equal(at(JUNGLE_ISLAND.center, 8), 'jungle');
  assert.equal(at(JUNGLE_ISLAND.center, 26), 'jungle');
  assert.equal(at(JUNGLE_CAVE.center, 130), 'jungle');
  assert.equal(at(JUNGLE_CAVE.center, JUNGLE_CAVE.templeVestibuleFloor - 2), 'jungle-temple');
  assert.equal(at(JUNGLE_CAVE.center, JUNGLE_CAVE.sanctuaryFloor - 2), 'jungle-temple');
});
const standing = (column, floor) => ({
  x: (column + WEST_EXTENSION + .5) * TILE, y: floor * TILE - 23, height: 23,
});

test('both Gatekeeper exits and the descent announce at the first crossing after defeat', () => {
  const { left, right, center, floor } = GATEKEEPER_ARENA;
  const chamber = standing(center, floor);
  for (const exit of [standing(left - 1, floor), standing(right + 1, floor + 1), standing(center, floor + 1)]) {
    const world = { gatekeeperDefeated: false };
    const tracker = createZoneTracker(titleZoneAt(chamber, world));
    const visit = (player, now) => tracker.update(titleZoneAt(player, world), now, player);
    assert.equal(visit(exit, 0), null);
    assert.equal(visit(exit, 900), null);
    world.gatekeeperDefeated = true;
    assert.equal(visit(chamber, 1000), null);
    assert.equal(visit(chamber, 1900), null);
    assert.equal(visit(exit, 2000), null);
    assert.equal(visit(exit, 2000 + ENTRY_DELAY), 'underground');
    assert.equal(visit(chamber, 3000), null);
    assert.equal(visit(chamber, 3900), null);
    assert.equal(visit(exit, 4000), null);
    assert.equal(visit(exit, 4900), null);
  }
});

test('warps, reloads and backtracking between the core, mined tunnels and waterway stay quiet', () => {
  const world = { gatekeeperDefeated: true };
  const core = standing(67, 488);
  for (const initial of [null, titleZoneAt(core, world)]) {
    const tracker = createZoneTracker(initial);
    let now = 0;
    for (const p of [core, standing(67, 520), standing(80, 612), standing(62, 623), core, standing(40, 345)]) {
      const zone = titleZoneAt(p, world);
      assert.equal(zone, 'underground');
      assert.equal(tracker.update(zone, now, p), null);
      assert.equal(tracker.update(zone, now + ENTRY_DELAY, p), null);
      now += 31000;
    }
  }
});

test('debounces entry, ignores unnamed regions, and suppresses repeat entries', () => {
  const tracker = createZoneTracker(null);
  assert.equal(tracker.update(null, 0), null);
  assert.equal(tracker.update('underground', 100), null);
  assert.equal(tracker.update(null, 400), null);
  assert.equal(tracker.update('underground', 500), null);
  assert.equal(tracker.update('underground', 1150), 'underground');
  assert.equal(tracker.update(null, 2000), null);
  assert.equal(tracker.update(null, 2650), null);
  tracker.update('underground', 3000);
  assert.equal(tracker.update('underground', 3650), null);
  assert.equal(tracker.update('underground', 35000), null);
  tracker.update(null, 36000);
  tracker.update(null, 36650);
  tracker.update('underground', 37000);
  assert.equal(tracker.update('underground', 37650), 'underground');
});
test('global cooldown waits only for a still-current region and initial load is quiet', () => {
  const tracker = createZoneTracker('jungle');
  assert.equal(tracker.update('jungle', 0), null);
  tracker.update('underground', 100);
  assert.equal(tracker.update('underground', 750), 'underground');
  tracker.update('jungle', 1000);
  assert.equal(tracker.update('jungle', 1650), null);
  tracker.update(null, 2000);
  tracker.update(null, 2650);
  assert.equal(tracker.update(null, 7000), null);
  tracker.update('jungle', 7100);
  assert.equal(tracker.update('jungle', 7750), 'jungle');
  assert.equal(tracker.update('jungle', 14000), null);
});

test("Mermaids' Lair announces after clearing the western coral wall, not on approach", () => {
  for (const row of [16, 40, 73, 90, 110]) {
    const [west, east] = coralWallBounds(row);
    assert.equal(at(east + 1, row), null);
    assert.equal(at(west, row), null);
    assert.equal(at(west - 1, row), 'mermaid');
  }
  const tracker = createZoneTracker(null);
  const [west] = coralWallBounds(73);
  assert.equal(tracker.update(at(west, 73), 0), null);
  assert.equal(tracker.update(at(west - 1, 73), 100), null);
  assert.equal(tracker.update(at(west - 2, 73), 750), 'mermaid');
  assert.equal(tracker.update(at(west - 3, 73), 900), null);
});

test('the whole westward crossing announces only Open Ocean then The Great Desert', () => {
  const tracker = createZoneTracker(null);
  const titles = [];
  for (let col = -996; col >= -4250; col -= 2) {
    const id = tracker.update(at(col, 15), (-996 - col) * 180);
    if (id) titles.push(ZONES[id].name);
  }
  assert.deepEqual(titles, ['Open Ocean', 'The Great Desert']);
});
