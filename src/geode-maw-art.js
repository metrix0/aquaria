// The beetle carries the same strata and orange mineral as its surroundings.
const black = '#111322', dark = '#20283c', slate = '#283147', ridge = '#455066', rim = '#65768a';
const ember = '#843522', rust = '#b94b27', fire = '#e57835', gold = '#ffac60', glint = '#ffd99b';
const unit = v => Math.max(0, Math.min(1, v));

// A tapered spear with an off-centre ridge. The exposed tips get brighter
// as the shell opens, while the roots stay embedded in the dark matrix.
function spear(poly, x, y, lean, h, w, lit) {
  const sx = x + lean * .48, sy = y - h * .49, tip = [x + lean, y - h];
  poly([[x-w,y],[sx-w,sy],tip,[sx+w,sy],[x+w,y]], '#592a24');
  poly([[x-w+1,y],[sx-w+1,sy],tip,[sx+1,sy],[x,y]], lit ? gold : fire);
  poly([[x,y],[sx+1,sy],tip,[sx+w-1,sy],[x+w-1,y]], lit ? fire : rust);
  poly([[sx-w+1,sy],tip,[sx+1,sy]], lit ? glint : gold);
  poly([[x+1,y],[sx+w-1,sy],[x+w,y]], ember);
  if (h > 14) poly([[sx-w+1,sy],[sx-w+2,sy+1],[x-w+2,y-2]], glint);
}

function drawGround(ctx, rect, poly, mob, charge) {
  const attacking = mob.mawPhase === 'attack';
  if (!attacking && mob.mawPhase !== 'windup') return;
  if (mob.mawMove === 'spires') {
    const elapsed = mob.mawDuration - mob.mawTimer;
    for (const [i, mark] of (mob.mawMarks ?? []).entries()) {
      const x = Math.round(mark - mob.x);
      const age = attacking ? elapsed - i*.12 : -1;
      if (age >= .36) continue;
      const intensity = attacking ? 1 : charge;
      const half = Math.round(14*intensity);
      rect(x-15,-3,30,3,ember);
      rect(x-15,-2,30,2,fire);
      rect(x-half,-2,half*2,2,glint);
      for (const side of [-1,1]) {
        const edge = x+side*14;
        poly([[edge-2,0],[edge,-6-intensity*4],[edge+2,0]],gold);
        rect(x+side*7,-4-Math.round(intensity*15),2,2,gold);
      }
      if (age < 0) continue;
      const h = 64*unit(Math.min(age/.06, (.36-age)/.14));
      spear(poly,x-8,0,-5,h*.64,6,false);
      spear(poly,x+8,0,6,h*.8,6,false);
      spear(poly,x,0,-2,h,8,true);
    }
  } else if (mob.mawMove === 'quake') {
    for (const side of [-1,1]) {
      if ((mob.mawBlocked ?? 0) & (side < 0 ? 1 : 2)) continue;
      ctx.save();
      ctx.scale(side,1);
      if (attacking) {
        const x = mob.mawWave;
        for (let i=2; i>=0; i--) {
          const root = x-i*10, height = 15-i*5;
          poly([[root-11,0],[root+3,-height],[root+7,0]], i ? ridge : fire);
          poly([[root-10,0],[root+3,-height],[root-1,-3]],i ? rust : glint);
          rect(root-3,-height-3,2,2,gold);
        }
      } else {
        // The two ridges draw inward just before both forelegs hit.
        for (let i=0;i<3;i++) {
          const x = 27+i*9+Math.round((1-charge)*24);
          rect(x,-2,7,2,fire);
          rect(x,-4-Math.round(charge*(9-i*3)),3,2,gold);
        }
      }
      ctx.restore();
    }
  } else if (mob.mawMove === 'ram' && !attacking && Number.isFinite(mob.mawEnd)) {
    const d = mob.mawEnd - mob.x, sign = Math.sign(d);
    // Dust is kicked down the locked rush path, not at the moving player.
    for (let i=36; i<Math.abs(d); i+=14) {
      const x = sign*i;
      // Small chips lift in sequence as the shell loads for a rush.
      const lift = unit(charge*1.6-i/Math.abs(d)) * (4+i%7);
      const y = -2-Math.round(lift);
      poly([[x,y+2],[x+sign,y-1],[x+sign*5,y]], lift > 0 ? gold : rust);
      rect(x+sign*6,-1,3,1,fire);
    }
  }
}

