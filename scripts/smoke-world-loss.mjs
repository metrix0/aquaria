import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const base = process.env.AQUARIA_TEST_URL ?? 'http://localhost:6002';
const id = '11111111-1111-4111-8111-111111111111';
const browser = await chromium.launch({
  headless: true,
  ...(process.env.AQUARIA_CHROMIUM ? { executablePath: process.env.AQUARIA_CHROMIUM } : { channel: 'chrome' }),
});
const errors = [];
const cloud = new Map();
let opening, pendingOpening, closed = false, closes = 0, offline = false;
const session = { user: { id: 'owner', email: 'test@example.test' } };

// Use independent browser stores for host and guests. No network or real saves.
async function player(mobile = false) {
  const page = await browser.newPage({
    viewport: mobile ? { width: 390, height: 844 } : { width: 1280, height: 720 },
    hasTouch: mobile, reducedMotion: 'reduce',
  });
  page.on('pageerror', error => { errors.push(error.message); console.error(error); });
  await page.exposeFunction('roomRpc', async (name, args) => {
    if (name === 'aquaria_host_world') opening = args.initial_world;
    if (name === 'aquaria_opening_world') {
      await pendingOpening;
      return opening;
    }
    if (name === 'aquaria_close_world') { closed = true; closes++; }
    const age = name === 'aquaria_room_snapshot' ? 12 : 0;
    return closed ? null : { id, topic: 'test', worldVersion: 2, age, revision: 0, tiles: [] };
  });
  await page.exposeFunction('readCloud', () => [...cloud.values()]);
  await page.exposeFunction('writeCloud', (row, options) => {
    if (offline) return { error: 'offline' };
    if (options?.ignoreDuplicates && cloud.has(row.id)) return { count: 0 };
    cloud.set(row.id, row);
    return { count: 1 };
  });
  await page.exposeFunction('updateCloud', (fields, filter) => {
    const row = cloud.get(filter.id);
    if (row && row.owner === filter.owner && row.modified === filter.modified && !row.snapshot.deleted) {
      Object.assign(row, fields);
      return { count: 1 };
    }
    return { count: 0 };
  });
  await page.route('**/src/config.js', r => r.fulfill({
    contentType: 'text/javascript', body: 'export const config = {url:"https://mock.invalid",publishableKey:"sb_publishable_test"};',
  }));
  await page.route('**/vendor/supabase.js', r => r.fulfill({
    contentType: 'text/javascript', body: `
      const session = ${JSON.stringify(mobile ? null : session)};
      globalThis.supabase = { createClient: () => ({
        auth: { getSession: async () => ({data:{session}}), onAuthStateChange: fn => fn('INITIAL_SESSION',session) },
        from: () => ({
          select: () => ({eq: async () => ({ data: await readCloud() })}),
          upsert: writeCloud,
          update: fields => ({
            filters: {}, eq(key, value) { this.filters[key] = value; return this; },
            is() { return updateCloud(fields, this.filters); }
          })
        }),
        rpc: (name, args) => ({ abortSignal: async () => ({data: await roomRpc(name, args)}) }),
        channel: () => ({on(){return this}, subscribe(fn){queueMicrotask(() => fn('SUBSCRIBED'))}, async send(){} }),
        async removeChannel() {}
      }) };
    `,
  }));
  await page.route('**/src/game.js', async route => {
    const response = await route.fetch();
    await route.fulfill({ response, body: await response.text() + `
      window.testRun = { get game(){return game}, get room(){return room}, enterRoom, leaveRoom, ui, storeProgress, syncWorlds };
      const drawFrame = renderer.draw;
      renderer.draw = args => {
        drawFrame(args);
        testRun.firstFrame ??= { night: args.conditions.night, time: args.worldTime, seed: args.weatherSeed };
        if (room) testRun.roomNight = args.conditions.night;
      };
    ` });
  });
  return page;
}

async function begin(page, key) {
  await page.goto(base + '/');
  await page.locator('#start-game').waitFor();
  await page.evaluate(async key => {
    const { record, selectWorld } = await import('/src/world-library.js');
    const { queueNewGame } = await import('/src/start-flow.js');
    record(key, { name: key });
    selectWorld(key);
    queueNewGame({});
  }, key);
  await page.goto(base + '/play');
  await page.waitForFunction(() => window.testRun && !document.querySelector('#island-arrival-veil'));
}

async function down(page) {
  await page.evaluate(() => {
    const g = testRun.game;
    g.world.mobs = [];
    Object.assign(g.player, { lives: 1, health: 0 });
  });
  await page.waitForFunction(() => testRun.game.player.downed?.remaining > 0);
}

async function expire(page) {
  await page.evaluate(() => { testRun.game.player.downed.remaining = .001; });
  await page.locator('#life-game-over').waitFor();
  await page.evaluate(() => testRun.storeProgress());
}

