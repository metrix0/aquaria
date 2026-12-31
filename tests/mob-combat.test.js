import test from 'node:test';
import assert from 'node:assert/strict';
import { MATERIAL, SPEAR, COPPER_SPEAR, COBALT_SPEAR } from '../src/content.js';
import { createGame, stepGame, useWeapon } from '../src/gameplay/simulation.js';
import { damageMob, isOrdinaryEnemy, killNearestBoss, stepMobs } from '../src/gameplay/mobs.js';
import { stepCaveEnemyBase } from '../src/gameplay/enemies/cave-shared.js';
import { caveSpiderSpec } from '../src/gameplay/enemies/cave-spider.js';
import { pickEnemyType } from '../src/gameplay/enemies/enemy-fish.js';
import { editTile } from '../src/world.js';
import { TILE, WATER, WEST_EXTENSION } from '../src/world/generation.js';

const dt = 1 / 60;
function arena(ocean = false) {
  const game = createGame();
  const { player, world } = game;
  const templates = world.mobs;
  world.mobs = [];
  game.enemies.spawnIn = 999;
  const col = ocean ? 140 + WEST_EXTENSION : Math.floor(player.x / TILE);
  const x = (col + .5) * TILE;
  const y = ocean ? WATER + 120 : 12 * TILE;
  if (!ocean) {
    for (let i = col - 8; i <= col + 8; i++) {
      for (let j = 5; j < 12; j++) editTile(world, i, j, MATERIAL.air);
      editTile(world, i, 12, MATERIAL.stone);
    }
  }
  Object.assign(player, { x, y: y - (ocean ? 11 : player.height), grounded: !ocean, dx: 0, dy: 0 });
  function add(kind, offset, extra = {}) {
    const mob = { ...templates.find(m => m.kind === kind), id: 'target-' + world.mobs.length,
      kind, x: x + offset, y, homeX: x + offset, homeY: y, facing: offset > 0 ? -1 : 1,
      grounded: !ocean, dx: 0, dy: 0, attackTimer: 0, cooldown: 0, phase: 0, ...extra };
    world.mobs.push(mob);
    return mob;
  }
  function run(frames, input = {}) {
    for (let i = 0; i < frames; i++) stepGame(game, { selectedSlot: 1, ...input }, dt);
  }
  function wall() {
    for (let row = 8; row < 12; row++) editTile(world, col + 1, row, MATERIAL.stone);
  }
  return { game, world, player, add, run, wall };
}

test('spears catch close attackers and strike each body once, respecting facing, cover and tip reach', () => {
  for (const weapon of [SPEAR, COPPER_SPEAR, COBALT_SPEAR]) {
    const { game, player, add, run } = arena();
    const targets = [-12, 6, 31, 40, 48].map(d => add('archer', d, { health: 10, maxHealth: 10, rooted: 2 }));
    game.inventory.hotbar[1] = { id: weapon.id, count: 1 };
    useWeapon(game, 1, player.x + 60, player.y + 12);
    run(40);
    const hit = 10 - weapon.damage;
    assert.deepEqual(targets.map(m => m.health), [10, hit, hit, weapon === COBALT_SPEAR ? hit : 10, 10]);
    const contacts = game.effects.filter(e => e.contact);
    assert.equal(new Set(contacts.map(e => e.contact.x)).size, contacts.length);
    assert.equal(targets[1].hitLoss, weapon.damage);
  }
  const { game, player, add, wall, run } = arena();
  const covered = add('archer', 32, { rooted: 2 });
  wall();
  game.inventory.hotbar[1] = { id: COBALT_SPEAR.id, count: 1 };
  useWeapon(game, 1, covered.x, player.y + 12);
  run(40);
  assert.equal(covered.health, covered.maxHealth);
});

test('late melee taps buffer one follow-up and respect cooldown, slot changes and stun', () => {
  for (const mode of ['late', 'early', 'switch', 'stun', 'lost target']) {
    const { game, player, add, run } = arena();
    const mob = add('miner', -20, { health: 10, maxHealth: 10, rooted: 3 });
    game.inventory.hotbar[1] = { id: SPEAR.id, count: 1 };
    const press = () => useWeapon(game, 1, mob.x, player.y + 12);
    press();
    run(mode === 'early' ? 12 : 25);
    press();
    press();
    assert.equal(mob.health, 8);
    if (mode === 'stun') player.stun = .2;
    if (mode === 'lost target') game.world.mobs = [];
    run(mode === 'early' ? 18 : 5, { selectedSlot: mode === 'switch' ? 2 : 1 });
    assert.equal(Boolean(game.attack), mode === 'late', mode);
    run(62);
    assert.equal(mob.health, mode === 'late' ? 6 : 8, mode);
  }
});

