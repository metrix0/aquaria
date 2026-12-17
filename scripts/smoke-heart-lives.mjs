import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const port=6355, base='http://127.0.0.1:'+port;
const server=spawn(process.execPath,['scripts/dev.js'],{env:{...process.env,PORT:String(port)},stdio:'inherit'});
let browser;
try {
  for(let i=0;i<80;i++){try{if((await fetch(base)).ok)break}catch{} await new Promise(r=>setTimeout(r,100))}
  browser=await chromium.launch({headless:true,channel:'chrome'});
  for(const viewport of [{width:1440,height:900},{width:390,height:844}]){
    const page=await browser.newPage({viewport});
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/src/game.js',async route=>{
      const response=await route.fetch();
      await route.fulfill({response,body:(await response.text())+'\nwindow.__heartTest={getGame:()=>game,select,storeProgress};'});
    });
    await page.goto(base);
    await page.waitForFunction(()=>window.__heartTest && document.querySelector('#life-hearts').dataset.lives==='3');
    const hearts=page.locator('#life-hearts');
    assert.equal(await hearts.locator('.full').count(),3);
    assert.equal(await hearts.isVisible(),false);
    assert.equal(await page.locator('.hud-above-hotbar #life-hearts').count(),0);
    await page.evaluate(()=>{const g=window.__heartTest.getGame();g.world.mobs=[];g.world.caveTraps=[];g.player.health=65;});
    await page.waitForTimeout(150);
    assert.equal(await hearts.isVisible(),false,'nonlethal damage must not darken the world');
    await page.evaluate(()=>{window.__heartTest.getGame().player.health=0;});
    await page.waitForFunction(()=>window.__heartTest.getGame().player.downed);
    assert.equal(await hearts.isVisible(),false,'downed countdown must stay visible until an actual life is lost');
    await page.waitForFunction(()=>document.querySelector('#life-hearts').dataset.lives==='2',null,{timeout:15000});
    assert.equal(await hearts.locator('.consumed').count(),1);
    assert.equal(await hearts.evaluate(el=>el.classList.contains('life-loss')),true);
    const blackout=await hearts.evaluate(el=>{
      const veil=getComputedStyle(el,'::before');
      return {color:veil.backgroundColor,opacity:veil.opacity,stage:getComputedStyle(el).opacity};
    });
    assert.deepEqual(blackout,{color:'rgb(0, 0, 0)',opacity:'1',stage:'1'});
    assert.equal(await hearts.locator('.consumed .life-shard').count(),8);
    assert.equal(await hearts.locator('.consumed .life-spark').count(),24);
    await page.waitForTimeout(1200);
    const shard=hearts.locator('.consumed .life-shard').first();
    assert.notEqual(await shard.evaluate(el=>getComputedStyle(el).transform),'none');
    assert.equal(await hearts.evaluate(el=>getComputedStyle(el,'::before').opacity),'1','blackout holds through the shatter');
    if(process.env.HEART_SCREENSHOTS) await page.screenshot({path:process.env.HEART_SCREENSHOTS+'/heart-blackout-'+viewport.width+'.png'});
    await page.waitForFunction(()=>{const el=document.querySelector('#life-hearts');const opacity=Number(getComputedStyle(el,'::before').opacity);return !el.hidden&&opacity>0&&opacity<1;},null,{timeout:3000});
    assert.equal(await hearts.locator('.full').count(),2);
    assert.equal(await hearts.isVisible(),true);
    await hearts.waitFor({state:'hidden'});
    await page.evaluate(()=>{const g=window.__heartTest.getGame();g.inventory.hotbar[1]={id:'heart-gemstone',count:1};window.__heartTest.select(1);});
    await page.locator('#scene').click({button:'left',position:{x:viewport.width/2,y:viewport.height/3}});
    await page.waitForFunction(()=>document.querySelector('#life-hearts').dataset.lives==='3',null,{timeout:5000});
    assert.equal(await hearts.locator('.restored').count(),1);
    assert.equal(await hearts.evaluate(el=>el.classList.contains('life-loss')),false);
    assert.equal(await hearts.isVisible(),true);
    await hearts.waitFor({state:'hidden'});
    assert.equal(await page.evaluate(()=>window.__heartTest.getGame().inventory.hotbar[1]),null);
    await page.evaluate(()=>{const g=window.__heartTest.getGame();g.player.lives=1;g.player.health=0;g.dirty=true;});
    await page.waitForFunction(()=>!document.querySelector('#life-game-over').hidden,null,{timeout:15000});
    await page.reload();
    await page.waitForFunction(()=>!document.querySelector('#life-game-over').hidden);
    assert.equal(await hearts.locator('.full').count(),0);
    assert.equal(await hearts.isVisible(),false);
    assert.deepEqual(errors,[]);
    console.log('PASS',viewport.width,viewport.height,'death, consumption, restore, game over, reload');
    await page.close();
  }
} finally {await browser?.close();server.kill();}
