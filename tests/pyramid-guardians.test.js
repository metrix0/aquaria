import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, stepGame, useWeapon, nearestItem } from '../src/gameplay/simulation.js';
import { damageMob, mobSpec, resetHostiles, stepMobs, targetMobAt } from '../src/gameplay/mobs.js';
import { PYRAMID_ALTARS, awakenGuardian, guardianParticipant, pyramidAltarItem, stepPyramidGuardian } from '../src/gameplay/enemies/pyramid-guardians.js';

function visit(altar) {
  const game = createGame();
  Object.assign(game.player, { x: altar.x, y: altar.y + 16 - game.player.height });
  return game;
}

function until(game, mob, predicate, targets = [game.player]) {
  for (let i = 0; i < 240; i++) {
    if (predicate(mob)) return;
    for (const p of targets) p.hurt = Math.max(0, p.hurt - 1/60);
    stepPyramidGuardian(game.world, mob, targets, 1/60, game.effects);
  }
  assert.fail('No transition from ' + mob.phase + '/' + mob.attack);
}

for (const [i, altar] of PYRAMID_ALTARS.entries()) {
  test(altar.id + ' awakens only by request, takes normal weapon hits and stays defeated', () => {
    const g = visit(altar), {world, player, effects} = g;
    assert.equal(pyramidAltarItem(world, player), altar);
    assert.equal(awakenGuardian(g, PYRAMID_ALTARS[1-i].id), false);
    assert.equal(awakenGuardian(g, altar.id), true);
    assert.equal(pyramidAltarItem(world, player), undefined);
    assert.equal(awakenGuardian(g, altar.id), false);
    const mob = world.mobs.at(-1);
    stepMobs(world, player, 1/60, 0, null, false, g.enemies, effects);
    assert.ok(mob.progress > 0);
    assert.equal(mobSpec(mob).maxHealth, mob.health);
    assert.equal(targetMobAt(g, mob.x, mob.y), mob);
    const attacker = {...player, y: 100};
    assert.equal(damageMob(world, mob, 100, 0, 0, effects, {attacker}), null);
    damageMob(world, mob, mob.maxHealth / 2, 0, 60, effects, {attacker:player});
    stepMobs(world, player, 1/60, .05, null, false, g.enemies, effects);
    assert.ok(mob.enraged);
    damageMob(world, mob, 200, 0, 0, effects, {attacker:player});
    assert.ok(world.harvested.has(altar.id));
    assert.equal(world.mobs.includes(mob), false);
    assert.equal(awakenGuardian(g, altar.id), false);
    assert.equal(world.harvested.has(PYRAMID_ALTARS[1-i].id), false);
  });

  test(altar.id + ' locks its tell before striking and can be dodged, then alternates attacks', () => {
    const g = visit(altar);
    const {player,world} = g;
    awakenGuardian(g, altar.id);
    const mob = world.mobs.at(-1);
    const witness = {...player};
    const onSurface = {...player,y:104};
    const targets = [player, witness, onSurface];
    until(g, mob, m => m.phase === 'aim', targets);
    assert.equal(mob.attack, i ? 'petals' : 'sunbeam');
    const tell = [...mob.angles,...mob.marks];
    assert.equal(tell.length, i ? 5 : 3);
    player.x += 46;
    until(g, mob, m => m.phase === 'strike', targets);
    assert.deepEqual([...mob.angles,...mob.marks], tell);
    assert.equal(witness.health,100);
    until(g, mob, m => m.phase === 'rest', targets);
    assert.equal(player.health, 100);
    assert.ok(witness.health < 100);
    assert.equal(onSurface.health, 100);
    until(g, mob, m => m.phase === 'aim', targets);
    assert.equal(mob.attack, i ? 'bloom' : 'flare');
    until(g, mob, m => m.phase === 'rest', targets);
    assert.ok(player.health < 100 || witness.health < (i ? 86 : 79));
  });
}

test('leaving the chamber, death and resetting hostiles allow a fresh duel', () => {
  const altar = PYRAMID_ALTARS[0];
  const g = visit(altar);
  const {world, player} = g;
  awakenGuardian(g,altar.id);
  const mob = world.mobs.at(-1);
  for (const change of [{x:altar.x+255}, {y:770}, {y:105}, {downed:true}, {health:0}]) {
    assert.equal(guardianParticipant(mob, {...player,...change}), false);
  }
  stepPyramidGuardian(world,mob,[{...player,y:105}],1/60,[]);
  assert.ok(!world.mobs.includes(mob));
  assert.ok(awakenGuardian(g, altar.id));
  resetHostiles(world);
  assert.equal(pyramidAltarItem(world,player),altar);
});

test('the guest sends an altar action without spawning a second copy', () => {
  const altar = PYRAMID_ALTARS[1], g = visit(altar);
  const commands = [];
  g.world.combatReplica = true;
  g.world.remoteMobAction = (...args) => commands.push(args);
  assert.ok(awakenGuardian(g, altar.id));
  assert.deepEqual(commands, [['pyramid', altar.id]]);
  assert.ok(!g.world.mobs.some(mob => mob.id === altar.id));
});

for (const altar of PYRAMID_ALTARS) {
  test(altar.id + ' can be defeated end to end using an ordinary cobalt spear', () => {
    const game = visit(altar);
    const { player, world } = game;
    player.grounded = true;
    game.inventory.hotbar[0] = {id:'cobalt-spear', count:1};
    assert.equal(nearestItem(game), altar);
    assert.ok(awakenGuardian(game, altar.id));
    const guardian = world.mobs.find(m => m.id === altar.id);
    for (let frame=0; guardian.health>0 && !player.downed && frame<1800; frame++) {
      if (!game.attack) useWeapon(game, 0, guardian.x, guardian.y);
      const distance = guardian.x - player.x;
      stepGame(game, {selectedSlot:0, left:distance < -50, right:distance > 50}, 1/60);
      game.effects.length = 0;
    }
    assert.ok(world.harvested.has(altar.id));
    assert.ok(game.classes.claimed.includes(altar.id));
    assert.ok(player.health > 0 && player.health < 100);
  });
}
