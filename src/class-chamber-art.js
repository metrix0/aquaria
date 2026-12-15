import { TILE } from './world/generation.js';
import { DOME_ORB_TELEPORT_SECONDS, STATUE_AWAKEN_SECONDS, WATER_TEMPLE_INTERIOR, coliseumLightLevel, coliseumSymbolLevel, sanctuaryLightLevel, sanctuaryBrazierLevel } from './world/water-temple-interior.js';

// Player-scale sculptures with directional stone facets and recessed architectural depth.
const C = { black:'#101922', dark:'#243543', stone:'#435962', mid:'#637d82', light:'#91a3a0',
  pale:'#b4c4bc', gold:'#a88b60', gilt:'#dbc498', recess:'#182731', floor:'#30454b' };
const clamp = x => Math.max(0,Math.min(1,x));

export function drawClassChamber(ctx, world, bounds, time, activeClass, reducedMotion) {
  const statues = world.items.filter(item => item.kind === 'class-statue');
  const signs = world.items.filter(item => item.kind === 'temple-sign');
  const floor = WATER_TEMPLE_INTERIOR.lowerFloorRow * TILE;
  const lowerSpanH = 20 * TILE;
  const lowerTop = floor - lowerSpanH;
  const upperFloor = WATER_TEMPLE_INTERIOR.upperFloorRow * TILE;
  const illumination = sanctuaryLightLevel(world);
  const left = bounds.left*TILE, right = (bounds.right+1)*TILE;
  const visible = (x,w) => x+w>=left && x<=right;
  const rect = (x,y,w,h,color) => {
    if(w<=0||h<=0||!visible(x,w)) return;
    ctx.fillStyle=color;ctx.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h));
  };
  const poly = (p,color) => {
    if (!visible(Math.min(...p.map(v=>v[0])),Math.max(...p.map(v=>v[0]))-Math.min(...p.map(v=>v[0])))) return;
    ctx.beginPath();p.forEach(([x,y],i)=>i?ctx.lineTo(Math.round(x),Math.round(y)):ctx.moveTo(Math.round(x),Math.round(y)));
    ctx.closePath();ctx.fillStyle=color;ctx.fill();
  };
  const disc = (x,y,r,color) => {
    if (!visible(x-r,2*r)) return;
    ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fillStyle=color;ctx.fill();
  };
  const ring = (x,y,r,color,width=2) => {
    if(!visible(x-r,2*r))return;
    ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();
  };
  const line = (points,color,width=1) => {
    if(!visible(Math.min(...points.map(p=>p[0])),Math.max(...points.map(p=>p[0]))-Math.min(...points.map(p=>p[0]))))return;
    ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(Math.round(x),Math.round(y)):ctx.moveTo(Math.round(x),Math.round(y)));
    ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();
  };
  const beam = (x,y,w,h,color,alpha=.11) => {
    ctx.save();ctx.globalAlpha=alpha;poly([[x-w,y],[x+w,y],[x+w*.23,y-h],[x-w*.23,y-h]],color);ctx.restore();
  };
  const diamond=(x,y,r,color)=>poly([[x,y-r],[x+r,y],[x,y+r],[x-r,y]],color);
  const gem = (x,y,r,color) => {
    poly([[x,y-r],[x+r,y],[x,y+r],[x-r,y]],C.dark);
    poly([[x,y-r+3],[x+r-3,y],[x,y+r-3],[x-r+3,y]],color);
    rect(x-1,y-r+4,2,Math.max(1,r-4),C.pale);
  };
  const cornice = (x,y,w) => {
    rect(x-6,y,w+12,5,C.pale);rect(x-3,y+5,w+6,9,C.stone);rect(x,y+14,w,3,C.gold);
  };
  function arch(cx,base,w,h) {
    const a=w/2, top=base-h;
    for(const [inset,color] of [[0,C.stone],[5,C.mid],[10,C.dark],[15,C.recess]]) {
      const k=a-inset;
      poly([[cx-k,base],[cx-k,top+75],[cx-k*.66,top+28],[cx,top+inset],
        [cx+k*.66,top+28],[cx+k,top+75],[cx+k,base]],color);
    }
    for(const s of [-1,1])for(let j=0;j<7;j++){
      const f=(j+.5)/7,xx=cx+s*a*f,yy=top+(f<.66?f/.66*28:28+(f-.66)/.34*47);
      line([[xx,yy],[xx+s*6,yy+8]],'#657b79',1);
    }
    gem(cx,top+16,11,C.gold);
    rect(cx-a+6,top+80,3,h-80,C.gold);
    rect(cx+a-9,top+80,3,h-80,C.gold);
  }
  function column(x,base,h) {
    rect(x-18,base-8,36,8,C.mid);rect(x-14,base-h,28,h-8,C.stone);
    rect(x-13,base-h+14,5,h-26,C.light);
    for(const dx of [-5,3,10])rect(x+dx,base-h+18,3,h-30,C.dark);
    for(let y=base-h+29;y<base-20;y+=21){
      rect(x-13,y,26,1,'#23363d');rect(x-12,y+1,11,1,'#86958b');
    }
    cornice(x-17,base-h,34);
    poly([[x-20,base-h+14],[x+20,base-h+14],[x+12,base-h+25],[x-12,base-h+25]],C.mid);
    rect(x-23,base-20,46,4,C.stone);rect(x-20,base-16,40,2,C.gilt);
    rect(x-24,base-6,48,6,C.dark);rect(x-24,base-6,48,1,C.light);
  }

  const uStartX = WATER_TEMPLE_INTERIOR.pistonRoomStartCol * TILE;
  const uEndX = (WATER_TEMPLE_INTERIOR.pistonRoomStartCol + WATER_TEMPLE_INTERIOR.pistonRoomCols) * TILE;
  const uCenter = uStartX + (uEndX - uStartX) / 2;
  const uSpan = statues.length >= 3 ? statues[2].x - statues[0].x : 16 * TILE;
  const domeHalf = 236;
  const domeBase = upperFloor - 14;
  const domeHeight = 258;
  const domeTop = domeBase - domeHeight;
  const domeOutline = [
    [uCenter - domeHalf, domeBase],
    [uCenter - domeHalf, domeBase - domeHeight * 0.17],
    [uCenter - domeHalf * 0.82, domeBase - domeHeight * 0.47],
    [uCenter - domeHalf * 0.48, domeBase - domeHeight * 0.73],
    [uCenter - domeHalf * 0.18, domeBase - domeHeight * 0.91],
    [uCenter, domeTop],
    [uCenter + domeHalf * 0.18, domeBase - domeHeight * 0.91],
    [uCenter + domeHalf * 0.48, domeBase - domeHeight * 0.73],
    [uCenter + domeHalf * 0.82, domeBase - domeHeight * 0.47],
    [uCenter + domeHalf, domeBase - domeHeight * 0.17],
    [uCenter + domeHalf, domeBase],
  ];

  // Underground vaulted chamber backdrop only beneath the sunken temple roof (and below the glass dome inside the tower).
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, lowerTop, world.cols * TILE, floor + 240 - lowerTop);
  ctx.rect(uStartX, upperFloor, uEndX - uStartX, floor + 240 - upperFloor);
  ctx.clip();
  rect(0, upperFloor, world.cols * TILE, floor + 120 - upperFloor, C.dark);
  for(let y=Math.max(upperFloor,Math.floor(bounds.top*TILE/24)*24);y<floor;y+=24) {
    const offset=(y/24%2)*24;
    for(let x=Math.max(0,Math.floor((left-offset)/48)*48+offset);x<right;x+=48) {
      const shade=((Math.floor(x/48)*19+Math.floor(y/24)*7)%5+5)%5;
      rect(x,y,47,23,['#293b48','#30424d','#344650','#2d404a','#384b55'][shade]);
      if(shade===4)rect(x+3,y+2,40,1,'#485b62');
    }
  }
  ctx.restore();
  // Recessed side aisles, framing the ancient triptych with structural depth.
  for(const cx of [104, WATER_TEMPLE_INTERIOR.mainRoomCols * TILE - 104]){
    ctx.save();ctx.globalAlpha=.52;
    arch(cx,floor-9,92,lowerSpanH-88);
    column(cx-49,floor,lowerSpanH-76);column(cx+49,floor,lowerSpanH-76);
    ctx.restore();
  }
  rect(0,floor-48,world.cols*TILE,48,'#26363e');
  rect(0,floor-48,world.cols*TILE,3,'#576562');
  rect(0,floor-45,world.cols*TILE,2,'#17252c');
  rect(0,floor-14,world.cols*TILE,14,C.stone);
  rect(0,floor-15,world.cols*TILE,3,C.gold);
  rect(0,lowerTop+50,world.cols*TILE,5,C.gold);
  rect(0,lowerTop+55,world.cols*TILE,10,C.stone);
  // One continuous sanctuary, not three unrelated display stands.
  const center = signs[0]?.x ?? (WATER_TEMPLE_INTERIOR.mainRoomCols * TILE) / 2;
  const span = 14 * TILE;
  ctx.save();ctx.globalAlpha=.76;
  arch(center,floor-7,span+114,lowerSpanH-65);
  column(center-span/2-62,floor,lowerSpanH-55);
  column(center+span/2+62,floor,lowerSpanH-55);
  ctx.restore();
  // Great carved celestial seal above the three oaths, with a deeply inset
  // wheel, radiating ribs, and antique bronze inlays.
  const crestY=floor-207;
  disc(center,crestY,45,'#182c33');disc(center,crestY,42,'#67796f');
  disc(center,crestY,37,'#263b43');
  ring(center,crestY,32,'#9a9f83',2);ring(center,crestY,26,'#596d64',1);
  for(let j=0;j<12;j++){
    const q=j*Math.PI/6;
    line([[center+Math.cos(q)*29,crestY+Math.sin(q)*29],[center+Math.cos(q)*39,crestY+Math.sin(q)*39]],'#b0aa88',2);
    diamond(center+Math.cos(q)*23,crestY+Math.sin(q)*23,2,'#82978b');
  }
  diamond(center,crestY,15,'#718e83');
  diamond(center,crestY,10,illumination>0?'#98c9be':'#405c59');
  if(illumination>0){
    ctx.save();ctx.globalAlpha=.14*illumination;
    disc(center,crestY,30,'#96ebdd');ctx.restore();
    beam(center,floor-2,span*.62,lowerSpanH-58,'#9abdb8',illumination*.065);
  }
  // Continuous recessed frieze and stepped stone altar across all three bays.
  rect(center-span/2-46,floor-150,span+92,13,'#24363e');
  rect(center-span/2-46,floor-150,span+92,2,'#7b8c85');
  for(let x=center-span/2-40;x<center+span/2+42;x+=16){
    poly([[x,floor-145],[x+6,floor-141],[x+12,floor-145],[x+6,floor-148]],'#667a75');
  }
  rect(center-span/2-42,floor-5,span+84,5,'#425b60');
  rect(center-span/2-42,floor-6,span+84,1,'#85958a');
  // Stone ribs between the three niches; the arch stays a single monument.
  for(const cx of [center-span/4,center+span/4]){
    rect(cx-5,floor-136,10,130,'#263e44');
    rect(cx-5,floor-136,2,130,'#819389');
    rect(cx+3,floor-136,2,130,'#182a30');
    rect(cx-8,floor-138,16,4,'#87978b');
    rect(cx-9,floor-7,18,7,'#546c68');
  }
  // Upper Class Sanctuary: inside the exterior Glass Dome overlooking the live sky, sun/stars, and ocean horizon.
  const domeAwake = world.coliseumPiston?.status === 'raised' || illumination > 0 || Boolean(world.statueAwakening);
  const domeGlow = domeAwake ? (world.statueAwakening ? 1 : Math.max(0.65, illumination)) : 0.35;
  if (visible(uStartX - 48, uEndX - uStartX + 96) && bounds.top * TILE <= upperFloor + 40) {
    // 1. Semi-transparent frosted sea-glass panes, condensation bands, and diagonal glass sheen
    ctx.save();
    ctx.beginPath();
    domeOutline.forEach(([dx, dy], i) => (i ? ctx.lineTo(Math.round(dx), Math.round(dy)) : ctx.moveTo(Math.round(dx), Math.round(dy))));
    ctx.closePath();
    ctx.clip();
    // Base translucent frosted glass haze (softly blurs/mists sky behind the glass at both day and night)
    ctx.fillStyle = 'rgba(136, 206, 216, 0.23)';
    ctx.fillRect(uCenter - domeHalf, domeTop, domeHalf * 2, domeHeight);
    // Frosted mist thickening gently near the apex crown and lower sill balustrade
    ctx.fillStyle = 'rgba(186, 236, 242, 0.12)';
    ctx.fillRect(uCenter - domeHalf, domeTop, domeHalf * 2, Math.round(domeHeight * 0.28));
    ctx.fillRect(uCenter - domeHalf, domeBase - 42, domeHalf * 2, 42);
    ctx.fillStyle = 'rgba(208, 246, 250, 0.10)';
    ctx.fillRect(uCenter - domeHalf, domeBase - 18, domeHalf * 2, 18);
    // Crisp frosted rim mist hugging the inside of the glass arch perimeter
    line(domeOutline, 'rgba(196, 244, 248, 0.22)', 12);
    // Angled frosted specular reflection bands + bright edge glints
    for (const [gx, gw] of [[-155, 30], [-68, 16], [-18, 34], [74, 24], [150, 28]]) {
      ctx.fillStyle = 'rgba(224, 252, 252, 0.15)';
      ctx.beginPath();
      ctx.moveTo(uCenter + gx, domeTop);
      ctx.lineTo(uCenter + gx + gw, domeTop);
      ctx.lineTo(uCenter + gx + gw - 74, domeBase);
      ctx.lineTo(uCenter + gx - 74, domeBase);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(244, 255, 255, 0.20)';
      ctx.beginPath();
      ctx.moveTo(uCenter + gx + 2, domeTop);
      ctx.lineTo(uCenter + gx + 6, domeTop);
      ctx.lineTo(uCenter + gx - 68, domeBase);
      ctx.lineTo(uCenter + gx - 72, domeBase);
      ctx.closePath();
      ctx.fill();
    }
    // Subtle pixel frost stipples & horizontal pane glaze catching light near seams
    for (let fy = domeTop + 26; fy < domeBase - 12; fy += 22) {
      const frac = clamp((fy - domeTop) / Math.max(1, domeHeight));
      const rowHalf = Math.round(domeHalf * Math.min(0.96, 0.16 + frac * 0.92));
      for (let fx = -rowHalf + 18; fx < rowHalf - 18; fx += 28) {
        if (((fx + fy * 3) & 7) === 0) {
          rect(uCenter + fx, fy, 4, 2, 'rgba(220, 250, 252, 0.18)');
        }
      }
    }

    // 2. Curved exterior-matching slate & tarnished-gold dome ribs + horizontal bronze mullions
    for (const frac of [0.26, 0.54, 0.78]) {
      const spanFrac = frac < 0.3 ? 0.94 : frac < 0.6 ? 0.78 : 0.44;
      const py = Math.round(domeBase - domeHeight * frac);
      const pw = Math.round(domeHalf * spanFrac * 2);
      rect(uCenter - pw / 2, py - 2, pw, 4, '#1b3542');
      rect(uCenter - pw / 2, py - 1, pw, 2, '#ad9272');
    }
    for (const f of [-0.78, -0.52, -0.26, 0, 0.26, 0.52, 0.78]) {
      const rib = f * domeHalf;
      poly([
        [uCenter + rib - 4, domeBase],
        [uCenter + rib * 0.94 - 4, domeBase - domeHeight * 0.26],
        [uCenter + rib * 0.61 - 3, domeBase - domeHeight * 0.58],
        [uCenter + rib * 0.24 - 2, domeBase - domeHeight * 0.83],
        [uCenter - 2, domeTop + 2],
        [uCenter + 3, domeTop + 2],
        [uCenter + rib * 0.24 + 3, domeBase - domeHeight * 0.83],
        [uCenter + rib * 0.61 + 4, domeBase - domeHeight * 0.58],
        [uCenter + rib * 0.94 + 5, domeBase - domeHeight * 0.26],
        [uCenter + rib + 5, domeBase],
      ], '#244656');
      poly([
        [uCenter + rib - 2, domeBase],
        [uCenter + rib * 0.94 - 2, domeBase - domeHeight * 0.26],
        [uCenter + rib * 0.61 - 1, domeBase - domeHeight * 0.58],
        [uCenter + rib * 0.24, domeBase - domeHeight * 0.83],
        [uCenter, domeTop + 4],
        [uCenter + rib * 0.24 + 2, domeBase - domeHeight * 0.83],
        [uCenter + rib * 0.61 + 2, domeBase - domeHeight * 0.58],
        [uCenter + rib * 0.94 + 2, domeBase - domeHeight * 0.26],
        [uCenter + rib + 2, domeBase],
      ], f === 0 ? '#dfc59a' : '#ad9272');
    }
    ctx.restore();

    // 3. Outer sculpted dome arch border, apex jewel crest, and flanking stone piers
    line(domeOutline, '#132732', 8);
    line(domeOutline, '#4f8996', 4);
    line(domeOutline, '#ad9272', 1.5);
    rect(uCenter - 10, domeTop - 8, 20, 12, '#244656');
    rect(uCenter - 8, domeTop - 6, 16, 4, '#dfc59a');
    gem(uCenter, domeTop + 2, 9, domeGlow > 0.5 ? '#8ef7ea' : '#dfc59a');

    // 4. Exterior-matched stone cornice base wall & glass dome balustrade along upperFloor
    rect(uStartX, upperFloor - 16, uEndX - uStartX, 16, '#244656');
    rect(uStartX, upperFloor - 18, uEndX - uStartX, 4, '#7cb5bc');
    rect(uStartX, upperFloor - 14, uEndX - uStartX, 3, '#ad9272');
    for (let bx = uStartX + 24; bx < uEndX - 16; bx += 24) {
      if (Math.abs(bx - uCenter) < 68) continue;
      rect(bx - 2, upperFloor - 11, 4, 9, '#315d6e');
      rect(bx - 1, upperFloor - 11, 2, 9, '#4f8996');
    }
    // Exterior-style sculpted cornice shoulder blocks anchoring the dome base to the open sky
    for (const px of [uStartX + 6, uEndX - 6]) {
      rect(px - 8, upperFloor - 20, 16, 20, '#132732');
      rect(px - 6, upperFloor - 18, 12, 16, '#315d6e');
      rect(px - 9, upperFloor - 21, 18, 4, '#7cb5bc');
      rect(px - 7, upperFloor - 17, 14, 3, '#ad9272');
    }
    // Exterior temple wall shoulders descending beneath the open roof terrace on left and right
    for (const [sx, sw] of [[uStartX - 18, 18], [uEndX, 18]]) {
      rect(sx, upperFloor - 12, sw, 180, '#1b3542');
      rect(sx + (sx < uCenter ? 12 : 0), upperFloor - 12, 6, 180, '#315d6e');
      rect(sx - 2, upperFloor - 14, sw + 4, 4, '#7cb5bc');
      rect(sx, upperFloor - 10, sw, 3, '#ad9272');
    }
  }
  for(const item of statues) {
    if(!visible(item.x-60,120))continue;
    const x=item.x, base=item.floor*TILE, accent=item.accent;
    const awakening=world.statueAwakening?.id===item.id?world.statueAwakening:null;
    const progress=awakening?clamp(awakening.elapsed/STATUE_AWAKEN_SECONDS):0;
    const flash=awakening?Math.sin(Math.PI*progress):0;
    const attuned=illumination>0 && activeClass===item.classId;
    // Three narrow apses carved into the same ancient sanctuary wall.
    const shadow='#17282e', dark='#334b50', mid='#54716f', lit='#819c90', edge='#a8b8a6';
    const bronze='#6a837a', gold='#a2b1a0', glow=attuned||awakening?accent:dark;
    const P0=(pts,c)=>poly(pts.map(([dx,dy])=>[x+dx,base+dy]),c);
    const R0=(dx,dy,w,h,c)=>rect(x+dx,base+dy,w,h,c);
    if (item.floor === WATER_TEMPLE_INTERIOR.upperFloorRow) {
      // Open glass-backed lancet arch frame inside the Glass Dome so the sky remains visible behind the statue.
      const archFrame = [[x - 46, base - 4], [x - 46, base - 89], [x - 30, base - 113], [x, base - 132], [x + 30, base - 113], [x + 46, base - 89], [x + 46, base - 4]];
      ctx.save();
      ctx.beginPath();
      archFrame.forEach(([px, py], idx) => (idx ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
      ctx.closePath();
      ctx.fillStyle = 'rgba(156, 224, 234, 0.12)';
      ctx.fill();
      ctx.restore();
      line(archFrame, '#132732', 6);
      line(archFrame, '#4f8996', 3);
      line(archFrame, '#ad9272', 1.2);
      ring(x, base - 84, 21, '#4f8996', 2);
      ring(x, base - 84, 15, '#ad9272', 1);
      for (let i = 0; i < 8; i++) {
        const q = (i * Math.PI) / 4;
        R0(Math.cos(q) * 20 - 1, -84 + Math.sin(q) * 20 - 1, 2, 2, '#ad9272');
      }
      gem(x, base - 130, 6, attuned || awakening ? accent : '#dfc59a');
    } else {
      P0([[-49,-4],[-49,-91],[-32,-115],[0,-136],[32,-115],[49,-91],[49,-4]],'#50636a');
      P0([[-44,-4],[-44,-89],[-28,-111],[0,-128],[28,-111],[44,-89],[44,-4]],shadow);
      P0([[-44,-89],[-40,-85],[-40,-5],[-44,-4]],'#607b75');
      P0([[44,-89],[40,-85],[40,-5],[44,-4]],dark);
      for(let j=-80;j<-8;j+=14){R0(-40,j,80,1,'#293941');R0(-40,j+1,80,1,'#35484a');}
      disc(x,base-84,22,'#253d43');ring(x,base-84,21,'#536d66',1);
      ring(x,base-84,16,'#405553',1);
      for(let i=0;i<8;i++){
        const q=i*Math.PI/4;
        R0(Math.cos(q)*20-1,-84+Math.sin(q)*20-1,2,2,bronze);
      }
      for(let i=0;i<4;i++){
        const d=i*8;
        line([[x-42+d,base-94-d],[x-47+d,base-97-d]],'#80968a');
        line([[x+42-d,base-94-d],[x+47-d,base-97-d]],'#344b4e');
      }
      for(const s of [-1,1]){
        R0(s*34-2,-78,4,58,'#3b5152');
        R0(s*34-2,-78,1,58,'#71877e');
        R0(s*34-4,-80,8,3,bronze);
      }
    }
    // Three-dimensional plinth: top, front, side and contact shadow.
    P0([[-25,-3],[18,-3],[27,0],[-17,0]],'#111b20');
    P0([[-24,-11],[18,-11],[25,-8],[-18,-8]],lit);
    R0(-18,-8,43,8,dark);R0(-18,-8,43,1,edge);
    P0([[18,-11],[25,-8],[25,0],[18,-3]],shadow);
    R0(-15,-5,32,3,mid);R0(-13,-4,28,1,bronze);

    const b=base-11;
    const R=(dx,dy,w,h,c)=>rect(x+dx,b+dy,w,h,c);
    const P=(pts,c)=>poly(pts.map(([dx,dy])=>[x+dx,b+dy]),c);
    // Chiseled sacred effigies, with ritual weapons and finely carved stone.
    const rune = attuned || awakening ? accent : '#8a9e91';
    const notch = (dx,dy) => {R(dx,dy,1,3,shadow);R(dx+1,dy+2,2,1,dark);};
    function head(hood=false) {
      if(hood){
        P([[-7,-45],[-6,-51],[-3,-56],[2,-56],[6,-52],[8,-45],[5,-42],[-5,-42]],shadow);
        P([[-6,-46],[-5,-52],[-2,-56],[1,-55],[0,-50],[-3,-45]],lit);
      }else{
        P([[-5,-47],[-4,-53],[-1,-56],[3,-55],[5,-52],[5,-46],[2,-43],[-3,-44]],dark);
        P([[-4,-51],[-2,-55],[1,-55],[2,-50],[-2,-48]],lit);
      }
      P([[-3,-51],[1,-53],[4,-51],[4,-47],[1,-44],[-3,-46]],mid);
      R(-3,-50,2,1,shadow);R(2,-50,2,1,shadow);
      R(0,-49,1,3,lit);R(-1,-46,3,1,dark);
      if(awakening||attuned) {R(-3,-50,2,1,glow);R(2,-50,2,1,glow);}
      R(-2,-44,5,3,dark);
    }
    function robes(width, lean=0){
      P([[-7,-42],[7,-42],[11,-35],[7,-22],[width-2,0],[-width,0],[-8,-23],[-11,-35]],shadow);
      P([[-7,-41],[-2,-39],[-1,-24],[-width+3,-2],[-width+9,-2],[2,-20],[5,-40]],mid);
      P([[5,-41],[10,-35],[6,-23],[width-3,-2],[width-8,-2],[2,-23]],dark);
      P([[-5,-36],[-3,-26],[-9,-8],[-width+5,-2],[-width+7,-12],[-5,-25]],lit);
      for(let i=0;i<3;i++){
        P([[lean-2+i*3,-23],[lean+i*3,-21],[lean-5+i*5,-3],[lean-7+i*5,-3]],i===0?lit:dark);
      }
      R(-5,-23,10,2,bronze);R(-1,-23,2,2,edge);
    }
    if(item.classId==='warden'){
      // Armored sentinel with a heavy crescent-bladed ceremonial axe.
      P([[-9,-41],[-5,-43],[5,-43],[10,-39],[13,-34],[10,-24],[7,-17],[8,0],[-8,0],[-7,-17],[-12,-33]],shadow);
      P([[-8,-40],[-4,-42],[3,-41],[6,-35],[4,-23],[-6,-23],[-9,-34]],mid);
      P([[3,-41],[9,-38],[11,-33],[8,-25],[4,-23],[6,-35]],dark);
      P([[-12,-36],[-9,-40],[-4,-37],[-6,-32],[-13,-32]],lit);
      P([[7,-40],[12,-36],[12,-32],[7,-32]],dark);
      P([[-5,-38],[2,-38],[4,-31],[0,-29],[-5,-31]],lit);
      R(-6,-26,12,2,bronze);R(-5,-23,10,2,dark);
      P([[-7,-21],[-2,-21],[-3,-4],[-8,-4]],mid);
      P([[2,-21],[7,-21],[8,-4],[3,-4]],dark);
      R(-9,-4,7,4,dark);R(2,-4,8,4,dark);R(-8,-3,5,1,lit);
      head();
      // Ancient helmet ridge and cheek guards, no cartoon visor.
      P([[-5,-52],[-4,-56],[0,-57],[3,-56],[4,-53],[0,-54]],lit);
      R(-5,-50,1,5,dark);R(4,-50,1,5,dark);
      P([[-14,-36],[-10,-41],[-6,-40],[-8,-35],[-13,-32]],dark);
      P([[-14,-36],[-10,-40],[-7,-39],[-9,-36]],edge);
      P([[7,-41],[13,-39],[15,-34],[10,-32],[7,-36]],dark);
      R(9,-39,4,1,lit);
      P([[-6,-37],[0,-39],[5,-36],[0,-32],[-6,-34]],dark);
      P([[-3,-36],[0,-38],[3,-36],[0,-34]],rune);
      R(-6,-29,12,1,lit);R(-5,-22,10,1,edge);
      R(-7,-19,4,1,lit);R(3,-19,4,1,mid);
      // Planted haft, pronounced blade bevel, and gripping gauntlet.
      R(13,-51,3,51,shadow);R(13,-50,1,49,lit);
      P([[13,-52],[23,-56],[25,-55],[23,-48],[25,-40],[22,-38],[13,-43]],shadow);
      P([[14,-51],[23,-55],[23,-50],[21,-48],[23,-41],[22,-40],[14,-44]],mid);
      P([[23,-55],[22,-49],[21,-48],[23,-41],[22,-40],[24,-40],[24,-47]],edge);
      P([[10,-51],[5,-54],[3,-51],[5,-45],[10,-45],[13,-48]],dark);
      R(8,-51,5,1,lit);R(14,-48,4,1,rune);
      P([[8,-34],[12,-28],[15,-27],[16,-30],[12,-31]],mid);
      R(13,-29,4,3,lit);R(13,-28,3,1,edge);
      notch(19,-50);notch(-7,-34);
      // Engraved armor plates, chiselled relief and an ancient shield boss.
      for(let j=0;j<3;j++){
        R(-6,-20+j*4,4,1,lit);R(3,-20+j*4,4,1,mid);
      }
      P([[-4,-41],[0,-43],[4,-41],[0,-39]],edge);
      // Narrow shield leaning against the plinth.
      P([[-20,-30],[-13,-33],[-8,-30],[-9,-15],[-14,-8],[-20,-15]],shadow);
      P([[-19,-29],[-13,-31],[-10,-28],[-11,-16],[-14,-11],[-18,-16]],mid);
      P([[-19,-29],[-13,-31],[-14,-14],[-18,-16]],lit);
      R(-14,-28,1,13,edge);
      P([[-17,-23],[-14,-26],[-11,-23],[-14,-19]],dark);
      P([[-16,-23],[-14,-25],[-12,-23],[-14,-21]],rune);
    }else if(item.classId==='wayfarer'){
      // Blade pilgrim with a wind-worn mantle, long sword and recurved bow.
      robes(13,-1);head(true);
      P([[-7,-41],[-12,-37],[-15,-25],[-18,-6],[-15,-3],[-10,-18],[-8,-31]],dark);
      P([[-10,-37],[-13,-28],[-15,-13],[-15,-8],[-12,-18],[-9,-32]],lit);
      P([[-7,-37],[-4,-39],[7,-26],[5,-24]],bronze);
      P([[-9,-41],[-14,-39],[-20,-29],[-23,-9],[-19,-2],[-14,-11],[-12,-27]],shadow);
      P([[-12,-38],[-16,-29],[-20,-11],[-19,-6],[-16,-15],[-14,-27]],mid);
      P([[-15,-31],[-17,-19],[-20,-9],[-19,-16]],lit);
      P([[-5,-40],[-2,-39],[-4,-36],[-7,-37]],rune);
      P([[8,-37],[12,-32],[16,-30],[16,-27],[7,-29]],mid);
      // Long stone sword pointing down, with a fuller, quillons and pommel.
      P([[13,-25],[19,-25],[19,-4],[16,0],[13,-4]],shadow);
      P([[14,-24],[18,-24],[18,-5],[16,-2],[14,-5]],mid);
      R(14,-24,1,19,edge);R(16,-23,1,19,dark);
      P([[9,-27],[23,-27],[22,-24],[17,-25],[15,-25],[10,-24]],lit);
      R(15,-35,3,8,dark);R(15,-34,1,6,bronze);
      P([[14,-36],[16,-39],[19,-36],[18,-34],[15,-34]],mid);
      R(13,-32,5,3,lit);R(14,-32,3,1,edge);
      // Left hand carries a tall recurve, with a taut string and carved grip.
      P([[-16,-56],[-21,-53],[-24,-46],[-26,-36],[-26,-25],[-23,-15],[-20,-8],[-16,-5],[-18,-12],[-21,-20],[-22,-30],[-21,-40],[-19,-49]],shadow);
      P([[-16,-56],[-20,-52],[-23,-45],[-25,-36],[-25,-26],[-22,-15],[-19,-8],[-16,-5],[-18,-11],[-21,-20],[-23,-30],[-22,-40],[-20,-49]],mid);
      P([[-16,-56],[-21,-52],[-24,-45],[-25,-36],[-24,-26],[-22,-16],[-20,-9],[-22,-18],[-25,-27],[-26,-36],[-24,-46],[-21,-53]],lit);
      R(-17,-55,1,49,bronze);
      R(-26,-34,5,7,dark);R(-25,-33,2,5,edge);
      P([[-10,-38],[-13,-33],[-23,-32],[-23,-28],[-12,-29],[-7,-33]],mid);
      P([[-11,-36],[-14,-32],[-22,-32],[-22,-30],[-13,-30]],lit);
      R(-25,-32,4,4,mid);R(-25,-32,2,1,edge);
      notch(-16,-16);notch(16,-14);
    }else{
      // Scholar in long temple vestments, bowed head, staff and an open stone codex.
      robes(16,1);head(true);
      P([[-7,-41],[-2,-38],[0,-29],[2,-38],[7,-41],[5,-35],[0,-26],[-5,-35]],bronze);
      P([[-9,-36],[-15,-29],[-14,-23],[-7,-30]],lit);
      P([[8,-37],[13,-32],[15,-26],[12,-24],[7,-30]],dark);
      R(13,-28,4,3,mid);
      // Engraved ritual vestments and a crescent scepter enclosing a crystal.
      P([[-7,-40],[-4,-38],[-6,-26],[-10,-13],[-12,-12],[-8,-26]],lit);
      P([[5,-40],[8,-38],[7,-25],[12,-13],[9,-12],[4,-25]],dark);
      for(let j=0;j<3;j++){R(-8+j,-31+j*5,2,1,bronze);R(5+j,-31+j*5,2,1,bronze);}
      R(-13,-3,25,1,lit);
      R(17,-49,3,49,shadow);R(17,-48,1,47,lit);
      P([[17,-49],[12,-53],[11,-57],[14,-57],[14,-54],[18,-51],[22,-54],[22,-57],[25,-57],[24,-52],[20,-49]],mid);
      P([[12,-57],[14,-57],[14,-54],[18,-51],[17,-50],[13,-53]],edge);
      P([[18,-57],[21,-54],[18,-51],[15,-54]],rune);
      R(16,-45,5,2,bronze);R(16,-9,5,2,bronze);notch(17,-19);
      const by=-29-(awakening&&!reducedMotion?Math.round(Math.sin(progress*Math.PI)*4):0);
      P([[-22,by],[-15,by-3],[-8,by],[-8,by+8],[-15,by+6],[-22,by+8]],shadow);
      P([[-21,by],[-15,by-2],[-9,by],[-9,by+6],[-15,by+4],[-21,by+6]],lit);
      R(-15,by-1,1,6,dark);R(-20,by+2,3,1,dark);R(-13,by+2,3,1,dark);
    }
    // Fine eroded chisel marks and subdued decorative pedestal inlays.
    R(-4,-35,2,1,edge);R(4,-18,1,2,dark);
    R0(-16,-3,32,1,'#253c40');
    for(const d of [-12,12])R0(d,-6,2,2,'#819389');
    // Sparse weathered stone chips.
    R(-7,-17,2,1,'#52685e');R(4,-10,1,2,'#3d514c');R(-6,-5,2,1,'#84958a');
    notch(-5,-12);
    P0([[-4,-6],[0,-8],[4,-6],[0,-3]],rune);
    if(awakening){
      ctx.save();ctx.globalAlpha=.12+flash*.22;disc(x,base-37,22+flash*13,accent);ctx.restore();
      ring(x,base-36,16+progress*31,accent,1.5);
      // Concentric ritual wave, luminous fractures, and a rising column of light.
      ctx.save();ctx.globalAlpha=.42*flash;
      ring(x,base-36,24+progress*51,accent,1);
      beam(x,base-6,19,105,accent,.19*flash);
      for(let j=0;j<5;j++){
        const yy=base-8-j*17;
        diamond(x+(j%2?11:-10),yy,2,accent);
      }
      ctx.restore();
      for(let i=0;i<18;i++){const q=i*2.39996+progress*5,r=12+(i*17)%25+progress*7;
        R0(Math.cos(q)*r,-12-progress*74+(i*13)%25,i%4===0?2:1,i%4===0?2:1,accent);}
    }
    const sy=base-84;
    if(attuned||awakening){
      ctx.save();ctx.globalAlpha=awakening?Math.max(.15,progress):.85;
      ring(x,sy,13+flash*4,accent,1);
      if(item.classId==='warden')poly([[x,sy-7],[x+6,sy-4],[x+5,sy+4],[x,sy+7],[x-5,sy+4],[x-6,sy-4]],accent);
      else if(item.classId==='wayfarer')poly([[x-7,sy+6],[x+6,sy-6],[x+7,sy-1],[x+4,sy-3],[x-5,sy+7]],accent);
      else gem(x,sy,7,accent);
      ctx.restore();
    }
    // No nameplates: the silhouette and carved equipment identify the class.
  }
  for(const sign of signs) {
    if (!visible(sign.x - 96, 192)) continue;
    const x = sign.x;
    const base = sign.floor * TILE;
    const lit = Boolean(world.signActivated);
    const awakening = world.signAwakening;
    const elapsed = awakening ? awakening.elapsed : (lit ? 99 : 0);
    const pulse = reducedMotion ? 1 : 0.84 + Math.sin(time * 2.8) * 0.16;
    const runeLight = lit ? clamp(elapsed / 1.4) : 0;

    // Stepped stone plinth matching the sanctuary floor
    rect(x - 84, base - 7, 168, 7, C.dark);
    rect(x - 84, base - 7, 168, 2, C.light);
    rect(x - 78, base - 13, 156, 6, C.stone);
    rect(x - 78, base - 13, 156, 2, C.gilt);

    // Monumental carved stone stele body
    poly([
      [x - 74, base - 13],
      [x - 74, base - 78],
      [x - 60, base - 90],
      [x + 60, base - 90],
      [x + 74, base - 78],
      [x + 74, base - 13],
    ], C.stone);
    // Bevelled stone rim & side shading
    rect(x - 74, base - 78, 4, 65, C.light);
    rect(x + 70, base - 78, 4, 65, C.dark);
    rect(x - 58, base - 90, 116, 3, C.pale);

    // Recessed dark tablet face for carved ancient lettering
    rect(x - 66, base - 76, 132, 56, C.recess);
    rect(x - 66, base - 76, 132, 2, C.black);
    rect(x - 66, base - 22, 132, 2, C.mid);

    // Gold corner studs & top diamond crest
    for (const [cx, cy] of [[x - 66, base - 76], [x + 62, base - 76], [x - 66, base - 24], [x + 62, base - 24]]) {
      rect(cx, cy, 4, 4, C.gold);
      rect(cx + 1, cy + 1, 2, 2, C.gilt);
    }
    gem(x, base - 84, 7, lit ? '#8ef7ea' : C.gold);

    // Engraved ancient runic symbols across 3 centered lines on the stone tablet
    const drawGlyph = (gx, gy, idx, color) => {
      const pattern = idx % 8;
      if (pattern === 0) {
        rect(gx - 3, gy - 4, 2, 9, color);
        rect(gx - 3, gy - 4, 6, 2, color);
        rect(gx + 1, gy - 1, 2, 6, color);
      } else if (pattern === 1) {
        diamond(gx, gy, 4, color);
        if (lit) diamond(gx, gy, 2, C.recess);
      } else if (pattern === 2) {
        rect(gx - 3, gy - 4, 2, 9, color);
        rect(gx + 1, gy - 4, 2, 9, color);
        rect(gx - 3, gy, 6, 2, color);
      } else if (pattern === 3) {
        line([[gx - 3, gy - 4], [gx + 3, gy], [gx - 3, gy + 4]], color, 2);
        rect(gx + 1, gy - 4, 2, 2, color);
      } else if (pattern === 4) {
        rect(gx - 1, gy - 5, 2, 10, color);
        rect(gx - 4, gy - 2, 8, 2, color);
        rect(gx - 3, gy + 3, 6, 2, color);
      } else if (pattern === 5) {
        line([[gx - 3, gy + 4], [gx, gy - 4], [gx + 3, gy + 4]], color, 2);
        rect(gx - 2, gy + 1, 4, 1, color);
      } else if (pattern === 6) {
        rect(gx - 3, gy - 4, 6, 2, color);
        rect(gx - 1, gy - 4, 2, 9, color);
        rect(gx - 3, gy + 3, 6, 2, color);
      } else {
        line([[gx - 3, gy - 4], [gx + 3, gy + 4]], color, 2);
        line([[gx + 3, gy - 4], [gx - 3, gy + 4]], color, 2);
      }
    };
    ctx.save();
    if (runeLight > 0) {
      ctx.globalAlpha = 0.22 * runeLight * pulse;
      ctx.fillStyle = '#7ef5e7';
      ctx.fillRect(x - 64, base - 74, 128, 52);
    }
    const glyphRows = [
      { y: base - 63, count: 9, step: 12 },
      { y: base - 48, count: 11, step: 11 },
      { y: base - 33, count: 9, step: 12 },
    ];
    let glyphSerial = 0;
    const totalGlyphs = 29;
    glyphRows.forEach((row, rIdx) => {
      const startX = x - ((row.count - 1) * row.step) / 2;
      for (let g = 0; g < row.count; g++) {
        const gx = startX + g * row.step;
        const glyphId = rIdx * 13 + g * 5 + (rIdx % 2);
        const igniteAt = 0.08 + (glyphSerial / totalGlyphs) * 1.15;
        glyphSerial++;
        const igniteProgress = lit ? clamp((elapsed - igniteAt) / 0.35) : 0;
        if (igniteProgress <= 0) {
          ctx.globalAlpha = 1;
          ctx.shadowBlur = 0;
          drawGlyph(gx, row.y + 1, glyphId, '#101b22');
          drawGlyph(gx, row.y, glyphId, '#587478');
        } else {
          const flash = Math.sin(Math.PI * Math.min(1, igniteProgress));
          ctx.globalAlpha = 0.28 * flash;
          ctx.fillStyle = '#d8fffb';
          ctx.fillRect(gx - 5, row.y - 6, 10, 12);
          ctx.globalAlpha = clamp(0.45 + 0.55 * igniteProgress) * pulse;
          ctx.shadowColor = '#6ef4e6';
          ctx.shadowBlur = (6 + flash * 8) * pulse;
          drawGlyph(gx, row.y, glyphId, flash > 0.35 ? '#e2fffc' : '#98f8ec');
          ctx.shadowBlur = 0;
        }
      }
    });
    if (lit && !reducedMotion) {
      for (let m = 0; m < 6; m++) {
        const p = (time * 0.42 + m * 0.17) % 1;
        const mx = x - 52 + ((m * 23) % 104) + Math.sin(time * 2 + m) * 3;
        const my = base - 24 - p * 54;
        ctx.globalAlpha = Math.sin(Math.PI * p) * 0.55 * runeLight;
        ctx.fillStyle = m % 2 === 0 ? '#9ef8ee' : '#f4d69c';
        ctx.fillRect(Math.round(mx), Math.round(my), 2, 2);
      }
    }
    ctx.restore();
  }
  for(const door of world.templeDoors){
    const {x,y,width,height}=door.bounds;
    arch(x+width/2,y+height,width+26,height+24);
    rect(x,y,width,height,C.dark);rect(x+3,y+3,width-6,height-3,C.stone);
    rect(x+width/2-1,y,2,height,C.black);
    rect(x,y+22,width,4,C.gold);rect(x,y+height-26,width,4,C.gold);
    gem(x+width/2,y+height/2,10,C.gilt);
  }
  const coliseumStartX = WATER_TEMPLE_INTERIOR.coliseumStartCol * TILE;
  const coliseumEndX = (WATER_TEMPLE_INTERIOR.coliseumStartCol + WATER_TEMPLE_INTERIOR.coliseumCols) * TILE;
  const drawGateSlab = (gate) => {
    if (!gate) return;
    const gx = gate.tx * TILE;
    const gw = gate.widthTiles * TILE;
    const gh = gate.heightTiles * TILE;
    const gy = gate.topRow * TILE;
    if (!visible(gx - 16, gw + 32)) return;
    const lift = clamp(gate.progress ?? 0) * gh;
    const jitter = gate.status === 'opening' && !reducedMotion ? Math.sin(time * 48) * 0.9 : 0;
    rect(gx - 4, gy, 4, gh, C.dark);
    rect(gx + gw, gy, 4, gh, C.dark);
    rect(gx - 3, gy, 2, gh, C.mid);
    rect(gx + gw + 1, gy, 2, gh, C.mid);
    rect(gx, gy, gw, 3, C.black);
    rect(gx, gy, 3, gh, C.recess);
    rect(gx + gw - 3, gy, 3, gh, C.recess);
    const slabY = gy - lift;
    if (slabY < gy + gh) {
      const drawY = slabY + jitter;
      const rx = gx + jitter * 0.5;
      rect(rx, drawY, gw, gh, C.dark);
      rect(rx + 2, drawY + 2, gw - 4, gh - 2, C.stone);
      rect(rx + 6, drawY + 4, 3, gh - 6, C.mid);
      rect(rx + gw - 9, drawY + 4, 3, gh - 6, C.mid);
      rect(rx + gw / 2 - 1, drawY + 2, 2, gh - 2, C.black);
      rect(rx, drawY + 18, gw, 4, C.gold);
      rect(rx, drawY + gh / 2 - 2, gw, 4, C.gold);
      rect(rx, drawY + gh - 22, gw, 4, C.gold);
      const sealColor = gate.status === 'closed' ? C.gold : '#8ef7ea';
      gem(rx + gw / 2, drawY + gh / 2, 7, sealColor);
      if (gate.status !== 'closed') {
        ctx.save();
        ctx.globalAlpha = 0.25 + 0.2 * (1 - clamp(gate.progress ?? 0));
        disc(rx + gw / 2, drawY + gh / 2, 13, '#6ef4e6');
        ctx.restore();
      }
      rect(rx + 1, drawY + gh - 4, gw - 2, 4, C.mid);
      rect(rx + 1, drawY + gh - 2, gw - 2, 2, C.gilt);
    }
  };

  const gate = world.templeGate;
  const cGate = world.coliseumGate;
  if (gate) {
    const gx = gate.tx * TILE;
    const gw = gate.widthTiles * TILE;
    const gh = gate.heightTiles * TILE;
    const gy = gate.topRow * TILE;
    const corridorStartX = gx + gw;
    const corridorEndX = (cGate?.tx ?? WATER_TEMPLE_INTERIOR.coliseumGateCol) * TILE;
    // Extended corridor stone pilasters and glowing rune sconces leading to the Coliseum gate.
    for (let px = corridorStartX + 4 * TILE; px <= corridorEndX - 3 * TILE; px += 4 * TILE) {
      if (!visible(px - 18, 36)) continue;
      rect(px - 10, gy, 20, gh, C.recess);
      rect(px - 8, gy + 4, 4, gh - 18, C.stone);
      rect(px + 4, gy + 4, 4, gh - 18, C.dark);
      rect(px - 2, gy + 18, 4, 6, world.sanctuaryLit ? '#7df2e4' : C.gold);
    }
    drawGateSlab(gate);
  }

  // Ancient Coliseum chamber after the second gate.
  const colLit = coliseumLightLevel(world);
  if (visible(coliseumStartX - 48, coliseumEndX - coliseumStartX + 96)) {
    const colW = coliseumEndX - coliseumStartX;
    const colCenter = coliseumStartX + colW / 2;

    ctx.save();
    ctx.beginPath();
    ctx.rect(coliseumStartX, lowerTop + 46, colW, lowerSpanH - 46);
    ctx.clip();

    // Deep recessed amphitheater upper backdrop
    rect(coliseumStartX, lowerTop + 46, colW, lowerSpanH - 46, '#13202b');

    // Upper Coliseum arcade (stepped stone colonnade along the high gallery)
    for (let bx = coliseumStartX + 96; bx < coliseumEndX - 64; bx += 96) {
      if (!visible(bx - 52, 104)) continue;
      arch(bx, floor - 134, 72, 112);
      rect(bx - 42, floor - 246, 8, 112, C.stone);
      rect(bx + 34, floor - 246, 8, 112, C.stone);
    }

    // Multi-tiered stone spectator bleachers receding upward behind the arena wall
    for (let tier = 0; tier < 6; tier++) {
      const ty = floor - 60 - tier * 12;
      const tierShade = ['#2c3f49', '#273943', '#22333d', '#1e2d37', '#1a2832', '#17232d'][tier];
      rect(coliseumStartX, ty, colW, 12, tierShade);
      rect(coliseumStartX, ty, colW, 2, tier % 2 === 0 ? C.stone : C.mid);
    }
    // Vertical stone aisle steps across the bleachers
    for (let sx = coliseumStartX + 144; sx < coliseumEndX - 96; sx += 192) {
      if (!visible(sx - 12, 24)) continue;
      for (let st = 0; st < 6; st++) {
        rect(sx - 10, floor - 58 - st * 12, 20, 4, C.light);
      }
    }

    // Lower arena colonnade arches, fluted columns & iron beast-cage portcullises
    let bayIdx = 0;
    for (let ax = coliseumStartX + 96; ax < coliseumEndX - 64; ax += 96, bayIdx++) {
      if (!visible(ax - 60, 120)) continue;
      arch(ax, floor - 14, 72, 116);
      // Recessed beast-cage iron bars in alternating arches
      if (bayIdx % 2 === 1 && Math.abs(ax - colCenter) > 80) {
        rect(ax - 22, floor - 72, 44, 58, C.black);
        rect(ax - 22, floor - 72, 44, 3, C.gold);
        for (let bar = -16; bar <= 16; bar += 8) {
          rect(ax + bar, floor - 69, 2, 55, '#4c6268');
        }
        rect(ax - 22, floor - 44, 44, 2, '#3a4f55');
      }
      // Fluted Coliseum columns flanking each bay
      column(ax - 48, floor, floor - 54);
      // Hanging weathered crimson/teal arena banners between bays
      const sway = reducedMotion ? 0 : Math.sin(time * 1.4 + bayIdx * 1.3) * 1.6;
      const crimson = bayIdx % 2 === 0;
      const bannerBase = crimson ? '#632832' : '#24525a';
      const bannerHi = crimson ? '#8f3f4b' : '#3a7a82';
      poly([
        [ax - 54, floor - 178],
        [ax - 42, floor - 178],
        [ax - 42 + sway, floor - 138],
        [ax - 48 + sway, floor - 128],
        [ax - 54 + sway, floor - 138],
      ], bannerBase);
      rect(ax - 52, floor - 176, 3, 32, bannerHi);
      rect(ax - 55, floor - 179, 14, 3, C.gilt);
    }

    // Arena perimeter parapet wall aligned with the corridor dado (floor - 48)
    rect(coliseumStartX, floor - 48, colW, 34, '#263842');
    rect(coliseumStartX, floor - 49, colW, 3, C.gold);
    rect(coliseumStartX, floor - 46, colW, 2, C.black);
    for (let px = coliseumStartX + 48; px < coliseumEndX - 32; px += 24) {
      if (!visible(px - 4, 8)) continue;
      rect(px - 2, floor - 44, 4, 28, C.stone);
      rect(px - 2, floor - 44, 4, 2, C.gold);
    }

    // Grand Central Imperial / Champion Box & Ancient Trident Pediment
    if (visible(colCenter - 96, 192)) {
      rect(colCenter - 78, floor - 148, 156, 100, '#1b2c36');
      rect(colCenter - 74, floor - 144, 148, 4, C.gilt);
      arch(colCenter, floor - 49, 118, 92);
      column(colCenter - 66, floor - 14, floor - 56);
      column(colCenter + 66, floor - 14, floor - 56);
      // Trident crest crowning the Imperial Box cleanly below the central hanging emblem
      poly([
        [colCenter - 48, floor - 148],
        [colCenter, floor - 168],
        [colCenter + 48, floor - 148],
      ], C.stone);
      poly([
        [colCenter - 36, floor - 150],
        [colCenter, floor - 163],
        [colCenter + 36, floor - 150],
      ], C.dark);
      rect(colCenter - 2, floor - 178, 4, 22, C.gilt);
      rect(colCenter - 10, floor - 173, 2, 10, C.gilt);
      rect(colCenter + 8, floor - 173, 2, 10, C.gilt);
      rect(colCenter - 10, floor - 164, 20, 3, C.gilt);
      diamond(colCenter, floor - 154, 7, colLit > 0 ? '#8ef7ea' : C.gold);
      if (colLit > 0) {
        beam(colCenter, floor - 2, 185, floor - 48, '#92d8d2', 0.08 * colLit);
      }
    }

    // Three equidistant hanging class medallions suspended from the Coliseum ceiling by long forged chains
    const ceilingY = lowerTop + 48;
    const emblemSpacing = 12 * TILE;
    const emblemSpecs = [
      { id: 'warden', x: colCenter - emblemSpacing, accent: '#e8ae88' },
      { id: 'wayfarer', x: colCenter, accent: '#b4dda1' },
      { id: 'scholar', x: colCenter + emblemSpacing, accent: '#ceaff2' },
    ];
    emblemSpecs.forEach(({ id, x, accent }, idx) => {
      if (!visible(x - 32, 64)) return;
      const sway = reducedMotion ? 0 : Math.sin(time * 0.95 + idx * 1.4) * 2.4;
      const cx = Math.round(x + sway);
      const cy = ceilingY + 76;
      const chainTop = ceilingY;
      const chainBottom = cy - 16;

      // Ceiling stone-and-bronze anchor bracket
      rect(x - 8, chainTop, 16, 4, C.dark);
      rect(x - 5, chainTop + 4, 10, 3, C.gold);

      // Alternating forged chain links connecting ceiling bracket to medallion ring
      for (let ly = chainTop + 7, linkIdx = 0; ly < chainBottom; ly += 5, linkIdx++) {
        const t = (ly - chainTop) / Math.max(1, chainBottom - chainTop);
        const lx = Math.round(x + sway * t);
        if (linkIdx % 2 === 0) {
          rect(lx - 2, ly, 4, 4, '#566d72');
          rect(lx - 1, ly + 1, 2, 2, C.black);
        } else {
          rect(lx - 1, ly, 2, 5, '#8fa39d');
        }
      }

      // Bronze suspension ring & outer carved stone/gold medallion plaque
      const symLit = coliseumSymbolLevel(world, id);
      if (symLit > 0) {
        const pulse = reducedMotion ? 0 : Math.sin(time * 3.4) * 2.4;
        ctx.save();
        ctx.globalAlpha = (0.3 + 0.08 * Math.sin(time * 2.8)) * symLit;
        disc(cx, cy, 36 + pulse, accent);
        ctx.globalAlpha = 0.42 * symLit;
        disc(cx, cy, 24, accent);
        ctx.globalAlpha = 0.25 * symLit;
        disc(cx, cy, 18, '#fff7ea');
        ctx.restore();
      }
      rect(cx - 3, chainBottom - 1, 6, 4, C.gilt);
      disc(cx, cy, 17, C.black);
      disc(cx, cy, 15, C.stone);
      ring(cx, cy, 14, symLit > 0 ? C.gilt : C.gold, 2);
      disc(cx, cy, 11, C.recess);
      if (symLit > 0) ring(cx, cy, 16.5, accent, 2);
      const glow = symLit > 0 ? accent : '#6e807b';
      if (id === 'warden') {
        // Warden hexagonal ward shield emblem (⬡)
        poly([
          [cx, cy - 8],
          [cx + 7, cy - 4],
          [cx + 7, cy + 4],
          [cx, cy + 8],
          [cx - 7, cy + 4],
          [cx - 7, cy - 4],
        ], C.dark);
        line([
          [cx, cy - 8],
          [cx + 7, cy - 4],
          [cx + 7, cy + 4],
          [cx, cy + 8],
          [cx - 7, cy + 4],
          [cx - 7, cy - 4],
          [cx, cy - 8],
        ], glow, 2);
        const crossColor = symLit > 0.4 ? '#ffe7cf' : glow;
        rect(cx - 1, cy - 5, 2, 10, crossColor);
        rect(cx - 4, cy - 2, 8, 2, crossColor);
      } else if (id === 'wayfarer') {
        // Wayfarer dark-backed bow & arrow crest matching Warden contrast
        disc(cx, cy, 9, C.dark);
        const arrowColor = symLit > 0.4 ? '#ebffe3' : glow;
        line([[cx - 2, cy - 7], [cx - 7, cy], [cx - 2, cy + 7]], glow, 2);
        line([[cx - 2, cy - 7], [cx - 2, cy + 7]], '#9cb89f', 1);
        line([[cx - 6, cy + 5], [cx + 5, cy - 5]], arrowColor, 2);
        poly([
          [cx + 8, cy - 7],
          [cx + 2, cy - 7],
          [cx + 6, cy - 2],
        ], arrowColor);
        rect(cx - 7, cy + 5, 2, 2, glow);
      } else {
        // Scholar dark-backed arcane star crest matching Warden contrast
        disc(cx, cy, 9, C.dark);
        const starColor = symLit > 0.4 ? '#f6ebff' : glow;
        poly([
          [cx, cy - 9],
          [cx + 2.5, cy - 2.5],
          [cx + 9, cy],
          [cx + 2.5, cy + 2.5],
          [cx, cy + 9],
          [cx - 2.5, cy + 2.5],
          [cx - 9, cy],
          [cx - 2.5, cy - 2.5],
        ], glow);
        poly([
          [cx, cy - 6],
          [cx + 1.5, cy - 1.5],
          [cx + 6, cy],
          [cx + 1.5, cy + 1.5],
          [cx, cy + 6],
          [cx - 1.5, cy + 1.5],
          [cx - 6, cy],
          [cx - 1.5, cy - 1.5],
        ], starColor);
        diamond(cx, cy, 2, '#ffffff');
      }
    });

    // Arena floor combat pit trim & central bronze medallion inlay
    rect(coliseumStartX, floor - 14, colW, 14, '#2d4147');
    rect(coliseumStartX, floor - 15, colW, 3, C.gold);
    rect(colCenter - 92, floor - 6, 184, 6, C.gold);
    rect(colCenter - 68, floor - 4, 136, 4, '#24363c');
    diamond(colCenter, floor - 8, 7, colLit > 0 ? '#8ef7ea' : C.gilt);

    ctx.restore();

    // Framed Coliseum West Entrance Portal & East Terminus Pier bridging the corridor threshold cleanly
    if (cGate && visible(coliseumStartX - 48, 96)) {
      const gy = cGate.topRow * TILE;
      const gh = cGate.heightTiles * TILE;
      rect(coliseumStartX - 2, gy - 18, 22, gh + 18, C.dark);
      rect(coliseumStartX, gy - 14, 18, gh + 14, C.stone);
      rect(coliseumStartX + 4, gy - 10, 10, gh - 2, C.mid);
      rect(coliseumStartX - 4, gy - 18, 26, 4, C.pale);
      rect(coliseumStartX - 2, floor - 52, 22, 4, C.gold);
      // Threshold arch lintel over the gate opening
      rect(cGate.tx * TILE - 6, gy - 16, cGate.widthTiles * TILE + 26, 16, C.stone);
      rect(cGate.tx * TILE - 8, gy - 18, cGate.widthTiles * TILE + 30, 3, C.gilt);
      diamond(cGate.tx * TILE + cGate.widthTiles * TILE * 0.5, gy - 8, 5, colLit > 0 ? '#8ef7ea' : C.gold);
    }
    const eGate = world.coliseumExitGate;
    if (eGate && visible(coliseumEndX - 48, 96)) {
      const gy = eGate.topRow * TILE;
      const gh = eGate.heightTiles * TILE;
      rect(coliseumEndX - 20, gy - 18, 22, gh + 18, C.dark);
      rect(coliseumEndX - 18, gy - 14, 18, gh + 14, C.stone);
      rect(coliseumEndX - 14, gy - 10, 10, gh - 2, C.mid);
      rect(coliseumEndX - 22, gy - 18, 26, 4, C.pale);
      rect(coliseumEndX - 20, floor - 52, 22, 4, C.gold);
      rect(eGate.tx * TILE - 20, gy - 16, eGate.widthTiles * TILE + 26, 16, C.stone);
      rect(eGate.tx * TILE - 22, gy - 18, eGate.widthTiles * TILE + 30, 3, C.gilt);
      diamond(eGate.tx * TILE + eGate.widthTiles * TILE * 0.5, gy - 8, 5, eGate.status !== 'closed' ? '#8ef7ea' : C.gold);
    }
  }
  drawGateSlab(cGate);
  const eGate = world.coliseumExitGate;
  if (eGate) {
    const gx = eGate.tx * TILE;
    const gw = eGate.widthTiles * TILE;
    const gh = eGate.heightTiles * TILE;
    const gy = eGate.topRow * TILE;
    const c2StartX = gx + gw;
    const c2EndX = WATER_TEMPLE_INTERIOR.pistonRoomStartCol * TILE;
    const c2Lit = eGate.status !== 'closed';
    for (let px = c2StartX + 4 * TILE; px <= c2EndX - 3 * TILE; px += 4 * TILE) {
      if (!visible(px - 18, 36)) continue;
      rect(px - 10, gy, 20, gh, C.recess);
      rect(px - 8, gy + 4, 4, gh - 18, C.stone);
      rect(px + 4, gy + 4, 4, gh - 18, C.dark);
      rect(px - 2, gy + 18, 4, 6, c2Lit ? '#7df2e4' : C.gold);
    }
    drawGateSlab(eGate);
  }
  // Small lower piston chamber framing around the central shaft & lift pedestal.
  if (visible(uStartX - 24, uEndX - uStartX + 48) && bounds.bottom * TILE >= lowerTop + 40) {
    arch(uCenter, floor - 7, 176, lowerSpanH - 96);
    column(uStartX + 44, floor, lowerSpanH - 76);
    column(uEndX - 44, floor, lowerSpanH - 76);
  }
  // Ancient carved vertical elevator shaft, recessed pit housing, wall helm, and moving piston monolith.
  const piston = world.coliseumPiston;
  const showPiston = Boolean(piston && visible(piston.tx * TILE - 32, piston.widthTiles * TILE + 64));
  const px = piston ? piston.tx * TILE : 0;
  const pw = piston ? piston.widthTiles * TILE : 0; // 128px
  const pcx = px + pw / 2;
  const bottomY = piston ? piston.bottomFloor * TILE : 0;
  const bottomPitY = piston ? (piston.bottomFloor + 3) * TILE : 0;
  const activeGlow = Boolean(piston && piston.status !== 'idle');
  if (showPiston) {
    const topY = piston.topFloor * TILE;
    const shaftTop = topY + TILE;
    const ceilingBottom = lowerTop + 46;
    const visTop = Math.max(shaftTop, (bounds.top - 2) * TILE);
    const visBottom = Math.min(bottomPitY, (bounds.bottom + 2) * TILE);
    // Exterior-matched Water Temple shaft ascending from the lower chamber up into the Glass Dome
    if (ceilingBottom > shaftTop && visBottom > shaftTop && visTop < ceilingBottom) {
      const sTop = Math.max(shaftTop, visTop);
      const sBot = Math.min(ceilingBottom, visBottom);
      rect(px, sTop, pw, sBot - sTop, '#1b3542');
      // Exterior-style teal ashlar block courses inside the shaft wall
      const firstCourse = Math.floor(sTop / 12) * 12;
      for (let cy = firstCourse; cy < sBot; cy += 12) {
        const ch = Math.min(12, sBot - cy);
        const rowIdx = Math.round(cy / 12);
        const offset = rowIdx % 2 ? 14 : 0;
        for (let bx = px - offset; bx < px + pw; bx += 28) {
          const lx = Math.max(px + 10, bx);
          const rx = Math.min(px + pw - 10, bx + 27);
          if (rx <= lx) continue;
          const tone = ((rowIdx * 17 + Math.round(bx / 14) * 31) % 7 + 7) % 7;
          rect(lx, cy, rx - lx, Math.max(1, ch - 1), tone > 4 ? '#315d6e' : tone > 1 ? '#244656' : '#1b3542');
          if (rx < px + pw - 10) rect(rx, cy, 1, ch, '#132732');
        }
        rect(px + 10, cy + ch - 1, pw - 20, 1, '#132732');
      }

      // Vertical fluted teal-stone temple pilasters framing both edges of the shaft
      for (const sx of [px, px + pw - 12]) {
        rect(sx, sTop, 12, sBot - sTop, '#244656');
        rect(sx + 2, sTop, 8, sBot - sTop, '#315d6e');
        rect(sx + 4, sTop, 2, sBot - sTop, '#4f8996');
        rect(sx + 8, sTop, 2, sBot - sTop, '#132732');
      }
      rect(px + 11, sTop, 2, sBot - sTop, '#ad9272');
      rect(px + pw - 13, sTop, 2, sBot - sTop, '#ad9272');

      // Helper matching exterior pointed lancet arch & aqua diamond jewel
      const drawShaftArch = (baseY, archW, archH) => {
        if (baseY < sTop || baseY - archH > sBot) return;
        const half = archW / 2;
        const top = baseY - archH;
        const spring = top + archW * 0.54;
        for (const [inset, fill] of [[0, '#4f8996'], [7, '#132732'], [11, '#0c202b']]) {
          const l = pcx - half + inset;
          const r = pcx + half - inset;
          const t = top + inset * 1.4;
          poly([[l, baseY], [l, spring + inset], [l + archW * 0.13, t + archW * 0.26], [pcx, t], [r - archW * 0.13, t + archW * 0.26], [r, spring + inset], [r, baseY]], fill);
        }
        rect(pcx - 3, top + 6, 6, 10, '#dfc59a');
        diamond(pcx, top + 14, 7, activeGlow ? '#6df5e5' : '#39bfb4');
        diamond(pcx, top + 14, 3, '#c8fff8');
      };

      // 1. Lower approach pointed sanctuary portal arch
      drawShaftArch(1056, 86, 175);

      // 2. Mid-climb Grand Circular Ocean Seal & Golden Trident matching the exterior facade centerpiece
      const sealY = 720;
      if (sealY + 60 >= sTop && sealY - 60 <= sBot) {
        for (const [r, col] of [[48, '#132732'], [44, '#ad9272'], [40, '#315d6e'], [33, '#0c202b'], [28, '#4f8996'], [24, '#132732']]) {
          disc(pcx, sealY, r, col);
        }
        for (let i = 0; i < 12; i++) {
          const a = (i * Math.PI) / 6;
          diamond(pcx + Math.cos(a) * 37, sealY + Math.sin(a) * 37, 2.5, activeGlow ? '#6df5e5' : '#39bfb4');
        }
        poly([
          [pcx - 16, sealY - 12], [pcx - 11, sealY - 12], [pcx - 11, sealY + 1],
          [pcx - 2, sealY + 7], [pcx - 2, sealY - 19], [pcx + 2, sealY - 19], [pcx + 2, sealY + 7],
          [pcx + 11, sealY + 1], [pcx + 11, sealY - 12], [pcx + 16, sealY - 12],
          [pcx + 16, sealY + 5], [pcx + 2, sealY + 13], [pcx + 2, sealY + 21],
          [pcx - 2, sealY + 21], [pcx - 2, sealY + 13], [pcx - 16, sealY + 5],
        ], '#dfc59a');
      }

      // 3. Upper approach lancet arch rising beneath the dome sill
      drawShaftArch(616, 86, 210);

      // Horizontal exterior-style gold cornices separating tiers along the climb
      for (const cy of [846, 626, 356]) {
        if (cy + 14 < sTop || cy > sBot) continue;
        rect(px + 2, cy, pw - 4, 12, '#132732');
        rect(px, cy, pw, 4, '#7cb5bc');
        rect(px + 4, cy + 4, pw - 8, 5, '#315d6e');
        rect(px + 6, cy + 9, pw - 12, 3, '#ad9272');
      }
    }
    // Recessed ancient stone pit housing beneath the Coliseum floor
    if (visBottom > bottomY) {
      rect(px, bottomY, pw, 3 * TILE, '#0d1820');
      rect(px, bottomY, 6, 3 * TILE, C.dark);
      rect(px + pw - 6, bottomY, 6, 3 * TILE, C.dark);
      rect(pcx - 38, bottomPitY - 14, 76, 14, '#1b2b34');
      rect(pcx - 36, bottomPitY - 14, 72, 4, '#6e5b42');
    }
  }
  // Draw wall-mounted ship helm before the moving piston column & platform so the rising piston passes cleanly over it.
  for (const helm of world.items.filter(item => item.kind === 'piston-helm')) {
    if (!visible(helm.x - 40, 100)) continue;
    const hx = helm.x;
    const hy = helm.y;
    if (hy + 48 < (bounds.top - 2) * TILE || hy - 48 > (bounds.bottom + 2) * TILE) continue;
    const spinning = Boolean(piston && (piston.status === 'rising' || piston.status === 'lowering'));
    const helmLit = spinning || piston?.status === 'raised';
    const floorY = helm.floor * TILE;

    // Carved stone binnacle pedestal & bronze transmission shaft feeding vertically into the piston beneath
    rect(hx - 14, hy - 22, 28, Math.max(24, floorY - (hy - 22)), '#15222b');
    rect(hx - 11, hy - 20, 22, Math.max(20, floorY - (hy - 20)), '#243543');
    rect(hx - 5, hy + 8, 10, Math.max(8, floorY - (hy + 8)), '#182630');
    rect(hx - 2, hy + 10, 4, Math.max(6, floorY - (hy + 12)), helmLit ? '#8ef7ea' : C.gold);
    rect(hx - 18, floorY - 6, 36, 6, C.dark);
    rect(hx - 15, floorY - 8, 30, 3, C.stone);
    rect(hx - 11, floorY - 9, 22, 2, C.gold);

    // Recessed circular stone & bronze wall escutcheon behind the ship's helm
    disc(hx, hy, 23, '#131f27');
    ring(hx, hy, 22, C.stone, 2);
    ring(hx, hy, 18.5, '#5e4f3a', 1.5);

    // Rotating 8-spoked ancient Water Temple ship's helm
    // Use local canvas calls because translated local coords bypass visible()'s world x-bounds check.
    const lRect = (x, y, w, h, color) => { ctx.fillStyle = color; ctx.fillRect(x, y, w, h); };
    const lDisc = (x, y, r, color) => { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fillStyle = color; ctx.fill(); };
    const lRing = (x, y, r, color, width = 2) => { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.strokeStyle = color; ctx.lineWidth = width; ctx.stroke(); };
    ctx.save();
    ctx.translate(hx, hy);
    ctx.rotate(helm.angle || 0);

    // 8 lathe-turned handles extending through and well past the rim (King Spoke at s === 0)
    for (let s = 0; s < 8; s++) {
      const isKingSpoke = s === 0;
      ctx.save();
      ctx.rotate((s * Math.PI) / 4 - Math.PI / 2);
      // Inner spoke shaft from hub to rim
      lRect(5, -2, 13, 4, '#243543');
      lRect(5, -1, 13, 1.5, C.mid);
      // Bronze collar where spoke pierces the rim
      lRect(16, -2.5, 4, 5, isKingSpoke ? C.gilt : C.gold);
      // Outer turned ship-helm grip extending beyond the rim
      lRect(20, -1.5, 5, 3, isKingSpoke ? '#8c7249' : '#435962');
      lRect(22, -2.2, 3, 4.4, isKingSpoke ? C.gilt : C.stone);
      // Pommel knob at the tip of the handle
      lDisc(26.5, 0, isKingSpoke ? 3.2 : 2.6, isKingSpoke ? C.gilt : C.gold);
      lDisc(26.5, -0.5, 1.2, isKingSpoke ? (helmLit ? '#8ef7ea' : '#f4e2ba') : C.gilt);
      ctx.restore();
    }

    // Thick beveled outer ship-wheel felloe ring & inner brass trim
    lRing(0, 0, 17, '#1d2d37', 5);
    lRing(0, 0, 17.5, C.stone, 1.5);
    lRing(0, 0, 15.5, C.light, 1);
    lRing(0, 0, 13.5, C.gold, 1.5);

    // Sculpted bronze center boss / hub with aqua temple core
    lDisc(0, 0, 7.5, '#192832');
    lRing(0, 0, 7, C.gold, 2);
    lRing(0, 0, 4.5, C.gilt, 1);
    ctx.beginPath();
    ctx.moveTo(0, -3.8);
    ctx.lineTo(3.8, 0);
    ctx.lineTo(0, 3.8);
    ctx.lineTo(-3.8, 0);
    ctx.closePath();
    ctx.fillStyle = helmLit ? '#8ef7ea' : C.gilt;
    ctx.fill();
    ctx.restore();

    if (helmLit) {
      ctx.save();
      ctx.globalAlpha = spinning ? 0.24 : 0.12;
      disc(hx, hy, 21, '#6ef4e6');
      ctx.restore();
    }
  }
  if (showPiston) {
    // Massive carved stone-and-tarnished-bronze temple monolith piston column
    const platBottom = piston.y + TILE;
    const colH = Math.max(0, bottomPitY - platBottom);
    if (colH > 0) {
      const colDrawTop = Math.max(platBottom, (bounds.top - 2) * TILE);
      const colDrawBot = Math.min(bottomPitY, (bounds.bottom + 2) * TILE);
      if (colDrawBot > colDrawTop) {
        // Heavy stepped ancient masonry outer housing drum at the base
        const sleeveH = Math.min(colH, 112);
        const sleeveTop = bottomPitY - sleeveH;
        if (colDrawBot > sleeveTop) {
          const st = Math.max(sleeveTop, colDrawTop);
          rect(pcx - 28, st, 56, colDrawBot - st, '#1f303a');
          rect(pcx - 26, st, 12, colDrawBot - st, C.stone);
          rect(pcx + 14, st, 14, colDrawBot - st, '#142029');
          if (st === sleeveTop) {
            rect(pcx - 30, sleeveTop, 60, 5, '#7a6648');
            rect(pcx - 28, sleeveTop, 56, 2, C.gold);
          }
        }
        // Broad carved stone monolith shaft built of weathered stacked temple drums (42px wide)
        const shaftDrawH = colDrawBot - colDrawTop;
        rect(pcx - 21, colDrawTop, 42, shaftDrawH, '#31464f');
        rect(pcx - 21, colDrawTop, 8, shaftDrawH, '#51696e');
        rect(pcx - 19, colDrawTop, 2, shaftDrawH, C.light);
        rect(pcx + 10, colDrawTop, 11, shaftDrawH, '#1d2d37');
        // Deep vertical chisel flutes etched down the stone monolith
        for (const fx of [-10, -4, 4, 10]) {
          rect(pcx + fx - 1, colDrawTop, 2, shaftDrawH, fx < 0 ? '#23353e' : '#16242d');
        }
        // Stacked stone drum joints, eroded stone chips, tarnished bronze clamps, and carved glyphs
        const drumStart = Math.max(platBottom + 16, Math.floor(colDrawTop / 24) * 24);
        for (let cy = drumStart; cy < colDrawBot - 8; cy += 24) {
          const idx = Math.round(cy / 24);
          rect(pcx - 21, cy, 42, 2, '#16232b');
          rect(pcx - 20, cy + 2, 18, 1, '#6a827d');
          // Subtle weathered stone notches alternating sides
          if (idx % 3 === 0) rect(pcx - 16, cy + 7, 3, 2, '#1e2e37');
          if (idx % 3 === 1) rect(pcx + 12, cy + 12, 3, 2, '#142129');
          if (idx % 2 === 0) {
            // Heavy tarnished bronze clamping band with corner rivets & central carved rune diamond
            rect(pcx - 23, cy - 3, 46, 5, '#6d5b42');
            rect(pcx - 22, cy - 2, 44, 2, C.gold);
            rect(pcx - 19, cy - 2, 2, 2, C.gilt);
            rect(pcx + 17, cy - 2, 2, 2, C.gilt);
            diamond(pcx, cy + 11, 4, activeGlow ? '#6fdad0' : '#243640');
            if (activeGlow) diamond(pcx, cy + 11, 2, '#b8fbf2');
          }
        }
      }
      // Carved stepped stone corbel capital & ancient bronze collar under the platform slab
      if (platBottom >= (bounds.top - 4) * TILE && platBottom <= (bounds.bottom + 4) * TILE) {
        rect(pcx - 32, platBottom, 64, 7, '#273a43');
        rect(pcx - 32, platBottom, 64, 2, C.gold);
        rect(pcx - 26, platBottom + 7, 52, 5, '#1d2d37');
        poly([[pcx - 56, platBottom], [pcx - 22, platBottom], [pcx - 22, platBottom + 16], [pcx - 38, platBottom + 8]], C.stone);
        poly([[pcx + 56, platBottom], [pcx + 22, platBottom], [pcx + 22, platBottom + 16], [pcx + 38, platBottom + 8]], '#21323b');
        rect(pcx - 54, platBottom + 1, 30, 2, C.mid);
        rect(pcx - 42, platBottom + 6, 16, 2, '#6d5b42');
        rect(pcx + 26, platBottom + 6, 16, 2, '#544632');
      }
    }
    // Weathered carved ancient stone platform slab (128x16px) matching the sanctuary floor
    const py = piston.y;
    rect(px, py, pw, TILE, C.stone);
    rect(px, py, pw, 3, C.light);
    rect(px, py + 3, pw, 2, '#8b7352');
    rect(px, py + TILE - 4, pw, 4, C.dark);
    for (let sx = px + 16; sx < px + pw; sx += 16) {
      rect(sx - 1, py + 5, 2, TILE - 9, C.recess);
      rect(sx - 4, py + 7, 2, 2, '#2d414a');
    }
  }
  for (const pedestal of world.items.filter(item => item.kind === 'coliseum-pedestal')) {
    if (!visible(pedestal.x - 32, 64)) continue;
    const pedLit = colLit > 0;
    const x = pedestal.x;
    const y = pedestal.floor * TILE;
    // Two-step carved stone plinth
    rect(x - 22, y - 5, 44, 5, C.dark);
    rect(x - 22, y - 5, 44, 1, C.light);
    rect(x - 18, y - 10, 36, 5, C.stone);
    rect(x - 18, y - 10, 36, 2, C.gold);
    // Fluted central pedestal pillar with vertical stone ribs & recessed rune inlay
    rect(x - 12, y - 32, 24, 22, C.stone);
    rect(x - 12, y - 32, 4, 22, C.light);
    rect(x + 8, y - 32, 4, 22, C.dark);
    rect(x - 5, y - 29, 2, 16, C.mid);
    rect(x + 3, y - 29, 2, 16, C.mid);
    rect(x - 3, y - 27, 6, 12, C.recess);
    diamond(x, y - 21, 3, pedLit ? '#8ef7ea' : C.gold);
    // Beveled stone & bronze altar cap with dormant socket on top
    poly([[x - 18, y - 37], [x + 18, y - 37], [x + 13, y - 32], [x - 13, y - 32]], C.mid);
    rect(x - 19, y - 40, 38, 3, C.pale);
    rect(x - 15, y - 37, 30, 2, C.gold);
    rect(x - 10, y - 42, 20, 2, C.gilt);
    rect(x - 6, y - 43, 12, 2, C.dark);
    diamond(x, y - 42, 4, pedLit ? '#9ef8ee' : C.gold);
    if (pedLit) {
      ctx.save();
      ctx.globalAlpha = 0.28;
      disc(x, y - 42, 12, '#6ef4e6');
      ctx.restore();
    }
  }
  for (const orb of world.items.filter(item => item.kind === 'dome-orb')) {
    if (!visible(orb.x - 40, 80)) continue;
    const x = orb.x;
    const floorY = orb.floor * TILE;
    const active = world.domeTeleport?.orbId === orb.id ? world.domeTeleport : null;
    const p = active ? clamp(active.elapsed / DOME_ORB_TELEPORT_SECONDS, 0, 1) : 0;
    const bob = reducedMotion ? 0 : Math.sin(time * (active ? 5.6 : 2.5)) * (active ? 2 : 3.5);
    const oy = orb.y + bob - (active ? p * 8 : 0);
    // Low carved slate and gilded-bronze focus dish resting on the dome terrace beneath the orb.
    rect(x - 18, floorY - 3, 36, 3, '#172d38');
    rect(x - 16, floorY - 4, 32, 1, '#587e85');
    rect(x - 13, floorY - 6, 26, 3, '#9f875c');
    rect(x - 11, floorY - 7, 22, 1, '#c9ab78');
    rect(x - 7, floorY - 7, 14, 2, '#3ea8b5');
    rect(x - 4, floorY - 7, 8, 1, active ? '#e2fffc' : '#9ef8ee');
    // Vertical astral tether beam from focus dish into the hovering orb.
    ctx.save();
    ctx.globalAlpha = active ? 0.34 + p * 0.3 : 0.16;
    const beamHalf = active ? 5 + Math.round(p * 3) : 3;
    rect(x - beamHalf, oy, beamHalf * 2, floorY - 7 - oy, '#7af5eb');
    ctx.globalAlpha = active ? 0.35 + p * 0.35 : 0.2;
    disc(x, oy, active ? 22 + p * 9 : 17, '#6ef4e6');
    ctx.restore();
    // Celestial rune ring & orbiting diamond motes around the floating orb.
    ring(x, oy, active ? 14 + p * 3 : 12.5, active ? '#c4fff8' : '#7fd8d4', 1.5);
    const orbitSpeed = reducedMotion ? 0 : time * (active ? 5.4 : 1.9);
    const orbitRadius = active ? 15 + p * 3 : 13.5;
    for (let i = 0; i < 4; i++) {
      const a = orbitSpeed + i * Math.PI * 0.5;
      const mx = Math.round(x + Math.cos(a) * orbitRadius);
      const my = Math.round(oy + Math.sin(a) * (orbitRadius * 0.72));
      diamond(mx, my, 2, i % 2 === 0 ? '#8af7eb' : '#e5c887');
    }
    // Luminous faceted magic sphere core.
    disc(x, oy, 9, '#194957');
    disc(x, oy, 7.5, '#2b8e9c');
    disc(x - 1, oy - 1, 5.5, '#6df0e4');
    disc(x - 1.5, oy - 1.5, 2.5, '#e8fffd');
    rect(x - 3, oy - 4, 2, 2, '#ffffff');
    if (active && !reducedMotion) {
      ctx.save();
      ctx.globalAlpha = Math.max(0.15, (1 - p) * 0.55);
      ring(x, oy, 10 + p * 26, '#e8fffd', 2);
      ctx.restore();
    }
  }
  for(const {tx,floor:row} of world.braziers??[]){
    const x=(tx+.5)*TILE,y=row*TILE;
    // Heavy bronze ceremonial fire bowls atop fluted, sculpted stone supports.
    // The bowl remains a convincing unlit fixture, not a triangular torch.
    rect(x-15,y-4,30,4,'#25373e');rect(x-13,y-5,26,2,'#81978a');
    poly([[x-10,y-5],[x-7,y-17],[x-10,y-23],[x+10,y-23],[x+7,y-17],[x+10,y-5]],'#405b5d');
    poly([[x-10,y-5],[x-7,y-17],[x-10,y-23],[x-4,y-23],[x-2,y-16],[x-5,y-5]],'#789287');
    rect(x+3,y-19,3,12,'#293f43');
    poly([[x-17,y-29],[x-14,y-24],[x-8,y-20],[x+8,y-20],[x+14,y-24],[x+17,y-29]],'#645d48');
    poly([[x-17,y-29],[x-14,y-24],[x-8,y-20],[x-3,y-20],[x-8,y-24],[x-11,y-29]],'#c2a879');
    rect(x-18,y-30,36,3,'#9f906c');rect(x-14,y-29,28,1,'#253638');
    diamond(x,y-23,3,'#a4ae95');rect(x-8,y-7,16,1,'#a8ac8e');
    const strength=sanctuaryBrazierLevel(world,tx);
    if(strength<=0)continue;
    const ignitionFlare = strength < 1 ? Math.sin(Math.PI * strength) : 0;
    const sway=reducedMotion?0:Math.sin(time*3.1+x)*2.5;
    const h=(18+(reducedMotion?0:Math.sin(time*5.1+x)*3)+ignitionFlare*12)*strength;
    const fy=y-30;
    ctx.save();ctx.globalAlpha=(strength*.23 + ignitionFlare*.28);
    disc(x,fy-7,17+4*strength+ignitionFlare*14,'#6ef4e6');ctx.restore();
    ctx.save();ctx.globalAlpha=Math.min(1, strength*1.15);
    // Layered branching tongues, curved silhouettes and white-hot cores.
    poly([[x-12,fy],[x-10,fy-h*.30],[x-13+sway,fy-h*.60],[x-6,fy-h*.48],[x-3+sway,fy-h*.94],[x+1,fy-h*.58],[x+6+sway,fy-h],[x+7,fy-h*.40],[x+12,fy-h*.54],[x+11,fy]],'#43868f');
    poly([[x-9,fy],[x-7,fy-h*.28],[x-3+sway,fy-h*.67],[x,fy-h*.35],[x+4+sway,fy-h*.82],[x+6,fy-h*.26],[x+10,fy]],'#79cbd1');
    poly([[x-6,fy],[x-3,fy-h*.27],[x+sway,fy-h*.55],[x+2,fy-h*.29],[x+5,fy-h*.47],[x+7,fy]],'#d4efe4');
    rect(x-8,fy,16,1,'#a6e3dd');
    if(!reducedMotion)for(let j=0;j<3;j++){
      const p=(time*.55+j*.32+tx*.13)%1;
      rect(x+Math.sin(j*3+time)*6,fy-h-p*14,1,1,'#c4f1e6');
    }
    ctx.restore();
  }
}