test('running through a low enemy still connects once from either side without extending reach', () => {
  for (const [id, damage] of [['iron-sword', 5], ['broken-pickaxe', 1], ['sunforged-scimitar', 5]]) {
    for (const direction of [-1, 1]) {
      const { game, add, run } = arena();
      const spider = add('spider', direction * 18, { health: 20, maxHealth: 20 });
      const behind = add('miner', -direction * 16, { rooted: 1 });
      const distant = add('archer', direction * 64, { rooted: 1 });
      game.inventory.hotbar[1] = { id, count: 1 };
      useWeapon(game, 1, spider.x, spider.y - 4);
      assert.equal(spider.health, 20);
      run(7, { left: direction < 0, right: direction > 0 });
      assert.equal(spider.health, 20 - damage, id);
      run(40);
      assert.equal(spider.health, 20 - damage);
      assert.equal(behind.health, behind.maxHealth);
      assert.equal(distant.health, distant.maxHealth);
    }
  }
});

test('tiny enemies inside the grip and the visible edges of ground mobs can be struck', () => {
  for (const id of ['broken-pickaxe', 'iron-sword', 'captains-cutlass', 'spear', null]) {
    const { game, add, player, run } = arena();
    const bat = add('blood-bat', 2, { y: player.y + 12, health: 20, maxHealth: 20, rooted: 1 });
    game.inventory.hotbar[1] = id && { id, count: 1 };
    useWeapon(game, 1, bat.x, bat.y);
    run(30);
    assert.ok(bat.health < 20, String(id));
  }
  for (const [kind, dx, dy] of [['spider', 0, -10], ['scorpion', 7, -19]]) {
    const { game, add, run } = arena();
    const mob = add(kind, 22, { rooted: 1 });
    game.inventory.hotbar[1] = { id: SPEAR.id, count: 1 };
    useWeapon(game, 1, mob.x + dx, mob.y + dy);
    run(30);
    assert.equal(mob.health, mob.maxHealth - SPEAR.damage, kind);
  }
});

test('recovery accepts one follow-up with bare hands, tools and swords but never skips cooldown', () => {
  for (const [id, damage] of [[null, 1], ['broken-pickaxe', 1], ['iron-sword', 5]]) {
    const { game, player, add, run } = arena();
    const mob = add('miner', 14, { health: 20, maxHealth: 20, rooted: 2 });
    game.inventory.hotbar[1] = id && { id, count: 1 };
    const press = () => useWeapon(game, 1, mob.x, player.y + 12);
    press();
    const attack = game.attack;
    run(Math.ceil(attack.duration * .72 / dt));
    press();
    press();
    assert.equal(game.attack, attack);
    assert.equal(mob.health, 20 - damage);
    run(60);
    assert.equal(mob.health, 20 - 2 * damage);
  }
});

test('arrows sweep from the bowstring, including charged shots, without passing through cover', () => {
  for (const elapsed of [0, 1]) {
    const { game, add, run } = arena();
    const spider = add('spider', 2, { rooted: 1, health: 10, maxHealth: 10 });
    game.inventory.hotbar[1] = { id: 'bow', count: 1 };
    game.inventory.hotbar[2] = { id: 'arrow', count: 1 };
    useWeapon(game, 1, spider.x, spider.y - 4, { elapsed });
    run(2);
    assert.equal(spider.health, elapsed ? 8 : 9);
    assert.equal(game.projectiles.length, 0);
  }
  const { game, add, run, wall } = arena();
  const miner = add('miner', 32, { rooted: 1 });
  wall();
  game.inventory.hotbar[1] = { id: 'bow', count: 1 };
  game.inventory.hotbar[2] = { id: 'arrow', count: 1 };
  useWeapon(game, 1, miner.x, miner.y - 11);
  run(10);
  assert.equal(miner.health, miner.maxHealth);
});

test('backstepping does not flip the collision point of a released morningstar', () => {
  const { game, player, add, run } = arena();
  const spider = add('spider', 28, { rooted: 2, health: 20, maxHealth: 20 });
  game.inventory.hotbar[1] = { id: 'morningstar', count: 1 };
  useWeapon(game, 1, spider.x, spider.y - 4);
  run(1, { left: true });
  assert.equal(player.facing, -1);
  assert.equal(game.attack.facing, 1);
  run(20);
  assert.equal(spider.health, 13);
});

