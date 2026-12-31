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
    const page = await browser.newPage({ viewport, hasTouch: touch, isMobile: touch, reducedMotion: 'reduce' });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    const press = locator => touch ? locator.tap() : locator.click();
    const shop = page.locator('#city-shop-panel');
    const tab = name => press(shop.getByRole('button', { name, exact: true }));
    const offer = id => shop.locator('[data-offer="' + id + '"]');
    const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('aquaria.slot.wardrobe-test')).appearance);
    const openShop = async () => {
      await page.locator('#interact').waitFor();
      if (touch) await press(page.locator('#grab'));
      else await page.keyboard.press('e');
      await shop.waitFor();
    };

    await page.goto(base + '/start');
    await press(page.locator('#customize'));
    const strip = page.locator('.hair-strip');
    await strip.waitFor();
    assert.ok(await strip.locator('input').count() >= 15);
    await press(page.getByLabel('More hairstyles'));
    await press(page.getByLabel('More hairstyles'));
    await press(page.getByLabel('Hairstyle: High pony', { exact: true }));
    assert.ok(await page.getByLabel('Hairstyle: High pony', { exact: true }).isChecked());
    assert.ok(await page.locator('#customize-panel').evaluate(el => el.scrollHeight <= el.clientHeight));

    // Only use a disposable browser context and exercise the real in-world counter.
    await page.evaluate(async () => {
      const { createGame, transitionZone } = await import('/src/gameplay/simulation.js');
      const { encodeSave } = await import('/src/save.js');
      const { MARBLE_CITY_ZONE } = await import('/src/world/marble-city.js');
      const game = createGame();
      transitionZone(game, MARBLE_CITY_ZONE);
      const vendor = game.world.items.find(item => item.shop === 'tailor');
      Object.assign(game.player, { x: vendor.x, y: vendor.y + 12 - game.player.height });
      game.inventory.add('ancient-coins', 7);
      localStorage.setItem('aquaria.slot.wardrobe-test', JSON.stringify(encodeSave(game)));
      sessionStorage.setItem('aquaria.active', 'wardrobe-test');
    });
    await page.goto(base + '/play');
    await openShop();
    assert.equal(await offer('bunny').count(), 0);
    await press(offer('white-tee'));
    await press(offer('black-dress'));
    assert.equal(await page.locator('#city-purse').innerText(), '0');
    await tab('Hair');
    await press(shop.getByLabel('Hair color: Auburn'));
    await press(offer('hair-waves'));
    if (touch) await page.setViewportSize({ width: 844, height: 390 });
    await tab('Extras');
    await press(offer('extra-hoops'));
    const look = await saved();
    assert.deepEqual([look.outfit, look.hair, look.hairColor, look.accessory], [28, 5, 2, 'hoops']);
    await tab('Costumes');
    assert.ok(await offer('bunny').isDisabled());
    assert.equal(await offer('eclipse').count(), 0);
    await page.reload();
    await openShop();
    assert.deepEqual(await saved(), look);
    if (touch) await page.setViewportSize({ width: 320, height: 640 });
    await tab('Owned');
    assert.ok(await shop.locator('.silk-tabs').evaluate(el => el.scrollWidth <= el.clientWidth));
    assert.equal(await shop.locator('#city-shop-body button').count(), 3);
    await press(offer('remove-outfit'));
    assert.deepEqual(await saved(), { ...look, outfit: 0 });
    await press(offer('white-tee'));
    assert.deepEqual(await saved(), { ...look, outfit: 25 });
    await tab('Extras');
    await press(offer('extra-none'));
    assert.equal((await saved()).accessory, undefined);
    assert.equal(await page.locator('#city-purse').innerText(), '0');
    assert.deepEqual(errors, []);
    await page.close();
    console.log('PASS Silk House, editor, outfit changes and reload', touch ? 'touch' : 'desktop');
  }
} finally {
  await browser.close();
}
