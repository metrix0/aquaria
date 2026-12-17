
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
const port=Number(process.env.AQUARIA_TEST_PORT ?? 6328), base='http://127.0.0.1:'+port;
const server=spawn(process.execPath,['scripts/dev.js'],{env:{...process.env,PORT:String(port)},stdio:'inherit'});
let browser;
try {
 for(let i=0;i<50;i++){try{if((await fetch(base)).ok)break}catch{} await new Promise(r=>setTimeout(r,100))}
 browser=await chromium.launch({headless:true,channel:'chrome'});
 for(const viewport of [{width:1440,height:900},{width:390,height:844}]){
 const page=await browser.newPage({viewport}); const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(base+'/start');
 const result=await page.evaluate(async viewport=>{
 const {createRenderer}=await import('/src/render.js');
 const {createGame}=await import('/src/gameplay/simulation.js');
 const {MATERIAL}=await import('/src/content.js');
 const {activeGemGrowth}=await import('/src/world.js');
 const {WEST_EXTENSION,TILE}=await import('/src/world/generation.js');
 const {worldConditions}=await import('/src/environment.js');
 const {setItemIcon}=await import('/src/inventory-ui.js');
 const game=createGame();game.world.mobs=[];
 const canvas=document.createElement('canvas');canvas.width=viewport.width;canvas.height=viewport.height;document.body.replaceChildren(canvas);
 const renderer=createRenderer(canvas);
 const found=[];
 const gradients=[];
 const ctx=canvas.getContext('2d');
 const radial=ctx.createRadialGradient.bind(ctx);
 ctx.createRadialGradient=(...args)=>{
   gradients.push({args,mode:ctx.globalCompositeOperation});
   return radial(...args);
 };
 for(const [material,id,top,bottom] of [[MATERIAL.yellowGem,'yellow-gem',45,330],[MATERIAL.orangeGem,'orange-gem',330,673]]){
 const gem=game.world.items.find(g=>g.gem===id&&g.width>=2&&g.height>2*TILE&&activeGemGrowth(game.world,g));
 if(!gem)throw Error('No large exposed gem '+id);
 const x=gem.tx,y=gem.floor;
 game.player.x=gem.x+6*TILE;game.player.y=y*TILE-game.player.height;
 const camera={x:gem.x-canvas.width/2,y:y*TILE-canvas.height/2,width:canvas.width,height:canvas.height};
 const draw=()=>renderer.draw({world:game.world,player:game.player,camera,time:1,elapsed:1,particles:[],playerArrows:[],conditions:worldConditions(0,0,'day'),worldTime:0,weatherSeed:0,reducedMotion:true,peers:[]});
 gradients.length=0;draw();
 const icon=document.createElement('span');setItemIcon(icon,id);document.body.append(icon);
 const image=new Image();image.src=icon.style.backgroundImage.slice(5,-2);await image.decode();
 const sx=Math.round(gem.leftTx*TILE-camera.x),sy=Math.round(y*TILE-camera.y)-gem.height;
 const pixels=ctx.getImageData(sx,sy,gem.width*TILE,gem.height).data;
 let warm=0;for(let i=0;i<pixels.length;i+=4)if(pixels[i]>90&&pixels[i]>pixels[i+2]*1.4)warm++;
 const gemGradients=gradients.filter(({args})=>Math.abs(args[0]-gem.x)<1 && Math.abs(args[1]-y*TILE)<gem.height+2);
 if(!gemGradients.length || gemGradients.some(g=>g.mode!=='overlay'))throw Error('Gem lighting must use overlay: '+JSON.stringify(gemGradients));
 // Compare actual nearby pixels, outside the crystal sprite, with its light removed.
 const sample=()=>ctx.getImageData(sx-24,sy-24,gem.width*TILE+48,gem.height+40).data;
 const lit=sample();
 game.world.harvested.add(gem.id);draw();
 const unlit=sample();game.world.harvested.delete(gem.id);
 const width=gem.width*TILE+48;
 let redDelta=0,blueDelta=0,n=0,peak=0;
 for(let py=0;py<gem.height+40;py++)for(let px=0;px<width;px++){
   if(px>=24&&px<width-24&&py>=24&&py<24+gem.height)continue;
   const i=(py*width+px)*4;
   redDelta+=lit[i]-unlit[i];blueDelta+=lit[i+2]-unlit[i+2];n++;
   peak=Math.max(peak,lit[i]-unlit[i]);
 }
 found.push([id,x-WEST_EXTENSION,y,image.naturalWidth,warm,redDelta/n,blueDelta/n,peak,gem.width,gem.height]);
 }
 return found;
 },viewport);
 assert.equal(result.length,2);assert.ok(result.every(r=>r[3]===24&&r[4]>15&&r[5]>5&&r[5]>r[6]&&r[7]>15));assert.deepEqual(errors,[]);console.log('PASS',viewport,result);await page.close();
 }
}finally{await browser?.close();server.kill()}

