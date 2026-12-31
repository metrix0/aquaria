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
 await page.goto(base + '/dev');await page.waitForFunction(()=>window.__qa);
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
   const ctx=new AudioContext(), streams=[];
   const createSource=ctx.createMediaElementSource.bind(ctx);
   ctx.createMediaElementSource=media=>{
     const source=createSource(media),connect=source.connect.bind(source);
     source.connect=gain=>{
       const param=gain.gain,ramps=[],ramp=param.linearRampToValueAtTime.bind(param);
       param.linearRampToValueAtTime=(value,end)=>{ramps.push({value,duration:end-ctx.currentTime});return ramp(value,end)};
       streams.push({media,gain:param,ramps});
       return connect(gain);
     };
     return source;
   };
   const engine=createAudioEngine({contextFactory:()=>ctx}); await engine.unlock();
   const sleep=ms=>new Promise(r=>setTimeout(r,ms));
   const waitForScore=async id=>{
     for(let i=0;i<200;i++){
       if(engine.getState().layers.some(layer=>layer.id===id&&layer.playing)) return;
       await sleep(40);
     }
     throw Error('Score did not start: '+id);
   };
   let max=0,maxAudible=0;
   const observe=setInterval(()=>{
     max=Math.max(max,engine.getState().musicVoices);
     maxAudible=Math.max(maxAudible,streams.filter(stream=>!stream.media.paused&&stream.gain.value>.01).length);
   },10);
   for(const id of ['music.area.cave','music.action.cave','music.boss.gatekeeper','music.boss.gatekeeper.phase2','music.area.cave']){
     engine.setLoop('score',id,{fade:.1});await new Promise(r=>setTimeout(r,380));
   }
   await waitForScore('music.area.cave');
   await sleep(300);
   const outgoing=streams.at(-1),initialGain=outgoing.gain.value;
   engine.setLoop('score','music.action.cave',{fade:3});
   // The old 180 ms cut would have silenced this recording already.
   await sleep(1000);
   const midFadeOut=outgoing.gain.value;
   const oldStillPlaying=!outgoing.media.paused;
   await waitForScore('music.action.cave');
   const incoming=streams.at(-1);
   await sleep(800);
   const midFadeIn=incoming.gain.value;
   const oldStopped=outgoing.media.paused;
   await sleep(2400);
   const finalGain=incoming.gain.value;
   const fadeOutDuration=outgoing.ramps.at(-1).duration;
   const fadeInDuration=incoming.ramps[0].duration;
   // Request several score changes while the outgoing track is still fading.
   engine.setLoop('score','music.area.cave',{fade:1});
   await sleep(150);
   engine.setLoop('score','music.boss.gatekeeper',{fade:1});
   await sleep(150);
   engine.setLoop('score','music.boss.gatekeeper.phase2',{fade:1});
   await waitForScore('music.boss.gatekeeper.phase2');
   await sleep(1200);
   clearInterval(observe);const after=engine.getState();engine.dispose();
   return {far,close,centered,before,maxScoreVoices:max,maxAudible,initialGain,midFadeOut,oldStillPlaying,midFadeIn,oldStopped,finalGain,fadeOutDuration,fadeInDuration,after};
 });
 console.log(viewport.width,JSON.stringify(check));
 assert.equal(check.far,0);assert.equal(check.close,1);assert(Math.abs(check.centered-.5)<.015,'Character not centered');
 assert.equal(check.maxScoreVoices,1);assert.equal(check.after.musicVoices,1);assert.equal(check.after.cacheBytes,0);
 assert.equal(check.maxAudible,1,'two scores became audible at once');
 assert(check.oldStillPlaying&&check.midFadeOut>0.1&&check.midFadeOut<check.initialGain,'outgoing score must fade gradually');
 assert(check.oldStopped&&check.midFadeIn>0.05&&check.midFadeIn<check.finalGain,'incoming score must fade gradually');
 assert(check.fadeOutDuration>2.95&&check.fadeInDuration>2.95,'both fades must honor the requested duration');
 assert(check.before.streamingVoices>=1);assert.deepEqual(errors,[]);
 await page.close();
}
}finally{await browser?.close();if(server)server.kill()}
