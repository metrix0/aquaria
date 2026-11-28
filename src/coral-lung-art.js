import { coralLungBreath } from './world/coral-lungs.js';

const palettes = [
  ['#252b43','#514561','#976477','#cf8b95','#f4c6ad'],
  ['#203b42','#315e60','#53938a','#86c7a7','#d7e9bb'],
  ['#302b49','#514578','#8871a2','#bca0c7','#f5c7e3'],
];

const SIPHONS = [[-17,24,10],[17,28,10],[0,37,15]];
const EMISSION_START = 2;
const EMISSION_END = 5.8;
const BUBBLE_LIFE = 1.42;

function breathingExpansion(swell, active, phase) {
  return active ? swell * (0.92 + 0.08 * Math.cos((phase - 2) * 8)) : swell;
}

function siphonHeight(offset, height, expansion) {
  return height + Math.round(expansion * (offset === 0 ? 9 : 5));
}

export function coralLungBubbles(lung, elapsed, reducedMotion = false) {
  const { phase, active } = coralLungBreath(lung, elapsed);
  if (phase < EMISSION_START || phase > EMISSION_END + BUBBLE_LIFE) return [];
  if (reducedMotion && !active) return [];
  const bubbles = [];
  for (const [index, [offset, height]] of SIPHONS.entries()) {
    const rate = index === 2 ? .17 : .29;
    const delay = index * .07;
    for (let i = 0; i < Math.ceil((EMISSION_END - EMISSION_START) / rate); i++) {
      const born = EMISSION_START + delay + i * rate;
      if (born >= EMISSION_END || born > phase) break;
      const age = phase - born;
      const seed = i * 13 + index * 31 + lung.variant * 7;
      const life = BUBBLE_LIFE - (seed % 5) * .09;
      if (age >= life) continue;
      if (reducedMotion && i % 3 !== 0) continue;
      const t = reducedMotion ? .43 + (seed % 3) * .15 : age / life;
      const mouthHeight = siphonHeight(offset, height, breathingExpansion(1, true, born));
      const drift = ((seed % 11) - 5) * .7;
      const sway = Math.sin(t * 4 + seed * .73) - Math.sin(seed * .73);
      bubbles.push({
        x: lung.x + offset + drift + t * ((offset / 17) * 8 + sway * 4),
        y: lung.y - mouthHeight + 4 - t * (25 + seed % 25),
        radius: 1 + seed % 4,
        opacity: Math.min(1, .3 + t * 4, (1 - t) * 3.5),
      });
    }
  }
  return bubbles;
}

// A soft local bioluminescent bloom, not an indicator of the oxygen radius.
export function drawCoralLungGlow(ctx, lung, elapsed, reducedMotion = false) {
  const { swell, active, phase } = coralLungBreath(lung, elapsed);
  const intensity = active ? (reducedMotion ? 1 : .89 + .11 * Math.sin(phase * 6)) : .22 + swell * .16;
  const {x, y} = lung;
  const cy = y - 29;
  const radius = 36;
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  const glow = ctx.createRadialGradient(x, cy, 1, x, cy, radius);
  glow.addColorStop(0, 'rgba(115,235,200,' + (.25 * intensity) + ')');
  glow.addColorStop(.32, 'rgba(81,201,167,' + (.14 * intensity) + ')');
  glow.addColorStop(.7, 'rgba(48,149,134,' + (.045 * intensity) + ')');
  glow.addColorStop(1, 'rgba(48,149,134,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(x-radius,cy-radius,radius*2,radius*2);
  ctx.restore();
}

export function drawCoralLung(ctx, rect, polygon, lung, elapsed, reducedMotion) {
  const {x, y, variant} = lung;
  const {swell, active, phase} = coralLungBreath(lung, elapsed);
  const [dark, base, mid, light, tip] = palettes[variant];
  const expansion = reducedMotion ? (active ? 1 : .25) : breathingExpansion(swell, active, phase);
  const bubbles = coralLungBubbles(lung, elapsed, reducedMotion);
  // Rugged, layered holdfast and three ribbed, breathing siphons.
  polygon([[x-31,y],[x-25,y-6],[x-17,y-9],[x-10,y-4],[x+5,y-10],[x+20,y-9],[x+29,y-3],[x+33,y]],dark);
  polygon([[x-26,y-2],[x-18,y-7],[x-9,y-5],[x+4,y-8],[x+18,y-5],[x+25,y-1]],base);
  for(const [offset,height,width] of SIPHONS) {
    const h=siphonHeight(offset, height, expansion);
    const w=width+Math.round(expansion*3);
    const bx=x+offset, top=y-h;
    polygon([[bx-w*.7,y-2],[bx-w,y-h*.4],[bx-w*.85,top+7],[bx-w*.45,top+1],[bx+w*.4,top],[bx+w*.9,top+7],[bx+w,y-h*.4],[bx+w*.6,y-2]],dark);
    polygon([[bx-w*.58,y-3],[bx-w*.72,y-h*.45],[bx-w*.52,top+5],[bx+w*.35,top+4],[bx+w*.72,top+10],[bx+w*.66,y-h*.33],[bx+w*.38,y-3]],base);
    for(let j=0;j<4;j++){
      const yy=top+9+j*(h-12)/4;
      const rw=Math.max(3,Math.round(w*(.66-j*.055)));
      polygon([[bx-rw,yy],[bx-2,yy+3],[bx+rw,yy],[bx+rw-1,yy+2],[bx-2,yy+5],[bx-rw,yy+2]],mid);
      rect(bx-rw+1,yy+1,2,1,light);
    }
    polygon([[bx-w*.7,top+4],[bx-w*.38,top],[bx+w*.36,top],[bx+w*.72,top+4],[bx+w*.34,top+8],[bx-w*.36,top+8]],light);
    polygon([[bx-w*.44,top+4],[bx-w*.24,top+2],[bx+w*.24,top+2],[bx+w*.44,top+4],[bx+w*.22,top+6],[bx-w*.22,top+6]],active?'#9af4d6':dark);
    rect(bx-w*.34,top+1,Math.max(2,Math.round(w*.32)),1,tip);
  }
  for(let i=0;i<9;i++) {
    const dx=(i*17%57)-28;
    rect(x+dx,y-2-i%3,2+i%2,1,i%3===0?light:mid);
  }
  // Transparent, individually drifting pixel bubbles rather than a range marker.
  ctx.save();
  for (const { x: bx, y: by, radius: r, opacity } of bubbles) {
    ctx.globalAlpha = opacity;
    if (r === 1) {
      rect(bx, by, 1, 1, '#c5f9e8');
      continue;
    }
    rect(bx-r+1,by-r,2*r-1,1,'#a3e5d5');
    rect(bx-r,by-r+1,1,2*r-2,'#90cfc9');
    rect(bx+r-1,by-r+1,1,2*r-2,'#589b9f');
    rect(bx-r+1,by+r-1,2*r-2,1,'#76b9b7');
    rect(bx-r+1,by-r+1,1,1,'#edfff4');
    if (r >= 3) rect(bx-r+2,by-r+1,1,1,'#c0f3e5');
  }
  ctx.restore();
}
