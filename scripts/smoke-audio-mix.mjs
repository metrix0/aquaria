// Run after npm run build. Optional first argument targets an existing dev server.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';
const base = process.argv[2] || 'http://127.0.0.1:6428';
const server = !process.argv[2] && spawn(process.execPath, ['scripts/dev.js'], {
  env: { ...process.env, PORT: '6428' }, stdio: 'inherit',
});
let browser;
try {
  for (let i=0; i<100; i++) {
    try { if ((await fetch(base)).ok) break; } catch {}
    await new Promise(r=>setTimeout(r,100));
  }
  browser = await chromium.launch({ channel: 'chrome', headless: true });
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('response', r => { if (r.status() >= 400 && r.url().includes('/assets/audio/')) errors.push(r.url()); });
  await page.route('**/mix-test', route => route.fulfill({contentType:'text/html',body:'<button>Start</button>'}));
  await page.goto(base + '/mix-test');
  await page.locator('button').click();
  await page.exposeFunction('report', data => console.log(JSON.stringify(data)));
  await page.evaluate(async () => {
    const { createAudioEngine } = await import('/src/audio/engine.js');
    const { catalog } = await import('/src/audio/catalog.js');
    const { bossIds } = await import('/src/audio/director.js');
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    const ctx = new AudioContext();
    const worklet = `class Meter extends AudioWorkletProcessor {
      constructor(){super();this.reset();this.port.onmessage=()=>{this.port.postMessage([this.peak,this.sum,this.count]);this.reset()}}
      reset(){this.peak=0;this.sum=0;this.count=0}
      process([input]) {
        for(const samples of input) for(const v of samples){
          this.peak=Math.max(this.peak,Math.abs(v));this.sum+=v*v;this.count++;
        }
        return true;
      }
    } registerProcessor('meter',Meter)`;
    const url = URL.createObjectURL(new Blob([worklet], {type:'text/javascript'}));
    await ctx.audioWorklet.addModule(url);
    URL.revokeObjectURL(url);
    const meter = new AudioWorkletNode(ctx,'meter');
    const compressor = ctx.createDynamicsCompressor.bind(ctx);
    ctx.createDynamicsCompressor = () => { const node = compressor(); node.connect(meter); return node; };
    const measure = () => new Promise(resolve => {
      meter.port.onmessage = ({data:[peak,sum,n]}) => resolve({
        peak: +peak.toFixed(4), rms: +(10*Math.log10(Math.max(1e-12,sum/Math.max(1,n)))).toFixed(1), samples:n,
      });
      meter.port.postMessage('read');
    });
    const engine = createAudioEngine({contextFactory:()=>ctx, random:()=>.37});
    engine.setSettings({master:1,music:1,ambience:1,sfx:1,ui:1,muted:false});
    if (!await engine.unlock()) throw Error('unlock failed');
    const loop = (name,id) => engine.setLoop(name,id,{fade:.15});
    const check = async (name,id) => {
      for(let i=0;i<100;i++){
        const state=engine.getState();
        if(state.musicVoices>1) throw Error('Overlapping scores');
        if(state.layers.some(l=>l.name===name && l.id===id && l.playing)) return;
        await sleep(40);
      }
      throw Error('Missing '+id);
    };
    const play = async id => {
      if (!catalog[id] || !await engine.play(id)) throw Error('Failed cue '+id);
    };
    const sample = async name => {
      const reading=await measure();
      await window.report({name,...reading});
      if(!reading.samples || reading.rms < -75 || reading.peak >= 1) throw Error('Invalid output '+name);
    };
    const areas=Object.keys(catalog).filter(id=>id.startsWith('ambience.area.')).map(id=>id.slice(14));
    for(const area of areas) {
      const bed='ambience.area.'+area, score='music.area.'+area;
      loop('score',score); loop('environment',bed);
      await Promise.all([check('score',score),check('environment',bed)]);
      await sleep(300); await measure(); await sleep(1450); await sample(area);
    }
    for(const id of Object.keys(catalog).filter(id=>id.startsWith('music.action.') || id.endsWith('.night') || id==='music.menu')){
      loop('score',id);
      await check('score',id); await measure(); await sleep(850); await sample(id);
    }
    for(const id of bossIds) for(const phase of ['', '.phase2']){
      const score='music.boss.'+id+phase;
      loop('score',score);
      await check('score',score);
      await measure();
      if(!phase) await play('sfx.boss.'+id+'.intro');
      await sleep(650);await sample(score);
    }
    for(const area of ['ocean','sailing']){
      loop('score','music.action.'+area); loop('environment','ambience.area.'+area);
      loop('weather','ambience.rain');
      if(area==='sailing'){loop('raft','sfx.raft.creaks');loop('leak','sfx.raft.leak.loop');}
      await check('score','music.action.'+area);
      await sleep(350); await measure();
      for(let i=0;i<24;i++){
        const cues=['sfx.movement.swim.'+(area==='ocean'?'stroke':'surface')];
        if(i%3===0)cues.push('sfx.movement.bubbles');
        if(i%4===0)cues.push('sfx.ui.hotbar');
        if(i%6===1)cues.push('sfx.combat.melee.spear.hit','sfx.combat.melee.spear.swing');
        if(i%8===2)cues.push('sfx.items.use.breath-flask','sfx.movement.water-enter');
        await Promise.all(cues.map(play)); await sleep(335);
      }
      await sample(area+' storm + movement + combat + UI');
    }
    engine.setSettings({muted:true});await sleep(450);await measure();await sleep(300);
    const silence=await measure();
    if(silence.peak>0.0001) throw Error('mute failed');
    engine.setSettings({muted:false});await sleep(500);await sample('unmute');
    engine.dispose();
  });
  assert.deepEqual(errors,[]);
} finally {
  await browser?.close();
  if(server) server.kill();
}
