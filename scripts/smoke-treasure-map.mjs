import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const base = process.env.AQUARIA_TEST_URL ?? 'http://localhost:6002';
const browser = await chromium.launch({
  headless: true,
  ...(process.env.AQUARIA_CHROMIUM ? { executablePath: process.env.AQUARIA_CHROMIUM } : { channel: 'chrome' }),
});

try {
  for (const touch of [false, true]) {
    const viewport = touch ? { width: 390, height: 844 } : { width: 1366, height: 768 };
    const page = await browser.newPage({ viewport, hasTouch: touch, reducedMotion: 'reduce' });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    // Seed only this browser context. Also own the explorer's map to catch wrong-page previews.
    await page.goto(base + '/manifest.webmanifest');
    await page.evaluate(async () => {
      const { createGame } = await import('/src/gameplay/simulation.js');
      const { encodeSave } = await import('/src/save.js');
      const game = createGame();
      game.inventory.hotbar[1] = { id: 'treasure-map', count: 2 };
      game.inventory.hotbar[2] = { id: 'explorers-map', count: 1 };
      localStorage.setItem('aquaria.slot.map-test', JSON.stringify(encodeSave(game)));
      sessionStorage.setItem('aquaria.active', 'map-test');
    });
    const saved = () => page.evaluate(() => {
      const { inventory, progress } = JSON.parse(localStorage.getItem('aquaria.slot.map-test'));
      return [inventory.hotbar[1]?.count ?? 0, progress.charts ?? 0];
    });
    const slots = page.locator('#hotbar-slots .slot');
    const select = n => touch ? slots.nth(n - 1).tap() : page.keyboard.press(String(n));
    const preview = page.locator('#treasure-map canvas');
    const unroll = page.locator('#unroll-map');
    const chart = page.locator('#folio-body canvas');

    await page.goto(base + '/play');
    await slots.first().waitFor();
    await select(2);
    assert.ok(await preview.isVisible());
    assert.equal(await page.locator('dialog[open]').count(), 0);
    if (touch) await page.setViewportSize({ width: 844, height: 390 });
    const caption = await page.locator('#treasure-map figcaption').boundingBox();
    const bar = await page.locator('#hotbar-slots').boundingBox();
    assert.ok(caption.y + caption.height <= bar.y, 'Map hint overlaps hotbar');
    await select(3);
    assert.ok(await page.locator('#explorers-map').isVisible());
    assert.ok(await preview.isHidden());
    await select(2);
    assert.deepEqual(await saved(), [2, 0]);
    if (touch) await unroll.tap();
    else await unroll.click();
    await chart.waitFor();
    assert.match(await chart.getAttribute('aria-label'), /The Gull/);
    assert.ok(await preview.isHidden());
    assert.deepEqual(await saved(), [1, 1]);
    await page.reload();
    await slots.first().waitFor();
    await select(2);
    await unroll.click();
    await chart.waitFor();
    assert.match(await chart.getAttribute('aria-label'), /North Star/);
    assert.deepEqual(await saved(), [0, 2]);
    await page.keyboard.press('Escape');
    assert.ok(await preview.isHidden());
    assert.deepEqual(errors, []);
    await page.close();
    console.log('PASS treasure map preview, switching, unrolling and reload', touch ? 'touch' : 'keyboard');
  }
} finally {
  await browser.close();
}
