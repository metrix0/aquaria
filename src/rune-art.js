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

const awakenSeconds = 2.25;
const unit = t => Math.max(0, Math.min(1, t));

function drawAwakening(ctx, rune, age, recipient) {
  const color = POWERS[rune.receipt.power].color;
  const origin = -rune.height + 13;
  const peak = .37;
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  if (age < peak) {
    const t = age / peak;
    // Six converging slivers etch a seal into the crown.
    for (let i = 0; i < 6; i++) {
      const angle = i * Math.PI / 3 + rune.mark + t * .45;
      const r = 5 + 27 * (1-t);
      ctx.globalAlpha = .3 + .7*t;
      ctx.beginPath();
      ctx.moveTo(Math.cos(angle)*r, origin + Math.sin(angle)*r);
      ctx.lineTo(Math.cos(angle)*(r+7), origin + Math.sin(angle)*(r+7));
      ctx.stroke();
    }
    return;
  }

  const burst = unit((age-peak)/.75);
  const radius = 5 + 62 * (1-(1-burst)**3);
  ctx.globalAlpha = (1-burst)**1.4;
  ctx.lineWidth = 1 + 2*(1-burst);
  ctx.beginPath(); ctx.ellipse(0,origin,radius,radius*.34,-.19,0,2*Math.PI); ctx.stroke();
  // Faceted splinters travel on fixed trajectories, even at low frame rates.
  for (let i = 0; i < 18; i++) {
    const angle = i * 2.4 + rune.mark;
    const reach = (30 + (i*19)%35) * (1-(1-burst)**2);
    const x = Math.cos(angle)*reach, y = origin + Math.sin(angle)*reach*.7 - burst*12;
    ctx.save(); ctx.translate(x,y); ctx.rotate(angle + burst);
    ctx.fillStyle = i%3 === 0 ? '#fff6d2' : color;
    ctx.beginPath();ctx.moveTo(-3,0);ctx.lineTo(1,-1.2);ctx.lineTo(5,0);ctx.lineTo(1,1.2);ctx.fill();
    ctx.restore();
  }

  const targetX = (recipient?.x ?? rune.flash.x) - rune.x;
  const targetY = (recipient ? recipient.y+recipient.height/2 : rune.flash.y) - rune.y;
  const travel = unit((age-.45)/.83);
  function path(t) {
    const lift = Math.sin(t*Math.PI);
    return [targetX*t + lift*(rune.mark%2 ? 16 : -16), origin+(targetY-origin)*t-lift*35];
  }
  if (travel < 1) {
    for (let i=6;i>=0;i--) {
      const [x,y] = path(unit(travel-i*.034));
      ctx.globalAlpha = i ? (7-i)*.08 : 1;
      drawGlyph(ctx, rune.receipt.power, x-5,y-7,2,i ? color : '#fff6d2');
    }
  } else {
    const t = unit((age-1.28)/(awakenSeconds-1.28));
    ctx.globalAlpha = (1-t)**2;
    ctx.lineWidth = 1.5;
    ctx.beginPath();ctx.arc(targetX,targetY,5+22*Math.sqrt(t),0,Math.PI*2);ctx.stroke();
    drawGlyph(ctx,rune.receipt.power,targetX-2,targetY-15-10*t);
  }
}

export function drawRuneLight(ctx, rune, time, quiet, recipient) {
  const {x,y,height:h,mark,receipt} = rune;
  const age = rune.flash ? (performance.now()-rune.flash.at)/1000 : Infinity;
  ctx.save();
  ctx.translate(x,y);
  const base = -h/2-3;
  if (!receipt || age < awakenSeconds) {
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
  } else if (receipt && age < awakenSeconds) {
    if (quiet) {
      ctx.globalAlpha = 1-age/awakenSeconds;
      drawGlyph(ctx,receipt.power,-5,base,2);
    } else drawAwakening(ctx,rune,age,recipient);
  }
  ctx.restore();
}
