import test from 'node:test';
import assert from 'node:assert/strict';
import { bossWarning, cameraLead, createBossTracker, frameKraken } from '../src/boss-hud.js';
import { createCombatFeedback, drawContacts } from '../src/combat-feedback.js';
import { createScreenShake } from '../src/gameplay/screen-shake.js';
import { damageMob } from '../src/gameplay/mobs.js';
import { bossFor } from '../src/audio/director.js';
import { getActiveKrakenBoss } from '../src/kraken-art.js';

const camera = { x: 0, y: 0, width: 300, height: 200 };
const player = { x: 60, y: 10, height: 23, dx: 0 };
const contact = { x: 72, y: 22, angle: Math.PI / 2, melee: true };

test('local contacts use the weapon intersection, including on replicas, without replaying poison or peer hits', () => {
  const mob = { kind: 'crab', id: 'a', x: 88, y: 24, health: 40, maxHealth: 40 };
  const world = { mobs: [mob] };
  const options = { melee: true, attacker: { ...player }, impact: { ...contact } };
  const effects = [];
  damageMob(world, mob, 2, contact.angle, 50, effects, options);
  assert.deepEqual(effects[0].contact, { ...contact, heavy: false, blocked: false, hitTarget: 'a' });
  damageMob(world, mob, 1, 0, 0, effects, { poisonTick: true });
  damageMob(world, mob, 2, 0, 50, effects, { attacker: { remoteCombat: true } });
  assert.equal(effects.filter(e => e.contact).length, 1);
  world.remoteMobDamage = () => ({ pending: true });
  damageMob(world, mob, 9, contact.angle, 50, effects, options);
  assert.ok(effects.at(-1).contact.heavy);
  assert.equal(effects.at(-1).count, 0);
  mob.health = 0;
  damageMob(world, mob, 9, 0, 50, effects, options);
  assert.equal(effects.filter(e => e.contact).length, 2);
});

test('impact kicks follow the strike, hold only the visible pose, and expire even in a crowd', () => {
  const shake = createScreenShake();
  const fx = createCombatFeedback(shake, false);
  const game = { player, attack: { timer: .25, hitMobs: new Set() } };
  fx.hit({ ...contact, x: 600 }, game, camera, 1);
  assert.equal(fx.contacts.length, 0);
  for (let i = 0; i < 100; i++) fx.hit(contact, game, camera, 1);
  assert.equal(fx.contacts.length, 12);
  assert.equal(shake.activeCount(), 1);
  const offset = shake.step(.01, 1);
  assert.ok(Math.abs(offset.x) < 1e-6 && offset.y > 0);
  game.attack.timer = .23;
  assert.equal(fx.attack(game.attack).timer, .25);
  assert.equal(fx.attack(null), null);
  fx.update(1.05);
  assert.equal(fx.attack(game.attack), game.attack);
  fx.update(1.35);
  assert.equal(fx.contacts.length, 0);
});

test('reduced motion keeps a short contact mark without trails, pose hold, shockwave or camera kick', () => {
  const shake = createScreenShake();
  const fx = createCombatFeedback(shake, true);
  const game = { player, attack: { hitMobs: new Set() } };
  fx.hit({ ...contact, heavy: true }, game, camera, 0);
  assert.equal(shake.activeCount(), 0);
  assert.equal(fx.contacts[0].water, false);
  assert.equal(fx.attack(game.attack), game.attack);
  let marks = 0;
  const ctx = { save() {}, restore() {}, fillRect() { marks++; } };
  drawContacts(ctx, fx.contacts, .02, true);
  assert.equal(marks, 4);
  drawContacts(ctx, fx.contacts, .2, true);
  assert.equal(marks, 4);
  fx.clear();
  assert.equal(fx.contacts.length, 0);
});

test('boss camera follows the music encounter once, stays bounded and clears immediately on defeat', () => {
  const mob = { kind: 'kraken', x: 360, y: 0, health: 40, maxHealth: 80, engaged: true };
  const game = { player, world: { mobs: [mob] } };
  const tracker = createBossTracker();
  tracker.update(game, 1);
  assert.equal(tracker.encounter.mob, mob);
  assert.equal(tracker.encounter.phase, bossFor(game).phase);
  assert.equal(cameraLead(player, 180, tracker.encounter, .8), 18);
  assert.ok(cameraLead({ ...player, dx: -100 }, 400, null, 2) < 0);
  assert.equal(cameraLead({ ...player, flightOrigin: {} }, 400, tracker.encounter, .8), 0);
  mob.engaged = false;
  tracker.update(game, 2);
  assert.equal(tracker.encounter, null);
  mob.engaged = true;
  tracker.update(game, 3);
  assert.equal(tracker.enteredAt, 1);
  tracker.update(game, 4);
  assert.equal(tracker.enteredAt, 1);
  mob.health = 0;
  tracker.update(game, 4.01);
  assert.equal(tracker.encounter, null);
});

test('Kraken framing keeps aim stable, makes room for the eyes, and restores the selected view', () => {
  const swimmer = { x: 100, y: 275 };
  const kraken = { x: 375, y: 368 };
  for (const viewport of [{ width: 676, height: 380 }, { width: 194, height: 420 }, { width: 714, height: 330 }]) {
    const view = { ...viewport, x: 50, y: 60 };
    const pointer = { x: view.width * .31, y: view.height * .63 };
    let fight;
    for (let i = 0; i < 150; i++) {
      const lastHeight = view.height;
      fight = frameKraken(view, pointer, swimmer, kraken, viewport, 1 / 60, false);
      assert.ok(view.height >= lastHeight);
      assert.ok(Math.abs(pointer.x / view.width - .31) < 1e-6);
      assert.ok(Math.abs(pointer.y / view.height - .63) < 1e-6);
    }
    const left = swimmer.x + fight.lead - view.width / 2;
    assert.ok(swimmer.x > left + view.width * .1);
    assert.ok(kraken.x + 40 < left + view.width);
    assert.ok(kraken.y - 156 > fight.top + view.height * .25);
    assert.ok(swimmer.y + 22 < fight.top + view.height * .75);
    for (let i = 0; i < 150; i++) {
      assert.equal(frameKraken(view, pointer, swimmer, null, viewport, 1 / 60, false), null);
    }
    assert.equal(view.width, viewport.width);
    assert.equal(view.height, viewport.height);
    // A width-only resize must still update the pointer and world bounds.
    frameKraken(view, pointer, swimmer, null, { ...viewport, width: 810 }, 0, true);
    assert.equal(view.width, 810);
    assert.ok(Math.abs(pointer.x / view.width - .31) < 1e-6);
  }
});

test('boss warnings match windups and clear on release', () => {
  assert.equal(bossWarning({ kind: 'kraken', attackMode: 'grab', windup: .2 }), 'grab');
  assert.equal(bossWarning({ kind: 'kraken', attackMode: 'grab', windup: 0 }), '');
  assert.equal(bossWarning({ gatePhase: 'windup', gateKind: 'eruption' }), 'eruption');
  assert.equal(bossWarning({ windup: .2, falseScholarAttack: { kind: 'hyper-beam' } }), 'hyper-beam');
  assert.equal(bossWarning({ ghostAttack: 'hand', ghostTimer: .2 }), '');
});

test('retreating from a wounded Kraken clears the proximity bar', () => {
  const mob = { kind: 'kraken', x: 200, y: 80, health: 60, maxHealth: 80 };
  const game = { player, world: { mobs: [mob] } };
  assert.equal(getActiveKrakenBoss(game), mob);
  mob.x = 1800;
  assert.equal(getActiveKrakenBoss(game), null);
});
