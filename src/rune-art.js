import { POWERS } from './gameplay/runes.js';

export function drawGlyph(ctx, power, x, y, scale = 1, color = POWERS[power].color) {
  ctx.fillStyle = color;
  POWERS[power].glyph.forEach((row, j) => {
    for (let i = 0; i < row.length; i++) if (row[i] === '1') ctx.fillRect(Math.round(x+i*scale),Math.round(y+j*scale),scale,scale);
  });
}

export function drawRune(ctx, rune) {
  const {x,y,height:h,mark,receipt} = rune;
  ctx.save();
  ctx.translate(x,y);
  const shape = (points, color) => {
    ctx.beginPath();
    points.forEach(([px,py],i) => i ? ctx.lineTo(px,py) : ctx.moveTo(px,py));
    ctx.closePath(); ctx.fillStyle=color; ctx.fill();
  };
  shape([[-13,0],[-11,-8],[-9,8-h],[-4,-h],[5,2-h],[10,10-h],[11,-5],[14,0]],'#132a39');
  shape([[-10,-4],[-7,8-h],[-3,2-h],[3,5-h],[5,-7],[-3,-3]],'#345260');
  shape([[4,5-h],[8,11-h],[9,-5],[5,-7]],'#263d50');
  ctx.fillStyle='#638082'; ctx.fillRect(-10,-5,18,2);
  const crown = -h + 13;
  ctx.lineWidth = 1.2;
  ctx.strokeStyle=receipt ? '#536463' : '#b5eedb';
  ctx.beginPath(); ctx.moveTo(0,crown-5);ctx.lineTo(4,crown);ctx.lineTo(0,crown+5);ctx.lineTo(-4,crown);ctx.closePath();
  ctx.moveTo(0,crown);ctx.lineTo(mark&1 ? 6 : -6,crown-(mark&2 ? 5 : 2));
  ctx.moveTo(0,crown+2);ctx.lineTo(mark&4 ? -5 : 5,crown+6);ctx.stroke();
  ctx.restore();
}

export function drawRuneLight(ctx, rune, time, quiet) {
  const {x,y,height:h,mark,receipt} = rune;
  const age = rune.flash ? (performance.now()-rune.flash.at)/1000 : Infinity;
  ctx.save();
  ctx.translate(x,y);
  const base = -h/2-3;
  if (!receipt || age < 1.55) {
    const glow = ctx.createRadialGradient(0,base,1,0,base,33);
    glow.addColorStop(0,'#82f1ca45'); glow.addColorStop(1,'#67dbcc00');
    ctx.fillStyle = glow;
    ctx.fillRect(-33,base-33,66,66);
  }
  rune.offers.forEach((power,i)=>{
    const gy = base+i*9;
    drawGlyph(ctx,power,-2,gy,1,receipt && age > .28+i*.14 ? (receipt.power===power ? '#869e9d' : '#3d515a') : POWERS[power].color);
  });
  if (!receipt && !quiet) {
    ctx.fillStyle='#baf7e6';
    for (let i=0;i<4;i++) {
      const phase=(time*.27+i/4)%1;
      ctx.globalAlpha=Math.sin(phase*Math.PI)*.75;
      ctx.fillRect(Math.round(Math.sin(phase*6+i+mark)*14),Math.round(-phase*h),1,2);
    }
  } else if (receipt && age < 1.55) {
    const t = age/1.55, color=POWERS[receipt.power].color;
    ctx.strokeStyle=color; ctx.globalAlpha=1-t;
    if (!quiet) {
      ctx.beginPath();ctx.ellipse(0,-h*t,10+17*t,2+4*t,0,0,Math.PI*2);ctx.stroke();
      const travel=Math.min(1,Math.max(0,(t-.2)/.8));
      drawGlyph(ctx,receipt.power,(rune.flash.x-x)*travel-2,base+(rune.flash.y-y-base)*travel-Math.sin(travel*Math.PI)*14);
    } else drawGlyph(ctx,receipt.power,-2,base);
  }
  ctx.restore();
}
