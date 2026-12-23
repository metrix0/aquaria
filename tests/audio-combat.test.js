import test from 'node:test';
import assert from 'node:assert/strict';
import { audio } from '../src/audio/engine.js';
import { createAudioDirector } from '../src/audio/director.js';
import combat from '../src/audio/packs/combat.js';
import { Inventory, ITEMS } from '../src/inventory.js';
import { createGame, useWeapon, beginBowDraw, releaseBowDraw, stepGame } from '../src/gameplay/simulation.js';
import { strikeMob } from '../src/gameplay/class-effects.js';
import { damageMob } from '../src/gameplay/mobs.js';
import { takeDamage } from '../src/gameplay/player.js';
import { receiveMends } from '../src/gameplay/spell-combat.js';

test('combat cues cover every playable weapon and spell', () => {
  for (const [id, item] of Object.entries(ITEMS)) {
    if (item.weapon) {
      const cues = id === 'bow' ? ['bow.draw', 'bow.release', 'arrow.hit']
        : ['melee.' + id + '.swing', 'melee.' + id + '.hit'];
      for (const cue of cues) assert.ok(combat['sfx.combat.' + cue], id + ': ' + cue);
    }
    if (item.spell) {
      const name = 'sfx.combat.spell.' + item.spell;
      assert.ok(combat[name] || combat[name + '.cast'], item.spell);
    }
  }
});

test('only hostile creature contact starts or extends action music, even when attacks are repeated', () => {
  const game = createGame();
  const player = game.player;
  game.world.mobs = [];
  game.inventory.add('arrow', 1);
  let score;
  const director = createAudioDirector({
    setListener() {}, play() {}, setLoop(name, id) { if (name === 'score') score = id; },
  });
  const update = now => director.update(game, { night: false, rain: 0 }, { now });
  const attack = id => {
    game.attack = null;
    game.inventory.hotbar[0] = id ? { id, count: 1 } : null;
    useWeapon(game, 0, player.x + 100, player.y + player.height / 2);
  };

  update(0);
  const exploration = score;
  assert.match(exploration, /^music\.area\./);
  for (const [index, id] of [null, 'iron-sword', 'morningstar', 'bow', 'firebolt-scroll', 'tidal-pulse-scroll'].entries()) {
    attack(id);
    update(100 + index * 200);
    assert.equal(score, exploration, `${id ?? 'empty hand'} misses must keep the area music`);
    for (let i = 0; i < 5; i++) stepGame(game, {}, 1 / 60);
    update(200 + index * 200);
    assert.equal(score, exploration);
  }

  const creature = kind => ({ id: 'test-' + kind, kind, x: player.x + 15, y: player.y + 10, health: 20, maxHealth: 20 });
  let now = 1500;
  for (const kind of ['crab', 'fish', 'mermaid', 'ambient-ant', 'ambient-spider', 'ambient-bat']) {
    const mob = creature(kind);
    game.world.mobs = [mob];
    strikeMob(game, mob, 2, 0, 50, false, 'iron-sword');
    assert.equal(mob.health, 18);
    update(now);
    assert.equal(score, exploration, `${kind} hits must keep exploration music`);
    strikeMob(game, mob, 20, 0, 50, true, 'arrow');
    assert.equal(mob.health, 0);
    update(now += 100);
    assert.equal(score, exploration, `${kind} kills must keep exploration music`);
    now += 100;
  }

  const mob = { ...creature('fish'), enemyType: { name: 'Reef snapper' } };
  game.world.mobs = [mob];
  strikeMob(game, mob, 2, 0, 50, false, 'iron-sword');
  assert.equal(mob.health, 18);
  update(now);
  assert.equal(score, 'music.action.default');

  const crab = creature('crab');
  game.world.mobs = [crab];
  strikeMob(game, crab, 20, 0, 50, false, 'iron-sword');
  attack(null);
  update(now + 7900);
  assert.equal(score, 'music.action.default');
  update(now + 8100);
  assert.equal(score, exploration, 'misses and passive kills do not extend an existing combat timer');
});

test('confirmed attacks and received buffs produce local, deduplicated audio', () => {
  const events = [];
  const original = audio.play;
  audio.play = (id, options) => {
    events.push({ id, options });
    return Promise.resolve(true);
  };
  const player = { x: 32, y: 32, height: 22, health: 100, skillBonuses: {} };
  const mob = { id: 'crab', kind: 'crab', x: 50, y: 36, health: 20, maxHealth: 20, respawn: 0 };
  const game = {
    player, world: { mobs: [mob] }, inventory: new Inventory({ hotbar: [], backpack: [] }),
    projectiles: [], effects: [], elapsed: 0,
  };
  const count = cue => events.filter(event => event.id === 'sfx.combat.' + cue).length;
  try {
    game.inventory.hotbar[0] = { id: 'iron-sword', count: 1 };
    useWeapon(game, 0, mob.x, mob.y);
    useWeapon(game, 0, mob.x, mob.y);
    assert.equal(count('melee.iron-sword.swing'), 1, 'cooldown blocks the second swing');

    game.attack = null;
    game.inventory.hotbar[0] = { id: 'bow', count: 1 };
    beginBowDraw(game, 0, mob.x, mob.y);
    assert.equal(count('bow.draw'), 0, 'no ammo means no draw');
    game.inventory.add('arrow', 1);
    beginBowDraw(game, 0, mob.x, mob.y);
    releaseBowDraw(game);
    assert.equal(count('bow.draw'), 1);
    assert.equal(count('bow.release'), 1);

    strikeMob(game, mob, 2, 0, 50, false, 'iron-sword');
    assert.equal(count('melee.iron-sword.hit'), 1);
    assert.deepEqual(events.at(-1).options.position, { x: mob.x, y: mob.y });
    damageMob(game.world, mob, 2, 0, 50, game.effects, { melee: true, attacker: { remoteCombat: true } });
    assert.equal(count('melee.iron-sword.hit'), 1, 'host replay does not repeat weapon audio');
    game.world.remoteMobDamage = () => ({ pending: true });
    strikeMob(game, mob, 2, 0, 50, true, 'arrow');
    assert.equal(count('arrow.hit'), 1, 'initiating replica gets contact feedback');

    player.wardShield = 5;
    takeDamage(player, 8);
    takeDamage({ ...player, wardShield: 5, remoteCombat: true }, 8);
    assert.equal(count('ward'), 1, 'remote player shadow does not play local ward sound');

    player.health = 60;
    game.localPeerId = 'local';
    game.wayfarerPeers = [{
      id: 'ally', mendPulses: [{ id: 'pulse', target: 'local', remaining: 1,
        amount: 8, x: player.x, y: player.y + player.height / 2 }],
    }];
    receiveMends(game);
    receiveMends(game);
    assert.equal(count('spell.mend.receive'), 1);
    assert.equal(player.health, 68);
    assert.ok(events.every(({ id }) => Object.hasOwn(combat, id)));
  } finally {
    audio.play = original;
  }
});
