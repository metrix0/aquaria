import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const browser = await chromium.launch({ headless: true, ...(process.env.AQUARIA_CHROMIUM ? { executablePath: process.env.AQUARIA_CHROMIUM } : { channel: 'chrome' }) });
const base = process.env.AQUARIA_TEST_URL ?? 'http://localhost:6002';

async function menuLayout(page) {
  await page.getByRole('button', { name: 'Play', exact: true }).waitFor();
  const menu = page.locator('.menu-actions');
  assert.deepEqual(await menu.locator('.menu-button').evaluateAll(rows => rows.map(row => row.id)),
    ['start-game', 'multiplayer', 'load-game']);
  assert.deepEqual(await menu.locator('.menu-utilities button').evaluateAll(buttons => buttons.map(button => button.id)),
    ['customize', 'game-options', 'menu-sound']);
  return menu.evaluate(async nav => {
    await document.fonts.ready;
    await Promise.all(nav.closest('.menu-content').getAnimations().map(animation => animation.finished));
    return [...nav.querySelectorAll('button')].map(button => {
      const { x, y, width, height } = button.getBoundingClientRect();
      return { id: button.id, x, y, width, height };
    });
  });
}

async function checkNewWorld(page) {
  await page.waitForURL(base + '/play', { timeout: 15000 });
  await page.locator('#hotbar-slots .slot').first().waitFor();
  const world = await page.evaluate(() => {
    const id = sessionStorage.getItem('aquaria.active');
    return {
      id, last: localStorage.getItem('aquaria.last'),
      name: JSON.parse(localStorage.getItem('aquaria.world.' + id))?.name,
      saved: Boolean(JSON.parse(localStorage.getItem('aquaria.slot.' + id))?.player),
    };
  });
  assert.equal(world.id, world.last);
  assert.ok(world.name?.trim() && world.saved, 'new solo world has a named save');
  assert.equal(await page.locator('#room-panel[open]').count(), 0, 'new solo game stays solo');
  return world;
}

