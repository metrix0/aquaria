const shell=['#273c40','#526960','#8e9c83','#c9c6a0','#e4d8b2'];
export function drawBoneParasite(ctx,rect,poly,mob,time,reducedMotion=false){
  const mode=mob.parasiteMode??'patrol',charging=mode==='windup',attacking=mode==='strike',recovering=mode==='recover'||mode==='stagger';
  const phase=reducedMotion?0:(mob.parasiteStroke??time*6);
  const angle=mob.parasiteAngle??0,face=mob.facing??1;
  const pitch=charging||attacking?Math.atan2(Math.sin(angle),Math.abs(Math.cos(angle))):Math.max(-.55,Math.min(.55,(mob.dy??0)/100));
  ctx.save();ctx.rotate(pitch*face);ctx.scale(face,1);
  const enraged=mob.health<=mob.maxHealth/2;
  if(charging){
    // The closing mandible silhouettes follow the same bearing as the strike.
    const slash=mob.parasiteAttack==='slash';
    const spread=(slash?13:7)+mob.parasiteTimer*13;
    const color=mob.parasiteTimer<=.30?'#ffe2b9':'#ffac73';
    for(const side of [-1,1]){
      const y=side*spread;
      poly([[22,0],[37,y],[51,y],[35,y*.58]],'#ea995940');
      poly([[34,y],[45,y],[52,y*.45],[44,y*.68]],color);
      if(slash)poly([[27,y],[37,y*1.2],[42,y],[36,y*1.04]],color);
    }
  }
  const coil=charging?.62:attacking?1.1:recovering?.87:1;
  const points=Array.from({length:8},(_,i)=>[10-i*5*coil,Math.sin(phase-i*.68)*(charging?5:attacking?1.2:3.3)*(i/7)]);
  for(let i=points.length-1;i>=0;i--){
    const [x,y]=points[i],h=5.6-i*.42,prev=points[Math.max(0,i-1)];
    poly([[x-4,y-h+1],[prev[0]+2,prev[1]-h+1],[prev[0]+2,prev[1]+h-1],[x-4,y+h-1]],'#3b5555');
    for(const side of [-1,1]){
      const fan=attacking?3:charging?7:5+Math.sin(phase-i*.85)*2.8,tipX=x-6+(recovering?2:0);
      poly([[x-1,y+side*2],[tipX,y+side*(h+fan)],[x-7,y+side*(h+fan+1)],[x+2,y+side*(h-1)]],shell[0]);
      poly([[x-1,y+side*3],[tipX,y+side*(h+fan)],[x-3,y+side*(h+1)]],shell[2]);
    }
    poly([[x-4,y],[x-3,y-h],[x+3,y-h-1],[x+5,y],[x+3,y+h+1],[x-3,y+h]],shell[0]);
    poly([[x-3,y-1],[x-2,y-h+1],[x+2,y-h],[x+4,y],[x+2,y+h-1],[x-2,y+h-1]],shell[2]);
    rect(x-2,y-h+1,4,2,shell[4]);rect(x-2,y+h-2,4,1,shell[1]);
    if(enraged && i%2===0)rect(x-1,y-1,3,2,'#ff9257');
    if(i<5)poly([[x-2,y-h],[x-5,y-h-4],[x+2,y-h]],shell[3]);
  }
  const [tailX,tailY]=points.at(-1);
  poly([[tailX+2,tailY-3],[tailX-7,tailY-6],[tailX-5,tailY],[tailX-7,tailY+6],[tailX+2,tailY+3]],shell[1]);
  const gape=charging?5+Math.sin(phase)*.8:attacking?7:recovering?1:2.4;
  poly([[6,-6],[12,-10],[19,-8],[23,-3],[23,3],[19,8],[12,10],[6,6]],shell[0]);
  poly([[8,-5],[12,-8],[18,-6],[20,-2],[20,2],[18,6],[12,8],[8,5]],shell[2]);
  poly([[10,-6],[13,-8],[18,-6],[16,-3],[10,-4]],shell[4]);
  for(const side of [-1,1]){
    poly([[17,side*3],[22,side*(gape+2)],[27,side*gape],[24,side*(gape-3)],[21,side*2]],shell[0]);
    poly([[19,side*3],[22,side*(gape+1)],[26,side*gape],[23,side*(gape-2)]],shell[3]);
    rect(14,side*4-1,4,2,charging?'#ff9d65':attacking?'#ffcf8e':'#e9c277');
    rect(15,side*4-1,2,1,charging?'#fff0b1':'#fff0d3');
  }
  if(charging){ctx.save();ctx.globalAlpha*=.35+.18*Math.sin(phase*2);
    poly([[18,-5],[24,-gape-2],[29,0],[24,gape+2],[18,5]],'#e78e56');ctx.restore();}
  if(attacking){for(let i=0;i<4;i++)rect(-22-i*3,-8+i*5,9+i*2,1,'#b0d6d290');
    if(mob.parasiteAttack==='slash'){
      poly([[15,-10],[27,-13],[32,-6],[27,-4],[25,-9]],'#d6ede5b0');
      poly([[15,10],[27,13],[32,6],[27,4],[25,9]],'#d6ede5b0');}}
  ctx.restore();
}
