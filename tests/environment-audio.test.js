import test from 'node:test';
import assert from 'node:assert/strict';
import { createEnvironmentAudio } from '../src/world/environment-audio.js';
import { takeDamage } from '../src/gameplay/player.js';
import { createGame } from '../src/gameplay/simulation.js';
import { birdFlightsAt } from '../src/world/birds.js';
import { stormBurstAt } from '../src/lightning.js';
import { createAudioDirector } from '../src/audio/director.js';
import { catalog } from '../src/audio/catalog.js';
import { ROOT_GROVE } from '../src/world/island-cave.js';
import { shipwreckOrigin } from '../src/world/shipwreck.js';
import { TILE, WEST_EXTENSION, WATER, groundAt } from '../src/world/generation.js';

const storm = { night: true, rain: 1, darkness: 1 };
const day = { night: false, rain: 0, darkness: 0 };

function fixture() {
  const game = createGame();
  game.weatherSeed = 123;
  const calls = [];
  const listener = createEnvironmentAudio({ play: (id, options) => calls.push({ id, ...options }) });
  return { game, calls, update: (worldTime, conditions, playing = true) =>
    listener.update(game, conditions, { worldTime, playing }) };
}

test('surface lightning is local, positional and plays once per seeded strike', () => {
  const { game, calls, update } = fixture();
  let window = 0;
  while (!stormBurstAt(window, game.weatherSeed).length) window++;
  const strike = stormBurstAt(window, game.weatherSeed)[0];
  update(strike - .2, storm);
  game.stormStrike = { event: window * 4, surfaceStrike: true, targetX: game.player.x, surfaceY: game.player.y + 23 };
  update(strike + .02, storm);
  update(strike + .15, storm);
  const near = calls.filter(call => call.id === 'sfx.environment.thunder.near');
  assert.equal(near.length, 1);
  assert.deepEqual(near[0].position, { x: game.stormStrike.targetX, y: game.stormStrike.surfaceY });

  // While a client is paused, a server-clock flash may elapse. Resuming
  // within that same flash must not replay its sound.
  const future = window + 1;
  let nextWindow = future;
  while (!stormBurstAt(nextWindow, game.weatherSeed).length) nextWindow++;
  const nextStrike = stormBurstAt(nextWindow, game.weatherSeed)[0];
  const beforePause = calls.length;
  update(nextStrike + .02, storm, false);
  update(nextStrike + .12, storm);
  assert.equal(calls.length, beforePause);
});

test('a nearby daylight bird pass calls once and is silent at night', () => {
  const { game, calls, update } = fixture();
  update(0, day);
  const islandBirdAt = time => birdFlightsAt(time, game.weatherSeed).find(bird => !bird.seagull);
  let time = 0;
  while (!islandBirdAt(time)) time += .1;
  time += 2;
  const bird = islandBirdAt(time);
  game.player.x = bird.x;
  update(time, day);
  update(time + .1, day);
  assert.equal(calls.filter(call => call.id === 'sfx.environment.bird.land').length, 1);

  let next = 90;
  while (!islandBirdAt(next)) next += .1;
  game.player.x = islandBirdAt(next).x;
  update(next, { ...day, night: true });
  update(next + .1, day);
  assert.equal(calls.filter(call => call.id === 'sfx.environment.bird.land').length, 1);
});

test('seagulls fly continuously between both coasts and stay opaque throughout', () => {
  for (const seed of [0, 123, 456]) {
    let previous;
    let left = Infinity, right = -Infinity;
    for (let time = 0; time <= 360; time += .1) {
      const gulls = birdFlightsAt(time, seed).filter(bird => bird.seagull);
      assert.equal(gulls.length, 1);
      const gull = gulls[0];
      assert.equal(gull.opacity, 1);
      assert.ok(gull.y + 6 < groundAt(Math.floor(gull.x / TILE)) * TILE);
      if (previous) assert.ok(Math.hypot(gull.x - previous.x, gull.y - previous.y) < 4);
      left = Math.min(left, gull.x);
      right = Math.max(right, gull.x);
      previous = gull;
    }
    assert.ok(right - left > 100 * TILE);
  }
});

test('a continuous gull calls once per crossing and respects night', () => {
  const { game, calls, update } = fixture();
  const gullAt = time => birdFlightsAt(time, game.weatherSeed).find(bird => bird.seagull);
  update(0, day);
  const nextCrossing = start => {
    const pass = gullAt(start).pass;
    let time = start;
    while (gullAt(time).pass === pass) time++;
    while (Math.abs(gullAt(time).x - game.player.x) > 200) time++;
    return time;
  };
  const time = nextCrossing(0);
  update(time, day);
  update(time + .1, day);
  assert.equal(calls.filter(call => call.id === 'sfx.environment.bird.gull').length, 1);
  const next = nextCrossing(time);
  update(next, { ...day, night: true });
  update(next + .1, day);
  assert.equal(calls.filter(call => call.id === 'sfx.environment.bird.gull').length, 1);
});

