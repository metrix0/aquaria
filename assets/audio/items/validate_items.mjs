import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import pack, { itemCue, itemFamilies, craftFamilies } from '../../../src/audio/packs/items.js';
import { ITEMS, EQUIPMENT_ITEMS } from '../../../src/inventory.js';
import { recipes } from '../../../src/crafting-recipes.js';

const files = [...new Set(Object.values(pack).flatMap(cue => cue.files))];
assert.equal(files.length, Object.values(pack).reduce((n, cue) => n + cue.files.length, 0));
for (const id of Object.keys({ ...ITEMS, ...EQUIPMENT_ITEMS })) {
  assert.ok(itemFamilies[id], 'missing item family: ' + id);
  for (const action of ['pickup', 'drop']) assert.ok(pack[itemCue(action, id)], action + ': ' + id);
}
for (const { recipe } of recipes) assert.ok(craftFamilies[recipe.id] && pack[itemCue('craft', recipe.id)], recipe.id);
let bytes = 0;
for (const file of files) {
  const data = await readFile('assets/audio/' + file);
  const pos = data.indexOf(Buffer.from([1, 118, 111, 114, 98, 105, 115]));
  assert.ok(pos >= 0, file + ': Vorbis');
  assert.equal(data[pos + 11], 1, file + ': mono');
  assert.equal(data.readUInt32LE(pos + 12), 48000, file + ': sample rate');
  bytes += data.length;
}
const disk = (await readdir('assets/audio/items', { recursive: true })).filter(x => x.endsWith('.ogg'));
assert.equal(disk.length, files.length, 'every Ogg is in the catalog');
console.log('PACK', Object.keys(pack).length, 'cues', files.length, 'files', bytes, 'bytes,', Object.keys(itemFamilies).length, 'item IDs');