try {
  const host = await player(), guest = await player(true);
  await begin(host, 'reef');
  await host.evaluate(async () => {
    testRun.game.worldTime = 900;
    testRun.game.dirty = true;
    testRun.storeProgress();
    await testRun.syncWorlds();
    await testRun.enterRoom();
    testRun.ui.close('room-panel');
  });
  await host.waitForFunction(() => testRun.roomNight !== undefined && testRun.game.worldTime > 900);
  assert.equal(await host.evaluate(() => testRun.roomNight), true);
  assert.ok(await host.evaluate(() => {
    testRun.storeProgress();
    return JSON.parse(localStorage['aquaria.slot.reef']).worldTime > 900;
  }));
  assert.equal(await host.locator('#room-invitation').inputValue(), base + '/play#room=' + id);
  await host.keyboard.press('Escape');
  await host.locator('#pause-save').click();
  await host.locator('#pause-save-status').filter({ hasText: 'Saved to your account' }).waitFor();
  await host.locator('#resume').click();
  const before = structuredClone(cloud.get('reef'));
  assert.equal(before.snapshot.player.lives, 3);
  await begin(guest, 'safe');
  let releaseOpening;
  pendingOpening = new Promise(resolve => { releaseOpening = resolve; });
  await guest.goto(base + '/#room=' + id);
  await guest.waitForFunction(() => !!window.testRun);
  await guest.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  assert.equal(await guest.locator('#game').isVisible(), false);
  assert.equal(await guest.evaluate(() => !!testRun.firstFrame), false);
  releaseOpening();
  await guest.locator('#game').waitFor();
  const first = await guest.evaluate(() => testRun.firstFrame);
  assert.equal(first.night, true);
  assert.equal(first.seed, opening.weatherSeed);
  assert.ok(first.time >= opening.worldTime + 12);
  await guest.evaluate(() => testRun.leaveRoom());
  assert.ok(await guest.evaluate(() => testRun.game.worldTime < 900));
  await guest.evaluate(id => testRun.enterRoom(id), id);
  await guest.waitForFunction(start => testRun.game.worldTime >= start + 12, opening.worldTime);
  assert.ok(await guest.evaluate(start => testRun.game.worldTime <= start + testRun.room.worldAge(performance.now()),
    opening.worldTime), 'Room age added twice on rejoin');
  console.log('Hosted clock saved, delayed invite painted night first and solo save stayed independent');
  assert.equal(await guest.locator('footer:has(#performance-stats)').isVisible(), false);
  const personal = await guest.evaluate(() => localStorage['aquaria.slot.safe']);
  await guest.locator('[data-menu="pause"]').tap();
  await guest.locator('#pause-save').tap();
  assert.ok(await guest.locator('#pause-save-form').isHidden());
  assert.equal(await guest.evaluate(() => localStorage['aquaria.slot.safe']), personal);
  assert.ok(await guest.evaluate(id => localStorage.getItem('aquaria.room.' + id) !== null, id));
  await guest.locator('#resume').tap();
  await down(guest);
  await expire(guest);
  assert.equal(await guest.evaluate(id => localStorage.getItem('aquaria.room.' + id), id), null);
  // Even stale data from a second tab cannot undo elimination.
  await guest.evaluate(id => localStorage.setItem('aquaria.room.' + id, localStorage['aquaria.slot.safe']), id);
  assert.equal(closes, 0);
  assert.equal(await guest.evaluate(() => !!testRun.room), false);
  assert.equal(await guest.evaluate(() => JSON.parse(localStorage['aquaria.slot.safe']).player.lives), 3);
  await guest.reload();
  await guest.locator('#start-game').waitFor();
  assert.equal(await guest.locator('#continue-name').innerText(), 'safe');
  console.log('Guest eliminated, personal world intact, no re-entry, host still online');
  await guest.close();

  const visitor = await player(true);
  await visitor.goto(base + '/play#room=' + id);
  await visitor.waitForFunction(() => !!window.testRun?.room);
  await down(host);
  await host.evaluate(async () => {
    await testRun.syncWorlds();
    const { player } = testRun.game;
    const ally = { id: 'ally', x: player.x, y: player.y, height: player.height,
      reviveTarget: player.downed.id, seenAt: performance.now() };
    testRun.game.wayfarerPeers = [ally];
    player.downed.progress = 2.999;
    player.downed.reviver = ally.id;
  });
  await host.waitForFunction(() => !testRun.game.player.downed);
  assert.equal(await host.evaluate(() => testRun.game.player.lives), 1);
  assert.equal(closes, 0);
  assert.equal(cloud.get('reef').snapshot.player.lives, 3);
  console.log('Final-heart revive preserved the world and never uploaded a zero-life save');

  await host.evaluate(() => testRun.syncWorlds());
  assert.equal(cloud.get('reef').snapshot.player.lives, 1);
  await down(host);
  offline = true;
  await expire(host);
  await host.evaluate(() => testRun.syncWorlds().catch(() => {}));
  await visitor.locator('#start-game').waitFor();
  assert.equal(closes, 1);
  assert.equal(await visitor.evaluate(() => localStorage.getItem('aquaria.save')), null);
  assert.equal(cloud.get('reef').snapshot.player.lives, 1);
  offline = false;
  await host.reload();
  await host.locator('#start-game').waitFor();
  await host.waitForFunction(() => JSON.parse(localStorage['aquaria.lost.reef']).pending === false);
  assert.deepEqual(cloud.get('reef').snapshot, { deleted: true });
  assert.equal(await host.locator('#continue-world').isVisible(), false);
  await host.evaluate(async old => {
    // A second device has a later local clock but has not seen the deletion yet.
    localStorage.clear();
    localStorage.setItem('aquaria.slot.reef', JSON.stringify(old.snapshot));
    localStorage.setItem('aquaria.world.reef', JSON.stringify({ ...old, modified: Date.now() + 100000 }));
    const library = await import('/src/world-library.js');
    await library.syncWorlds();
  }, before);
  assert.equal(await host.evaluate(() => localStorage.getItem('aquaria.slot.reef')), null);
  assert.deepEqual(cloud.get('reef').snapshot, { deleted: true });
  assert.deepEqual(errors, []);
  console.log('Host loss closed the room, returned visitors to Start and survived offline and stale cloud sync');
} finally {
  await browser.close();
}