// Each leg joins a moving hip to a planted toe via a raised, armoured knee.
// The near and far tripods alternate with distance covered, even in a rush.
function leg(rect, poly, index, far, hipY, step, lift, brace, wake) {
  const side = index===2 ? 1 : -1;
  const hip = (index===0 ? -19 : index===1 ? -7 : 5) + (far ? 4 : 0);
  const knee = hip+side*(index===1 ? 2 : index===2 ? 6 : 9)+step*.4;
  const toe = hip+side*(index===1 ? 4 : index===2 ? 16 : 14)+step;
  const footY = -lift;
  const kneeY = hipY-3-lift*.44-brace;
  const face = far ? dark : ridge, edge = far ? slate : rim;
  poly([[hip-4,hipY-2],[knee-4,kneeY-3],[knee+3,kneeY-4],[hip+5,hipY+2],[hip,hipY+5]],black);
  poly([[hip-3,hipY-2],[knee-2,kneeY-2],[knee+2,kneeY-3],[hip+1,hipY+2]],face);
  poly([[knee-4,kneeY],[knee-2,kneeY-5],[knee+4,kneeY-2],[toe+2,footY-2],
    [toe+side*4,footY],[toe-2,footY]],black);
  poly([[knee-3,kneeY],[knee-1,kneeY-4],[knee+3,kneeY-2],[toe,footY-2]],face);
  poly([[knee-3,kneeY],[knee-1,kneeY-4],[knee+1,kneeY-3],[toe,footY-3]],edge);
  if (!far && wake>.4) {
    rect(knee-1,kneeY-2,2,2,fire);
    poly([[toe-2,footY],[toe,footY-4],[toe+side*3,footY]],rim);
  }
}

function shell(rect, poly, hot, lit, spread) {
  // The abdomen is exposed only in narrow seams between the overlapping plates.
  poly([[-34,-17],[-24,-29],[-7,-34],[11,-30],[18,-20],[9,-9],[-17,-7],[-30,-10]],black);
  for (let i=0; i<3; i++) {
    const x = -23+i*12;
    poly([[x-2,-17],[x+8,-15],[x+6,-10],[x,-9]], '#2c2d46');
    rect(x+1,-13,5,1,hot ? gold : ember);
  }
  const flare = hot ? glint : lit ? gold : fire;
  spear(poly,-24,-21,-13,13+spread,4,lit);
  spear(poly,-17,-26,-12,19+spread,5,lit);
  spear(poly,4,-26,6,15+spread,5,lit);
  spear(poly,-1,-27,-1,20+spread,5,lit);
  spear(poly,-9,-28,-6,25+spread,7,lit);
  spear(poly,-13,-25,-7,13+spread,4,lit);
  for (let i=0; i<3; i++) {
    const x = i===0 ? -23 : i===1 ? -12 : 0, y = i===0 ? -26 : -30;
    const lower = -14-i;
    poly([[x-11,lower],[x-8,y+5],[x,y-2],[x+10,y],[x+13,lower-1],[x+1,lower+2]],black);
    poly([[x-9,lower],[x-7,y+6],[x,y],[x+8,y+1],[x+8,lower-3],[x-2,lower]],slate);
    poly([[x-7,y+6],[x,y],[x+8,y+1],[x+1,y+5],[x-4,lower-2]],ridge);
    poly([[x-7,y+6],[x,y],[x+7,y+1],[x,y+2]],rim);
    poly([[x-8,lower],[x+3,y+6],[x+7,lower-3]],'#24243b');
    // Different fractures open in each section of the carapace.
    const seam = hot ? fire : ember;
    if (i === 1) {
      poly([[x+1,y],[x,y+6],[x+3,y+10],[x-2,lower-1],[x,y+10],[x-2,y+7]],seam);
      poly([[x,y+6],[x-6,y+9],[x,y+8]],flare);
    } else {
      const d = i-1;
      poly([[x+2,y+1],[x+4*d,y+9],[x+d,y+9],[x+d,lower-1],[x-2*d,y+8],[x+2*d,y+7]],seam);
    }
    rect(x,y+3,2,1,flare);
    if (hot) rect(x-1,y+7,2,2,gold);
  }
}

