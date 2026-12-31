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
    await page.evaluate(() => localStorage.removeItem('test-fail'));
    await page.getByRole('button',{name:'Log out',exact:true}).click();
    await page.locator('#signed-in-account').waitFor({state:'hidden'});
    await page.locator('#sign-in').waitFor();
    await page.reload();
    await page.locator('#load-game').click();
    await page.getByRole('button',{name:/^Guest world/}).waitFor();
    assert.equal(await page.getByRole('button',{name:/^Private world/}).count(),0);
    assert.equal(await page.evaluate(() => localStorage.getItem('aquaria.slot.private')),'{}');
    assert.deepEqual(errors,[]);
    console.log(viewport.width + ': account visibility, layout, failed logout, successful logout, reload and guest saves passed');
    await context.close();
  }
} finally { await browser.close(); }
