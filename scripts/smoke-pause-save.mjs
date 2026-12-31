import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const base = process.env.AQUARIA_TEST_URL ?? 'http://localhost:6002';
const browser = await chromium.launch({
  headless: true,
  ...(process.env.AQUARIA_CHROMIUM ? { executablePath: process.env.AQUARIA_CHROMIUM } : { channel: 'chrome' }),
});

// An isolated account for each browser context. Keep the first upload pending
// so the test can distinguish an in-flight save from a confirmed one.
function testClient() {
  let listener;
  const session = () => JSON.parse(sessionStorage.getItem('test-session'));
  const saved = () => JSON.parse(sessionStorage.getItem('test-world'));
  window.completeSignIn = () => {
    sessionStorage.setItem('test-session', JSON.stringify({ user: { id: 'owner', email: window.link.email } }));
    listener('SIGNED_IN', session());
  };
  return {
    auth: {
      onAuthStateChange(fn) { listener = fn; fn('INITIAL_SESSION', session()); },
      async getSession() { return { data: { session: session() } }; },
      async signInWithOtp(request) { window.link = request; return { error: null }; },
    },
    from: () => ({
      select: fields => fields === 'modified' ? {
        eq() { return this; },
        async is() { return { data: saved() ? [{ modified: saved().modified }] : [] }; },
      } : { eq: async () => ({ data: saved() ? [saved()] : [] }) },
      async upsert(row) {
        if (saved()) return { count: 0 };
        await new Promise(resolve => { window.finishUpload = resolve; });
        sessionStorage.setItem('test-world', JSON.stringify(row));
        // On touch, the tab that received the email link won the same insert.
        return { count: navigator.maxTouchPoints ? 0 : 1 };
      },
      update: fields => ({
        filters: {},
        eq(key, value) { this.filters[key] = value; return this; },
        async is() {
          if (window.failure === 'offline') return { error: new Error('offline') };
          const row = saved();
          if (window.failure === 'conflict' || row.modified !== this.filters.modified) return { count: 0 };
          sessionStorage.setItem('test-world', JSON.stringify({ ...row, ...fields }));
          return { count: 1 };
        },
      }),
    }),
  };
}

try {
  for (const touch of [false, true]) {
    const page = await browser.newPage({
      viewport: touch ? { width: 390, height: 844 } : { width: 1366, height: 677 },
      hasTouch: touch, isMobile: touch, reducedMotion: 'reduce',
    });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.route('**/*', route => {
      const url = new URL(route.request().url());
      if (url.origin !== new URL(base).origin) return route.abort();
      if (url.pathname === '/src/config.js') return route.fulfill({
        contentType: 'text/javascript', body: 'export const config = {url:"https://mock.invalid",publishableKey:"sb_publishable_test"};',
      });
      if (url.pathname === '/vendor/supabase.js') return route.fulfill({
        contentType: 'text/javascript', body: 'globalThis.supabase = { createClient: ' + testClient + ' };',
      });
      return route.continue();
    });
    const activate = button => touch ? button.tap() : button.click();
    const pause = async () => {
      await page.locator('#hotbar-slots .slot').first().waitFor();
      await page.locator('#island-arrival-veil').waitFor({ state: 'hidden' });
      if (touch) await page.locator('[data-menu="pause"]').tap();
      else await page.keyboard.press('Escape');
      await page.locator('#pause-panel[open]').waitFor();
    };
    const save = page.locator('#pause-save');
    const form = page.locator('#pause-save-form');
    const status = text => page.locator('#pause-save-status').filter({ hasText: text }).waitFor();
    const saved = () => page.evaluate(() => JSON.parse(sessionStorage.getItem('test-world')));

    await page.goto(base + '/start/');
    await activate(page.locator('#start-game'));
    await page.waitForURL(base + '/play');
    await pause();
    await status('Saved on this device');
    assert.match(await save.innerText(), /save game/i);
    await activate(save);
    const id = await page.evaluate(() => sessionStorage.getItem('aquaria.active'));
    assert.ok(await page.evaluate(id => JSON.parse(localStorage['aquaria.slot.' + id]).player, id));
    if (touch) await form.locator('#pause-save-back').tap();
    else await page.keyboard.press('Escape');
    await form.waitFor({ state: 'hidden' });
    assert.ok(await page.locator('#pause-panel[open]').isVisible());
    await activate(save);
    const email = 'cove@example.test';
    await form.locator('input[type=email]').pressSequentially(email);
    await activate(form.locator('button[type=submit]'));
    await page.waitForFunction(() => window.link);
    const link = await page.evaluate(() => window.link);
    assert.equal(link.email, email);
    assert.equal(link.options.emailRedirectTo, new URL('/start/?continue=load-game', base).href);
    await page.evaluate(() => window.completeSignIn());
    await page.waitForFunction(() => window.finishUpload);
    await status('Saving…');
    assert.equal(await saved(), null);
    await page.evaluate(() => window.finishUpload());
    await status('Saved to your account');
    await form.waitFor({ state: 'hidden' });
    const first = await saved();
    assert.equal(first.id, id);
    assert.equal(first.owner, 'owner');

    await page.evaluate(reason => { window.failure = reason; }, touch ? 'conflict' : 'offline');
    await activate(page.locator('#resume'));
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    await pause();
    await activate(save);
    await status(/Saved on this device.+/i);
    assert.equal((await saved()).modified, first.modified);
    await page.evaluate(() => { window.failure = null; });
    await activate(save);
    await status('Saved to your account');
    assert.ok((await saved()).modified > first.modified);
    await page.reload();
    await pause();
    assert.equal(await page.evaluate(() => sessionStorage.getItem('aquaria.active')), id);
    await activate(save);
    await status('Saved to your account');
    assert.equal(await form.isVisible(), false);
    const newer = await page.evaluate(() => {
      const row = JSON.parse(sessionStorage.getItem('test-world'));
      row.modified += 60000;
      sessionStorage.setItem('test-world', JSON.stringify(row));
      return row.modified;
    });
    await activate(save);
    await status('A newer save is available');
    assert.ok(await save.isDisabled());
    assert.equal((await saved()).modified, newer);
    assert.deepEqual(errors, []);
    console.log((touch ? 'Touch' : 'Desktop') + ': local save, email sign-in, pending upload, failure, retry and reload passed');
    await page.close();
  }
} finally {
  await browser.close();
}
