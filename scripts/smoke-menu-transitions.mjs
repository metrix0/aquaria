import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const browser = await chromium.launch({ headless: true, ...(process.env.AQUARIA_CHROMIUM ? { executablePath: process.env.AQUARIA_CHROMIUM } : { channel: 'chrome' }) });
const base = process.env.AQUARIA_TEST_URL ?? 'http://localhost:6002';

async function revealDevToolbar(page) {
  await page.mouse.move(10, page.viewportSize().height - 5);
  await page.waitForFunction(() => Math.abs(document.querySelector('.bottom > footer').getBoundingClientRect().bottom - innerHeight) < 1);
}

async function settled(page, selector) {
  await page.waitForFunction((selector) => {
    const menu = document.querySelector(selector);
    return getComputedStyle(menu).opacity === '1' && menu.getAnimations().length === 0;
  }, selector);
}

async function checkMotion(page, selector, reduced) {
  const duration = await page.locator(selector).evaluate((menu) => getComputedStyle(menu).transitionDuration);
  assert.equal(duration.split(',').every((value) => parseFloat(value) === 0), reduced, selector + ': motion preference');
}

async function checkDialogEffects(page, selector) {
  const { filter, duration } = await page.locator(selector).evaluate(panel => {
    const backdrop = getComputedStyle(panel, '::backdrop');
    const milliseconds = value => parseFloat(value) * (value.endsWith('ms') ? 1 : 1000);
    const endTimes = style => {
      const delays = style.transitionDelay.split(',').map(milliseconds);
      return style.transitionDuration.split(',').map((value, i) => milliseconds(value) + delays[i % delays.length]);
    };
    return { filter: backdrop.backdropFilter, duration: Math.max(...endTimes(getComputedStyle(panel)), ...endTimes(backdrop)) };
  });
  assert.doesNotMatch(filter, /blur\(/, selector + ': dialog backdrop must not blur the world');
  assert.ok(duration < 150, selector + ': panel and backdrop transitions should finish within 150ms, got ' + duration + 'ms');
}

async function checkPausedScene(page) {
  const result = await page.locator('#scene').evaluate(async canvas => {
    const ctx = canvas.getContext('2d');
    const original = ctx.setTransform;
    let draws = 0;
    ctx.setTransform = function (...args) {
      draws++;
      return original.apply(this, args);
    };
    const frames = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    try {
      await frames();
      draws = 0;
      await frames();
      const idle = draws;
      // Resizing clears the canvas, even when the dimensions are unchanged.
      window.dispatchEvent(new Event('resize'));
      await frames();
      return { idle, repainted: draws > idle };
    } finally {
      delete ctx.setTransform;
    }
  });
  assert.deepEqual(result, { idle: 0, repainted: true }, 'paused solo scene should repaint only after invalidation');
}

function transitionCount(page, id) {
  return page.evaluate((id) => window.menuTransitions.filter((target) => target === id).length, id);
}

async function packBounds(page) {
  return page.evaluate(() => {
    const items = document.querySelector('#backpack-slots').getBoundingClientRect();
    const rect = selector => document.querySelector(selector).getBoundingClientRect().toJSON();
    const panel = rect('#backpack-panel');
    return {
      offset: Math.max(Math.abs(items.left + items.width / 2 - innerWidth / 2),
        Math.abs(panel.left + panel.width / 2 - innerWidth / 2),
        Math.abs(panel.top + panel.height / 2 - innerHeight / 2)),
      items: items.toJSON(), close: rect('#backpack-panel [data-close]'), action: rect('#craft-recipe'),
    };
  });
}

async function checkMixerLayout(page, touch = false) {
  const summary = page.locator('#audio-settings summary');
  const bounds = () => page.locator('#resume, .pause-close, #audio-settings summary')
    .evaluateAll(elements => elements.map(el => el.getBoundingClientRect().toJSON()));
  const initial = await bounds();
  for (const open of [false, true]) {
    if (touch) await summary.tap();
    else await summary.click();
    await page.locator('#audio-settings').evaluate(async details => {
      await Promise.all(details.getAnimations({ subtree: true }).map(animation => animation.finished));
    });
    assert.equal(await page.locator('#audio-settings').evaluate(details => details.open), open);
    assert.deepEqual(await bounds(), initial, 'audio settings must not shift pause controls');
  }
}

async function enterWorld(page) {
  await page.evaluate(async () => {
    const { record, selectWorld } = await import('/src/world-library.js');
    const { queueNewGame } = await import('/src/start-flow.js');
    const id = crypto.randomUUID();
    record(id, { name: 'Menu test' });
    selectWorld(id);
    queueNewGame({});
  });
  await page.goto(base + '/play');
  await page.locator('#hotbar-slots .slot').first().waitFor();
  await page.locator('#island-arrival-veil').waitFor({ state: 'detached' });
}

async function checkSnorkelPreview(page) {
  // Compare the same explorer before and after unequipping, independent of the sprite palette.
  const preview = () => page.locator('#gear-explorer').evaluate(canvas => canvas.toDataURL());
  for (const [location, x, y] of [['shore', 1016, 169], ['wading', 1160, 249], ['submerged', 2248, 320]]) {
    await page.goto(base + '/start/');
    await page.evaluate(async ({ x, y }) => {
      const { record, saveKey, selectWorld } = await import('/src/world-library.js');
      const { SAVE_FORMAT } = await import('/src/save.js');
      const { WORLD_VERSION } = await import('/src/world/generation.js');
      const id = crypto.randomUUID();
      record(id, { name: 'Snorkel test' });
      localStorage.setItem(saveKey(id), JSON.stringify({
        format: SAVE_FORMAT, world: { generator: WORLD_VERSION },
        player: { x, y, health: 100, oxygen: 62, lives: 3 }, progress: { snorkel: 'copper-snorkel' },
      }));
      selectWorld(id);
    }, { x, y });
    await page.goto(base + '/play');
    await page.locator('#hotbar-slots .slot').first().waitFor();
    await page.keyboard.press('Tab');
    await settled(page, '#backpack-panel');
    const equipped = await preview();
    await page.locator('#backpack-head-slot[data-filled]').click();
    await page.locator('#backpack-slots .slot:not([data-filled])').first().click();
    assert.equal(await page.locator('#backpack-head-slot[data-filled]').count(), 0);
    assert.equal(equipped !== await preview(), location === 'submerged', location + ': snorkel visibility');
  }
}

try {
  for (const reduced of [false, true]) {
    const context = await browser.newContext({ viewport: { width: 1366, height: 677 }, reducedMotion: reduced ? 'reduce' : 'no-preference' });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.addInitScript(() => {
      window.menuTransitions = [];
      document.addEventListener('transitionrun', (event) => {
        if (event.propertyName === 'opacity') window.menuTransitions.push(event.target.id);
      });
    });

    await page.goto(base + '/start');
    await page.waitForFunction(() => [...document.querySelectorAll('.menu-actions svg use')].some(icon => icon.getBBox().width > 0));
    await page.locator('#game-options').click();
    await page.locator('#account-panel[open]').waitFor();
    await checkMotion(page, '#account-panel', reduced);
    await checkDialogEffects(page, '#account-panel');
    await settled(page, '#account-panel');
    await page.locator('#skip').click();
    await page.locator('#account-panel').waitFor({ state: 'hidden' });
    await page.locator('#multiplayer').focus();
    for (const [key, target] of [
      ['ArrowUp', 'start-game'], ['ArrowDown', 'multiplayer'], ['ArrowDown', 'load-game'],
      ['ArrowDown', 'customize'], ['ArrowRight', 'game-options'], ['ArrowRight', 'menu-sound'],
      ['ArrowLeft', 'game-options'], ['ArrowLeft', 'customize'], ['ArrowUp', 'load-game'],
      ['ArrowDown', 'customize'],
    ]) {
      await page.keyboard.press(key);
      assert.equal(await page.evaluate(() => document.activeElement.id), target, key + ' should focus ' + target);
    }
    await page.keyboard.press('Enter');
    await page.locator('#customize-panel[open]').waitFor();
    await checkMotion(page, '#customize-panel', reduced);
    await checkDialogEffects(page, '#customize-panel');
    await settled(page, '#customize-panel');
    assert.equal(await page.locator('#preview-walk').isVisible(), !reduced);
    assert.equal(await page.locator('#customize-panel').evaluate((panel) => panel.scrollHeight <= panel.clientHeight), true);
    const openingTransitions = await transitionCount(page, 'customize-panel');
    assert.equal(openingTransitions > 0, !reduced);
    await page.keyboard.press('Escape');
    await page.locator('#customize-panel').waitFor({ state: 'hidden' });
    assert.equal(await transitionCount(page, 'customize-panel') > openingTransitions, !reduced);

    await page.goto(base + '/dev');
    await page.locator('[data-menu="pause"]').waitFor();
    assert.equal(await page.locator('[data-menu="backpack"]').isVisible(), true);
    assert.equal(await page.locator('.bottom > footer').isVisible(), true);
    await page.waitForFunction(() => document.querySelector('#weather-value').value.startsWith('Auto · '));
    await revealDevToolbar(page);
    await page.locator('#weather-next').click();
    await page.waitForFunction(() => document.querySelector('#weather-value').value === 'Clear Day');
    await page.locator('#weather-prev').click();
    await page.waitForFunction(() => document.querySelector('#weather-value').value.startsWith('Auto · '));
    assert.ok(await page.evaluate(() => Math.abs(document.querySelector('#scene').getBoundingClientRect().bottom - innerHeight) < 1));
    await page.locator('#hotbar-slots .slot').first().waitFor();
    await page.keyboard.press('Tab');
    await settled(page, '#backpack-panel');
    const devPack = await packBounds(page);
    const explorer = page.locator('#gear-explorer');
    assert.ok(await explorer.isVisible());
    assert.ok(await explorer.evaluate(canvas =>
      canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data.some(Boolean)));
    await page.keyboard.press('Tab');
    await page.locator('#backpack-panel').waitFor({ state: 'hidden' });
    for (const [button, panel] of [
      ['#customize', '#customize-panel'], ['#backpack', '#backpack-panel'], ['#craft', '#backpack-panel'],
      ['#items', '#items-panel'], ['#teleport', '#teleport-panel'], ['#spawn', '#spawn-panel'],
      ['#drops', '#drops-panel'], ['#multiplayer', '#room-panel'], ['#pause', '#pause-panel'],
    ]) {
      await revealDevToolbar(page);
      await page.locator(button).click();
      await page.locator(panel + '[open]').waitFor();
      await checkMotion(page, panel, reduced);
      await checkDialogEffects(page, panel);
      await settled(page, panel);
      const openingTransitions = await transitionCount(page, panel.slice(1));
      assert.equal(openingTransitions > 0, !reduced);
      await page.locator(panel + ' [data-close]').click();
      await page.locator(panel).waitFor({ state: 'hidden' });
      assert.equal(await transitionCount(page, panel.slice(1)) > openingTransitions, !reduced);
    }

    for (const [button, menu] of [['#god-mode-more', '#god-mode-menu'], ['#emotes', '#emote-bar']]) {
      await revealDevToolbar(page);
      await page.locator(button).click();
      await settled(page, menu);
      assert.equal(await page.locator(menu).evaluate((element) => element.inert), false);
      const openingTransitions = await transitionCount(page, menu.slice(1));
      assert.equal(openingTransitions > 0, !reduced);
      await revealDevToolbar(page);
      await page.locator(button).click();
      assert.equal(await page.locator(menu).evaluate((element) => element.inert), true);
      await page.locator(menu).waitFor({ state: 'hidden' });
      assert.equal(await transitionCount(page, menu.slice(1)) > openingTransitions, !reduced);
    }

    for (const [button, panel] of [['#classes', '#classes-panel'], ['#skilltree', '#skilltree-panel']]) {
      await revealDevToolbar(page);
      await page.locator(button).click();
      await page.locator(panel + '[open]').waitFor();
      await settled(page, panel);
      await page.locator(panel + ' [data-close]').click();
      await page.locator(panel).waitFor({ state: 'hidden' });
    }

    await revealDevToolbar(page);
    await page.locator('#pause').click();
    assert.ok(await page.locator('#pause-customize').isVisible());
    await page.locator('#audio-settings summary').click();
    await page.locator('#audio-settings:not([open])').waitFor();
    await page.locator('#audio-settings summary').click();
    await page.locator('#audio-settings[open]').waitFor();
    await page.locator('#pause-contact-dev').click();
    await page.locator('#developer-contact-panel[open]').waitFor();
    await settled(page, '#developer-contact-panel');
    await page.locator('#developer-contact-panel [data-close]').click();
    await page.locator('#developer-contact-panel').waitFor({ state: 'hidden' });

    await enterWorld(page);
    assert.equal(await page.locator('.bottom > footer').isVisible(), false);
    assert.equal(await page.locator('[data-menu="character"], [data-menu="craft"], #craft-hint:visible').count(), 0);
    for (const menu of ['backpack', 'pause']) {
      const button = page.locator('.clean-touch-menu [data-menu="' + menu + '"]');
      const panel = '#' + await button.getAttribute('aria-controls');
      const bounds = await button.boundingBox();
      assert.ok(bounds.y > page.viewportSize().height / 2);
      await button.hover();
      assert.deepEqual(await button.boundingBox(), bounds, 'hover must keep the control in place');
      await button.click();
      await page.locator(panel + '[open]').waitFor();
      await checkDialogEffects(page, panel);
      await settled(page, panel);
      await checkPausedScene(page);
      if (menu === 'backpack') {
        assert.equal(await page.locator('#backpack-panel .dialog-head [aria-controls]:visible').count(), 0);
        assert.ok((await packBounds(page)).offset < 1);
      }
      if (menu === 'pause') {
        await checkMixerLayout(page);
        await page.locator('#pause-customize').click();
        await page.locator('#customize-panel[open]').waitFor();
        await settled(page, '#customize-panel');
      }
      await page.keyboard.press('Escape');
      await page.locator('#customize-panel').waitFor({ state: 'hidden' });
      await page.locator(panel).waitFor({ state: 'hidden' });
    }

    await page.keyboard.press('Tab');
    const inventory = page.locator('#backpack-panel[open]');
    await inventory.waitFor();
    await settled(page, '#backpack-panel');
    assert.ok(await inventory.locator('#inventory-pane').isVisible());
    assert.ok(await inventory.locator('#craft-panel').isVisible());
    const openings = await transitionCount(page, 'backpack-panel');
    const original = await packBounds(page);
    assert.deepEqual(devPack, original, 'Tab must use the same layout in /dev and /play');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowLeft');
    assert.ok(await inventory.locator('#backpack-head-slot:focus').isVisible());
    await page.keyboard.press('ArrowRight');
    assert.ok(await inventory.locator('#backpack-hotbar .slot:first-child:focus').isVisible());
    await page.keyboard.press('c');
    assert.ok(await inventory.locator('.recipe-tile:focus').isVisible());
    await inventory.locator('.recipe-tile:has(.item-workbench)').click();
    await page.keyboard.press('Tab');
    assert.equal(await inventory.getAttribute('data-pane'), 'inventory');
    await page.keyboard.press('c');
    assert.equal(await inventory.locator('#recipe-title').textContent(), 'Workbench');
    assert.equal(await transitionCount(page, 'backpack-panel'), openings);
    assert.deepEqual(await packBounds(page), original, 'recipe selection must not shift the inventory');
    await page.keyboard.press('c');
    assert.equal(await inventory.count(), 0);
    // Send a burst in one task so rendering speed cannot hide a dropped shortcut.
    const panes = await page.locator('#backpack-panel').evaluate(panel =>
      ['Tab', 'Tab', 'KeyC', 'Tab', 'Tab'].map(code => {
        const key = code === 'Tab' ? 'Tab' : 'c';
        for (const type of ['keydown', 'keyup']) {
          document.activeElement.dispatchEvent(new KeyboardEvent(type, { key, code, bubbles: true, cancelable: true }));
        }
        return panel.open ? panel.dataset.pane : null;
      }));
    assert.deepEqual(panes, ['inventory', null, 'craft', 'inventory', null], 'each shortcut must take effect immediately');
    if (!reduced) await checkSnorkelPreview(page);
    assert.deepEqual(errors, []);
    console.log((reduced ? 'Reduced motion' : 'Default motion') + ': menus, popovers, icons, and navigation passed');
    await context.close();
  }

  const touch = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const mobile = await touch.newPage();
  await mobile.goto(base + '/start/');
  await enterWorld(mobile);
  await mobile.locator('.clean-touch-menu').waitFor();
  assert.equal(await mobile.locator('[data-menu="character"]').count(), 0);
  assert.ok(await mobile.locator('.clean-touch-menu button').evaluateAll(buttons =>
    buttons.every(button => button.offsetWidth >= 44 && button.offsetHeight >= 44)));
  await mobile.locator('.clean-touch-menu [data-menu="pause"]').tap();
  await mobile.locator('#pause-panel[open]').waitFor();
  await checkDialogEffects(mobile, '#pause-panel');
  await settled(mobile, '#pause-panel');
  await checkMixerLayout(mobile, true);
  await mobile.locator('#pause-customize').tap();
  await settled(mobile, '#customize-panel');
  await mobile.locator('#customize-panel [data-close]').tap();
  await mobile.locator('#customize-panel').waitFor({ state: 'hidden' });
  await mobile.locator('#pause-panel').waitFor({ state: 'hidden' });
  await mobile.locator('[data-menu="backpack"]').tap();
  await mobile.locator('#inventory-pane').waitFor();
  await checkDialogEffects(mobile, '#backpack-panel');
  assert.ok(await mobile.locator('#craft-panel').isHidden());
  const bounds = await packBounds(mobile);
  assert.ok(bounds.offset < 1);
  await mobile.locator('#craft-focus').tap();
  await mobile.locator('#craft-panel').waitFor();
  assert.ok(await mobile.locator('#inventory-pane').isHidden());
  assert.deepEqual((await packBounds(mobile)).close, bounds.close);
  assert.equal(await mobile.locator('[data-menu="craft"]').count(), 0);
  await mobile.locator('#inventory-focus').tap();
  await mobile.locator('#inventory-pane').waitFor();
  assert.deepEqual(await packBounds(mobile), bounds);
  await mobile.locator('#backpack-panel [data-close]').tap();
  await mobile.locator('#backpack-panel').waitFor({ state: 'hidden' });
  await mobile.goto(base + '/dev');
  await mobile.locator('#hotbar-slots .slot').first().waitFor();
  await mobile.locator('#backpack').tap();
  await settled(mobile, '#backpack-panel');
  assert.deepEqual(await packBounds(mobile), bounds, 'The dev toolbar must open the same mobile inventory');
  await mobile.locator('#craft-focus').tap();
  await mobile.locator('#craft-panel').waitFor();
  assert.ok(await mobile.locator('#inventory-pane').isHidden());
  console.log('Touch screen: icon menu and dialog transition passed');
  await touch.close();
} finally {
  await browser.close();
}
