import test from 'node:test';
import assert from 'node:assert/strict';

import { BOW, MORNINGSTAR } from '../src/content.js';
import { toggleGodMode } from '../src/gameplay/player.js';
import {
  beginBowDraw,
  beginMorningstarSwing,
  createGame,
  releaseBowDraw,
  releaseMorningstar,
  stepGame,
  toggleAutoResetWeaponCooldown,
  useSpell,
  useWeapon,
} from '../src/gameplay/simulation.js';

test('Auto weapon cooldown reset toggle clears and bypasses weapon cooldowns when active, and restores them when deactivated', () => {
  const game = createGame();
  assert.equal(game.autoResetWeaponCooldown, false);

  game.inventory.hotbar[0] = { id: 'wood-spear', count: 1 };
  game.inventory.hotbar[1] = { id: MORNINGSTAR.id, count: 1 };
  game.inventory.hotbar[2] = { id: BOW.id, count: 1 };
  game.inventory.hotbar[3] = { id: 'arrow', count: 10 };

  // Normal mode: melee attack sets game.attack and blocks immediate second swing.
  const firstMelee = useWeapon(game, 0, game.player.x + 30, game.player.y);
  assert.equal(firstMelee.handled, true);
  assert.ok(game.attack);
  const blockedAngle = game.attack.angle;
  useWeapon(game, 0, game.player.x - 30, game.player.y);
  assert.equal(game.attack.angle, blockedAngle);

  // Activate auto reset cooldown: clears existing attack and allows instant consecutive attacks.
  assert.equal(toggleAutoResetWeaponCooldown(game, true), true);
  assert.equal(game.attack, null);

  useWeapon(game, 0, game.player.x + 30, game.player.y);
  assert.ok(game.attack);
  useWeapon(game, 0, game.player.x - 30, game.player.y);
  assert.notEqual(game.attack.facing, 1);

  // Morningstar cooldown resets immediately while active.
  assert.equal(beginMorningstarSwing(game, 1, game.player.x + 40, game.player.y), true);
  releaseMorningstar(game);
  assert.equal(game.morningstarCooldown, 0);
  assert.equal(beginMorningstarSwing(game, 1, game.player.x + 40, game.player.y), true);
  assert.ok(game.morningstarDraw);
  releaseMorningstar(game);

  // Bow fires with zero reload lock while active.
  assert.equal(beginBowDraw(game, 2, game.player.x + 50, game.player.y), true);
  releaseBowDraw(game);
  assert.equal(game.attack, null);
  assert.equal(game.projectiles.length, 1);

  // Deactivate: normal cooldowns apply again.
  assert.equal(toggleAutoResetWeaponCooldown(game, false), false);
  useWeapon(game, 1, game.player.x + 40, game.player.y);
  assert.ok(game.morningstarCooldown > 0);
  stepGame(game, { holdingInteract: () => false }, 0.05);
  assert.ok(game.morningstarCooldown > 0);
});

test('Spell tomes can be cast while in God Mode', () => {
  const game = createGame();
  game.inventory.hotbar[0] = { id: 'firebolt-tome', count: 1 };
  assert.equal(toggleGodMode(game.world, game.player), true);
  assert.ok(game.player.flightOrigin);

  const result = useSpell(game, 0, game.player.x + 60, game.player.y);
  assert.equal(result?.handled, true);
  assert.equal(game.projectiles.length, 1);
});
