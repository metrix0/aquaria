import assert from 'node:assert/strict';
import test from 'node:test';
import { activateClass, unlockSkill } from '../src/classes.js';
import { MATERIAL } from '../src/content.js';
import { skillAttackDamage } from '../src/gameplay/class-effects.js';
import { takeDamage } from '../src/gameplay/player.js';
import { beginSpellDraw, createGame, releaseSpellDraw, stepGame } from '../src/gameplay/simulation.js';
import { receiveMends } from '../src/gameplay/spell-combat.js';
import { guardReady, spellCharge, stepGuard } from '../src/gameplay/starter-passives.js';
import { createCombatSync } from '../src/multiplayer/combat-sync.js';
import { encodeSave, decodeSave } from '../src/save.js';
import { SPELL_ITEMS, spellCooldown } from '../src/spells.js';
import { TILE } from '../src/world/generation.js';
import { editTile } from '../src/world.js';

function attune(id) {
  const game = createGame();
  game.world.mobs = [];
  assert.equal(activateClass(game, id), null);
  assert.deepEqual(game.classes.builds[id], []);
  return game;
}

function advance(game, frames, controls = {}) {
  for (let n = 0; n < frames; n++) stepGame(game, controls, 1 / 60);
}

test('Unbreakable halves one impact after ten safe seconds, prevents knockback and resets on damage', () => {
  const game = attune('warden'), p = game.player;
  advance(game, 1);
  stepGuard(p, 8);
  assert.equal(takeDamage(p, 10), 10);
  stepGuard(p, 9.99);
  assert.equal(guardReady(p), false);
  game.world.projectiles = [{ kind: 'temple-bolt', x: p.x, y: p.y + 8, dx: 100, dy: 0, life: 2, damage: 20 }];
  advance(game, 1);
  assert.equal(p.health, 80);
  assert.deepEqual([p.dx, p.dy], [0, 0]);
  assert.equal(guardReady(p), false);
  assert.equal(takeDamage(p, 20), 20);
  stepGuard(p, 10);
  assert.equal(guardReady(p), true);
  assert.equal(takeDamage(p, 1, true), 1);
  assert.equal(guardReady(p), false);
});

test('Warden guest takes a single guarded hit and ignores its host impulse', () => {
  const game = attune('warden'), p = game.player;
  const guest = createCombatSync({ peerId: 'guest', sendCombat() {} }, false, game);
  guest.receive('host', { type: 'state', seq: 1, mobs: [] });
  stepGuard(p, 10);
  p.dx = 40;
  const hit = { type: 'player', target: 'guest', seq: 2, damage: [[24, false]], fields: { dx: -80, dy: -120 } };
  guest.receive('host', hit);
  guest.receive('host', hit);
  assert.deepEqual([p.health, p.dx, p.dy], [88, 40, 0]);
  guest.receive('host', { ...hit, seq: 3 });
  assert.deepEqual([p.health, p.dx, p.dy], [64, -80, -120]);
});

test('Momentum builds on a run, carries through jumps, powers attacks, and stops on reversal or class swap', () => {
  const game = attune('wayfarer'), p = game.player;
  const start = Math.floor(p.x / TILE);
  for (let tx = start - 1; tx <= start + 36; tx++) editTile(game.world, tx, 6, MATERIAL.stone);
  Object.assign(p, { y: 6 * TILE - p.height, grounded: true });
  advance(game, 60, { right: true });
  assert.ok(p.momentum > .4 && p.momentum < .6);
  assert.equal(skillAttackDamage(p, 10), 10);
  advance(game, 80, { right: true });
  assert.ok(p.dx > 134 && p.dx < 135);
  advance(game, 1, { right: true, up: true, jump: true });
  assert.ok(p.dy < 0);
  assert.equal(p.momentum, 1);
  assert.equal(skillAttackDamage(p, 10), 11);
  assert.equal(skillAttackDamage(p, 10, true), 11);
  advance(game, 1, { left: true });
  assert.equal(p.momentum, 0);
  p.momentum = 1;
  activateClass(game, 'scholar');
  assert.equal(p.momentum, 0);
  assert.equal(skillAttackDamage(p, 10), 10);
});

