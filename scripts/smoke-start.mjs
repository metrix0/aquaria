import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const browser = await chromium.launch({ headless: true, ...(process.env.AQUARIA_CHROMIUM ? { executablePath: process.env.AQUARIA_CHROMIUM } : { channel: 'chrome' }) });
const base = process.env.AQUARIA_TEST_URL ?? 'http://localhost:6002';
try {
  for (const device of [
    { name: 'desktop', width: 1366, height: 677 },
    { name: 'mobile', width: 390, height: 844 },
  ]) {
    const context = await browser.newContext({ viewport: { width: device.width, height: device.height } });
    const page = await context.newPage();
    const errors = [];
    let landfallRequests = 0;
    page.on('response', response => {
      if (response.ok() && response.url().endsWith('/island-landfall.wav')) landfallRequests++;
    });
    page.on('pageerror', (error) => errors.push(error.message));
    const response = await page.goto(base + '/start', { waitUntil: 'domcontentloaded' });
    assert.equal(response?.status(), 200, device.name + ': /start response');
    assert.equal(await page.locator('#game, #scene, .bottom, .footer-actions, .hud-top-right').count(), 0,
      device.name + ': /start must not show gameplay UI');
    const slashResponse = await page.goto(base + '/start/', { waitUntil: 'domcontentloaded' });
    assert.equal(slashResponse?.status(), 200, device.name + ': /start/ response');
    assert.equal(await page.locator('#game, #scene, .bottom, .footer-actions, .hud-top-right').count(), 0,
      device.name + ': /start/ must not show gameplay UI');
    assert.equal(await page.locator('.menu-actions').count(), 1);
    assert.equal(await page.locator('#continue-world').isVisible(), false);
    await page.locator('#game-options').click();
    await page.getByLabel('Still menu background').check();
    assert.equal(await page.locator('.start-scene .ocean').isVisible(), false);
    await page.keyboard.press('Escape');
    await page.reload();
    await page.locator('#game-options').click();
    assert.equal(await page.getByLabel('Still menu background').isChecked(), true);
    await page.getByLabel('Still menu background').uncheck();
    await page.locator('#volume-music').press('Home');
    await page.locator('#volume-music').press('ArrowRight');
    assert.equal(await page.locator('output[for="volume-music"]').innerText(), '1%');
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'Load Game', exact: true }).click();
    await page.getByRole('button', { name: 'Skip and play as guest' }).click();
    await page.getByText('No saved worlds yet.').waitFor();
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('.brand-logo').evaluate((img) => img.complete && img.naturalWidth > 0), true);

    await page.getByRole('button', { name: 'Multiplayer', exact: true }).click();
    await page.getByRole('button', { name: 'Skip and play as guest' }).click();
    await page.getByRole('heading', { name: 'Create a multiplayer world' }).waitFor();
    assert.equal(await page.locator('#singleplayer-notice').isVisible(), false);
    assert.equal(await page.locator('#customize-panel').evaluate((panel) => panel.scrollHeight <= panel.clientHeight), true,
      device.name + ': multiplayer customization fits without scrolling');
    await page.keyboard.press('Escape');

    await page.getByRole('button', { name: 'Singleplayer', exact: true }).click();
    await page.getByRole('button', { name: 'Skip and play as guest' }).click();
    await page.getByRole('heading', { name: 'Create a singleplayer world' }).waitFor();
    await page.getByText('You can open this world to multiplayer at any time from the pause menu.', { exact: true }).waitFor();
    assert.equal(await page.locator('#customize-panel').evaluate((panel) => panel.scrollHeight <= panel.clientHeight), true,
      device.name + ': singleplayer customization fits without scrolling');
    assert.equal(await page.locator('#customize-panel [name="gender"]').count(), 0, device.name + ': no gender field');
    await page.getByLabel('World name').fill('Deep Reef');
    await page.getByLabel('Hairstyle').selectOption('2');
    await page.getByLabel('Hair color: Teal').check();
    await page.getByRole('button', { name: 'Create world', exact: true }).click();
    await page.waitForURL(base + '/play', { timeout: 15000 });
    await page.locator('#scene').waitFor();
    await page.locator('#hotbar-slots .slot').first().waitFor();
    assert.equal(await page.locator('footer').isVisible(), false, device.name + ': player footer hidden');
    const veil = page.locator('#island-arrival-veil');
    await veil.waitFor({ state: 'attached', timeout: 7000 });
    assert.equal(await veil.locator('.landfall-light').count(), 1);
    await veil.waitFor({ state: 'detached', timeout: 7000 });
    assert.equal(landfallRequests, 1, device.name + ': new-world motif loaded');
    const appearance = await page.evaluate(() => {
      const id = sessionStorage.getItem('aquaria.active');
      return JSON.parse(localStorage.getItem('aquaria.slot.' + id))?.appearance;
    });
    assert.equal(appearance.hair, 2, device.name + ': hairstyle saved');
    assert.equal(appearance.hairColor, 5, device.name + ': hair color saved');
    await page.reload({ waitUntil: 'domcontentloaded' });
    assert.equal(await page.locator('#island-arrival-veil').count(), 0, device.name + ': no replay on reload');

    await page.goto(base + '/start');
    const resume = page.locator('#continue-world');
    assert.match(await resume.innerText(), /Deep Reef/);
    await resume.click();
    await page.waitForURL(base + '/play');
    assert.equal(await page.locator('#island-arrival-veil').count(), 0);
    await page.goto(base + '/start');
    await page.getByRole('button', { name: 'Load Game', exact: true }).click();
    await page.getByRole('button', { name: 'Skip and play as guest' }).click();
    await page.getByRole('button', { name: /^Deep Reef/ }).click();
    await page.waitForURL(base + '/play');
    await page.locator('#scene').waitFor();
    await page.locator('#hotbar-slots .slot').first().waitFor();
    assert.equal(await page.locator('footer').isVisible(), false, device.name + ': player footer hidden');
    await page.goto(base + '/');
    await page.locator('#hotbar-slots .slot').first().waitFor();
    assert.equal(await page.locator('footer').isVisible(), true, device.name + ': developer footer visible');
    await page.goto(base + '/start/');
    await page.getByRole('button', { name: 'Multiplayer', exact: true }).click();
    await page.getByRole('button', { name: 'Skip and play as guest' }).click();
    await page.getByRole('button', { name: 'Create and host world' }).click();
    await page.waitForURL(base + '/play');
    await page.locator('#room-panel[open]').waitFor();
    assert.equal(await page.locator('footer').isVisible(), false, device.name + ': multiplayer footer hidden');
    assert.deepEqual(errors, [], device.name + ': browser exceptions');
    console.log(device.name + ': guest sign-in skip, create world, customize, reload and load game passed');
    await context.close();
  }
} finally {
  await browser.close();
}
