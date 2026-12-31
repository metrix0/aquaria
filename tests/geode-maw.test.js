import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame } from '../src/gameplay/simulation.js';
import { movePlayer } from '../src/gameplay/player.js';
import { damageMob, resetHostiles, stepCaveEnemy } from '../src/gameplay/mobs.js';
import { bossEncounter } from '../src/gameplay/boss-encounter.js';
import { encodeSave, decodeSave } from '../src/save.js';
import { editTile } from '../src/world.js';
import { TILE } from '../src/world/generation.js';
import { MATERIAL } from '../src/content.js';

const dt = 1/60;

function encounter() {
  const game = createGame({ world: { gatekeeperDefeated: true } });
  const { world, player, effects } = game;
  const mob = world.mobs.find(m => m.kind === 'geode-maw');
  Object.assign(player, { x: mob.x + 6*TILE, y: mob.y-player.height, grounded: true });
  function tick(input = {}) {
    movePlayer(world, player, input, dt);
    stepCaveEnemy(world, player, mob, dt, effects);
  }
  function until(phase) {
    for (let i=0; i<180 && mob.mawPhase !== phase; i++) tick();
    assert.equal(mob.mawPhase, phase);
  }
  return { game, world, player, effects, mob, tick, until };
}

for (const move of ['ram', 'spires', 'quake']) {
  test('Geode Maw attack (' + move + ') is telegraphed, avoidable and stopped by cover in both phases', () => {
    const { world, player, mob, tick, until } = encounter();
    const initial = { x:player.x, y:player.y, health:player.health };
    let firstWindup;
    for (const hot of [false, true]) {
      for (const response of ['stand', 'dodge', 'wall']) {
        resetHostiles(world);
        if (hot) mob.health = mob.maxHealth / 2;
        Object.assign(player, initial, { grounded:true, hurt:0, dx:0, dy:0 });
        until('wake');
        // Isolate one slot in the real rotation, with the same initial separation.
        mob.mawIndex = (hot ? ['spires','ram','quake'] : ['ram','spires','quake']).indexOf(move);
        until('windup');
        assert.equal(mob.mawMove, move);
        assert.ok(mob.windup > .45);
        if (!hot) firstWindup = mob.windup;
        else assert.ok(mob.windup < firstWindup);
        const wallX = Math.floor(mob.x / TILE) + 4;
        const wallY = mob.y / TILE - 1;
        if (response === 'wall') {
          for (let i=0; i<4; i++) editTile(world, wallX, wallY-i, MATERIAL.stone);
        }
        if (response === 'dodge' && move === 'spires') {
          const marks = [...mob.mawMarks];
          for (let i=0; i<18; i++) tick({right:true});
          assert.deepEqual(mob.mawMarks, marks);
        }
        until('attack');
        if (response === 'dodge' && move !== 'spires') {
          tick({up:true, jump:true});
          for (let i=0; i<22; i++) tick({up:true});
        }
        until('recover');
        if (response === 'stand') assert.ok(player.health < initial.health);
        else assert.equal(player.health, initial.health, response);
        if (response === 'wall') {
          for (let i=0; i<4; i++) editTile(world, wallX, wallY-i, MATERIAL.air);
        }
      }
    }
  });
}

test('the Maw enrages at half health, awards a single weapon and soul and stays defeated after loading', () => {
  const { game, world, player, mob, effects, tick, until } = encounter();
  assert.equal(bossEncounter(game), null);
  until('windup');
  assert.equal(bossEncounter(game).phase, 1);
  damageMob(world, mob, mob.health / 2, 0, 160, effects, { attacker: player });
  tick();
  assert.equal(mob.mawPhase, 'wake');
  assert.equal(mob.mawHot, true);
  assert.equal(bossEncounter(game).phase, 2);
  until('windup');
  assert.equal(mob.mawMove, 'spires');
  damageMob(world, mob, mob.health, 0, 160, effects, { attacker: player });
  assert.equal(damageMob(world, mob, 1, 0, 0, effects), null);
  assert.deepEqual(effects.filter(e => e.drop?.id === 'morningstar').map(e => e.drop.count), [1]);
  assert.deepEqual(world.soulRewards, [{id:mob.id, type:'greater'}]);
  assert.equal(bossEncounter(game), null);
  const restored = createGame(decodeSave(encodeSave(game)));
  assert.ok(restored.world.harvested.has(mob.id));
  assert.ok(!restored.world.mobs.some(m => m.id === mob.id));
  assert.deepEqual(restored.world.soulRewards, world.soulRewards);
});

test('the Maw cannot be sniped from the approaches or drawn away from its floor', () => {
  const { world, player, mob, effects, tick, until } = encounter();
  const strike = () => damageMob(world, mob, 2, 0, 0, effects, { attacker:player });
  for (const side of [-1, 1]) {
    player.x = mob.homeX + side*19*TILE;
    assert.equal(strike(), null);
    assert.equal(mob.health, mob.maxHealth);
  }
  player.x = mob.homeX - 6*TILE;
  until('attack');
  tick();
  assert.notEqual(mob.x, mob.homeX);
  assert.ok(strike());
  const hp = mob.health;
  player.x = mob.homeX + 19*TILE;
  tick();
  assert.equal(mob.mawPhase, 'dormant');
  assert.equal(mob.x, mob.homeX);
  assert.equal(mob.health, hp);
  assert.equal(strike(), null);
});
