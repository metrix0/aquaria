import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const base = process.env.AQUARIA_TEST_URL ?? 'http://localhost:4173';
const browser = await chromium.launch({
  headless: true, args: ['--autoplay-policy=document-user-activation-required'],
  ...(process.env.AQUARIA_CHROMIUM ? { executablePath: process.env.AQUARIA_CHROMIUM } : { channel: 'chrome' }),
});

async function openMenu(touch = false) {
  const page = await browser.newPage({
    viewport: touch ? { width: 390, height: 844 } : { width: 1280, height: 800 },
    hasTouch: touch,
    isMobile: touch,
  });
  await page.addInitScript(() => {
    // Keep software rendering from starving the 20 ms audio sampler.
    localStorage.setItem('aquaria.preference.stillScene', 'true');
    // Isolate UI cues while retaining the real mixer and default UI volume.
    if (!localStorage.getItem('aquaria.audio.v1')) {
      localStorage.setItem('aquaria.audio.v1', JSON.stringify({ music: 0 }));
    }
    const probe = window.menuAudioProbe = { starts: 0, peak: 0 };
    const connect = AudioNode.prototype.connect;
    let analyser;
    AudioNode.prototype.connect = function (destination, ...args) {
      if (destination instanceof AudioDestinationNode) {
        analyser = this.context.createAnalyser();
        connect.call(this, analyser);
      }
      return connect.call(this, destination, ...args);
    };
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      probe.starts++;
      return start.apply(this, args);
    };
    setInterval(() => {
      if (!analyser) return;
      const samples = new Float32Array(analyser.fftSize);
      analyser.getFloatTimeDomainData(samples);
      const rms = Math.sqrt(samples.reduce((sum, sample) => sum + sample ** 2, 0) / samples.length);
      probe.peak = Math.max(probe.peak, rms);
    }, 20);
  });
  await page.goto(base + '/start/');
  await page.locator('#menu-sound').waitFor();
  return page;
}

async function playCue(page, action, label) {
  // Allow the preceding short cue to finish before measuring the next one.
  await page.waitForTimeout(450);
  const before = await page.evaluate(() => {
    window.menuAudioProbe.peak = 0;
    return window.menuAudioProbe.starts;
  });
  await action();
  await page.waitForFunction((before) => {
    const { starts, peak } = window.menuAudioProbe;
    return starts > before && peak > .005;
  }, before, { timeout: 5000 });
  console.log(label, await page.evaluate(() => window.menuAudioProbe));
}

async function checkSound(page, state, initialLayout) {
  const sound = page.locator('#menu-sound');
  const labels = { locked: 'Enable sound', on: 'Mute sound', muted: 'Unmute sound' };
  assert.equal(await sound.getAttribute('data-state'), state);
  assert.equal(await sound.getAttribute('aria-label'), labels[state]);
  assert.equal((await sound.innerText()).trim(), 'Sound');
  const layout = await page.locator('.menu-content').evaluate(async menu => {
    await document.fonts.ready;
    await Promise.all(menu.getAnimations().map(animation => animation.finished));
    return Object.fromEntries([...menu.querySelectorAll('.menu-actions button')].map(button => {
      const { left, right, top, bottom } = button.getBoundingClientRect();
      return [button.id, { left, right, top, bottom }];
    }));
  });
  const play = layout['start-game'], options = layout['game-options'];
  const left = layout.customize, right = layout['menu-sound'];
  assert.ok(left.right <= options.left && options.right <= right.left, 'utilities do not overlap');
  assert.ok(Math.abs(left.top - options.top) < 1 && Math.abs(options.top - right.top) < 1, 'utilities share one row');
  assert.ok(Math.abs(left.left + right.right - play.left - play.right) <= 2, 'utilities centered below Play');
  if (initialLayout) assert.deepEqual(layout, initialLayout, 'sound state must not shift menu actions');
  return layout;
}

try {
  const page = await openMenu();
  const sound = page.locator('#menu-sound');
  const layout = await checkSound(page, 'locked');
  await playCue(page, () => sound.click(), 'Enable sound');
  await checkSound(page, 'on', layout);
  await playCue(page, () => page.locator('#start-game').hover(), 'Play hover');
  await playCue(page, () => page.locator('#customize').hover(), 'Customize hover');
  await playCue(page, () => page.locator('#multiplayer').hover(), 'Multiplayer hover');
  await playCue(page, () => page.locator('#load-game').hover(), 'Load Game hover');
  await playCue(page, () => page.locator('#game-options').hover(), 'Settings hover');
  await playCue(page, () => page.locator('#game-options').click(), 'Settings click');
  await page.locator('#account-panel[open]').waitFor();
  await playCue(page, () => page.locator('#skip').hover(), 'Dialog button hover');
  await page.keyboard.press('Escape');
  await page.locator('#account-panel').waitFor({ state: 'hidden' });
  await playCue(page, () => page.keyboard.press('Tab'), 'Keyboard focus');

  await sound.click();
  await checkSound(page, 'muted', layout);
  await page.waitForTimeout(450);
  const mutedStarts = await page.evaluate(() => window.menuAudioProbe.starts);
  await page.locator('#start-game').hover();
  await page.waitForTimeout(450);
  assert.equal(await page.evaluate(() => window.menuAudioProbe.starts), mutedStarts);
  await page.reload();
  await checkSound(page, 'muted', layout);
  await playCue(page, () => sound.click(), 'Unmute after reload');
  await checkSound(page, 'on', layout);
  await playCue(page, () => page.locator('#multiplayer').hover(), 'Hover after unmute');
  await page.locator('#game-options').click();
  const master = page.locator('#volume-master');
  await master.press('ArrowLeft');
  const previous = await master.inputValue();
  await master.press('Home');
  await page.keyboard.press('Escape');
  await checkSound(page, 'muted', layout);
  await sound.click();
  await checkSound(page, 'on', layout);
  assert.equal(await master.inputValue(), previous, 'unmuting restores the previous volume');
  await page.close();

  const touch = await openMenu(true);
  const mobileLayout = await checkSound(touch, 'locked');
  await playCue(touch, () => touch.locator('#customize').tap(), 'First mobile tap');
  await touch.locator('#customize-panel[open]').waitFor();
  await playCue(touch, () => touch.locator('#preview-walk').tap(), 'Walk preview tap');
  assert.equal(await touch.locator('#preview-walk').getAttribute('aria-pressed'), 'true');
  await touch.locator('#back-menu').tap();
  await touch.locator('#customize-panel').waitFor({ state: 'hidden' });
  await checkSound(touch, 'on', mobileLayout);
  await touch.locator('#menu-sound').tap();
  await checkSound(touch, 'muted', mobileLayout);
  await playCue(touch, () => touch.locator('#menu-sound').tap(), 'Mobile unmute');
  await checkSound(touch, 'on', mobileLayout);
  await touch.close();
} finally {
  await browser.close();
}
