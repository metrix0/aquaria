import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { chromium } from 'playwright';
const base = process.argv[2] ?? 'http://127.0.0.1:6412';
const server = !process.argv[2] && spawn(process.execPath, ['scripts/dev.js'], { env: {...process.env, PORT:'6412'}, stdio:'inherit' });
let browser;
try {
  for(let i=0;i<100;i++){try {if((await fetch(base)).ok) break;}catch{} await new Promise(r=>setTimeout(r,100));}
  browser=await chromium.launch({headless:true,channel:'chrome'});
  for(const viewport of [{width:1440,height:900},{width:390,height:844}]) {
    const page=await browser.newPage({viewport,hasTouch:viewport.width<500,isMobile:viewport.width<500});
    const errors=[], requests=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('response',r=>{if(r.url().includes('/assets/audio/'))requests.push([r.status(),r.url().split('/assets/audio/')[1]]);});
    await page.addInitScript(()=>{
      const connect=AudioNode.prototype.connect;
      AudioNode.prototype.connect=function(to,...args){
        if(to instanceof AudioDestinationNode){
          const analyser=this.context.createAnalyser(); analyser.fftSize=2048;
          connect.call(this,analyser); window.__audioOutput=analyser;
        }
        return connect.call(this,to,...args);
      };
      window.__rms=()=>{const a=window.__audioOutput;if(!a)return 0; const samples=new Float32Array(a.fftSize);a.getFloatTimeDomainData(samples);return Math.sqrt(samples.reduce((s,v)=>s+v*v,0)/samples.length);};
    });
    for(const [path,selector] of [['/start/','#game-options'],['/dev','#scene']]) {
      await page.goto(base+path);
      await page.locator(selector).click({position:{x:20,y:20}});
      await page.waitForFunction(async()=>{const a=(await import('/src/audio/engine.js')).audio;return a.getState().layers.some(l=>l.name==='score'&&l.playing) && window.__rms()>.001;},{},{timeout:20000});
      if(selector==='#scene') {await page.keyboard.press('Digit2');await page.keyboard.press('Tab');await page.waitForTimeout(500);await page.keyboard.press('Tab');await page.keyboard.down('d');await page.waitForTimeout(1000);await page.keyboard.up('d');}
      const report=await page.evaluate(async()=>{const {audio}=await import('/src/audio/engine.js');let rms=0;for(let i=0;i<16;i++){rms=Math.max(rms,window.__rms());await new Promise(r=>setTimeout(r,100));}return {rms,state:audio.getState()};});
      console.log(viewport.width,path,JSON.stringify(report));
      assert(report.rms>.001,'Master output is silent');
      assert.equal(report.state.musicVoices,1,'More than one music voice (or no score)');
      assert(report.state.streamingVoices >= 1,'Long music loops not streamed');
      const background = await page.evaluate(async()=>{
        const {audio}=await import('/src/audio/engine.js');
        audio.setHidden(true);
        let rms=0;for(let i=0;i<10;i++){rms=Math.max(rms,window.__rms());await new Promise(r=>setTimeout(r,100));}
        audio.setHidden(false);
        return {rms,state:audio.getState()};
      });
      assert(background.rms>.001,'Background tab muted the continuous music');
      assert.equal(background.state.musicVoices,1);
      assert.deepEqual(errors,[]);
      assert(requests.every(([status])=>status===200||status===206||status===304),JSON.stringify(requests));
    }
    console.log('Audio requests:',JSON.stringify(requests));
    await page.close();
  }
} finally {await browser?.close();if(server)server.kill();}