test('the full ambience catalog is available and special landmark beds use the director', () => {
  for (const area of ['island', 'ocean', 'sailing', 'cave', 'underground', 'jungle',
    'jungle-temple', 'mermaid', 'water-temple', 'shipwreck', 'root-grove']) {
    assert.equal(catalog['ambience.area.' + area].bus, 'ambience');
  }
  assert.equal(catalog['ambience.underwater'].bus, 'ambience');
  assert.equal(catalog['ambience.rain'].bus, 'ambience');

  const game = createGame();
  const layers = new Map();
  const engine = { setListener() {}, play() {}, setLoop: (name, id) => layers.set(name, id) };
  const checkArea = area => {
    createAudioDirector(engine).update(game, day, { now: 1000 });
    assert.equal(layers.get('environment'), 'ambience.area.' + area);
  };
  checkArea('island');
  game.player.raftId = 'test-raft';
  checkArea('sailing');
  delete game.player.raftId;

  game.player.x = (WEST_EXTENSION + 150) * TILE;
  game.player.y = WATER + 8;
  checkArea('ocean');
  assert.equal(layers.get('underwater'), null, 'the ocean bed already supplies underwater ambience');

  game.player.x = (WEST_EXTENSION + shipwreckOrigin.column + 2) * TILE;
  game.player.y = (shipwreckOrigin.row + 2) * TILE;
  checkArea('shipwreck');

  game.player.x = (WEST_EXTENSION + ROOT_GROVE.column) * TILE;
  game.player.y = (ROOT_GROVE.floor - 9) * TILE;
  checkArea('root-grove');
});

test('the root grove music grows louder along the cave approach', () => {
  const game = createGame();
  const layers = new Map();
  const engine = { setListener() {}, play() {}, setLoop: (name, id, options) => layers.set(name, { id, ...options }) };
  const director = createAudioDirector(engine);
  let now = 0;
  const move = (column, row, playing = true) => {
    game.player.x = (WEST_EXTENSION + column) * TILE;
    game.player.y = row * TILE - game.player.height / 2;
    now += 1500;
    director.update(game, day, { now, playing });
    now += 1500;
    director.update(game, day, { now, playing });
    return layers.get('score');
  };

  assert.equal(move(-7, 80).id, 'music.area.cave', 'vertical reach remains unchanged');
  assert.equal(move(106, 178).id, 'music.area.cave');
  const distant = move(105, 178);
  assert.equal(distant.id, 'music.area.root-grove');
  assert.ok(distant.gain > 0 && distant.gain < .1);
  assert.equal(layers.get('environment').id, 'ambience.area.cave');
  const approach = move(48, 178);
  const closer = move(13, 180);
  const near = move(ROOT_GROVE.column, ROOT_GROVE.floor - 9);
  assert.ok(approach.gain > distant.gain && closer.gain > approach.gain && near.gain > closer.gain);
  assert.ok([approach, closer, near].every(score => score.id === distant.id));
  assert.equal(near.gain, 1);
  assert.equal(layers.get('environment').id, 'ambience.area.root-grove');
  assert.equal(move(ROOT_GROVE.column, ROOT_GROVE.floor - 9, false).gain, .65);
  takeDamage(game.player, 1);
  assert.equal(move(ROOT_GROVE.column, ROOT_GROVE.floor - 9).id, 'music.action.default');
  assert.equal(layers.get('score').gain, 1);
  now += 9000;
  assert.equal(move(106, 178).id, 'music.area.cave');
});
test('breathing at the surface keeps ocean music and never retriggers shore splashes', () => {
  const game = createGame(), cues = [], layers = new Map();
  const director = createAudioDirector({
    play: id => cues.push(id), setListener() {},
    setLoop: (name, id) => layers.set(name, id),
  });
  game.player.x = (WEST_EXTENSION + 150) * TILE;
  const move = (now, y) => {
    game.player.y = WATER + y;
    director.update(game, day, { now, encounter: null });
  };
  move(0, -50);
  move(200, 8);
  move(1600, 8);
  for (let i = 0; i < 12; i++) {
    move(3200 + 3200*i, -8);
    move(4700 + 3200*i, -8);
    assert.equal(layers.get('score'), 'music.area.ocean');
    move(4800 + 3200*i, 8);
  }
  move(43000, -50);
  assert.deepEqual(cues, ['sfx.movement.water-enter', 'sfx.movement.water-exit']);
});
