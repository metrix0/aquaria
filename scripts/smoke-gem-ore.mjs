
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
const port=6317, base='http://127.0.0.1:'+port;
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
 const {tileAt}=await import('/src/world.js');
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
 const gem=game.world.items.find(g=>g.gem===id&&tileAt(game.world,g.tx,g.floor-1)===MATERIAL.air&&tileAt(game.world,g.tx,g.floor));
 if(!gem)throw Error('No exposed gem '+id);
 const x=gem.tx,y=gem.floor;
 game.player.x=(x+.5)*TILE;game.player.y=y*TILE-game.player.height;
 const camera={x:game.player.x-canvas.width/2,y:game.player.y-canvas.height/2,width:canvas.width,height:canvas.height};
 renderer.draw({world:game.world,player:game.player,camera,time:1,elapsed:1,particles:[],playerArrows:[],conditions:worldConditions(0,0,'day'),worldTime:0,weatherSeed:0,reducedMotion:true,peers:[]});
 const icon=document.createElement('span');setItemIcon(icon,id);document.body.append(icon);
 const image=new Image();image.src=icon.style.backgroundImage.slice(5,-2);await image.decode();
 const sx=Math.round(x*TILE-camera.x),sy=Math.round(y*TILE-camera.y)-gem.height;
 const pixels=canvas.getContext('2d').getImageData(sx,sy,TILE,gem.height).data;
 let warm=0;for(let i=0;i<pixels.length;i+=4)if(pixels[i]>90&&pixels[i]>pixels[i+2]*1.4)warm++;
 const gemGradients=gradients.filter(({args})=>Math.abs(args[0]-gem.x)<1 && Math.abs(args[1]-y*TILE)<gem.height+2);
 if(!gemGradients.length || gemGradients.some(g=>g.mode!=='overlay'))throw Error('Gem lighting must use overlay: '+JSON.stringify(gemGradients));
 found.push([id,x-WEST_EXTENSION,y,image.naturalWidth,warm]);
 }
 return found;
 },viewport);
 assert.equal(result.length,2);assert.ok(result.every(r=>r[3]===24&&r[4]>15));assert.deepEqual(errors,[]);console.log('PASS',viewport,result);await page.close();
 }
}finally{await browser?.close();server.kill()}

