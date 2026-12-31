import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const port=6358, base='http://127.0.0.1:'+port;
const server=spawn(process.execPath,['scripts/dev.js'],{env:{...process.env,PORT:String(port)},stdio:'inherit'});
let browser;
try {
  for(let i=0;i<80;i++){try{if((await fetch(base)).ok)break}catch{} await new Promise(r=>setTimeout(r,100))}
  browser=await chromium.launch({headless:true,channel:'chrome'});
  for(const viewport of [{width:1440,height:900},{width:390,height:844}]){
    const page=await browser.newPage({viewport});
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.goto(base + '/dev');
    await page.waitForFunction(()=>document.querySelector('#scene')?.width>0);
    await page.locator('#scene').click({position:{x:100,y:100}});
    await page.waitForFunction(async()=>(await import('/src/audio/engine.js')).audio.getState().unlocked);
    await page.evaluate(()=>document.querySelector('#pause-panel').showModal());
    assert.equal(await page.locator('#audio-settings').getAttribute('open'), '');
    await page.locator('#audio-settings summary').click();
    assert.equal(await page.locator('#audio-settings').getAttribute('open'), null);
    await page.locator('#audio-settings summary').click();
    await page.locator('#audio-music').fill('37');
    assert.equal(await page.locator('output[for="audio-music"]').textContent(),'37%');
    await page.locator('#audio-muted').check();
    assert.equal(await page.evaluate(async()=>(await import('/src/audio/engine.js')).audio.getSettings().music),.37);
    assert.equal(await page.evaluate(async()=>(await import('/src/audio/engine.js')).audio.getSettings().muted),true);
    await page.reload();
    await page.waitForFunction(()=>document.querySelector('#scene')?.width>0);
    await page.evaluate(()=>document.querySelector('#pause-panel').showModal());
    assert.equal(await page.locator('#audio-music').inputValue(),'37');
    assert.equal(await page.locator('output[for="audio-music"]').textContent(),'37%');
    assert.equal(await page.locator('#audio-muted').isChecked(),true);
    await page.locator('#audio-muted').uncheck();
    const result=await page.evaluate(async()=>{
      const {createAudioEngine}=await import('/src/audio/engine.js');
      // In-memory PCM test fixture, not shipped as a game asset.
      const samples=22050, buffer=new ArrayBuffer(44+samples*2), v=new DataView(buffer);
      const str=(o,s)=>[...s].forEach((c,i)=>v.setUint8(o+i,c.charCodeAt(0)));
      str(0,'RIFF');v.setUint32(4,36+samples*2,true);str(8,'WAVE');str(12,'fmt ');
      v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);
      v.setUint32(24,22050,true);v.setUint32(28,44100,true);v.setUint16(32,2,true);v.setUint16(34,16,true);
      str(36,'data');v.setUint32(40,samples*2,true);
      for(let i=0;i<samples;i++)v.setInt16(44+2*i,Math.round(Math.sin(i*Math.PI*2*220/22050)*1000),true);
      const cue={bus:'music',files:['fixture/test.wav']};
      // This fixture exists only in the fetcher, not at a streamable URL.
      const engine=createAudioEngine({mediaFactory:null,registry:{a:cue,b:cue,hit:{...cue,bus:'sfx',radius:100}},fetcher:async()=>new Response(buffer.slice(0))});
      const wait=ms=>new Promise(r=>setTimeout(r,ms));
      const unlocked=await engine.unlock();
      engine.setLoop('score','a',{fade:.05});await wait(200);
      const first=engine.getState();
      engine.setLoop('score','b',{fade:.05});await wait(200);
      const second=engine.getState();
      engine.setListener({x:0,y:0,underwater:true});
      const distant=await engine.play('hit',{position:{x:200,y:0}});
      const nearby=await engine.play('hit',{position:{x:10,y:0}});
      const duplicate=await engine.play('hit',{position:{x:10,y:0}});
      engine.setLoop('score',null,{fade:.05});await wait(200);
      const stopped=engine.getState();
      engine.setSettings({muted:true});const muted=await engine.play('hit');
      engine.dispose();
      return {unlocked,first,second,distant,nearby,duplicate,stopped,muted};
    });
    assert.equal(result.unlocked,true);
    assert.equal(result.first.layers[0].playing,true);
    assert.equal(result.second.layers[0].id,'b');
    assert.equal(result.second.layers[0].playing,true);
    assert.equal(result.second.voices,1);
    assert.equal(result.distant,false);
    assert.equal(result.nearby,true);
    assert.equal(result.duplicate,false);
    assert.equal(result.stopped.layers[0].playing,false);
    assert.equal(result.muted,false);
    assert.deepEqual(errors,[]);
    console.log('PASS',viewport.width,viewport.height,'unlock, persisted controls, native decode, crossfade, spatial cutoff, cooldown, mute');
    await page.goto(base+'/start/');
    await page.locator('#game-options').click();
    await page.waitForFunction(async()=>{const {audio}=await import('/src/audio/engine.js');return audio.getState().unlocked && audio.getState().layers.some(l=>l.id==='music.menu');});
    assert.deepEqual(errors,[]);
    console.log('PASS',viewport.width,viewport.height,'main menu audio initialization');
    await page.close();
  }
}finally{await browser?.close();server.kill();}
