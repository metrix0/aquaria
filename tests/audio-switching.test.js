import test from 'node:test';
import assert from 'node:assert/strict';
import { catalog } from '../src/audio/catalog.js';
import { createAudioDirector } from '../src/audio/director.js';
import { audio } from '../src/audio/engine.js';
import { createGame } from '../src/gameplay/simulation.js';
import { applyDamage, movePlayer, stepPoison, takeDamage } from '../src/gameplay/player.js';
import { TILE, WATER, WEST_EXTENSION } from '../src/world/generation.js';
import { ROOT_GROVE } from '../src/world/island-cave.js';

function scene() {
  const game = createGame(), p = game.player;
  game.world.mobs = [];
  const cues = [], changes = [];
  const director = createAudioDirector({
    setListener() {},
    play(id) { cues.push(id); },
    setLoop(name, id) {
      if (name === 'score' && changes.at(-1) !== id) changes.push(id);
    },
  });
  const tick = (now, options) => {
    director.update(game, { night: false, rain: 0 }, { now, ...options });
    return changes.at(-1);
  };
  const island = tick(0);
  return { p, game, tick, island, cues, changes };
}

test('a short hop from the water splashes once on takeoff and again on re-entry', t => {
  const { game, p, tick, cues } = scene();
  t.mock.method(audio, 'play', id => cues.push(id));
  Object.assign(p, { x: (WEST_EXTENSION + 150) * TILE, y: WATER - 8, grounded: false });
  tick(100);
  tick(800);
  cues.length = 0;
  for (let frame = 1; frame <= 60; frame++) {
    movePlayer(game.world, p, { up: frame <= 2, jump: frame === 1 }, 1 / 60);
    if (frame % 6 === 0) tick(800 + frame / 6 * 100);
  }
  assert.deepEqual(cues, ['sfx.movement.jump.water', 'sfx.movement.water-enter']);
  p.y = WATER - 60;
  tick(2600);
  assert.equal(cues.at(-1), 'sfx.movement.water-exit');
});

test('the lethal hit plays a single death cue and revival plays once', () => {
  const { p, tick, cues } = scene();
  p.health = 0; p.downed = {};
  tick(200); tick(400);
  p.health = 100; p.downed = null;
  tick(600); tick(800);
  assert.deepEqual(cues, ['sfx.player.death', 'sfx.player.respawn']);
});

test('damage over time and health corrections keep exploration, direct hits start combat', () => {
  const { p, tick, island, cues } = scene();
  p.poison = 3;
  p.poisonTick = .1;
  assert.ok(stepPoison(p, .25, []) > 0);
  assert.equal(tick(250), island);
  assert.ok(cues.includes('sfx.player.hurt'));
  applyDamage(p, 8);
  assert.equal(tick(500), island);
  takeDamage(p, 5);
  assert.equal(tick(800), 'music.action.default');
  stepPoison(p, 1, []);
  tick(1800);
  assert.equal(tick(8900), island);
});

test('a boss briefly losing engagement cannot restart its theme or replay its intro', () => {
  const { p, game, tick, island, changes, cues } = scene();
  const mob = { kind: 'kraken', x: p.x + 400, y: p.y, engaged: true, health: 80, maxHealth: 100 };
  game.world.mobs.push(mob);
  const theme = 'music.boss.kraken';
  assert.equal(tick(200), theme);
  mob.engaged = false;
  tick(400);
  mob.engaged = true;
  tick(900);
  assert.deepEqual(changes, [island, theme]);
  assert.equal(cues.filter(id => id === 'sfx.boss.kraken.intro').length, 1);
  mob.health = 40;
  assert.equal(tick(1200), theme + '.phase2');
  takeDamage(p, 5);
  tick(1400);
  mob.health = 0;
  p.audioCombatSerial++;
  assert.equal(tick(1600), island, 'last boss hit must not cue regular combat');
});

test('combat from a previous area or life does not follow the player', () => {
  const { p, tick, island } = scene();
  takeDamage(p, 3);
  assert.equal(tick(200), 'music.action.default');
  p.downed = {};
  assert.equal(tick(400), island);
  p.downed = null;
  assert.equal(tick(600), island);
  takeDamage(p, 3);
  tick(800);
  p.x = (WEST_EXTENSION + 150) * TILE;
  p.y = WATER + 10;
  tick(1000);
  assert.equal(tick(2400), 'music.area.ocean');
  takeDamage(p, 3);
  assert.equal(tick(2600), 'music.action.ocean');
});

test('rain follows the player across the surface and stops underwater or in shelter', () => {
  const game = createGame(), p = game.player;
  const layers = new Map();
  const director = createAudioDirector({
    setListener() {}, play() {},
    setLoop(name, id, options) { layers.set(name, { id, ...options }); },
  });
  const weather = (now, rain = 1) => {
    director.update(game, { night: false, rain }, { now, encounter: null });
    return layers.get('weather');
  };
  assert.equal(weather(0, 0).id, null);
  assert.equal(weather(200).id, 'ambience.rain');
  assert.equal(weather(400, .25).gain, .5);
  p.x = (WEST_EXTENSION + 150) * TILE;
  p.y = WATER - 8;
  weather(600);
  assert.equal(weather(2000).id, 'ambience.rain');
  p.y = WATER + 8;
  weather(2200);
  assert.equal(weather(2800).id, null);
  p.y = WATER - 8;
  weather(3000);
  assert.equal(weather(3600).id, 'ambience.rain');
  p.x = (WEST_EXTENSION + 55) * TILE;
  p.y = 31 * TILE;
  assert.equal(weather(3800).id, null);
});

test('the original tree recording hands off directly to the cave, even on a quick return', () => {
  const { p, tick, island, changes } = scene();
  assert.deepEqual(catalog['music.area.root-grove'].files, ['special/root-grove.ogg']);
  p.x = (WEST_EXTENSION + ROOT_GROVE.column) * TILE;
  p.y = (ROOT_GROVE.floor - 9) * TILE;
  tick(200);
  p.x = (WEST_EXTENSION + 55) * TILE;
  p.y = 31 * TILE;
  tick(800);
  tick(2100);
  assert.deepEqual(changes, [island, 'music.area.root-grove', 'music.area.cave']);
});
