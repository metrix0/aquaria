import { ITEM_ICON_IDS } from './art/items/manifest.js';
import { ITEMS } from './inventory.js';
const icons = new Map();
function sprite(id) {
  const key = ITEMS[id]?.icon ?? id;
  if (!ITEM_ICON_IDS.has(key) || typeof Image === 'undefined') return;
  if (!icons.has(key)) {
    const image = new Image();
    image.src = new URL('./art/items/' + key + '.png',import.meta.url).href;
    icons.set(key,image);
  }
  return icons.get(key);
}

export function drawTosses(ctx,world,still,path) {
  if (path) {
    ctx.save();
    const {points,landed} = path;
    for (const [i,point] of points.entries()) {
      const x = Math.round(point.x), y = Math.round(point.y);
      // Fade open arcs into deep water. Gold marks actual contact with a surface.
      const radius = landed && i === points.length-1 ? 2 : 1;
      ctx.globalAlpha = landed ? 1 : Math.min(1,(points.length-i)/7);
      ctx.fillStyle = '#0a212bcc';
      ctx.fillRect(x-radius-1,y-radius-1,2*radius+2,2*radius+2);
      ctx.fillStyle = radius===2 ? '#ffd78a' : '#bcffec';
      ctx.fillRect(x-radius,y-radius,2*radius,2*radius);
    }
    ctx.restore();
  }
  if (!world.tosses?.length) return;
  for (const {x,y,vx,vy,age,item} of world.tosses) {
    const image = sprite(item);
    ctx.save();
    ctx.translate(Math.round(x),Math.round(y)-3);
    if (!still) {
      const speed = Math.hypot(vx,vy);
      if (speed > 20) {
        for (let i=1;i<=4;i++) {
          ctx.fillStyle='rgba(255,227,153,'+(5-i)*.17+')';
          ctx.fillRect(Math.round(-vx*i*.025)-1,Math.round(-vy*i*.025)-1,2,2);
        }
        ctx.rotate(age*6);
      } else ctx.translate(0,Math.round(Math.sin(age*4)));
    }
    ctx.fillStyle='#0b293caa';
    ctx.fillRect(-6,-6,12,12);
    ctx.strokeStyle='#f3d18e';
    ctx.strokeRect(-6.5,-6.5,13,13);
    if (image?.naturalWidth) ctx.drawImage(image,-6,-6,12,12);
    else {
      ctx.fillStyle=({wood:'#b77c47',stone:'#8798a8',sand:'#f4cc7b',soil:'#925439',reef:'#c66678'})[item] ?? '#cdeccc';
      ctx.fillRect(-4,-4,8,8);
      ctx.fillStyle='#fff5';
      ctx.fillRect(-4,-4,8,2);
      ctx.fillStyle='#0004';
      ctx.fillRect(-4,2,8,2);
    }
    ctx.restore();
  }
}