test('bosses, summons and wildlife keep their own contact rules', () => {
  for (const mob of [{ kind: 'kraken' }, { kind: 'gatekeeper' }, { kind: 'ghost', resident: true },
    { kind: 'pirate-captain' }, { kind: 'squid', krakenMinion: true }, { kind: 'fish' }]) {
    assert.equal(isOrdinaryEnemy(mob), false);
  }
  assert.ok(isOrdinaryEnemy({ kind: 'fish', enemyType: pickEnemyType(false, 0) }));
});

test('dev kill selects one living boss by distance, including the captain but never crew', () => {
  const { game, add } = arena();
  const far = add('temple-priest', 80, { health: 40 });
  const crew = add('ghost', 1, { resident: false, health: 5 });
  const respawning = add('jade-serpent', 2, { respawn: 10, health: 16 });
  const captain = add('ghost', -30, { resident: true, health: 12 });
  killNearestBoss(game);
  assert.equal(captain.health, 0);
  assert.ok(game.effects.some(effect => effect.drop?.id === 'parrot-pet'));
  assert.equal(far.health, 40);
  killNearestBoss(game);
  assert.equal(far.health, 0);
  assert.match(killNearestBoss(game), /No living boss/);
  assert.equal(crew.health, 5);
  assert.equal(respawning.health, 16);
});

test('dev kill handles an unawakened Gatekeeper in flight and preserves rewards', () => {
  const { game, world, player, add, run } = arena();
  const gate = add('gatekeeper', 60, { awakened: false });
  player.flightOrigin = { x: player.x, y: player.y };
  world.combatReplica = true;
  assert.match(killNearestBoss(game), /host/);
  assert.equal(gate.awakened, false);
  world.combatReplica = false;
  killNearestBoss(game);
  assert.equal(world.gatekeeperDefeated, true);
  assert.ok(!world.mobs.includes(gate));
  run(2);
  assert.equal(game.inventory.count('lesser-soul'), 1);
});

test('dev kill respects trial progression through damage resistance and skips dissolving bosses', () => {
  const { game, world, add } = arena();
  world.coliseumTrial = {};
  const scholar = add('false-scholar', 25, { health: 50, maxHealth: 50, beastTime: 3 });
  killNearestBoss(game);
  assert.equal(scholar.dying, true);
  assert.equal(world.coliseumTrial.scholarDefeated, true);
  assert.match(killNearestBoss(game), /No living boss/);
});

test('heavy strikes punish standing in front, but allow a short hop or crossing behind', () => {
  for (const [kind, frames, loss] of [['hammer', 39, 26], ['tribal-brute', 29, 30]]) {
    for (const mode of ['front', 'cross', 'tap', 'protected']) {
      const { add, player, run } = arena();
      add(kind, 36);
      run(frames - 12);
      const start = player.x;
      if (mode === 'cross') player.x += 70;
      if (mode === 'protected') player.hurt = 1;
      run(1, { jump: mode === 'tap' });
      run(12);
      assert.equal(player.health, mode === 'front' ? 100 - loss : 100, kind + ' ' + mode);
      if (mode === 'protected') assert.equal(player.x, start);
    }
  }
});

test('braced heavies take damage without losing the slam, early hits can interrupt', () => {
  for (const kind of ['hammer', 'tribal-brute']) {
    const { game, world, player, add, run } = arena();
    const mob = add(kind, 29);
    run(2);
    damageMob(world, mob, 1, 0, 60, game.effects);
    run(1);
    assert.equal(mob.windup, 0);
    run(29);
    assert.ok(mob.windup > 0);
    damageMob(world, mob, 1, 0, 60, game.effects);
    assert.equal(mob.health, mob.maxHealth - 2);
    assert.equal(mob.flee, 0);
    run(32);
    assert.ok(player.health < 100);
  }
});

test('archers commit their shots, and an armored flail cannot hit through a wall', () => {
  for (const kind of ['archer', 'cannibal-bow']) {
    const { world, player, add, run } = arena();
    add(kind, 55);
    run(9);
    player.x += 90;
    run(28);
    assert.ok(world.projectiles[0].dx < 0);
    assert.equal(player.health, 100);
  }
  const { player, add, wall, run } = arena();
  add('armored-skeleton', 48);
  run(18);
  wall();
  run(55);
  assert.equal(player.health, 100);
});