function head(rect, poly, wake, hot, gape, lit) {
  // Far tusk, jaw hinge and the serrated inner edge of the mandible.
  poly([[19,-12],[29,-12],[37,-19],[35,-10],[26,-6],[17,-7]],black);
  poly([[25,-10],[31,-12],[36,-17],[33,-11],[26,-8]],rim);
  const jaw = Math.round(gape*5);
  poly([[12,-13],[24,-14],[31,-10+jaw],[38,-18+jaw],[37,-9+jaw],[28,-5+jaw],[16,-6]],black);
  poly([[17,-11],[27,-12],[32,-9+jaw],[27,-7+jaw],[19,-8]],hot ? fire : rust);
  poly([[18,-8],[27,-8+jaw],[33,-11+jaw],[38,-18+jaw],[35,-10+jaw],[28,-6+jaw],[18,-7]],rim);
  poly([[28,-8+jaw],[29,-13+jaw],[31,-9+jaw]],gold);
  poly([[24,-8+jaw],[25,-12+jaw],[27,-9+jaw]],gold);
  // Broad cheek shield, horn and a recessed molten eye beneath a broken brow.
  poly([[4,-18],[7,-28],[17,-31],[26,-26],[31,-17],[28,-12],[17,-9],[10,-13]],black);
  poly([[7,-21],[9,-27],[17,-29],[25,-25],[29,-18],[23,-14],[14,-15]],ridge);
  poly([[9,-27],[17,-29],[25,-25],[17,-26],[13,-24]],rim);
  poly([[10,-22],[16,-26],[24,-24],[31,-22],[34,-29],[35,-21],[29,-16],[17,-16]],slate);
  poly([[22,-24],[30,-24],[35,-30],[33,-23],[29,-20]],rim);
  poly([[12,-20],[21,-17],[28,-19],[25,-13],[16,-14]],black);
  poly([[10,-19],[16,-16],[19,-11],[12,-13]],rim);
  poly([[26,-15],[30,-16],[28,-10]],ridge);
  if (wake > .15) {
    const h = Math.ceil(wake*(lit || hot ? 4 : 3));
    poly([[15,-15-h],[23,-15],[26,-16],[24,-13],[19,-14]],hot ? glint : gold);
    rect(20,-16,3,1,glint);
    rect(26,-17,1,1,fire);
  }
}

export function drawGeodeMaw(ctx, rect, polygon, mob, time, reducedMotion) {
  const phase = mob.mawPhase, move = mob.mawMove;
  const p = unit(1 - (mob.mawTimer ?? 0) / (mob.mawDuration || 1));
  const wake = !mob.awakened ? 0 : phase === 'wake' ? p : 1;
  const hot = mob.mawHot;
  const charge = phase === 'windup' ? p : 0;
  const attack = phase === 'attack', recover = phase === 'recover' ? (1-p)**2 : 0;
  const rushing = attack && move === 'ram';
  const ram = move === 'ram' ? charge : 0;
  const quake = move === 'quake' ? charge : 0;
  const spires = move === 'spires' ? charge : 0;
  const recoil = attack ? (1-p)**3 : 0;
  const pulse = !reducedMotion && wake ? Math.sin(time*3.3) : 0;
  const sunk = 1-wake;
  const crouch = Math.round(sunk*6+ram*4+(rushing ? 2 : 0)+recover*3+recoil*3-quake*5-spires*3+pulse*.7);
  const stride = !reducedMotion && Math.abs(mob.dx)>2 ? Math.sin(mob.x*.32) : 0;
  const toes = !reducedMotion && Math.abs(mob.dx)>2 ? Math.cos(mob.x*.32) : 0;
  const lit = charge>.55 || attack || hot;
  drawGround(ctx,rect,polygon,mob,charge);
  ctx.save();
  ctx.scale(mob.facing < 0 ? -1 : 1, 1);
  const legs = far => {
    for (let i=0; i<3; i++) {
      const pair = (i===1) !== far ? 1 : -1;
      const lift = Math.round(4*Math.max(0,toes*pair) + (i===2 ? quake*11 : 0));
      leg(rect,polygon,i,far,-13+crouch,Math.round(pair*stride*4),lift,ram*2,wake);
    }
  };
  legs(true);
  ctx.save();
  ctx.translate(0,crouch);
  shell(rect,polygon,hot,lit,Math.round(spires*6+quake*2-sunk*2));
  ctx.save();
  ctx.translate(Math.round(-4*sunk-ram+(rushing ? 2 : 0)),Math.round(-3*quake-2*spires-2*sunk-2*ram-(rushing ? 2 : 0)));
  head(rect,polygon,wake,hot,Math.max(quake,spires*.7,ram*.4),lit);
  ctx.restore();
  ctx.restore();
  legs(false);
  ctx.restore();
}