const port = 6377, base = 'http://127.0.0.1:' + port;
const server = spawn(process.execPath, ['scripts/dev.js'], { env: { ...process.env, PORT: String(port) }, stdio: 'inherit' });
let browser;
try {
  for (let i = 0; i < 120; i++) {
    try { if ((await fetch(base)).ok) break; } catch {}
    await new Promise(resolve => setTimeout(resolve, 200));
  }
  browser = await chromium.launch({ headless: true, channel: 'chrome', args: ['--disable-gpu', '--renderer-process-limit=1'] });
  for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
    const page = await browser.newPage({ viewport });
    page.setDefaultTimeout(90000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(base);
    await page.waitForFunction(() => document.querySelector('#scene')?.width > 0);
    await page.locator('#scene').click({ position: { x: 100, y: 100 } });
    await page.waitForFunction(async () => (await import('/src/audio/engine.js')).audio.getState().unlocked);
    const result = await page.evaluate(async () => {
      const { audio } = await import('/src/audio/engine.js');
      const sim = await import('/src/gameplay/simulation.js');
      const { Inventory } = await import('/src/inventory.js');
      const { ARMOR, WORKBENCH, MATERIAL } = await import('/src/content.js');
      const { TILE } = await import('/src/world/generation.js');
      const { activeGemGrowth } = await import('/src/world.js');
      const { absorbSouls } = await import('/src/classes.js');
      const game = sim.createGame();
      game.inventory = new Inventory({ hotbar: [], backpack: [] });
      const calls = [], original = audio.play.bind(audio);
      audio.play = (id, options) => { if (id?.startsWith('sfx.items.')) calls.push(id); return original(id, options); };
      const require = (condition, label) => { if (!condition) throw Error(label); };
      const expected = (id, action) => {
        const before = calls.length;
        action();
        require(calls.length === before + 1 && calls.at(-1) === 'sfx.items.' + id, 'expected ' + id + ' got ' + calls.slice(before));
      };
      const quiet = (action, label) => { const before = calls.length; action(); require(before === calls.length, 'unexpected cue: ' + label); };
      const put = id => { game.inventory.hotbar[0] = { id, count: 1 }; };
      try {
        game.player.health = 20; put('cooked-crab');
        expected('use.cooked-crab', () => require(sim.useFood(game, 0).inventoryChanged, 'food consumption'));
        game.player.health = 100; put('cooked-crab'); quiet(() => sim.useFood(game, 0), 'food at full health');
        put('breath-flask'); game.player.oxygen = 1;
        expected('use.breath-flask', () => require(sim.useUtilityItem(game, 0).inventoryChanged, 'flask'));
        put('breath-flask'); quiet(() => sim.useUtilityItem(game, 0), 'flask cooldown');
        game.player.lives = 2; put('heart-gemstone');
        expected('use.heart-gemstone', () => require(sim.useUtilityItem(game, 0).inventoryChanged, 'heart restored'));
        put('heart-gemstone'); quiet(() => sim.useUtilityItem(game, 0), 'full heart limit');
        put('glowshroom-torch'); expected('use.glowshroom-torch', () => require(sim.useUtilityItem(game, 0).inventoryChanged, 'torch lit'));
        put('raft-log-recipe'); expected('learn.raft-log-recipe', () => require(sim.useUtilityItem(game, 0).inventoryChanged, 'recipe learned'));
        put('raft-log-recipe'); quiet(() => sim.useUtilityItem(game, 0), 'already learned');
        put('root-ring'); expected('equip.root-ring', () => require(sim.moveInventoryStack(game, '', { group: 'hotbar', index: 0 }, { group: 'ring', index: 0 }), 'equip'));
        require(!sim.moveInventoryStack(game, '', { group: 'hotbar', index: 0 }, { group: 'ring', index: 0 }), 'invalid equip rejected');
        game.inventory.add('wood', 6);
        expected('craft.joinery', () => require(sim.craftItem(game, WORKBENCH), 'craft'));
        quiet(() => sim.craftItem(game, WORKBENCH), 'insufficient materials');
        game.inventory.add('copper', 5); game.inventory.add('kelp', 2);
        expected('craft.forge', () => require(sim.craftItem(game, ARMOR['copper-breastplate'], 'workbench', () => 1), 'armor craft'));
        game.classes.active = 'warden'; game.inventory.add('lesser-soul', 1);
        expected('use.lesser-soul', () => require(absorbSouls(game, 'lesser') === null, 'soul absorbed'));
        game.chests.set('audio-test', [{ id: 'yellow-gem', count: 1 }, null]);
        expected('pickup.yellow-gem', () => require(sim.moveInventoryStack(game, 'audio-test', { group: 'chest', index: 0 }, { group: 'hotbar', index: 2 }), 'loot pickup'));
        expected('drop.yellow-gem', () => require(sim.moveInventoryStack(game, 'audio-test', { group: 'hotbar', index: 2 }, { group: 'chest', index: 0 }), 'item deposit'));
        expected('pickup.yellow-gem', () => require(sim.collectChest(game, 'audio-test'), 'collect chest item'));
        quiet(() => sim.collectChest(game, 'audio-test'), 'empty chest');
        game.world.items.push({ id: 'audio-test-batch', kind: 'chest', lootTable: 'first-cave' });
        game.chests.set('audio-test-batch', [{ id: 'iron', count: 1 }, { id: 'scrappers-gloves', count: 1 }]);
        expected('loot.rare', () => require(sim.collectChest(game, 'audio-test-batch'), 'rarity batch'));
        game.inventory.add('copper-pickaxe', 1);
        const gem = game.world.items.find(g => g.gem === 'yellow-gem' && activeGemGrowth(game.world, g));
        game.player.x = gem.x; game.player.y = gem.floor * TILE - game.player.height;
        const target = sim.targetTile(game, gem.x, gem.floor * TILE - 5);
        let attempt;
        expected('mine.yellow-gem', () => { attempt = sim.advanceMining(game, target, null, 10, 0); require(attempt.progress >= 1, 'mine progress'); });
        expected('break.yellow-gem', () => sim.commitTileAction(game, attempt.action));
        quiet(() => sim.advanceMining(game, target, null, 1, 0), 'removed gem');
        // Multiplayer accepted edits share this receipt/award function; the passive
        // terrain replication path must produce no item cue on other clients.
        const tx = Math.floor(game.player.x / TILE), ty = Math.floor(game.player.y / TILE);
        quiet(() => sim.applyTerrain(game, tx, ty, MATERIAL.air), 'replicated terrain edit');
        put('stone'); expected('place.stone', () => sim.awardTileAction(game, { tx, ty, item: 'stone', amount: -1, slot: 0, before: MATERIAL.air, after: MATERIAL.stone }));
      } finally { audio.play = original; }
      await new Promise(resolve => setTimeout(resolve, 250));
      const played = await audio.play('sfx.items.craft.refill');
      const repeated = await audio.play('sfx.items.craft.refill');
      audio.setSettings({ muted: true });
      const muted = await audio.play('sfx.items.pickup.bone');
      audio.setSettings({ muted: false });
      audio.setHidden(true);
      const hidden = await audio.play('sfx.items.pickup.bone');
      audio.setHidden(false);
      return { calls, played, repeated, muted, hidden };
    });
    assert.equal(result.played, true);
    assert.equal(result.repeated, false);
    assert.equal(result.muted, false);
    assert.equal(result.hidden, false);
    assert.deepEqual(errors, []);
    console.log('PASS', viewport, result.calls.length, 'confirmed item gameplay events, failures silent, mixer playback/cooldown/mute/hidden');
    await page.evaluate(() => document.querySelector('#pause-panel')?.showModal());
    const decodeSet = viewport.width > 1000 ? files : Object.values(pack).map(cue => cue.files[0]);
    const decoded = await page.evaluate(async fileNames => {
      // Oversampled browser decoder checks the encoded masters for intersample peaks.
      const decoder = new OfflineAudioContext(1, 1, 192000);
      let greatestPeak = 0, shortest = Infinity, longest = 0;
      for (let offset = 0; offset < fileNames.length; offset += 5) {
        await Promise.all(fileNames.slice(offset, offset + 5).map(async name => {
          const response = await fetch('/assets/audio/' + name);
          if (!response.ok) throw Error('missing: ' + name);
          const b = await decoder.decodeAudioData(await response.arrayBuffer());
          if (b.numberOfChannels !== 1) throw Error('stereo: ' + name);
          shortest = Math.min(shortest, b.duration); longest = Math.max(longest, b.duration);
          let p = 0;
          for (const v of b.getChannelData(0)) p = Math.max(p, Math.abs(v));
          if (p > 10 ** (-1 / 20) || p < .03) throw Error('peak level: ' + name + ' ' + p);
          greatestPeak = Math.max(greatestPeak, p);
        }));
      }
      return { count: fileNames.length, peakDB: 20 * Math.log10(greatestPeak), shortest, longest };
    }, decodeSet);
    assert.deepEqual(errors, []);
    console.log('PASS audio decode/4x peaks', viewport.width, decoded);
    await page.close();
  }
} finally { await browser?.close(); server.kill(); }
