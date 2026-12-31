import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const base=process.env.AQUARIA_TEST_URL ?? 'http://localhost:6002';
const browser=await chromium.launch({headless:true,...(process.env.AQUARIA_CHROMIUM ? {executablePath:process.env.AQUARIA_CHROMIUM} : {channel:'chrome'})});
try {
for(const viewport of [{width:1113,height:595},{width:390,height:844}]){
 const page=await browser.newPage({viewport});
 await page.route('**/src/render.js?seamprobe',async route=>{
   const res=await route.fetch();
   const source=await res.text();
   const before='    shadeAtmosphere(camera, conditions, weatherTime,';
   const after='    auroraLight(camera, surface, weatherTime, conditions);';
   assert.ok(source.includes(before)&&source.includes(after));
   await route.fulfill({response:res,body:source.replace(before,'    window.beforeGrade = ctx.getImageData(0, 0, canvas.width, canvas.height);\n'+before).replace(after,'    window.afterGrade = ctx.getImageData(0, 0, canvas.width, canvas.height);\n'+after)});
 });
 await page.goto(base+'/deploy-info.json');
 const result=await page.evaluate(async viewport=>{
 const {createRenderer}=await import('/src/render.js?seamprobe');
 const {createGame}=await import('/src/gameplay/simulation.js');
 const {worldConditions}=await import('/src/environment.js');
 const {SPAWN,TILE,WEST_EXTENSION}=await import('/src/world/generation.js');
 const game=createGame();game.world.mobs=[];
 const canvas=document.createElement('canvas');canvas.width=viewport.width;canvas.height=viewport.height;document.body.replaceChildren(canvas);
 const renderer=createRenderer(canvas);
 const results=[];
 for(const zoom of [.75,1,1.25,2.5]){
 for(const offset of [-14,0,14]){
 for(const mood of ['night','deep-night','day']){
 const camera={x:SPAWN.x+offset*TILE+.3,y:0,width:canvas.width/zoom,height:canvas.height/zoom};
 renderer.draw({world:game.world,player:game.player,camera,time:1,elapsed:1,particles:[],playerArrows:[],conditions:worldConditions(0,0,mood),worldTime:0,weatherSeed:0,reducedMotion:true,peers:[],
   shake:offset===0?{x:.45,y:-.3}:undefined});
 const before=window.beforeGrade.data,after=window.afterGrade.data;
 // Pixels with the same underlying color on a single sky row must receive
 // the same tint. Ignore distant biome changes by restricting the sample.
 for(const y of [8,16,24,35]){
 const groups=new Map();
 for(let x=0;x<Math.min(canvas.width,Math.floor(300*zoom));x++){
 const i=(y*canvas.width+x)*4;
 const k=Array.from(before.slice(i,i+3)).join(',');
 const v=Array.from(after.slice(i,i+3)).join(',');
 if(!groups.has(k))groups.set(k,new Map());
 const colors=groups.get(k);colors.set(v,(colors.get(v)??0)+1);
 }
 const common=[...groups].sort((a,b)=>[...b[1].values()].reduce((x,y)=>x+y,0)-[...a[1].values()].reduce((x,y)=>x+y,0))[0];
 if(common && common[1].size!==1)results.push({zoom,offset,mood,y,before:common[0],after:[...common[1]]});
 }
 }
 }
 }
 // Compare identical scenes, isolating the sky from moving characters and waves.
 // The lower strip includes terrain and cloud shadows but stops above reflections.
 const camera={x:SPAWN.x-300+.3,y:-28,width:canvas.width,height:canvas.height};
 const frame=(target,mode,renderLoad,time=0,worldTime=360,weatherSeed=6,caveShadowsHidden=false)=>{
   const conditions=worldConditions(worldTime,weatherSeed,mode);
   target.draw({world:game.world,player:game.player,camera,time,elapsed:1,particles:[],playerArrows:[],
     conditions,worldTime,weatherSeed,reducedMotion:false,peers:[],renderLoad,caveShadowsHidden});
   return window.afterGrade.data;
 };
 function compare(label,a,b,rows,tolerance){
   let changed=0;
   const pixels=canvas.width*rows;
   for(let i=0;i<pixels*4;i+=4){
     if(Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]))>8) changed++;
   }
   if(changed>pixels*tolerance) results.push({label,changed,pixels});
 }
 for(const mode of ['sunny','rain','starry','aurora','meteors','rose']){
   const full=frame(renderer,mode,0);
   const buffered=frame(renderer,mode,1);
   const economy=frame(renderer,mode,2);
   compare(mode+' sky',full,buffered,100,.001);
   compare(mode+' terrain',buffered,economy,275,.001);
   compare(mode+' recovery',economy,frame(renderer,mode,0),100,.001);
 }
 const fresh=createRenderer(canvas);
 for(const mode of ['storm','cloudy','rain','rose','dusk','dawn']){
   frame(renderer,'sunny',2);
   const switched=frame(renderer,mode,2);
   frame(fresh,mode,2,0,361);
   // Keep world time identical. The extra draw forces a cache miss in the reference.
   compare(mode+' paused',switched,frame(fresh,mode,2),275,0);
 }
 for(const mode of ['rose','rain','aurora']){
   compare(mode+' reload',frame(renderer,mode,0,212,572),frame(fresh,mode,0,0,572),100,.001);
 }
 for(const [seed,boundary] of [[6,720],[23,720],[2,1200]]){
   compare('twilight '+seed,frame(renderer,'auto',0,1,boundary-.001,seed),
     frame(renderer,'auto',0,1,boundary,seed),100,.001);
 }
 // A low frame rate at the spawn beach must still apply the overcast tint.
 camera.x=(WEST_EXTENSION+56)*TILE-camera.width/2;
 camera.y=0;
 const cloudy=frame(renderer,'auto',2,0,360,2);
 const skyPixel=4*(canvas.width+10);
 {
   const before=window.beforeGrade.data;
   if(cloudy[skyPixel+2]-before[skyPixel+2]<5 || cloudy[skyPixel]>=before[skyPixel]) {
     results.push({label:'cloudy daylight overlay missing'});
   }
 }
 // The dev command may lift underground darkness, never the ocean or weather grade.
 camera.x=(WEST_EXTENSION+200)*TILE-camera.width/2;
 camera.y=0;
 for(const mode of ['sunny','rain','aurora']){
   const normal=frame(renderer,mode,2);
   compare(mode+' shadow toggle',normal,frame(renderer,mode,2,0,360,6,true),320,.001);
 }
 // Changing detail must leave underwater scenery and cave lighting in place.
 for(const [col,row,level] of [[200,23,0],[55,50,1],[53,344,1],[67,482,1]]){
   camera.x=(WEST_EXTENSION+col)*TILE-camera.width/2;
   camera.y=row*TILE-camera.height/2;
   compare('depth '+row,frame(renderer,'sunny',level,2,364),
     frame(renderer,'sunny',level+1,2,364),canvas.height,.001);
 }
 return results;
 },viewport);
 console.log(viewport.width,JSON.stringify(result));
 assert.deepEqual(result,[]);
 await page.close();
}
}finally{await browser.close()}
