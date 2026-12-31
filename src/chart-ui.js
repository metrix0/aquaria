import { MAP_ID, SITES, WARES, readChart, trade } from './charts.js';
import { ITEMS } from './inventory.js';
import { noise, WEST_EXTENSION, groundAt } from './world/generation.js';
import { drawSunSeal } from './lost-empire-art.js';

const el = id=>document.getElementById(id);
const ink='#503a29';
function paintChart(canvas,site,found,sealed=false) {
  const c=canvas.getContext('2d');
  const {column:x,land}=site;
  const floor=i=>groundAt(WEST_EXTENSION+i);
  const gradient=c.createRadialGradient(360,158,40,360,158,400);
  gradient.addColorStop(0,'#faebbc');
  gradient.addColorStop(.81,'#dfbf80');
  gradient.addColorStop(1,'#aa7446');
  c.fillStyle=gradient;
  c.fillRect(0,0,720,352);
  c.fillStyle='#89451720';
  for(let i=0;i<2400;i++)c.fillRect(noise(i,11)*720,noise(i,17)*352,1+noise(i,9)*3,1);
  c.strokeStyle='#794829ad';
  for (const n of [9,13])c.strokeRect(n,n,720-2*n,352-2*n);
  function letters(text,x,y,size=20) {
    c.fillStyle=ink;
    c.textAlign='center';
    c.font='italic '+size+'px Georgia, serif';
    c.fillText(text,x,y);
  }
  const position = land ? 'Western desert' : x>0 ? 'East of the Kraken' :
    x>-1610 ? 'Between the temple and the first cay' :
    x>-3210 ? 'Between the twin cays' : 'West of the second cay';
  letters(sealed ? 'Treasure map' : site.name,360,53,33);
  if (!sealed) letters(position,360,80);
  c.save();
  c.translate(72,65);
  for(let k=0;k<8;k++) {
    c.rotate(Math.PI/4);
    c.fillStyle=k%2?ink:'#a34a29';
    c.beginPath(); c.moveTo(-4,0);c.lineTo(0,k%2?-27:-16);c.lineTo(4,0);c.fill();
  }
  c.restore();
  letters('W',33,71,14);
  letters('E',112,71,14);
  drawSunSeal(c,647,57,3,'#996432','#d7ac69');
  const alt=col=>221+Math.max(-62,Math.min(45,(floor(col)-floor(x))*(land?4:2)));
  c.beginPath();
  for(let i=-150;i<=150;i++) c.lineTo(360+2*i,alt(x+i)+noise(i,1)*2);
  c.lineTo(660,275); c.lineTo(60,275); c.closePath();
  c.strokeStyle=ink;c.lineWidth=2;c.stroke();
  c.fillStyle='#ac64262f'; c.fill();
  if(!land){
    c.strokeStyle='#237181bb';
    for(let i=0;i<28;i++){
      const y=113+noise(i,1)*34, a=55+i*22;
      c.beginPath(); c.moveTo(a,y); c.quadraticCurveTo(a+7,y-5,a+15,y);c.stroke();
    }
    c.fillStyle=ink;c.fillRect(359,99,2,33);c.fillRect(348,129,24,5);
    c.fillStyle='#ac4325';c.beginPath();c.moveTo(361,99);c.lineTo(383,107);c.lineTo(361,114);c.fill();
  }
  c.setLineDash([4,7]);c.strokeStyle='#9e3821';c.beginPath();
  c.moveTo(360,137);c.bezierCurveTo(310,168,420,174,360,204);c.stroke();c.setLineDash([]);
  c.strokeStyle='#912d20'; c.lineWidth=5;
  c.beginPath();c.moveTo(348,210);c.lineTo(372,233);c.moveTo(348,234);c.lineTo(372,209);c.stroke();
  if (sealed) {
    letters('Unroll to reveal the location',360,314,23);
    canvas.setAttribute('aria-label','Sealed treasure map');
    return;
  }
  letters(found?'Salvaged':land?'Three layers beneath the pennant':'Beneath the red pennant  ·  '+(floor(x)-16)+' fathoms',360,314,21);
  canvas.setAttribute('aria-label',site.name+' · '+position+(found?' · Salvaged':''));
}
function button(label,action) {
  const b=document.createElement('button'); b.type='button'; b.textContent=label;
  b.addEventListener('click',action);
  return b;
}
export function hasMaps(game) {
  return Boolean(game.inventory.count(MAP_ID)||game.inventory.count('explorers-map')||game.worlds.overworld.charts);
}
export function renderHeldMap(game,slot) {
  const id=game.inventory.hotbar[slot]?.id;
  el('explorers-map').hidden=id!=='explorers-map';
  const preview=el('treasure-map');
  preview.hidden=id!==MAP_ID;
  if (preview.hidden) return;

  // Preview the drawing without spending a tradeable roll or unlocking its marker.
  const next=SITES[game.worlds.overworld.charts??0];
  const site=next??SITES.at(-1);
  paintChart(preview.querySelector('canvas'),site,game.chests.get(site.id)?.every(s=>!s),!!next);
  el('unroll-map').textContent=next?'Unroll map':'View charts';
}
export function renderCharts(game,changed,page) {
  const count=game.worlds.overworld.charts??0, old=game.inventory.count('explorers-map');
  const total=count+Number(!!old);
  page??=Math.max(0,total-1);
  const body=el('folio-body'), bar=el('folio-actions');
  body.replaceChildren();bar.replaceChildren();
  if (!total) {
    const img=document.createElement('img'); img.src='src/art/items/treasure-map.png'; img.alt='Rolled chart'; img.className='roll';body.append(img);
  } else if (page===0 && old) {
    const img=document.createElement('img'); img.src='src/art/explorers-map.webp'; img.alt='Weathered explorer’s map';body.append(img);
  } else {
    const site=SITES[page-Number(!!old)];
    const canvas=document.createElement('canvas');canvas.width=720;canvas.height=352;
    paintChart(canvas,site,game.chests.get(site.id)?.every(s=>!s));body.append(canvas);
  }
  if (total>1) {
    const turn=d=>renderCharts(game,changed,(page+d+total)%total);
    bar.append(button('‹',()=>turn(-1)),document.createTextNode((page+1)+' / '+total),button('›',()=>turn(1)));
  }
  const rolls=game.inventory.count(MAP_ID);
  if (rolls && count<SITES.length) bar.append(button('Unroll map × '+rolls,()=>{
    if (!readChart(game)) return;
    changed();renderCharts(game,changed);
  }));
}
export function renderMarket(game,changed) {
  const rows=el('market-list'), status=el('trade-status');
  rows.replaceChildren();status.textContent='';
  const coins=game.inventory.count('ancient-coins');
  el('purse').textContent=coins+' ancient coins';
  WARES.forEach(([id,count,price],i)=>{
    const label=ITEMS[id].name+(count>1?' × '+count:'');
    const row=button(label,()=>{
      const error=trade(game,i);
      if (!error) { changed(); renderMarket(game,changed); }
      status.textContent=error??'Bought '+label;
    });
    const icon=document.createElement('img');icon.alt='';icon.src='src/art/items/'+id+'.png';
    const cost=document.createElement('b');cost.textContent=price;
    row.prepend(icon);row.append(cost);row.disabled=coins<price;
    rows.append(row);
  });
}
