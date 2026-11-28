import { CORAL_LUNG_CENTER, CORAL_LUNG_RADIUS, coralLungBreath } from './world/coral-lungs.js';

const palettes = [
  ['#252b43','#514561','#976477','#cf8b95','#f4c6ad'],
  ['#203b42','#315e60','#53938a','#86c7a7','#d7e9bb'],
  ['#302b49','#514578','#8871a2','#bca0c7','#f5c7e3'],
];

export function drawCoralLung(ctx, rect, polygon, lung, elapsed, reducedMotion) {
  const {x, y, variant} = lung;
  const {swell, active, phase} = coralLungBreath(lung, elapsed);
  const [dark, base, mid, light, tip] = palettes[variant];
  const expansion = reducedMotion ? (active ? 1 : .25) : swell;
  const cy = y - CORAL_LUNG_CENTER;
  const radius = CORAL_LUNG_RADIUS;
  // Breathable halo matches the simulation radius, not a rising vent plume.
  if (active) {
    ctx.save();
    ctx.fillStyle = 'rgba(129,239,220,.085)';
    ctx.beginPath(); ctx.arc(x, cy, radius, 0, Math.PI*2); ctx.fill();
    ctx.strokeStyle = 'rgba(154,245,222,.48)';
    ctx.lineWidth = 1;
    ctx.setLineDash?.([2,5]);
    ctx.beginPath(); ctx.arc(x, cy, radius-.5, 0, Math.PI*2); ctx.stroke();
    ctx.restore();
    for(let i=0;i<16;i++) {
      const a=i*2.39996, p=reducedMotion ? .7 : ((phase-2)*.36+i*.137)%1;
      const d=radius*(.13+.8*p);
      rect(x+Math.cos(a)*d,cy+Math.sin(a)*d, i%4===0?2:1, 1,
        i%3===0?'#d3fff0':'#75cbb7');
    }
  }
  // Rugged, layered holdfast and three ribbed, breathing siphons.
  polygon([[x-31,y],[x-25,y-6],[x-17,y-9],[x-10,y-4],[x+5,y-10],[x+20,y-9],[x+29,y-3],[x+33,y]],dark);
  polygon([[x-26,y-2],[x-18,y-7],[x-9,y-5],[x+4,y-8],[x+18,y-5],[x+25,y-1]],base);
  for(const [offset,height,width] of [[-17,24,10],[17,28,10],[0,37,15]]) {
    const h=height+Math.round(expansion*(offset===0?9:5));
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
}
