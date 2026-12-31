import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const target=process.argv.slice(2).find(arg=>arg.startsWith('http'));
const base=target||'http://127.0.0.1:6433';
const server=target ? null : spawn(process.execPath,['scripts/dev.js'],{env:{...process.env,PORT:'6433'},stdio:'inherit'});
const browser=await chromium.launch({headless:true,channel:'chrome'});
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const context=await browser.newContext({hasTouch:process.argv.includes('--mobile'),isMobile:process.argv.includes('--mobile')});
const errors=[];
async function open(width=1280,path='/dev'){
 const page=await context.newPage();
 await page.setViewportSize({width,height:820});
 page.on('pageerror',e=>errors.push(e.message));
 page.on('response',r=>{if(r.url().includes('/assets/audio/')&&r.status()>=400)errors.push(r.url())});
 await page.addInitScript(()=>{
   localStorage.setItem('aquaria.audio.v1',JSON.stringify({mixVersion:2,master:1,music:1,sfx:1,ui:1,ambience:1}));
   const connect=AudioNode.prototype.connect;
   const meters=new Map(),paths=new Map();
   function meter(node){
     const m=node.context.createAnalyser();m.fftSize=2048;connect.call(node,m);
     const a=new Float32Array(m.fftSize);
     return ()=>{m.getFloatTimeDomainData(a);let sum=0;for(const v of a)sum+=v*v;return +Math.sqrt(sum/a.length).toFixed(5)};
   }
   AudioNode.prototype.connect=function(to,...args){
     if(this instanceof MediaElementAudioSourceNode){
       const file=this.mediaElement.src.split('/assets/audio/')[1];
       if(/^(boss-music|action|exploration|special)/.test(file)){
         paths.set(to,file);meters.set(to,{file,read:meter(to),el:this.mediaElement});
       }
     }
     if(paths.has(this))window.readMusic=meter(to);
     if(to instanceof AudioDestinationNode)window.readMix=meter(this);
     return connect.call(this,to,...args);
   };
   window.report=()=>({mix:window.readMix?.(),music:window.readMusic?.(),files:[...meters.values()].filter(v=>v.read()>.0001).map(v=>v.file)});
   window.overlap=[];
   window.pauseMusic=()=>{for(const v of meters.values())if(!v.el.paused)v.el.pause()};
   setInterval(()=>{const snap=window.report();if(snap.files.length>1&&window.overlap.length<3)window.overlap.push(snap.files)},20);
 });
 await page.route('**/src/game.js',async route=>{const response=await route.fetch();await route.fulfill({response,body:await response.text()+'\n;window.qa={get game(){return game},updateCamera,audio,bosses,teleportPlayer};'})});
 await page.goto(base+path);
 if(path==='/dev')await page.waitForFunction(()=>window.qa);
 await page.keyboard.press('Digit2');
 return page;
}
async function log(page,tag){
 const data=await page.evaluate(()=>{const q=window.qa,g=q?.game,m=g?.world.mobs.find(m=>m.kind==='gatekeeper');return {...window.report(),hidden:document.hidden,overlap:window.overlap,score:q?.audio.getState().layers.find(l=>l.name==='score'),boss:q?.bosses.encounter?.id,gate:m&&[m.health,m.awakened,m.gatePhase],y:g?.player.y}});
 console.log(tag,JSON.stringify(data));return data;
}
async function gate(page){
 await page.evaluate(async()=>{
   const {game:g,updateCamera}=window.qa,{TILE,WEST_EXTENSION}=await import('/src/world/generation.js');
   Object.assign(g.player,{x:(WEST_EXTENSION+53.5)*TILE,y:345*TILE-g.player.height,dx:0,dy:0,flightOrigin:null,infinityHealth:true});
   updateCamera(0,true);
 });
}

async function verify(page,id,phase2=false){
 const file='boss-music/'+id+(phase2?'-phase2':'')+'.ogg';
 try{
   await page.waitForFunction(file=>{
     const r=window.report();
     return r.files.includes(file)&&r.mix>.002&&r.music>.002;
   },file,{timeout:7000});
 }catch(e){await log(page,'missing '+file);throw e;}
 await wait(1000);
 const r=await log(page,file);
 assert.deepEqual(r.files,[file]);
 assert.deepEqual(r.overlap,[]);
 assert(r.mix>.002&&r.music>.002);
}
try{
 const page=await open(process.argv.includes('--mobile')?390:1280);
 await wait(1500);
 await gate(page);
 await verify(page,'gatekeeper');
 await page.evaluate(()=>window.pauseMusic());
 await verify(page,'gatekeeper');
 await page.evaluate(()=>{const m=qa.game.world.mobs.find(m=>m.kind==='gatekeeper');m.health=m.maxHealth*.4});
 await verify(page,'gatekeeper',true);
 await page.evaluate(()=>{const p=qa.game.player;p.flightOrigin={x:p.x,y:p.y}});
 await verify(page,'gatekeeper',true);
 const other=await open(1024,'/start/');
 await wait(1800);
 const first=await log(page,'sidelined'),second=await log(other,'menu');
 assert.equal(first.mix,0);assert(second.mix>.001);
 await other.close();await page.bringToFront();
 await verify(page,'gatekeeper',true);
 await page.evaluate(()=>{qa.game.player.flightOrigin=null});
 for(const id of ['false-warden','false-wayfarer','false-scholar','temple-guardian','temple-priest','jade-serpent','captain-ghost','bone-parasite','kraken']){
   const result=await page.evaluate(async id=>{
     const {spawnEnemyNear}=await import('/src/gameplay/enemy-spawner.js');
     const {game:g,updateCamera}=qa;
     const {WEST_EXTENSION,TILE,WATER}=await import('/src/world/generation.js');
     const p=g.player;
     g.world.mobs=[];g.world.gatekeeperGrab=null;
     Object.assign(p,{x:(WEST_EXTENSION+53)*TILE,y:169,dx:0,dy:0,infinityHealth:true,infinityBreath:true,flightOrigin:null});
     if(['bone-parasite','kraken','captain-ghost'].includes(id)){p.x=(WEST_EXTENSION+150)*TILE;p.y=WATER+110}
     updateCamera(0,true);
     const result=spawnEnemyNear(g.world,p,id==='captain-ghost'?'ghost':id);
     window.b=result.mob;
     return [result.error,b?.kind,b?.health,b?.maxHealth];
   },id);
   assert(!result[0],id+': '+result[0]);
   await verify(page,id);
   await page.evaluate(()=>{if(b)b.health=b.maxHealth*.35});
   await verify(page,id,true);
 }

 assert.deepEqual(errors,[]);
}finally{await browser.close();server?.kill()}
