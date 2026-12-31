import assert from 'node:assert/strict';
import test from 'node:test';
import { createGame, stepGame, useWeapon } from '../src/gameplay/simulation.js';
import { teleportPlayer } from '../src/gameplay/teleport.js';
import { movePlayer } from '../src/gameplay/player.js';
import { stepKraken } from '../src/gameplay/enemies/kraken.js';
import { WATER } from '../src/world/generation.js';
import { NOVA_RADIUS, KRAKEN_TENTACLE_ROOT } from '../src/gameplay/enemies/kraken-pose.js';
import { KRAKEN_RAFTS, RISE_TIME, krakenDeckAt, raftHeight, raftReturnTime } from '../src/gameplay/kraken-rafts.js';
import { getActiveKrakenBoss } from '../src/kraken-art.js';

function arena() {
  const game = createGame();
  const { world, player } = game;
  const boss = world.mobs.find(m => m.id === 'kraken-east');
  assert.ok(teleportPlayer(game, 'kraken'));
  const tick = (frames = 1, input = {}) => {
    for (let i = 0; i < frames; i++) stepGame(game, input, 1/60);
  };
  tick();
  assert.ok(player.grounded && boss.engaged);
  boss.attackTimer = 0;
  tick();
  return { game, world, player, boss, tick };
}

test('jumping onto the next pallet dodges the swing but the marked raft still breaks', () => {
  const { world, player, boss, tick } = arena();
  assert.equal(boss.breakTarget, 1);
  assert.equal(boss.attackMode, 'smash');
  tick(63);
  assert.ok(boss.actionTime > 0 && !boss.strikeImpact);
  tick(1, { right: true, up: true, jump: true });
  tick(38, { right: true, up: true });
  tick(30);
  assert.ok(player.grounded);
  assert.equal(krakenDeckAt(world, player.x).index, 2);
  assert.equal(player.health, 100);
  assert.equal(krakenDeckAt(world, KRAKEN_RAFTS[1].x), null);
  assert.deepEqual(Object.keys(boss.brokenDecks), ['1']);
});

test('a direct smash hits once, then the raft rises from the seabed and can be boarded again', () => {
  const { world, player, boss, tick } = arena();
  const raft = KRAKEN_RAFTS[1];
  tick(135);
  assert.equal(player.health, 76);
  assert.equal(raftHeight(boss, raft), null);
  boss.poseTime += raftReturnTime(boss, raft) - RISE_TIME;
  assert.equal(raftHeight(boss, raft), raft.bottom);
  boss.poseTime += RISE_TIME / 2;
  assert.ok(raftHeight(boss, raft) < raft.bottom && raftHeight(boss, raft) > raft.top);
  assert.equal(krakenDeckAt(world, raft.x), null);
  boss.poseTime += RISE_TIME / 2;
  assert.equal(raftHeight(boss, raft), raft.top);
  Object.assign(player, { x: raft.x, y: raft.top + 32, dx: 0, dy: 0 });
  for (let i = 0; i < 120; i++) movePlayer(world, player, { up: true }, 1/60);
  assert.ok(player.grounded);
  assert.equal(player.y + player.height, raft.top);
  for (let i = 0; i < 30; i++) movePlayer(world, player, { down: true }, 1/60);
  assert.ok(!player.grounded && player.y > raft.top);
});

test('melee from the inner raft hits the Kraken and the phase change protects that footing', () => {
  const { game, world, player, boss, tick } = arena();
  const raft = KRAKEN_RAFTS[3];
  Object.assign(player, { x: raft.x, y: raft.top - player.height });
  boss.health = boss.maxHealth / 2 + 1;
  useWeapon(game, 0, boss.x, boss.y - 122);
  tick(30);
  assert.equal(boss.health, boss.maxHealth / 2);
  assert.ok(boss.surgeTime > 0);
  assert.ok(boss.enraged);
  assert.equal(boss.breakTarget, null);
  tick(87);
  assert.equal(krakenDeckAt(world, raft.x), raft);
  assert.equal(krakenDeckAt(world, KRAKEN_RAFTS[4].x), null);
  assert.ok(player.grounded && boss.splashTimer > 0);
  tick(85);
  assert.equal(boss.surgeTime, 0);
  assert.equal(player.health, 100);
});

test('the breach clears only boss ink, then geysers hit marked lanes and spare the gaps', () => {
  const { world, player, boss } = arena();
  const other = { kind: 'paint-bubble' };
  world.projectiles = [other, { kind: 'paint-bubble', krakenId: boss.id }];
  boss.health = 40;
  const effects = [];
  const step = () => stepKraken(world, player, boss, 1/60, boss.poseTime + 1/60, effects);
  step();
  assert.deepEqual(world.projectiles, [other]);
  for (let i = 0; i < 230 && !boss.windup; i++) step();
  assert.equal(boss.attackMode, 'geysers');
  assert.ok(boss.windup > 0);
  const marked = { ...player };
  world.combatTargets = [player, marked];
  player.x += 44;
  for (let i = 0; i < 80; i++) step();
  assert.equal(boss.geysers.x, marked.x);
  assert.equal(marked.health, 85);
  assert.equal(player.health, 100);
  player.x -= 1500;
  assert.equal(getActiveKrakenBoss({ world, player }), null);
});

