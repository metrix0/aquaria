import assert from 'node:assert/strict';
import { chromium } from 'playwright';
const browser = await chromium.launch({headless:true,...(process.env.AQUARIA_CHROMIUM ? { executablePath:process.env.AQUARIA_CHROMIUM } : {channel:'chrome'}),args:['--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows']});
const base='http://localhost:'+(process.env.PORT ?? 6002), invite='11111111-1111-4111-8111-111111111111';
const benchmark = process.argv.includes('--benchmark');
const stress = process.argv.includes('--stress');
const ctx=await browser.newContext({viewport:{width:1440,height:900}});
const mock=`
globalThis.supabase={createClient(){
 const snapshot={id:'${invite}',topic:'mp-test',age:0,worldVersion:2,revision:0,tiles:[]};
 return {
  rpc(name){return {abortSignal:async()=>({data:name==='aquaria_opening_world'?null:snapshot,error:null})}},
  channel(topic){
   const handlers=new Map(), bc=new BroadcastChannel(topic);
   bc.onmessage=({data})=>handlers.get(data.event)?.({payload:data.payload});
   return {on(_,filter,fn){handlers.set(filter.event,fn);return this;},subscribe(fn){queueMicrotask(()=>fn('SUBSCRIBED'));return this;},
    async send(msg){
     if(globalThis.measure) measure.bytes += new TextEncoder().encode(JSON.stringify(msg)).length;
     bc.postMessage(msg);return 'ok';
    },close(){bc.close();}};
  },
  async removeChannel(ch){ch.close();}
 };
}};
`;
const failures=[];

// Run with --benchmark against the local build. Focus each page separately
// because Chrome can throttle animation frames in background tabs.
async function sample(page, role, walk = false, simultaneous = false) {
  if (!simultaneous) {
    await page.bringToFront();
    await page.waitForTimeout(1500);
  }
  const capture = page.evaluate(async simultaneous => {
    const { performanceStats, game } = __mpTest;
    const original = performanceStats.sample;
    const frames = [];
    const start = game.elapsed;
    if (document.hidden) throw new Error('Cannot sample a hidden page');
    globalThis.measure = {bytes:0};
    performanceStats.sample = (now, update, draw, coords) => {
      frames.push({now, update, draw, x:game.player.x, remote:game.wayfarerPeers?.[0]?.x});
      original(now, update, draw, coords);
    };
    if (simultaneous) await new Promise(resolve => { measure.stop = resolve; });
    else await new Promise(resolve => setTimeout(resolve, 5500));
    performanceStats.sample = original;
    const {bytes} = globalThis.measure;
    delete globalThis.measure;
    if (frames.length < 2 || game.elapsed === start) throw new Error('Game was not advancing');
    const seconds = (frames.at(-1).now - frames[0].now) / 1000;
    const gaps = frames.slice(1).map((f,i) => f.now-frames[i].now);
    const positions = frames.map(f => f.x);
    const peers = frames.map(f => f.remote).filter(Number.isFinite);
    const quantile = (values, p) => +values.sort((a,b) => a-b)[Math.ceil(values.length*p)-1].toFixed(1);
    const mean = key => +(frames.reduce((total, frame) => total + frame[key], 0) / frames.length).toFixed(2);
    const canvas = document.getElementById('scene');
    return {
      viewport: [innerWidth, innerHeight],
      canvas: [canvas.width, canvas.height],
      fps: +((frames.length-1)/seconds).toFixed(1),
      // Browser rasterization can continue after draw returns. Keep the
      // callback timings separate from actual gaps between frames.
      meanUpdateMs: mean('update'),
      meanDrawMs: mean('draw'),
      p95UpdateMs: quantile(frames.map(f => f.update), .95),
      p95DrawMs: quantile(frames.map(f => f.draw), .95),
      p95WorkMs: quantile(frames.map(f => f.update + f.draw), .95),
      p95FrameMs: quantile(gaps, .95),
      p99FrameMs: quantile(gaps, .99),
      maxFrameMs: +Math.max(...gaps).toFixed(1),
      // Allow for timestamp rounding around a 16.67 ms refresh.
      over17ms: gaps.filter(gap => gap > 17).length,
      over50ms: gaps.filter(gap => gap > 50.5).length,
      seconds: +seconds.toFixed(2),
      frames: gaps.length,
      peerMovement: peers.length ? Math.max(...peers) - Math.min(...peers) : 0,
      movement: Math.max(...positions) - Math.min(...positions),
      outgoingBytes: bytes,
    };
  }, simultaneous);
  if (walk) {
    for (const key of ['d', 'a', 'd', 'a']) {
      await page.keyboard.down(key);
      try {
        if (key === 'd') await page.keyboard.press('Space');
        await page.waitForTimeout(950);
      } finally {
        await page.keyboard.up(key);
      }
    }
  }
  const stats = await capture;
  console.log(role, stats);
  if (walk || simultaneous) assert.ok(stats.movement > 10, 'The walking sample must move the camera');
  if (simultaneous) assert.ok(stats.peerMovement > 10, 'The other player must move on this client');
}

