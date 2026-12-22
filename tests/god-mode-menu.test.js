import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { MAX_HEALTH, applyConfusion, playerStatusEffects, stepBleed, stepPoison, takeDamage, updateOxygen } from '../src/gameplay/player.js';
import { lockPlayerInWeb } from '../src/gameplay/enemies/giant-spider.js';
import { harmful } from '../src/gameplay/effect-potency.js';
import { damageMob } from '../src/gameplay/mobs.js';
import { spendTomeCooldown, stepScholar } from '../src/gameplay/scholar.js';
import { createGame, stepGame, toggleCheat } from '../src/gameplay/simulation.js';
import { TILE, WATER } from '../src/world/generation.js';

const read = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8');

test('God mode submenu replaces Reset Cooldown button in footer HTML', () => {
  const html = read('index.html');
  assert.match(html, /id="god-mode-more"[^>]*aria-expanded="false"[^>]*><svg[^>]*><use href="\/assets\/ui\/lucide\.svg#chevron-up"/);
  assert.match(html, /id="god-mode-menu"/);
  for (const label of ['Infinity Health', 'Infinity Mana', 'Infinity Breath', 'Infinity Damage', 'No Cooldown', 'No debuff']) {
    assert.ok(html.includes(label), `Missing menu button: ${label}`);
  }
  assert.doesNotMatch(html, /id="reset-cooldown"/);
});

test('Infinity Health, Mana, Breath, Damage, and No Cooldown toggles enforce their effects', () => {
  const game = createGame();
  const { player, world } = game;

  // Infinity Health
  player.health = 50;
  assert.equal(toggleCheat(game, 'infinityHealth', true), true);
  assert.equal(player.health, MAX_HEALTH);
  assert.equal(takeDamage(player, 40), 0);
  assert.equal(player.health, MAX_HEALTH);
  assert.equal(toggleCheat(game, 'infinityHealth', false), false);
  assert.ok(takeDamage(player, 20) > 0);
  assert.ok(player.health < MAX_HEALTH);

  // Infinity Mana
  player.skillBonuses = { manaCapacity: 50 };
  player.mana = 2;
  assert.equal(toggleCheat(game, 'infinityMana', true), true);
  assert.equal(player.mana, 50);
  const cast = spendTomeCooldown(player, 40, 12);
  assert.deepEqual(cast, { allowed: true, cooldown: 0, manaSpent: 0 });
  assert.equal(player.mana, 50);
  player.mana = 10;
  stepScholar(game, 0.1);
  assert.equal(player.mana, 50);

  // Infinity Breath
  player.x = 5 * TILE;
  player.y = (WATER + 4) * TILE;
  player.oxygen = 3;
  assert.equal(toggleCheat(game, 'infinityBreath', true), true);
  assert.equal(updateOxygen(world, player, 1, 20, false, 0), false);
  assert.equal(player.oxygen, 20);

  // Infinity Damage
  const mob = { kind: 'crab', x: player.x + 12, y: player.y, health: 100, respawn: 0 };
  assert.equal(toggleCheat(game, 'infinityDamage', true), true);
  damageMob(world, mob, 1, 0, 0, [], { attacker: player });
  assert.equal(mob.health, 0);

  // No Cooldown
  player.wardenCooldowns = { shieldRush: 18, rage: 25 };
  game.spellReadyAt = { firebolt: 999 };
  assert.equal(toggleCheat(game, 'noCooldown', true), true);
  assert.equal(game.autoResetWeaponCooldown, true);
  assert.deepEqual(player.wardenCooldowns, {});
  assert.deepEqual(game.spellReadyAt, {});
  player.wardenCooldowns.shieldRush = 18;
  stepGame(game, { holdingInteract: () => false }, 0.05);
  assert.deepEqual(player.wardenCooldowns, {});

  // No debuff
  Object.assign(player, {
    bleed: 5,
    bleedTick: 0.1,
    poison: 4,
    poisonTick: 0.1,
    blindness: 3,
    stun: 2,
    confused: 3,
    confusedStyle: 'stars',
    neurotoxin: 4,
    monolithSlow: 2,
    monolithTether: { x: 1, y: 1 },
    markedTime: 5,
    webbed: true,
    webStruggle: 0.3,
    inkSplats: [{ time: 3 }],
    catalystSeconds: 10,
  });
  assert.equal(toggleCheat(game, 'noDebuff', true), true);
  assert.equal(player.bleed, 0);
  assert.equal(player.poison, 0);
  assert.equal(player.blindness, 0);
  assert.equal(player.stun, 0);
  assert.equal(player.confused, 0);
  assert.equal(player.neurotoxin, 0);
  assert.equal(player.monolithSlow, 0);
  assert.equal(player.monolithTether, null);
  assert.equal(player.markedTime, 0);
  assert.equal(player.webbed, false);
  assert.equal(player.inkSplats.length, 0);
  assert.equal(player.catalystSeconds, 10, 'buffs should remain active');
  assert.equal(harmful(player, 5), 0);
  assert.equal(applyConfusion(player, 4, 'stars'), false);
  assert.equal(lockPlayerInWeb(player, 0, [], player.x, player.y), false);
  player.bleed = 3;
  player.poison = 3;
  const hpBefore = player.health;
  assert.equal(stepBleed(player, 0.5, []), 0);
  assert.equal(stepPoison(player, 0.5, []), 0);
  assert.equal(player.health, hpBefore);
  assert.equal(playerStatusEffects(player).some((e) => e.id !== 'catalyzed'), false);

  // Turning No debuff off allows debuffs again.
  assert.equal(toggleCheat(game, 'noDebuff', false), false);
  assert.ok(harmful(player, 5) > 0);
  assert.equal(applyConfusion(player, 4, 'stars'), true);
  assert.ok(player.confused > 0);
});
