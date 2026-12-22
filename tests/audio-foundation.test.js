import test from 'node:test';
import assert from 'node:assert/strict';
import { createAudioEngine } from '../src/audio/engine.js';
import { musicFor, bossFor } from '../src/audio/director.js';
test('priority: boss phase, boss, action, area; missing cues safely fall back', () => {
  const registry = Object.fromEntries(['music.area.island','music.area.ocean','music.action.default','music.boss.kraken','music.boss.kraken.phase2','music.death'].map(k=>[k,{}]));
  const state = {area:'ocean', combat:true, boss:{id:'kraken',phase:2}};
  assert.equal(musicFor(state, registry),'music.boss.kraken.phase2');
  assert.equal(musicFor({...state,downed:true}, registry),'music.death');
  assert.equal(musicFor({...state,boss:{id:'missing',phase:2}},registry),'music.action.default');
  assert.equal(musicFor({area:'missing'},registry),'music.area.island');
  assert.equal(musicFor(state,{}),null);
});
test('audio is safe without browser API; settings clamp and persist', async () => {
  const map = new Map(), storage = {getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v)};
  const engine = createAudioEngine({contextFactory:()=>null, storage});
  assert.equal(await engine.unlock(),false);
  assert.equal(await engine.play('unknown'),false);
  engine.setLoop('music','unknown'); engine.setListener({underwater:true}); engine.setHidden(true);
  assert.equal(engine.setSettings({music:2,master:-1,muted:true}).music,1);
  assert.equal(engine.getSettings().master,0);
  assert.equal(createAudioEngine({storage}).getSettings().muted,true);
  engine.dispose();
});
test('boss selection requires a living nearby engaged boss',()=>{
  const player={x:0,y:0,height:23}, mob={kind:'kraken',x:100,y:100,health:40,maxHealth:80,engaged:true};
  const game={player,world:{mobs:[mob]}};
  assert.deepEqual(bossFor(game),{id:'kraken',phase:2});
  mob.engaged=false; assert.equal(bossFor(game),null);
  mob.engaged=true; mob.health=0; assert.equal(bossFor(game),null);
});

test('all registered packs have unique cue IDs and real local files', async () => {
  const { packs } = await import('../src/audio/catalog.js');
  const { access } = await import('node:fs/promises');
  const ids = new Set();
  for (const pack of packs) for (const [id, cue] of Object.entries(pack)) {
    assert.ok(!ids.has(id), 'duplicate cue: ' + id); ids.add(id);
    assert.ok(['music','ambience','sfx','ui'].includes(cue.bus), id);
    assert.ok(Array.isArray(cue.files) && cue.files.length, id);
    for (const file of cue.files) {
      assert.match(file, /^[a-z0-9_-]+\/[a-z0-9_./-]+\.(ogg|mp3|wav)$/i);
      assert.ok(!file.includes('..'), file);
      await access(new URL('../assets/audio/' + file, import.meta.url));
    }
  }
});

test('distant effects do not shake the local player camera', async () => {
  const { nearbyShake } = await import('../src/gameplay/screen-shake.js');
  const player = { x: 16568, y: 169, height: 22 };
  const impulse = { intensity: 5.5, duration: .32, frequency: 32 };
  assert.equal(nearbyShake(impulse, 29193, 262, player), null);
  assert.deepEqual(nearbyShake(impulse, player.x, player.y, player), impulse);
  assert.ok(nearbyShake(impulse, player.x + 230, player.y, player).intensity < impulse.intensity);
});
test('full category defaults migrate without losing custom levels or mute', () => {
  let json = JSON.stringify({ master: .43, music: .65, ambience: .65, sfx: .85, ui: .75, muted: true });
  const storage = { getItem: () => json, setItem: (_, value) => { json = value; } };
  const settings = () => createAudioEngine({ storage }).getSettings();
  assert.deepEqual(settings(), { master: .43, music: 1, ambience: 1, sfx: 1, ui: 1, muted: true });
  json = JSON.stringify({ music: .4, ambience: 0 });
  assert.equal(settings().music, .4);
  assert.equal(settings().ambience, 0);
  createAudioEngine({ storage }).setSettings({ music: .65, ui: .75 });
  assert.equal(settings().music, .65);
  assert.equal(settings().ui, .75);
});
