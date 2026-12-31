import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame } from '../src/gameplay/simulation.js';
import { movePlayer, playerHeadInWater } from '../src/gameplay/player.js';
import { TILE, WEST_EXTENSION } from '../src/world/generation.js';
import { PYRAMIDS } from '../src/world/western-reaches.js';
import { createUndergroundLight } from '../src/world/lighting.js';
import { tileAt, waterTileAt } from '../src/world.js';

for (const base of PYRAMIDS) {
  const x = base + WEST_EXTENSION;

  test('the dry gallery links the eastern ladder and the old vault at ' + base, () => {
    const { world, player } = createGame();
    Object.assign(player, { x: (x+39.5)*TILE, y: 8*TILE-player.height });
    const move = input => assert.ok(!movePlayer(world, player, input, 1/60));
    for (let i = 0; i < 450 && player.y < 42*TILE; i++) move({ down:true });
    assert.equal(player.climb?.kind, 'ladder');
    for (let i = 0; i < 690 && player.x > (x-26.46)*TILE; i++) {
      move({ left:true });
      assert.ok(!playerHeadInWater(world, player));
    }
    assert.equal(Math.floor(player.x/TILE), x-27);
    for (let i = 0; i < 120 && player.y > 34.42*TILE; i++) move({ up:true });
    assert.equal(player.climb?.kind, 'rope');
    for (let i = 0; i < 24; i++) move({ right:true });
    assert.ok(player.grounded);
    assert.equal(Math.round((player.y+player.height)/TILE), 36);
  });

  test('an accidental fall into the eastern well is safe and reversible at ' + base, () => {
    const { world, player } = createGame();
    Object.assign(player, { x:(x+39.5)*TILE, y:8*TILE-player.height });
    const move = input => assert.ok(!movePlayer(world, player, input, 1/60));
    for (let i = 0; i < 170; i++) move({});
    assert.ok(playerHeadInWater(world, player));
    for (let i = 0; i < 600 && player.y > 6.35*TILE; i++) move({ up:true });
    for (let i = 0; i < 22; i++) move({ left:true });
    assert.ok(player.grounded);
    assert.equal(Math.round((player.y+player.height)/TILE), 8);
    for (let col = -29; col <= 39; col++) {
      assert.ok(waterTileAt(world, x+col, 56));
      assert.ok(waterTileAt(world, x+col, 57));
    }
    assert.equal(tileAt(world, x, 48), 0);
    assert.ok(!waterTileAt(world, x, 48));
    assert.ok(waterTileAt(world, x, 50));
  });

  test('pyramid gallery light follows its architecture at ' + base, () => {
    const { world, player } = createGame();
    Object.assign(player, { x:(x+18)*TILE, y:44*TILE-player.height });
    const light = createUndergroundLight();
    light.update(world, player);
    const tone = light.colorAt(x+21, 33);
    assert.ok(light.at(x+21, 33) > .7);
    assert.ok(base===PYRAMIDS[0] ? tone.r > tone.g : tone.g > tone.r);
  });
}