function channel(game, spell, frames, form = 'scroll') {
  const id = spell + '-' + form;
  game.inventory.hotbar[0] = { id, count: 1 };
  assert.equal(beginSpellDraw(game, 0), true);
  advance(game, frames);
  assert.equal(game.inventory.count(id), 1);
  return releaseSpellDraw(game, 0, game.player.x + 65, game.player.y + game.player.height / 2);
}

test('Channeling preserves taps, scales spells and roots, and only spends once on release', () => {
  const game = attune('scholar');
  assert.equal(channel(game, 'firebolt', 4).inventoryChanged, true);
  assert.equal(game.projectiles[0].damage, 8);
  game.projectiles.length = 0;
  channel(game, 'firebolt', 60);
  assert.ok(game.projectiles[0].damage > 8 && game.projectiles[0].damage < 12);
  game.projectiles.length = 0;
  channel(game, 'firebolt', 90, 'tome');
  assert.equal(game.projectiles[0].damage, 12);
  assert.equal(game.projectiles[0].splash, 6);
  assert.equal(spellCooldown(game, SPELL_ITEMS['firebolt-tome']), 8);
  assert.match(channel(game, 'firebolt', 4, 'tome').message, /recharging/);
  game.projectiles.length = 0;
  channel(game, 'frost-lance', 73);
  assert.equal(game.projectiles[0].damage, 6);
  assert.equal(game.projectiles[0].root, 4.5);
  assert.equal(releaseSpellDraw(game, 0, 0, 0), null);
  assert.equal(game.inventory.hotbar[0], null);
  channel(game, 'tidal-pulse', 80);
  assert.ok(game.projectiles.some(f => f.spellFx === 'tidal-pulse' && f.radius > 56));
});

test('Charged Mend stacks with Tome Mastery and reaches a teammate once', () => {
  const game = attune('scholar'), p = game.player;
  game.classes.total.lesser = 1;
  assert.equal(unlockSkill(game, 'luminous-formula'), null);
  p.health = 50;
  channel(game, 'mend', 80);
  assert.equal(p.health, 80);
  const ally = { id: 'ally', x: p.x + 65, y: p.y, height: p.height, health: 30 };
  game.wayfarerPeers = [ally];
  channel(game, 'mend', 80, 'tome');
  assert.equal(p.mendPulses.length, 1);
  const receiver = { localPeerId: 'ally', player: ally, wayfarerPeers: [p], world: game.world, projectiles: [], effects: [] };
  receiveMends(receiver);
  receiveMends(receiver);
  assert.ok(Math.abs(ally.health - 62.1) < 1e-6);
});

test('Stun, slot changes, class changes and reload cancel casting at no cost', () => {
  const game = attune('scholar'), p = game.player;
  game.inventory.hotbar[0] = { id: 'storm-arc-scroll', count: 1 };
  beginSpellDraw(game, 0);
  advance(game, 30);
  assert.ok(spellCharge(p) > 0);
  const restored = createGame(decodeSave(encodeSave(game)));
  assert.equal(restored.player.skillBonuses.passive, 'channel');
  assert.equal(spellCharge(restored.player), 0);
  p.stun = 1;
  advance(game, 1);
  assert.equal(p.spellDraw, null);
  p.stun = 0;
  beginSpellDraw(game, 0);
  advance(game, 1, { selectedSlot: 1 });
  assert.equal(p.spellDraw, null);
  beginSpellDraw(game, 0);
  activateClass(game, 'warden');
  assert.equal(releaseSpellDraw(game, 0, 0, 0), null);
  assert.equal(beginSpellDraw(game, 0), false);
  assert.equal(game.inventory.hotbar[0].count, 1);
});
