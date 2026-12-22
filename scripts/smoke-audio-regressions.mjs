import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const base=process.argv[2] ?? 'http://127.0.0.1:6413';
const server=!process.argv[2]&&spawn(process.execPath,['scripts/dev.js'],{env:{...process.env,PORT:'6413'},stdio:'inherit'});
let browser;
try {
for(let i=0;i<100;i++){try{if((await fetch(base)).ok)break}catch{}await new Promise(r=>setTimeout(r,100));}
browser=await chromium.launch({headless:true,channel:'chrome'});
for(const viewport of [{width:1280,height:800},{width:390,height:844}]){
 const page=await browser.newPage({viewport,hasTouch:viewport.width<500,isMobile:viewport.width<500});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/src/game.js',async route=>{const response=await route.fetch();const body=await response.text();await route.fulfill({response,body:body+'\n;window.__qa={get game(){return game},get camera(){return camera},emitEffect,screenShake};'});});
 await page.goto(base);await page.waitForFunction(()=>window.__qa);
 await page.locator('#scene').click({position:{x:10,y:10}});
 await page.waitForFunction(async()=>{const {audio}=await import('/src/audio/engine.js');return audio.getState().layers.some(l=>l.name==='score'&&l.playing)});
 await page.waitForTimeout(700);
 const check=await page.evaluate(async()=>{
   const {audio,createAudioEngine}=await import('/src/audio/engine.js');
   const {game,camera,screenShake,emitEffect}=window.__qa;
   screenShake.clear();
   emitEffect({x:game.player.x+12500,y:game.player.y,count:0,shake:{intensity:5.5,duration:.32}});
   const far=screenShake.activeCount();
   emitEffect({x:game.player.x,y:game.player.y,count:0,shake:{intensity:5.5,duration:.32}});
   const close=screenShake.activeCount();
   screenShake.clear();
   const centered=(game.player.x-camera.x)/camera.width;
   const before=audio.getState();
   // Independently exercise rapid score changes without changing live gameplay.
   const engine=createAudioEngine(); await engine.unlock();
   let max=0;const observe=setInterval(()=>max=Math.max(max,engine.getState().musicVoices),10);
   for(const id of ['music.area.cave','music.action.cave','music.boss.gatekeeper','music.boss.gatekeeper.phase2','music.area.cave']){
     engine.setLoop('score',id,{fade:.1});await new Promise(r=>setTimeout(r,380));
   }
   await new Promise(r=>setTimeout(r,800));
   clearInterval(observe);const after=engine.getState();engine.dispose();
   return {far,close,centered,before,maxScoreVoices:max,after};
 });
 console.log(viewport.width,JSON.stringify(check));
 assert.equal(check.far,0);assert.equal(check.close,1);assert(Math.abs(check.centered-.5)<.015,'Character not centered');
 assert.equal(check.maxScoreVoices,1);assert.equal(check.after.musicVoices,1);assert.equal(check.after.cacheBytes,0);
 assert(check.before.streamingVoices>=1);assert.deepEqual(errors,[]);
 await page.close();
}
}finally{await browser?.close();if(server)server.kill()}