test('a co-op smash hits both players on the marked raft once and spares the adjacent pallet', () => {
  const { world, player, boss } = arena();
  const beside = { ...player, x: player.x + 22 };
  const away = { ...player, x: KRAKEN_RAFTS[2].x };
  world.combatTargets = [player, beside, away];
  for (let i = 0; i < 125; i++) stepKraken(world, away, boss, 1/60, boss.poseTime + 1/60, []);
  assert.deepEqual(world.combatTargets.map(p => p.health), [76, 76, 100]);
});

test('the ink nova stays centered on the warning ring as the swimmer escapes', () => {
  const { world, player } = createGame();
  const boss = world.mobs.find(m => m.id === 'kraken-east');
  Object.assign(player, { x: boss.x + 20, y: boss.y - 50 });
  Object.assign(boss, { attackTimer: 0, roamVx: 65, roamVy: -40 });
  stepKraken(world, player, boss, 1/60, 0, []);
  assert.equal(boss.attackMode, 'ink-burst');
  const { x, y } = boss;
  player.x = x + NOVA_RADIUS + 1;
  player.y = y + KRAKEN_TENTACLE_ROOT.y - player.height / 2;
  for (let i = 0; i < 70 && boss.windup; i++) stepKraken(world, player, boss, 1/60, (i+1)/60, []);
  assert.deepEqual([boss.x, boss.y], [x, y]);
  assert.equal(player.health, 100);
  assert.ok(world.projectiles.some(p => p.krakenId === boss.id));
});

test('ink fans lock their bearing at windup and every swimmer in the nova takes a hit', () => {
  const { world, player } = createGame();
  const boss = world.mobs.find(m => m.id === 'kraken-east');
  Object.assign(player, { x:boss.x + 20, y:boss.y - 50 });
  const near = { ...player, x:boss.x + 30 };
  const safe = { ...player, x:boss.x - NOVA_RADIUS - 5 };
  const down = { ...player, downed:true };
  world.combatTargets = [player, near, safe, down];
  boss.attackTimer = 0;
  const step = () => stepKraken(world, player, boss, 1/60, (boss.poseTime ?? 0) + 1/60, []);
  step();
  assert.equal(boss.attackMode, 'ink-burst');
  const angle = Math.atan2(boss.aim.y - Math.max(WATER + 38, boss.y + KRAKEN_TENTACLE_ROOT.y),
    boss.aim.x - (boss.x + KRAKEN_TENTACLE_ROOT.x));
  player.x = boss.x + 85;
  for (let i=0; i<120 && boss.windup; i++) step();
  assert.deepEqual(world.combatTargets.map(p => p.health), [82,82,100,100]);
  const first = world.projectiles.find(p => p.krakenId === boss.id);
  assert.ok(Math.abs(Math.atan2(first.dy, first.dx) - angle) < 1e-6);
});

test('an unequipped swimmer can clear an enraged nova from the center after a short reaction', () => {
  const { world, player } = createGame();
  const boss = world.mobs.find(m => m.id === 'kraken-east');
  Object.assign(boss, { health:boss.maxHealth * .44, attackTimer:0 });
  Object.assign(player, { x:boss.x, y:boss.y + KRAKEN_TENTACLE_ROOT.y - player.height/2 });
  stepKraken(world, player, boss, 1/60, 0, []);
  assert.equal(boss.attackMode, 'ink-burst');
  for (let i=0; i<120 && boss.windup; i++) {
    movePlayer(world, player, { right:i>=12 }, 1/60);
    stepKraken(world, player, boss, 1/60, (i+1)/60, []);
  }
  assert.equal(world.projectiles.filter(p => p.krakenId === boss.id).length, 10);
  assert.equal(player.health, 100);
});


test('summoned squids fire through the surface at raft riders while reef squid ink stays underwater', () => {
  const { world, player, boss, tick } = arena();
  Object.assign(boss, { attackMode: 'idle', windup: 0, attackTimer: 0, attackIndex: 2, breakTarget: null });
  tick();
  assert.equal(boss.attackMode, 'summon');
  tick(60);
  const squid = world.mobs.find(m => m.krakenMinion);
  assert.ok(squid);
  world.mobs = [boss, squid];
  boss.attackTimer = 10;
  Object.assign(squid, { x: player.x, y: player.y + 135, dx: 0, dy: 0, attackTimer: 0 });
  tick(22);
  assert.ok(world.projectiles.some(p => p.krakenId === boss.id && p.dy < 0));
  tick(55);
  assert.equal(player.health, 91);
  assert.equal(player.grounded, true);
  Object.assign(squid, { krakenMinion: false, bossId: undefined, attackTimer: 0 });
  tick(60);
  assert.equal(world.projectiles.length, 0);
  assert.equal(squid.windup, 0);
});
