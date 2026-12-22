import assert from 'node:assert/strict';
import { test } from 'node:test';
import { accessSync } from 'node:fs';
import pack from '../src/audio/packs/world-ui.js';
import { createWorldAudio } from '../src/gameplay/world-audio.js';

test('world audio pack has local files and variations', () => {
  for (const [id, cue] of Object.entries(pack)) {
    assert.ok(cue.files.length, id);
    for (const file of cue.files) accessSync(new URL('../assets/audio/' + file, import.meta.url));
  }
  for (const key of ['sfx.world.chest.open','sfx.ui.hotbar','sfx.raft.repair','sfx.world.pirate.cannon']) {
    assert.ok(pack[key].files.length >= 3);
  }
});

test('raft layers stop on pause, stepping ashore, death and switching worlds', () => {
  const layers = new Map();
  const update = createWorldAudio({ setLoop: (name, cue) => layers.set(name, cue) }, () => {});
  const raft = { id: 'r', x: 0, y: 0, vx: 15, leaks: [0] };
  const game = { world: { rafts: [raft] }, player: { onRaft: true, raftId: 'r' } };
  const assertLoops = active => {
    assert.equal(layers.get('world-ui.raft.creaks'), active ? 'sfx.raft.creaks' : null);
    assert.equal(layers.get('world-ui.raft.leaks'), active ? 'sfx.raft.leak.loop' : null);
  };
  update(game, true); assertLoops(true);
  update(game, false); assertLoops(false);
  update(game, true); assertLoops(true);
  game.player.onRaft = false; update(game, true); assertLoops(false);
  game.player.onRaft = true; update(game, true); assertLoops(true);
  game.player.downed = {}; update(game, true); assertLoops(false);
  game.player.downed = null; game.world = { rafts: [] }; update(game, true); assertLoops(false);
});

test('repeated host or replicated ship snapshots only emit newly observed events', () => {
  const events = [];
  const update = createWorldAudio({ setLoop() {} }, (id, options) => events.push([id, options]));
  const game = { world: {}, player: {} };
  update(game, true);
  game.world.pirates = { ship: { id:'ship', x: 120, y: 50, fuse: 0, recoil: 0 }, blasts: [] };
  update(game, true); update(game, true);
  const ship = game.world.pirates.ship;
  ship.fuse = 1; update(game, true); update(game, true);
  ship.fuse = 0; ship.recoil = .35; update(game, true); update(game, true);
  const blast = { kind:'fire', x:141, y:45, age:0 };
  game.world.pirates.blasts.push(blast); update(game, true); update(game, true);
  blast.age = .2; update(game, true);
  assert.deepEqual(events.map(([id]) => id), [
    'sfx.world.pirate.approach','sfx.world.pirate.fuse','sfx.world.pirate.cannon','sfx.world.pirate.impact'
  ]);
  assert.equal(events[3][1].position.x, 141);
});
