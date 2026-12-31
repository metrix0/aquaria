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

try {
  const page = await openMenu();
  const sound = page.locator('#menu-sound');
  assert.equal(await sound.innerText(), 'Click for sound');
  assert.ok(await page.locator('#menu-sound.sound-prompt').isVisible());
  await playCue(page, () => sound.click(), 'Enable sound');
  assert.equal(await page.locator('.sound-prompt').count(), 0);
  assert.equal((await sound.innerText()).trim(), 'Mute sound');
  await playCue(page, () => page.locator('#start-game').hover(), 'Quick play hover');
  await playCue(page, () => page.locator('#customize').hover(), 'Customize hover');
  await playCue(page, () => page.locator('#multiplayer').hover(), 'Multiplayer hover');
  await playCue(page, () => page.locator('#load-game').hover(), 'Load Game hover');
  await playCue(page, () => page.locator('#game-options').hover(), 'Options hover');
  await playCue(page, () => page.locator('#game-options').click(), 'Options click');
  await page.locator('#account-panel[open]').waitFor();
  await playCue(page, () => page.locator('#skip').hover(), 'Dialog button hover');
  await page.keyboard.press('Escape');
  await page.locator('#account-panel').waitFor({ state: 'hidden' });
  await playCue(page, () => page.keyboard.press('Tab'), 'Keyboard focus');

  await sound.click();
  assert.equal((await sound.innerText()).trim(), 'Unmute sound');
  await page.waitForTimeout(450);
  const mutedStarts = await page.evaluate(() => window.menuAudioProbe.starts);
  await page.locator('#start-game').hover();
  await page.waitForTimeout(450);
  assert.equal(await page.evaluate(() => window.menuAudioProbe.starts), mutedStarts);
  await page.reload();
  assert.equal((await sound.innerText()).trim(), 'Unmute sound');
  await playCue(page, () => sound.click(), 'Unmute after reload');
  await playCue(page, () => page.locator('#multiplayer').hover(), 'Hover after unmute');
  await page.close();

  const touch = await openMenu(true);
  assert.equal(await touch.locator('#menu-sound').innerText(), 'Tap for sound');
  await playCue(touch, () => touch.locator('#customize').tap(), 'First mobile tap');
  assert.equal(await touch.locator('.sound-prompt').count(), 0);
  await touch.locator('#customize-panel[open]').waitFor();
  await playCue(touch, () => touch.locator('#preview-walk').tap(), 'Walk preview tap');
  assert.equal(await touch.locator('#preview-walk').getAttribute('aria-pressed'), 'true');
  await touch.close();
} finally {
  await browser.close();
}