// --stress samples both clients over the same input sequence. Keep swimming
// through hits so a downed player cannot turn a busy section into an idle one.
async function stressRoom(host, guest, touch) {
  const both = [host, guest];
  await host.evaluate(() => __mpTest.ui.close('room-panel'));
  await Promise.all(both.map(async page => {
    await page.waitForFunction(() => __mpTest.game.wayfarerPeers?.length === 1);
    await page.evaluate(() => Object.assign(__mpTest.game.player, {infinityHealth:true, infinityBreath:true}));
  }));
  const points = await guest.evaluate(() => ['KeyA', 'KeyD'].map(code => {
    const button = document.querySelector('[data-hold="' + code + '"]');
    const box = button.getBoundingClientRect();
    const point = { x:box.x + box.width/2, y:box.y + box.height/2 };
    if (!box.width || !button.contains(document.elementFromPoint(point.x, point.y))) throw new Error('Touch control hidden');
    return point;
  }));
  const capture = Promise.all(both.map((page, i) => sample(page, i ? 'Guest moving' : 'Host moving', false, true)));
  const drive = async () => {
    await Promise.all(both.map(p => p.waitForFunction(() => !!globalThis.measure?.stop)));
    try {
      for (let i = 0; i < 28; i++) {
        const key = i % 2 ? 'a' : 'd';
        await host.keyboard.down(key);
        await touch.send('Input.dispatchTouchEvent', { type:'touchStart', touchPoints:[points[i % 2]] });
        if (key === 'd') await host.keyboard.press('Space');
        await host.waitForTimeout(1050);
        await host.keyboard.up(key);
        await touch.send('Input.dispatchTouchEvent', { type:'touchEnd', touchPoints:[] });
      }
      await host.waitForTimeout(1800);
    } finally {
      await Promise.all(both.map(page => page.evaluate(() => {
        Object.assign(__mpTest.game.player, {infinityHealth:false, infinityBreath:false});
        measure.stop();
      })));
    }
  };
  await Promise.all([capture, drive()]);
}

