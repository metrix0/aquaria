import assert from 'node:assert/strict';
import test from 'node:test';
import { drawCaveStructure } from '../src/cave-structure-art.js';
import { drawCaveEnemy } from '../src/cave-enemy-art.js';
import { createCharacterRenderer } from '../src/character.js';
import { createGame } from '../src/gameplay/simulation.js';
import { CRAWL_HEIGHT } from '../src/gameplay/player.js';

function capture(paint) {
  const marks = [];
  const rect = (x, y, w, h, color) => {
    assert.ok([x, y, w, h].every(Number.isFinite) && w > 0 && h > 0);
    marks.push({x, y, w, h, color});
  };
  const polygon = (points, color) => {
    assert.ok(points.flat().every(Number.isFinite));
    marks.push({points, color});
  };
  paint({save(){}, restore(){}, scale(){}, rotate(){}, translate(){},
    fillRect(x, y, w, h) { rect(x, y, w, h, this.fillStyle); }
  }, rect, polygon);
  return marks;
}

test('mine and ruin animation moves props while preserving ladder, platform and gate positions', () => {
  for (const [kind, fixed, moving] of [
    ['headframe', '#a37956', '#aa9476'], ['gate', '#423a56', '#8b3d50'],
    ['arch', '#504660', '#592e49'],
  ]) {
    const structure = Object.freeze({kind});
    const draw = time => capture((_, rect, polygon) => drawCaveStructure(rect, polygon, structure, 200, 200, time));
    const start = draw(0);
    const later = draw(1);
    assert.deepEqual(start, draw(0));
    const layers = (marks, color) => marks.filter(m => m.color === color);
    assert.ok(layers(start, fixed).length);
    assert.deepEqual(layers(start, fixed), layers(later, fixed));
    assert.notDeepEqual(layers(start, moving), layers(later, moving));
  }
});

test('cave enemy markings preserve the attack cues on both facings', () => {
  for (const [kind, cue] of [['archer', '#e6ceaa'], ['scorpion', '#dcf297'], ['spider', '#ffdcad']]) {
    for (const facing of [-1, 1]) {
      const draw = windup => capture((ctx, rect, polygon) => {
        const mob = Object.freeze({kind, facing, dx:0, phase:0, windup});
        drawCaveEnemy(ctx, rect, polygon, mob, 0);
      });
      assert.ok(!draw(0).some(m => m.color === cue));
      assert.ok(draw(.2).some(m => m.color === cue));
    }
  }
});

test('chest accessories and weapon inlays follow the equipped item and respect reduced motion', () => {
  const {player} = createGame();
  player.armor = 'cobalt-breastplate';
  const draw = (held, time, reducedMotion = false) => capture(ctx => {
    createCharacterRenderer(ctx)(player, player.appearance, {held, time, reducedMotion});
  });
  for (const height of [player.height, CRAWL_HEIGHT]) {
    player.height = height;
    player.addons = {chest:'kraken-heart'};
    const pose = draw('captains-cutlass', .3);
    assert.ok(pose.some(m => m.color === '#ef78f8'));
    assert.ok(pose.some(m => m.color === '#38cabf'));
    assert.deepEqual(draw('captains-cutlass', .3, true), draw('captains-cutlass', 2, true));
    player.addons = {chest:'prospectors-brooch'};
    const spear = draw('cobalt-spear', .3);
    assert.ok(spear.some(m => m.color === '#bdfff6'));
    assert.ok(spear.some(m => m.color === '#86faff'));
    assert.ok(!spear.some(m => m.color === '#ef78f8' || m.color === '#38cabf'));
    assert.ok(draw('morningstar', .3).some(m => m.color === '#bf4844'));
  }
});
