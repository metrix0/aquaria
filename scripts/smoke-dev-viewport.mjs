import assert from 'node:assert/strict';
import { chromium } from 'playwright';
const browser = await chromium.launch({ headless: true, ...(process.env.AQUARIA_CHROMIUM ? { executablePath: process.env.AQUARIA_CHROMIUM } : { channel: 'chrome' }) });
const base = process.env.AQUARIA_TEST_URL ?? 'http://localhost:6002';
const devices = [
  { size: { width: 1366, height: 677 } },
  { size: { width: 1920, height: 1080 }, reducedMotion: 'reduce' },
  { size: { width: 900, height: 550 } },
  { size: { width: 390, height: 844 }, touch: true },
  { size: { width: 844, height: 390 }, touch: true },
];
const waitForToolbar = (page, expanded) => page.waitForFunction(open => {
  const box = document.querySelector('.bottom > footer').getBoundingClientRect();
  const visibleHeight = innerHeight - box.top;
  return Math.abs(visibleHeight - box.height * (open ? 1 : .1)) < 1;
}, expanded);
const snapshot = page => page.evaluate(() => {
  const rect = selector => document.querySelector(selector).getBoundingClientRect();
  const scene = document.querySelector('#scene');
  return { viewport: [innerWidth,innerHeight], game: [rect('#game').width,rect('#game').height], canvas: [rect('#scene').width,rect('#scene').height,scene.width,scene.height],
    footer: [rect('.bottom > footer').top, rect('.bottom > footer').bottom, rect('.bottom > footer').height],
    hudBottom: rect('.inventory').bottom, touchBottom: rect('.touch').bottom };
});
try {
  for (const { size, touch = false, reducedMotion = 'no-preference' } of devices) {
    const ctx = await browser.newContext({ viewport: size, hasTouch: touch, isMobile: touch, reducedMotion });
    const page = await ctx.newPage();
    const errors = []; page.on('pageerror', err => errors.push(err.message));
    await page.goto(base+'/dev', {waitUntil:'domcontentloaded'});
    await page.locator('#hotbar-slots .slot').first().waitFor();
    await page.waitForFunction(() => parseFloat(document.querySelector('#game').style.getPropertyValue('--toolbar-height')) > 0);
    await waitForToolbar(page, touch);
    const initial = await snapshot(page);
    if (!touch) {
      // Proximity opens the toolbar before the pointer touches the visible strip.
      await page.mouse.move(20, size.height - 30);
      await waitForToolbar(page, true);
      const expanded = await snapshot(page);
      assert.deepEqual(expanded.canvas, initial.canvas);
      assert.equal(expanded.hudBottom, initial.hudBottom);
      await page.mouse.move(20, expanded.footer[0] + 8);
      await waitForToolbar(page, true);
      await page.mouse.move(20, 10);
      await waitForToolbar(page, false);
      assert.equal((await snapshot(page)).hudBottom, initial.hudBottom);
      // Keyboard focus also reveals offscreen controls.
      await page.keyboard.press('Shift+Tab');
      await page.locator('#zoom-in').focus();
      await waitForToolbar(page, true);
      await page.locator('#zoom-in').blur();
      await page.mouse.move(20, size.height - 30);
      await waitForToolbar(page, true);
    }
    const dev = await snapshot(page);
    console.log('dev', size, dev);
    assert.deepEqual(dev.game, dev.viewport);
    assert.deepEqual(dev.canvas.slice(0, 2), dev.viewport);
    assert.equal(dev.footer[1], dev.viewport[1]);
    assert.ok(dev.hudBottom <= dev.footer[0]+1);
    if (touch) assert.ok(dev.touchBottom <= dev.footer[0]+1);
    const raisedHeight = dev.footer[2] + 40;
    await page.locator('.bottom > footer').evaluate((el, height) => el.style.minHeight = height + 'px', raisedHeight);
    await page.waitForFunction(height => parseFloat(document.querySelector('#game').style.getPropertyValue('--toolbar-height')) >= height, raisedHeight);
    const tall = await snapshot(page);
    assert.deepEqual(tall.canvas,dev.canvas,'toolbar resize does not affect canvas');
    assert.ok(tall.hudBottom <= tall.footer[0]+1);
    await page.locator('.bottom > footer').evaluate(el => el.style.minHeight = '');
    await page.locator('#zoom-in').click();
    assert.equal(await page.locator('#camera-zoom').innerText(), '125%');
    await page.locator('#zoom-out').click();
    assert.equal(await page.locator('#camera-zoom').innerText(), '100%');
    if (!touch) {
      await page.locator('#god-mode-more').click();
      await page.locator('#god-mode-menu').waitFor();
      await page.locator('#god-mode-menu [data-cheat="infinityHealth"]').hover();
      await waitForToolbar(page, true);
      await page.mouse.click(20, 10);
      await page.locator('#god-mode-menu').waitFor({ state: 'hidden' });
      await waitForToolbar(page, false);
    }
    await page.reload({waitUntil:'domcontentloaded'});
    await page.locator('#hotbar-slots .slot').first().waitFor();
    await page.mouse.move(20, 10);
    await waitForToolbar(page, touch);
    assert.deepEqual((await snapshot(page)).canvas,dev.canvas);
    await page.setViewportSize({width:size.height,height:size.width});
    await page.waitForFunction(() => document.querySelector('#scene').clientWidth === innerWidth && document.querySelector('#scene').clientHeight === innerHeight);
    const rotated = await snapshot(page);
    assert.deepEqual(rotated.canvas.slice(0,2),rotated.viewport);
    await page.setViewportSize(size);
    await page.goto(base+'/start', {waitUntil:'domcontentloaded'});
    await page.locator('#start-game').click();
    await page.waitForURL(base+'/play');
    await page.locator('#hotbar-slots .slot').first().waitFor();
    const play = await snapshot(page);
    assert.deepEqual(play.canvas,dev.canvas,'dev and play canvas parity');
    assert.equal(play.footer[2],0,'normal play has no dev toolbar');
    await page.setViewportSize({width:size.height,height:size.width});
    await page.waitForFunction(() => document.querySelector('#scene').clientHeight === innerHeight);
    const resized = await snapshot(page);
    assert.deepEqual(resized.canvas.slice(0,2),resized.viewport);
    assert.deepEqual(errors,[]);
    console.log(size.width + '×' + size.height + ': viewport parity, toolbar reveal, resize, zoom, reload and rotation passed');
    await ctx.close();
  }
} finally { await browser.close(); }