try {
 if (benchmark || stress) {
   const session = await browser.newBrowserCDPSession();
   const { gpu } = await session.send('SystemInfo.getInfo');
   await session.detach();
   console.log('Local multiplayer with simulated transport', {
     chromium: browser.version(), renderer: gpu.devices[0]?.deviceString,
     compositing: gpu.featureStatus?.gpu_compositing, simultaneous: stress,
   });
 }
 await ctx.route('**/src/config.js',r=>r.fulfill({contentType:'application/javascript',body:"export const config={url:'https://mock.invalid',publishableKey:'sb_publishable_test'};"}));
 await ctx.route('**/vendor/supabase.js',r=>r.fulfill({contentType:'application/javascript',body:mock}));
 await ctx.route('**/src/game.js',async r=>{const response=await r.fetch();const body=await response.text();await r.fulfill({response,body:body+'\n;globalThis.__mpTest={get game(){return game;},get room(){return room;},get hosting(){return hosting;},enterRoom,ui,performanceStats};'});});
 const host=await ctx.newPage(),guest=await ctx.newPage();
 for(const p of [host,guest])p.on('pageerror',e=>{failures.push(e.message);console.error('PAGE ERROR',e.message);});
 await guest.setViewportSize({width:390,height:844});
 const touch = stress && await ctx.newCDPSession(guest);
 if (stress) await touch.send('Emulation.setTouchEmulationEnabled', {enabled:true, maxTouchPoints:5});
 await host.goto(base+'/dev');await host.waitForFunction(()=>!!globalThis.__mpTest);
 if (benchmark) await sample(host, 'Solo');
 await host.evaluate(()=>__mpTest.enterRoom());
 await host.waitForFunction(()=>__mpTest.hosting&&!!__mpTest.room);
 await guest.goto(base+'/#room='+invite);
 await guest.waitForFunction(()=>!!globalThis.__mpTest?.room);
 await guest.waitForFunction(()=>__mpTest.game.world.mobs.some(m=>m.kind==='gatekeeper'));
 if (benchmark) {
   await host.evaluate(()=>__mpTest.ui.close('room-panel'));
   await host.waitForFunction(()=>__mpTest.game.wayfarerPeers.length===1);
   await sample(host, 'Host');
   await sample(guest, 'Guest');
   await sample(host, 'Host moving with guest connected', true);
 }
 if (stress) await stressRoom(host, guest, touch);
 const pos=await host.evaluate(()=>{const m=__mpTest.game.world.mobs.find(m=>m.kind==='gatekeeper');return {x:m.x,y:m.y,hp:m.health,id:m.id};});
 await host.evaluate(p=>{const g=__mpTest.game;Object.assign(g.player,{x:p.x-30,y:p.y-30,godMode:true});g.world.mobs.find(m=>m.id===p.id).awakened=true;},pos);
 await guest.evaluate(p=>Object.assign(__mpTest.game.player,{x:p.x+30,y:p.y-30,godMode:true}),pos);
 await guest.waitForFunction(id=>__mpTest.game.world.mobs.find(m=>m.id===id)?.awakened,pos.id);
 await host.waitForTimeout(450);
 if (benchmark) await sample(host, 'Host during Gatekeeper fight');
 const hit=async(p,damage,id)=>p.evaluate(async({damage,id})=>{const {damageMob}=await import('/src/gameplay/mobs.js');const g=__mpTest.game;damageMob(g.world,g.world.mobs.find(m=>m.id===id),damage,0,0,g.effects,{attacker:g.player});},{damage,id});
 await hit(host,3,pos.id);await hit(guest,4,pos.id);
 await host.waitForFunction(({id,hp})=>__mpTest.game.world.mobs.find(m=>m.id===id)?.health===hp-7,pos);
 await guest.waitForFunction(({id,hp})=>__mpTest.game.world.mobs.find(m=>m.id===id)?.health===hp-7,pos);
 await hit(guest,pos.hp,pos.id);
 await host.waitForFunction(()=>__mpTest.game.world.gatekeeperDefeated);
 await guest.waitForFunction(()=>__mpTest.game.world.gatekeeperDefeated&&!__mpTest.game.world.mobs.some(m=>m.kind==='gatekeeper'));
 for(const p of [host,guest]) await p.waitForFunction(id=>{const g=__mpTest.game;return g.classes.claimed.includes(id)||g.world.soulRewards?.some(r=>r.id===id);},pos.id);
 console.log('Desktop host and mobile guest: shared gatekeeper damage, death and souls passed');
 const maw=await host.evaluate(()=>{
   const m=__mpTest.game.world.mobs.find(m=>m.kind==='geode-maw');
   return {id:m.id,x:m.x,y:m.y,hp:m.health};
 });
 for (const p of [host,guest]) {
   await p.evaluate(({maw,offset})=>{
     const player=__mpTest.game.player;
     Object.assign(player,{x:maw.x+offset,y:maw.y-player.height,dx:0,dy:0,godMode:false});
   },{maw,offset:p===host?-230:90});
 }
 for (const p of [host,guest]) await p.waitForFunction(id=>__mpTest.game.world.mobs.find(m=>m.id===id)?.awakened,maw.id);
 await hit(guest,Math.ceil(maw.hp/2),maw.id);
 for (const p of [host,guest]) await p.waitForFunction(({id,hp})=>{
   const mob=__mpTest.game.world.mobs.find(m=>m.id===id);
   return mob?.mawHot && mob.health===Math.floor(hp/2);
 },maw);
 await hit(host,maw.hp,maw.id);
 for (const p of [host,guest]) await p.waitForFunction(id=>{
   const g=__mpTest.game;
   return g.world.harvested.has(id) && !g.world.mobs.some(m=>m.id===id) &&
     (g.classes.claimed.includes(id)||g.world.soulRewards?.some(r=>r.id===id));
 },maw.id);
 console.log('Geode Maw: guest activation, enrage, shared health and souls passed');
 const kraken=await host.evaluate(()=>{const m=__mpTest.game.world.mobs.find(m=>m.kind==='kraken');return {id:m.id,x:m.x,y:m.y,hp:m.health};});
 for(const p of [host,guest]) await p.evaluate(k=>Object.assign(__mpTest.game.player,{x:k.x-80,y:k.y,godMode:true}),kraken);
 await host.waitForTimeout(500);
 await hit(host,3,kraken.id);await hit(guest,4,kraken.id);
 await host.waitForFunction(({id,hp})=>__mpTest.game.world.mobs.find(m=>m.id===id)?.health===hp-7,kraken);
 await guest.waitForFunction(({id,hp})=>__mpTest.game.world.mobs.find(m=>m.id===id)?.health===hp-7,kraken);
 await hit(guest,kraken.hp,kraken.id);
 await host.waitForFunction(()=>__mpTest.game.world.krakenDefeated);
 await guest.waitForFunction(()=>__mpTest.game.world.krakenDefeated);
 for(const p of [host,guest]) await p.waitForFunction(id=>{const g=__mpTest.game;return g.classes.claimed.includes(id)||g.world.soulRewards?.some(r=>r.id===id);},kraken.id);
 console.log('Kraken: shared HP, permanent defeat and souls passed');
 await guest.reload();
 await guest.waitForFunction(()=>!!globalThis.__mpTest?.room);
 await guest.waitForFunction(()=>__mpTest.game.world.krakenDefeated&&__mpTest.game.world.gatekeeperDefeated);
 await guest.waitForFunction(id=>__mpTest.game.world.harvested.has(id) && !__mpTest.game.world.mobs.some(m=>m.id===id),maw.id);
 console.log('Guest reload: all three permanent defeats preserved');
 assert.deepEqual(failures,[]);
} finally {await browser.close();}
