import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { chromium } from 'playwright';
const port=6002, base='http://127.0.0.1:'+port;
const server=spawn(process.execPath,['scripts/dev.js'],{env:{...process.env,PORT:String(port)},stdio:'inherit'});
let browser;
try {
 for(let i=0;i<50;i++){try{if((await fetch(base)).ok)break;}catch{} await new Promise(r=>setTimeout(r,100));}
 browser=await chromium.launch({headless:true,channel:'chrome'});
 const html=(await readFile('dist/index.html','utf8')).replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'');
 for(const viewport of [{width:1440,height:900},{width:390,height:844}]){
  const page=await browser.newPage({viewport});
  page.setDefaultTimeout(6000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.route(base+'/',r=>r.fulfill({contentType:'text/html',body:html}));
  await page.goto(base);
  await page.evaluate(async()=>{
   const {createInventoryUi}=await import('/src/inventory-ui.js');
   const {createCraftingUi}=await import('/src/crafting-ui.js');
   const {createGame,craftItem}=await import('/src/gameplay/simulation.js');
   const {encodeSave,decodeSave}=await import('/src/save.js');
   let g=createGame();
   g.inventory.hotbar[0]={id:'iron-sword',count:1,quality:'perfect'};
   g.inventory.add('cooked-crab',2);g.inventory.add('cooked-fish',1);
   const panel=document.querySelector('#crafting-panel')??document.querySelector('#craft-title').closest('dialog');
   const inv=createInventoryUi(document.querySelector('#backpack-panel'),{getInventory:()=>g.inventory,getAddon:()=>null,onSelect:()=>{},getChest:()=>[]});
   let craft;
   craft=createCraftingUi(panel,{makeItem:recipe=>{const ok=craftItem(g,recipe,'cauldron');if(ok){g=createGame(decodeSave(encodeSave(g)));inv.render(0);craft.render(g,'cauldron');}return ok;}});
   inv.render(0);craft.render(g,'cauldron');panel.showModal();
   window.testGame=()=>g;
  });
  const selectors=page.locator('.stew-ingredients select');
  await selectors.nth(0).selectOption('cooked-crab');
  await selectors.nth(1).selectOption('cooked-crab');
  await selectors.nth(2).selectOption('cooked-fish');
  assert.equal(await page.locator('#recipe-title').textContent(),'Stew');
  assert.match(await page.locator('#recipe-desc').textContent(),/30 health and 15 seconds/);
  await page.locator('#craft-recipe').click();
  const stack=await page.evaluate(()=>[...window.testGame().inventory.hotbar,...window.testGame().inventory.backpack].find(s=>s?.id==='stew'));
  assert.deepEqual(stack.ingredients,['cooked-crab','cooked-crab','cooked-fish']);
  await page.evaluate(()=>document.querySelector('#craft-title').closest('dialog').close());
  const sword=page.locator('#hotbar-slots .slot').first();
  await sword.hover();
  const tip=page.locator('#inventory-tooltip');
  await tip.waitFor({state:'visible'});
  assert.equal(await tip.locator('strong').textContent(),'Iron sword');
  assert.match(await tip.locator('small').textContent(),/Perfect.*5.75 damage/);
  const index=await page.evaluate(()=>window.testGame().inventory.hotbar.findIndex(s=>s?.id==='stew'));
  assert.ok(index>=0);
  await page.locator('#hotbar-slots .slot').nth(index).hover();
  assert.equal(await tip.locator('strong').textContent(),'Stew');
  assert.match(await tip.locator('em').textContent(),/Ingredients: Cooked crab, Cooked crab, Cooked fish/);
  assert.match(await tip.locator('small').textContent(),/30 health.*15 s oxygen/);
  assert.deepEqual(errors,[]);
  console.log('PASS '+viewport.width+'x'+viewport.height+' craft, save roundtrip, tooltips');
  await page.close();
 }
}finally{await browser?.close();server.kill();}