try {
  for (const device of [
    { name: 'desktop', width: 1366, height: 677 },
    { name: 'mobile', width: 390, height: 844 },
  ]) {
    const touch = device.name === 'mobile';
    const context = await browser.newContext({
      viewport: { width: device.width, height: device.height }, hasTouch: touch, isMobile: touch,
    });
    const page = await context.newPage();
    const activate = locator => touch ? locator.tap() : locator.click();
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
    await activate(page.locator('#load-game'));
    await page.getByText('No saved worlds yet.').waitFor();
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('.brand-logo').evaluate((img) => img.complete && img.naturalWidth > 0), true);

    const play = page.locator('#start-game');
    const resumeName = play.locator('#continue-world #continue-name');
    const layout = await menuLayout(page);
    await activate(play);
    const first = await checkNewWorld(page);
    await page.goto(base + '/start');
    assert.equal(await resumeName.innerText(), first.name);
    assert.deepEqual(await menuLayout(page), layout, device.name + ': showing a save must not shift the menu');

    const creator = page.locator('#customize-panel[open]');
    await activate(page.locator('#multiplayer'));
    await creator.getByRole('heading').first().waitFor();
    assert.match(await creator.innerText(), /multiplayer|host/i);
    assert.equal(await page.locator('#singleplayer-notice').isVisible(), false);
    assert.equal(await page.locator('#customize-panel').evaluate((panel) => panel.scrollHeight <= panel.clientHeight), true,
      device.name + ': multiplayer customization fits without scrolling');
    await page.keyboard.press('Escape');

    await activate(page.locator('#customize'));
    await creator.getByRole('heading').first().waitFor();
    await page.locator('#singleplayer-notice').waitFor();
    assert.match(await page.locator('#singleplayer-notice').innerText(), /multiplayer|friends/i);
    assert.equal(await page.locator('#customize-panel').evaluate((panel) => panel.scrollHeight <= panel.clientHeight), true,
      device.name + ': singleplayer customization fits without scrolling');
    assert.equal(await page.locator('#customize-panel [name="gender"]').count(), 0, device.name + ': no gender field');
    await page.locator('#world-name').fill('Deep Reef');
    await activate(page.locator('#randomize'));
    assert.equal(await page.locator('#world-name').inputValue(), 'Deep Reef');
    assert.equal(await creator.locator('input[type="radio"]:checked').count(), 6);
    const slim = page.getByLabel('Body: Slim');
    const bob = page.getByLabel('Hairstyle: Bob');
    if (touch) {
      await slim.tap();
      await bob.tap();
    } else {
      await slim.press('Space');
      await page.getByLabel('Hairstyle: Cropped').press('ArrowRight');
    }
    assert.equal(await slim.isChecked(), true);
    assert.equal(await bob.isChecked(), true);
    await activate(page.getByLabel('Hair color: Teal'));
    const previousRequests = landfallRequests;
    await activate(page.locator('#enter-world'));
    await page.waitForURL(base + '/play', { timeout: 15000 });
    await page.locator('#scene').waitFor();
    await page.locator('#hotbar-slots .slot').first().waitFor();
    assert.equal(await page.locator('.bottom > footer').isVisible(), false, device.name + ': player footer hidden');
    const veil = page.locator('#island-arrival-veil');
    await veil.waitFor({ state: 'attached', timeout: 7000 });
    assert.equal(await veil.locator('.landfall-light').count(), 1);
    await veil.waitFor({ state: 'detached', timeout: 7000 });
    assert.equal(landfallRequests - previousRequests, 1, device.name + ': new-world motif loaded');
    const { id: customId, appearance } = await page.evaluate(() => {
      const id = sessionStorage.getItem('aquaria.active');
      return { id, appearance: JSON.parse(localStorage.getItem('aquaria.slot.' + id))?.appearance };
    });
    assert.notEqual(customId, first.id);
    assert.equal(appearance.body, 1, device.name + ': body saved');
    assert.equal(appearance.hair, 2, device.name + ': hairstyle saved');
    assert.equal(appearance.hairColor, 5, device.name + ': hair color saved');
    await page.reload({ waitUntil: 'domcontentloaded' });
    assert.equal(await page.locator('#island-arrival-veil').count(), 0, device.name + ': no replay on reload');

    await page.goto(base + '/start');
    await resumeName.waitFor();
    assert.equal(await resumeName.innerText(), 'Deep Reef');
    assert.deepEqual(await menuLayout(page), layout);
    // Resume must ignore requests left behind by an interrupted new game.
    await page.evaluate(() => {
      sessionStorage.setItem('aquaria.pending-new-game', JSON.stringify({ appearance: {}, timestamp: Date.now() }));
      sessionStorage.setItem('aquaria.openRoom', '1');
    });
    await activate(play);
    await page.waitForURL(base + '/play');
    assert.equal(await page.locator('#island-arrival-veil').count(), 0);
    assert.equal(await page.evaluate(() => sessionStorage.getItem('aquaria.active')), customId);
    assert.equal(await page.locator('#room-panel[open]').count(), 0);

    // A new default world is still available from Load Game when Play resumes.
    await page.goto(base + '/start');
    await activate(page.locator('#load-game'));
    await activate(page.locator('#new-game'));
    const quick = await checkNewWorld(page);
    assert.notEqual(quick.id, customId);
    assert.notEqual(quick.id, first.id);

    await page.goto(base + '/start');
    assert.equal(await resumeName.innerText(), quick.name);
    await activate(page.locator('#load-game'));
    await page.getByRole('button', { name: /^Deep Reef/ }).click();
    await page.waitForURL(base + '/play');
    await page.locator('#scene').waitFor();
    await page.locator('#hotbar-slots .slot').first().waitFor();
    assert.equal(await page.evaluate(() => sessionStorage.getItem('aquaria.active')), customId);
    assert.deepEqual(await page.evaluate(id => JSON.parse(localStorage.getItem('aquaria.slot.' + id)).appearance, customId), appearance);
    assert.equal(await page.locator('.bottom > footer').isVisible(), false, device.name + ': player footer hidden');
    await page.goto(base + '/');
    await page.locator('#hotbar-slots .slot').first().waitFor();
    assert.equal(await page.locator('.bottom > footer').isVisible(), false, device.name + ': active world resumes without developer footer');
    await page.keyboard.press('t');
    assert.equal(await page.locator('#teleport-panel').isVisible(), false);
    await page.keyboard.press('c');
    await page.locator('#backpack-panel[open] #craft-panel').waitFor();
    await page.keyboard.press('Escape');
    const active = await page.evaluate(() => sessionStorage.getItem('aquaria.active'));
    await page.goto(base + '/dev');
    await page.locator('#hotbar-slots .slot').first().waitFor();
    assert.equal(await page.locator('.bottom > footer').isVisible(), true, device.name + ': developer footer visible');
    await page.keyboard.press('t');
    await page.locator('#teleport-panel[open]').waitFor();
    assert.equal(await page.evaluate(() => sessionStorage.getItem('aquaria.active')), active);
    const fresh = await context.newPage();
    await fresh.goto(base + '/');
    await fresh.locator('#continue-world').waitFor();
    assert.match(await fresh.locator('#continue-name').innerText(), /Deep Reef/);
    assert.equal(await fresh.locator('#scene').count(), 0);
    await fresh.close();
    await page.goto(base + '/start/');
    await activate(page.locator('#multiplayer'));
    await activate(page.locator('#enter-world'));
    await page.waitForURL(base + '/play');
    await page.locator('#room-panel[open]').waitFor();
    assert.equal(await page.locator('.bottom > footer').isVisible(), false, device.name + ': multiplayer footer hidden');
    assert.deepEqual(errors, [], device.name + ': browser exceptions');
    console.log(device.name + ': quick play, customize, reload, continue, load game and host passed');
    await context.close();
  }
} finally {
  await browser.close();
}