test('resting enemies keep ticking and respond to changes underfoot', () => {
  const { world, player, add } = arena();
  const mob = add('spider', 2 * TILE, { attackTimer: 1 });
  const { x, y } = mob;
  player.x += 20 * TILE;
  let updates = 0;
  const step = seconds => stepCaveEnemyBase(world, player, mob, caveSpiderSpec, seconds, [], {
    onPostMove() { updates++; },
  });
  step(dt);
  world.recentChunk = null;
  step(.05);
  assert.equal(world.recentChunk, null, 'unchanged footing needs no terrain lookup');
  assert.equal(mob.attackTimer, 1 - dt - .05);
  assert.equal(updates, 2);
  assert.equal(mob.y, y);

  // A very short step does not reach the floor collision threshold.
  step(1 / 300);
  assert.equal(mob.grounded, false);
  step(dt);
  assert.equal(mob.grounded, true);
  editTile(world, Math.floor(x / TILE), y / TILE, MATERIAL.air);
  step(dt);
  assert.ok(mob.y > y && !mob.grounded);
  assert.equal(updates, 5);
});

test('ground dashers stay below a jumping player and the scorpion leaves venom behind', () => {
  for (const kind of ['spider', 'scorpion']) {
    const { world, player, add, run } = arena();
    const mob = add(kind, -60);
    run(16);
    run(1, { jump: true, up: true });
    run(36, { up: true });
    assert.ok(mob.x > player.x && mob.grounded);
    assert.equal(player.health, 100);
    assert.equal(world.projectiles.some(p => p.kind === 'venom'), kind === 'scorpion');
  }
});

test('confusion picks the first nearest eligible foe strictly inside eight tiles', () => {
  const { game, world, player, add } = arena(true);
  const tick = () => stepMobs(world, player, dt, 0, null, false, game.enemies, game.effects);
  const attacker = add('shark', 0, { scholarConfused: 5 });
  const bystander = add('fish', 2, { rooted: 1 });
  const confused = add('shark', 4, { rooted: 1, scholarConfused: 5 });
  const far = add('shark', 8 * TILE, { rooted: 1 });
  const initialX = attacker.x;
  tick();
  assert.equal(attacker.x, initialX);
  assert.equal(bystander.health, bystander.maxHealth);
  assert.equal(confused.health, confused.maxHealth);
  const first = add('shark', -18, { rooted: 1 });
  const second = add('shark', 18, { rooted: 1 });
  tick();
  assert.ok(first.health < first.maxHealth);
  assert.equal(second.health, second.maxHealth);
  assert.equal(far.health, far.maxHealth);
});

test('sharks hold their bite until release, commit to a lane and recover on a miss', () => {
  const { game, world, player, add } = arena(true);
  const tick = () => stepMobs(world, player, dt, 0, null, false, game.enemies, game.effects);
  const shark = add('shark', 18, { span: 120 });
  for (let i = 0; i < 20; i++) tick();
  assert.equal(player.health, 100);
  assert.ok(shark.windup > 0);
  player.y -= 36;
  for (let i = 0; i < 46; i++) tick();
  assert.equal(player.health, 100);
  assert.ok(shark.cooldown > 0);
  assert.equal(shark.dashDy, 0);
  Object.assign(shark, { x: player.x + 25, y: player.y + 18, dash: .4, dashDx: 0, dashDy: -165, dx: 0, dy: -165, cooldown: 0 });
  tick();
  assert.equal(player.health, 100, 'vertical charge does not hit out to the side');
  shark.x = player.x;
  tick();
  assert.equal(player.health, 58);
});

test('fish respect recoil and player protection, including simultaneous hits on remote targets', () => {
  for (const remote of [false, true]) {
    const { game, player, world, add } = arena(true);
    const target = remote ? { ...player, remoteCombat: true, netPeerId: 'guest' } : player;
    if (remote) world.combatTargets = [target];
    const tick = () => stepMobs(world, player, dt, 0, null, false, game.enemies, game.effects);
    const fish = add('fish', 5, { enemyType: pickEnemyType(false, 0), remainingLife: 30 });
    damageMob(world, fish, 1, 0, 80, game.effects);
    tick();
    assert.equal(target.health, 100);
    fish.flee = 0;
    target.hurt = .2;
    tick();
    assert.equal(target.health, 100);
    target.hurt = 0;
    const shark = add('shark', 14, { attackTimer: 3 });
    for (let i = 0; i < 2; i++) {
      Object.assign(target, { health: 100, hurt: 0 });
      shark.cooldown = 0;
      tick();
      assert.equal(target.health, 66);
      world.mobs.reverse();
    }
    world.mobs = [fish];
    target.hurt = 0;
    tick();
    assert.equal(target.health, 56);
    if (remote) assert.equal(player.health, 100);
  }
});
