import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { chromium } from 'playwright';
const port=61743, base='http://127.0.0.1:'+port;
const server=spawn(process.execPath,['scripts/dev.js'],{env:{...process.env,PORT:String(port)},stdio:'inherit'});
let browser;
try{
 for(let i=0;i<60;i++){try{if((await fetch(base)).ok)break;}catch{} await new Promise(r=>setTimeout(r,100));}
 browser=await chromium.launch({headless:true,...(process.env.AQUARIA_CHROMIUM ? {executablePath:process.env.AQUARIA_CHROMIUM} : {channel:'chrome'})});
 const html=(await readFile('dist/index.html','utf8')).replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'');
 for(const viewport of [{width:1440,height:900},{width:390,height:844}]){
  const page=await browser.newPage({viewport});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.route(base+'/',r=>r.fulfill({contentType:'text/html',body:html}));
  await page.goto(base);
  await page.evaluate(async()=>{
   const {createCraftingUi}=await import('/src/crafting-ui.js');
   const {createInventoryUi}=await import('/src/inventory-ui.js');
   const {createGame,craftItem,useUtilityItem,stepGame}=await import('/src/gameplay/simulation.js');
   const {encodeSave,decodeSave}=await import('/src/save.js');
   const {CORAL_OPEN_ID}=await import('/src/world/ocean-layout.js');
   let game=createGame(); game.inventory.hotbar.fill(null); game.inventory.backpack.fill(null);
   for(const [id,n] of [['wood',30],['rope-bundle',3],['iron',2],['cloth',4]])game.inventory.add(id,n);
   const panel=document.querySelector('#backpack-panel');
   panel.dataset.pane='craft';
   let craft,station='workbench';
   const inv=createInventoryUi(panel,{getInventory:()=>game.inventory,getAddon:()=>null,onSelect:()=>{},getChest:()=>[]});
   craft=createCraftingUi(panel,{makeItem:r=>{const ok=craftItem(game,r,station); if(ok){game=createGame(decodeSave(encodeSave(game)));craft.render(game,station);}return ok;}});
   window.qa={game:()=>game,complete(i){if(i===0)game.world.krakenDefeated=true;if(i===1)game.world.gatekeeperDefeated=true;if(i===2)game.world.harvested.add(CORAL_OPEN_ID);stepGame(game,{},1/60);inv.render(0);},learn(id){const slot=game.inventory.backpack.findIndex(s=>s?.id===id);if(slot>=0){game.inventory.hotbar[5]=game.inventory.backpack[slot];game.inventory.backpack[slot]=null;}const n=game.inventory.hotbar.findIndex(s=>s?.id===id);const result=useUtilityItem(game,n);inv.render(0);craft.render(game,station);return result;},open(){craft.render(game,station);panel.showModal();}};
   window.qa.open();
  });
  const labels=['Raft logs','Raft Wheel','Raft Sail'];
  const ids=['raft-log-recipe','raft-helm-recipe','raft-sail-recipe'];
  for(const label of labels)assert.equal(await page.locator('.recipe-tile').filter({hasText:label}).isVisible(),false);
  for(let i=0;i<3;i++){
   await page.evaluate(i=>window.qa.complete(i),i);
   const data=await page.evaluate(async id=>{const {setItemIcon}=await import('/src/inventory-ui.js');const el=document.createElement('span');setItemIcon(el,id);const url=el.style.backgroundImage.slice(5,-2);const img=new Image();img.src=url;await img.decode();return {count:window.qa.game().inventory.count(id),width:img.naturalWidth};},ids[i]);
   assert.deepEqual(data,{count:1,width:24});
   assert.equal(await page.locator('.recipe-tile').filter({hasText:labels[i]}).isVisible(),false);
   assert.equal((await page.evaluate(id=>window.qa.learn(id),ids[i])).inventoryChanged,true);
   const tile=page.locator('.recipe-tile').filter({hasText:labels[i]});await tile.click();
   assert.equal(await page.locator('#craft-recipe').isEnabled(),true);
   await page.locator('#craft-recipe').click();
   assert.ok(await page.evaluate(id=>window.qa.game().inventory.count(id),ids[i].replace('-recipe','')));
  }
  await page.evaluate(()=>{document.querySelector('#backpack-panel').close();document.querySelector('#explorers-map').hidden=false;});
  const map=page.locator('#explorers-map img');
  assert.ok(await map.evaluate(async img=>{await img.decode();return img.naturalWidth===1152&&img.getBoundingClientRect().width<=innerWidth;}));
  assert.ok(await map.evaluate(img=>img.getBoundingClientRect().bottom < document.querySelector('#hotbar-slots').getBoundingClientRect().top), 'map must not overlap the hotbar');
  assert.equal(await page.locator('.hud-above-hotbar').evaluate(el=>getComputedStyle(el).visibility),'hidden');
  await page.evaluate(()=>document.querySelector('#explorers-map').hidden=true);
  assert.equal(await page.locator('.hud-above-hotbar').evaluate(el=>getComputedStyle(el).visibility),'visible');
  assert.deepEqual(errors,[]);
  console.log('PASS '+viewport.width+'x'+viewport.height+' locked crafting, all three rewards and scroll icons, learning, crafting, save roundtrip and map');
  await page.close();
 }
}finally{await browser?.close();server.kill();}
