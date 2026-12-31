import test from 'node:test';
import assert from 'node:assert/strict';
import { bossIds, createAudioDirector } from '../src/audio/director.js';
import { catalog } from '../src/audio/catalog.js';
import { stepCreatureAudio } from '../src/gameplay/enemies/creature-audio.js';

function scene(...mobs) {
  const game = { player: { x: 100, y: 40, height: 20, health: 100 }, world: { mobs } };
  const cues = [], layers = {};
  const director = createAudioDirector({
    play(id) { cues.push(id); },
    setListener() {},
    setLoop(name, id, options) { layers[name] = { id, ...options }; },
  });
  function tick(now, encounter) {
    director.update(game, { rain: 0 }, { now, encounter });
    return layers.score;
  }
  return { game, cues, tick };
}

const preview = kind => ({
  kind: kind === 'captain-ghost' ? 'ghost' : kind, resident: kind === 'captain-ghost',
  testSpawn: true, x: 160, y: 50, health: 100, maxHealth: 100,
});

test('each boss reaches full score during the opening and phase break, with one intro', () => {
  for (const id of bossIds) {
    const mob = preview(id);
    const { tick, cues } = scene(mob);
    const theme = 'music.boss.' + id;
    const opening = tick(0);
    assert.equal(opening.id, theme);
    // The mixer finishes the old score's fade before fading the new one in.
    assert.ok(opening.fade * 2 <= 1.2, id);
    mob.health = 48;
    const phase = tick(1400);
    assert.equal(phase.id, theme + '.phase2');
    assert.ok(phase.fade * 2 <= .75, id);
    assert.deepEqual(cues, ['sfx.boss.' + id + '.intro']);
    mob.health = 0;
    assert.ok(!tick(2400).id.startsWith('music.boss.'));
  }
});

test('Warden lifesteal cannot restart either theme, and a new fight starts fresh', () => {
  const warden = preview('false-warden');
  const { tick, game } = scene(warden);
  for (const [now, health] of [[0, 49], [200, 52], [400, 48]]) {
    warden.health = health;
    assert.equal(tick(now).id, 'music.boss.false-warden.phase2');
  }
  game.world.mobs = [preview('false-warden')];
  assert.equal(tick(600).id, 'music.boss.false-warden');
});

test('crossing previews in flight hold one score until the first boss dies or stays away', () => {
  const guardian = preview('temple-guardian'), serpent = preview('jade-serpent');
  const { tick, game, cues } = scene(guardian, serpent);
  game.player.flightOrigin = { x: 100, y: 40 };
  for (let i = 0; i < 8; i++) {
    serpent.x = i % 2 ? 140 : 180;
    assert.equal(tick(i * 200, null).id, 'music.boss.temple-guardian');
  }
  assert.deepEqual(cues, ['sfx.boss.temple-guardian.intro']);
  guardian.health = 0;
  assert.equal(tick(1600, null).id, 'music.boss.jade-serpent');
  guardian.health = 100;
  serpent.x = 180;
  assert.equal(tick(3000, null).id, 'music.boss.temple-guardian');
});

test('targeted warnings sound at the nearest rupture or the locked tentacle aim', () => {
  const gate = { ...preview('gatekeeper'), x: 525, gatePhase: 'idle' };
  const kraken = { ...preview('kraken'), x: 610, attackMode: 'grab' };
  const { game } = scene(gate, kraken);
  const sounds = [];
  const tick = () => stepCreatureAudio(game, 1 / 60, true, (id, { position }) => sounds.push([id, position.x]));
  tick();
  Object.assign(gate, { gatePhase: 'windup', gateKind: 'eruption', gateMarks: [155, 247, 339] });
  Object.assign(kraken, { windup: .5, aim: { x: 90, y: 50 } });
  tick();
  gate.gatePhase = 'impact';
  tick();
  assert.deepEqual(sounds, [
    ['sfx.creature.gatekeeper.telegraph', 155],
    ['sfx.creature.kraken.telegraph', 90],
    ['sfx.boss.gatekeeper.eruption', 155],
  ]);
});

test('boss warnings carry as far as their attacks and have priority over ordinary impacts', () => {
  for (const id of bossIds) {
    const warning = catalog['sfx.creature.' + id + '.telegraph'];
    for (const [name, cue] of Object.entries(catalog)) {
      if (name.startsWith('sfx.boss.' + id + '.')) assert.ok(warning.radius >= cue.radius, id);
    }
    assert.ok(warning.priority > catalog['sfx.creature.' + id + '.hit'].priority, id);
  }
});

test('the Warden warns on takeoff and slams once on landing', () => {
  const warden = preview('false-warden');
  const { game } = scene(warden);
  const cues = [];
  const tick = () => stepCreatureAudio(game, 1 / 60, true, id => cues.push(id));
  tick();
  warden.leaping = true;
  tick(); tick();
  warden.leaping = false;
  warden.wardenAttack = { kind: 'slam' };
  tick(); tick();
  assert.deepEqual(cues, ['sfx.creature.false-warden.telegraph', 'sfx.boss.false-warden.slam']);
});
