import test from 'node:test';
import assert from 'node:assert/strict';

import {
  MONOLITH_SLOW_DURATION,
  MONOLITH_SLOW_RANGE,
  isMonolithIntact,
  jungleMonoliths,
  monolithAt,
} from '../src/gameplay/jungle-monolith.js';
import { playerStatusEffects } from '../src/gameplay/player.js';
import { commitTileAction, createGame, planTileAction, stepGame } from '../src/gameplay/simulation.js';
import { decodeSave, encodeSave } from '../src/save.js';
import { drawMonolithSlowEffect } from '../src/jungle-village-art.js';
import { TILE } from '../src/world/generation.js';

const NO_INPUT = { left: false, right: false, up: false, down: false, jump: false };

test('jungle monolith slows nearby players, keeps 10s countdown pinned while close, and counts down when leaving range', () => {
  const baselineGame = createGame();
  const monolith = jungleMonoliths(baselineGame.world)[0];
  assert.ok(monolith, 'expected at least one intact jungle monolith');

  // Measure unaffected movement speed away from the monolith
  baselineGame.player.x = monolith.x + MONOLITH_SLOW_RANGE + 5 * TILE;
  baselineGame.player.y = monolith.y - baselineGame.player.height;
  const startFreeX = baselineGame.player.x;
  for (let i = 0; i < 20; i++) stepGame(baselineGame, { ...NO_INPUT, right: true }, 1 / 60);
  const freeDist = baselineGame.player.x - startFreeX;

  // Step inside monolith range -> slow activates at 10s with active tether and reduced movement speed
  const game = createGame();
  game.player.x = monolith.x - 2 * TILE;
  game.player.y = monolith.y - game.player.height;
  stepGame(game, NO_INPUT, 1 / 60);
  assert.equal(game.player.monolithSlow, MONOLITH_SLOW_DURATION);
  assert.equal(game.player.monolithTether?.id, monolith.id);
  assert.equal(playerStatusEffects(game.player).find((e) => e.id === 'monolith-slow')?.seconds, 10);

  const slowedStartX = game.player.x;
  for (let i = 0; i < 20; i++) stepGame(game, { ...NO_INPUT, right: true }, 1 / 60);
  const slowedDist = game.player.x - slowedStartX;
  assert.ok(slowedDist < freeDist * 0.7, `expected slowed movement (${slowedDist}) < free (${freeDist})`);
  assert.equal(game.player.monolithSlow, MONOLITH_SLOW_DURATION, 'stays pinned at 10s while within range');

  // Move outside range -> tether disappears and 10s countdown ticks down
  game.player.x = monolith.x + MONOLITH_SLOW_RANGE + 4 * TILE;
  stepGame(game, NO_INPUT, 1.5);
  assert.equal(game.player.monolithTether, null);
  assert.ok(Math.abs(game.player.monolithSlow - (MONOLITH_SLOW_DURATION - 1.5)) < 1e-6);

  stepGame(game, NO_INPUT, MONOLITH_SLOW_DURATION);
  assert.equal(game.player.monolithSlow, 0);
  assert.equal(playerStatusEffects(game.player).some((e) => e.id === 'monolith-slow'), false);
});

test('destroying a jungle monolith removes the lightning tether, persists on reload, and keeps the bubble for 10s', () => {
  const game = createGame();
  const monolith = jungleMonoliths(game.world)[0];
  game.player.x = monolith.x - TILE;
  game.player.y = monolith.y - game.player.height;

  stepGame(game, NO_INPUT, 1 / 60);
  assert.equal(game.player.monolithSlow, MONOLITH_SLOW_DURATION);
  assert.equal(game.player.monolithTether?.id, monolith.id);

  // Mine the monolith fixture itself
  const found = monolithAt(game.world, monolith.tx, monolith.floor - 1);
  assert.equal(found?.id, monolith.id);
  const action = planTileAction(game, { tx: monolith.tx, ty: monolith.floor - 1, reachable: true }, false, 0);
  assert.equal(action?.fixtureId, monolith.id);
  commitTileAction(game, action);

  assert.equal(isMonolithIntact(game.world, monolith.id, monolith.column, monolith.floor), false);
  assert.equal(game.player.monolithTether, null, 'lightning tether stops as soon as monolith is destroyed');
  assert.equal(game.player.monolithSlow, MONOLITH_SLOW_DURATION, '10s bubble timer remains');

  // Advancing time while still standing where the monolith was keeps tether off and counts down 10s
  stepGame(game, NO_INPUT, 2.0);
  assert.equal(game.player.monolithTether, null);
  assert.ok(Math.abs(game.player.monolithSlow - 8.0) < 1e-6);

  // Destroyed monolith stays gone after save/reload
  const reloaded = createGame(decodeSave(encodeSave(game)));
  assert.equal(isMonolithIntact(reloaded.world, monolith.id, monolith.column, monolith.floor), false);
});

test('drawMonolithSlowEffect renders green bubble + twitching lightning when tethered and only bubble after destruction', () => {
  const makeSpyCtx = () => {
    const ops = [];
    return {
      ops,
      fillStyle: '',
      strokeStyle: '',
      lineWidth: 1,
      save() { ops.push('save'); },
      restore() { ops.push('restore'); },
      beginPath() { ops.push('beginPath'); },
      arc(x, y, r, s, e) { ops.push(['arc', x, y, r, s, e]); },
      moveTo(x, y) { ops.push(['moveTo', x, y]); },
      lineTo(x, y) { ops.push(['lineTo', x, y]); },
      fill() { ops.push(['fill', this.fillStyle]); },
      stroke() { ops.push(['stroke', this.strokeStyle, this.lineWidth]); },
    };
  };

  const player = { x: 100, y: 200, height: 22, monolithSlow: 10, monolithTether: { id: 'west-ridge-monolith', x: 180, y: 190 } };
  const tetheredCtx = makeSpyCtx();
  drawMonolithSlowEffect(tetheredCtx, player, 1.25, false);
  const tetheredLines = tetheredCtx.ops.filter((op) => Array.isArray(op) && op[0] === 'lineTo');
  const tetheredFills = tetheredCtx.ops.filter((op) => Array.isArray(op) && op[0] === 'fill');
  assert.ok(tetheredLines.length >= 10, 'draws multi-segment twitching lightning tether');
  assert.ok(tetheredFills.some(([, style]) => style.startsWith('rgba(72, 224, 132')), 'draws translucent green bubble');

  // After monolith destruction (tether cleared, slow timer still > 0): only green bubble remains
  player.monolithTether = null;
  player.monolithSlow = 7.5;
  const bubbleOnlyCtx = makeSpyCtx();
  drawMonolithSlowEffect(bubbleOnlyCtx, player, 1.25, false);
  const bubbleOnlyLines = bubbleOnlyCtx.ops.filter((op) => Array.isArray(op) && op[0] === 'lineTo');
  const bubbleOnlyFills = bubbleOnlyCtx.ops.filter((op) => Array.isArray(op) && op[0] === 'fill');
  assert.equal(bubbleOnlyLines.length, 0, 'no lightning tether once monolith is destroyed');
  assert.ok(bubbleOnlyFills.some(([, style]) => style.startsWith('rgba(72, 224, 132')), 'green translucent bubble remains');
});
