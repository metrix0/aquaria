import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const base = process.env.AQUARIA_TEST_URL ?? 'http://localhost:6002';
const browser = await chromium.launch({ headless: true, ...(process.env.AQUARIA_CHROMIUM ? { executablePath: process.env.AQUARIA_CHROMIUM } : { channel: 'chrome' }) });
const address = 'explorer.with.a.long.email@example.test';
try {
  for (const viewport of [{width:1366,height:652}, {width:320,height:568}]) {
    const context = await browser.newContext({ viewport });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.route('**/src/config.js', route => route.fulfill({
      contentType:'text/javascript', body:'export const config = {url:"https://example.test",publishableKey:"sb_publishable_test"};'
    }));
    await page.route('**/vendor/supabase.js', route => route.fulfill({
      contentType:'text/javascript',
      body: 'globalThis.supabase = {createClient() { let listener; const session = () => localStorage.getItem("test-session") ? {user:{id:"test-owner",email:' + JSON.stringify(address) + '}} : null; return {auth:{onAuthStateChange(callback){listener=callback; callback("INITIAL_SESSION",session());},async getSession(){return {data:{session:session()}};},async signOut(options){if(options.scope!=="local")throw Error("wrong scope"); if(localStorage.getItem("test-fail"))return {error:new Error("failure")}; localStorage.removeItem("test-session");listener("SIGNED_OUT",null);return {error:null};}}};}};'
    }));
    await page.goto(base + '/start/');
    await page.locator('#signed-in-account').waitFor({state:'hidden'});
    await page.locator('#sign-in').click();
    await page.locator('#account-form').waitFor();
    await page.keyboard.press('Escape');
    await page.locator('#account-panel').waitFor({state:'hidden'});
    await page.evaluate(() => {
      localStorage.setItem('test-session','1');
      localStorage.setItem('aquaria.world.private', JSON.stringify({id:'private',owner:'test-owner',name:'Private world'}));
      localStorage.setItem('aquaria.slot.private','{}');
      localStorage.setItem('aquaria.world.guest', JSON.stringify({id:'guest',name:'Guest world'}));
      localStorage.setItem('aquaria.slot.guest','{}');
      for (let i = 0; i < 12; i++) {
        const id = 'other-' + i;
        localStorage.setItem('aquaria.world.' + id, JSON.stringify({id, name: 'Island ' + i}));
        localStorage.setItem('aquaria.slot.' + id, '{}');
      }
    });
    await page.reload();
    await page.getByText(address,{exact:true}).waitFor();
    assert.equal(await page.locator('#sign-in').isVisible(), false);
    const fits = await page.locator('#signed-in-account').evaluate(el => {
      const r = el.getBoundingClientRect(), menu = document.querySelector('.menu-content').getBoundingClientRect();
      return r.left >= 0 && r.right <= innerWidth && r.bottom <= menu.top;
    });
    assert.equal(fits,true,'account fits without covering menu');
    await page.evaluate(() => localStorage.setItem('test-fail','1'));
    await page.getByRole('button',{name:'Log out',exact:true}).click();
    await page.getByText('Could not log out. Try again.').waitFor();
    await page.getByText(address,{exact:true}).waitFor();
    const account = await page.locator('#signed-in-account').boundingBox();
    const message = await page.locator('#menu-message').boundingBox();
    assert.ok(message.y >= account.y + account.height, 'status leaves the account controls visible');
    await page.evaluate(() => localStorage.removeItem('test-fail'));
    await page.getByRole('button',{name:'Log out',exact:true}).click();
    await page.locator('#signed-in-account').waitFor({state:'hidden'});
    await page.locator('#sign-in').waitFor();
    await page.reload();
    await page.locator('#load-game').click();
    await page.getByRole('button',{name:/^Guest world/}).waitFor();
    assert.equal(await page.getByRole('button',{name:/^Private world/}).count(),0);
    assert.equal(await page.evaluate(() => localStorage.getItem('aquaria.slot.private')),'{}');
    const signIn = page.locator('#world-panel').getByRole('button', { name: 'Sign in', exact: true });
    assert.ok(await signIn.evaluate(button => {
      const bounds = button.getBoundingClientRect();
      const hint = document.querySelector('#load-sign-in-hint').getBoundingClientRect();
      const list = document.querySelector('#world-list');
      return bounds.height >= 44 && button.offsetWidth === document.querySelector('#new-game').offsetWidth &&
        hint.bottom < bounds.bottom - 4 && list.scrollHeight > list.clientHeight &&
        getComputedStyle(button).borderStyle === 'solid';
    }));
    await signIn.click();
    await page.locator('#account-email').waitFor();
    assert.equal(await page.locator('#account-title').innerText(), 'Sign in');

    // Keep the cloud response pending until the player can see and use the dialog.
    await page.evaluate(() => {
      localStorage.clear();
      localStorage.setItem('test-session','1');
    });
    await page.reload();
    await page.getByText(address,{exact:true}).waitFor();
    await page.evaluate(async () => {
      const { account } = await import('/src/world-library.js');
      const client = await account();
      const response = new Promise(resolve => {
        window.deliverCloudSaves = () => resolve({ data: Array.from({ length: 8 }, (_, i) => ({
          id: 'cloud-' + i, name: 'Cloud island ' + i, modified: i + 1, snapshot: { player: {} },
        })) });
      });
      client.from = () => ({ select: () => ({ eq: () => response }) });
    });
    await page.locator('#load-game').click();
    await page.getByText('Loading your worlds…').waitFor();
    const bounds = async () => page.locator('#world-panel').evaluate(async panel => {
      await Promise.all(panel.getAnimations().map(animation => animation.finished));
      return [panel, ...panel.querySelectorAll('h2, #new-game')].map(el => el.getBoundingClientRect().toJSON());
    });
    const before = await bounds();
    await page.evaluate(() => window.deliverCloudSaves());
    await page.getByText('Cloud island 7').waitFor();
    assert.deepEqual(await bounds(), before, 'cloud results must not move the panel or New Game');
    assert.equal(await page.locator('.world-row').count(), 8);
    assert.deepEqual(errors,[]);
    console.log(viewport.width + ': account layout, logout, reload, guest saves and delayed cloud results passed');
    await context.close();
  }
} finally { await browser.close(); }
