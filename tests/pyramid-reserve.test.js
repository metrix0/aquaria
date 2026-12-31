import { PYRAMID_ALTARS, awakenGuardian } from '../src/gameplay/enemies/pyramid-guardians.js';
import { damageMob } from '../src/gameplay/mobs.js';
import { decodeSave, encodeSave } from '../src/save.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, stepGame } from '../src/gameplay/simulation.js';
import { createCombatSync } from '../src/multiplayer/combat-sync.js';
import { deferGuardianLoot, flushGuardianLoot, pendingRelics } from '../src/gameplay/guardian-loot.js';

function packedGame() {
  const g = createGame();
  g.inventory.backpack.fill({id:'wood', count:1});
  g.inventory.hotbar.fill({id:'wood', count:1});
  return g;
}

test('the two reserved relics survive a packed bag and claim exactly one free slot each', () => {
  const game = packedGame();
  const sun = {id:'scarab-brooch', count:1}, lotus = {id:'mirage-cloak', count:1};
  assert.equal(deferGuardianLoot(game, {id:'wood',count:1}), false);
  assert.equal(deferGuardianLoot(game, sun), true);
  assert.equal(deferGuardianLoot(game, lotus), true);
  deferGuardianLoot(game, sun);
  flushGuardianLoot(game);
  assert.deepEqual(game.progress.pendingRelics, [sun.id, lotus.id]);
  assert.deepEqual(pendingRelics(['unknown',sun.id,lotus.id,sun.id]), [sun.id, lotus.id]);
  game.inventory.backpack[0] = null;
  flushGuardianLoot(game);
  assert.equal(game.inventory.count(sun.id), 1);
  assert.deepEqual(game.progress.pendingRelics, [lotus.id]);
  game.inventory.hotbar[0] = null;
  flushGuardianLoot(game);
  flushGuardianLoot(game);
  assert.deepEqual(game.progress.pendingRelics, []);
  assert.equal(game.inventory.count(lotus.id), 1);
  assert.equal(game.inventory.count(sun.id), 1);
  assert.equal(game.effects.filter(e=>e.inventoryChanged).length, 2);
});

test('a replayed co-op reward does not deliver a reserved relic twice', () => {
  const game = packedGame();
  const sync = createCombatSync({peerId:'guest', sendCombat(){}}, false, game);
  const host = createCombatSync({peerId:'host', sendCombat:msg=>sync.receive('host', structuredClone(msg))}, true, createGame());
  host.prepare([{...game.player, id:'guest',zone:game.zone,seenAt:100,combatRows:true}],.016);
  host.tick(100,.016,[]);
  const award = {
    type:'reward', key:'defeat', target:'guest',
    effects:[{drop:{id:'mirage-cloak',count:1}, message:'Defeated the Lotus Wraith!'}],
  };
  const receive = () => sync.receive('host', structuredClone(award));
  receive();
  receive();
  assert.deepEqual(game.progress.pendingRelics, ['mirage-cloak']);
  assert.ok(game.effects.some(e=>e.collected && e.message.includes('reserved')));
  game.inventory.backpack.fill(null);
  flushGuardianLoot(game);
  receive();
  flushGuardianLoot(game);
  assert.equal(game.inventory.count('mirage-cloak'), 1);
  assert.deepEqual(game.progress.pendingRelics, []);
});

test('a defeated guardian no longer respawns, but its reserved drop survives reloading twice', () => {
  const game = packedGame();
  const [altar] = PYRAMID_ALTARS;
  const reload = g => createGame(decodeSave(encodeSave(g)));
  Object.assign(game.player, {x:altar.x,y:altar.y + 16 - game.player.height});
  assert.ok(awakenGuardian(game, altar.id));
  damageMob(game.world, game.world.mobs.at(-1), 200, 0, 0, game.effects, {
    attacker:game.player, random:()=>.5,
  });
  stepGame(game, {}, 1/60);
  assert.equal(game.inventory.count('scarab-brooch'), 0);
  assert.deepEqual(game.progress.pendingRelics, ['scarab-brooch']);
  const restored = reload(game);
  assert.ok(restored.world.harvested.has(altar.id));
  assert.equal(awakenGuardian(restored, altar.id), false);
  assert.deepEqual(restored.progress.pendingRelics, ['scarab-brooch']);
  restored.inventory.backpack[0] = null;
  stepGame(restored, {}, 1/60);
  assert.equal(restored.inventory.count('scarab-brooch'), 1);
  assert.deepEqual(restored.progress.pendingRelics, []);
  const claimed = reload(restored);
  claimed.inventory.backpack[1] = null;
  stepGame(claimed, {}, 1/60);
  assert.equal(claimed.inventory.count('scarab-brooch'), 1);
  assert.equal(claimed.inventory.count('lesser-soul'), 1);
});
