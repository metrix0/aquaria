// Pixel-art renderers for the Jungle Island & Sunken Jungle Temple creatures.
import { drawSeal } from './relic-art.js';
import { tribalBruteSpec } from './gameplay/enemies/tribal-brute.js';

export function drawTribalBrute(ctx, rect, polygon, mob, time) {
  const airborne = mob.grounded === false;
  const moving = !airborne && Math.abs(mob.dx) > 2;
  const stride = moving ? Math.round(Math.sin(time * 11 + (mob.phase ?? 0)) * 2.5) : 0;
  const bob = airborne ? 1 : moving ? Math.abs(Math.round(Math.cos(time * 11 + (mob.phase ?? 0)))) : 0;
  const windingUp = mob.windup > 0;
  const slamming = (mob.slamFlash ?? 0) > 0;

  const skinShade = '#2f4a28';
  const skin = '#4a6e3c';
  const skinLight = '#689151';
  const paint = '#d95c48';
  const bone = '#f1f3e5';
  const hide = '#5e4324';
  const clubDark = '#4a3120';
  const club = '#744e34';

  ctx.scale(mob.facing, 1);

  // Heavy orc legs & fur-wrapped boots
  rect(-6 - stride, -8, 4, 8, skinShade);
  rect(2 + stride, -8, 4, 8, skin);
  rect(-7 - stride, -3, 5, 3, hide);
  rect(2 + stride, -3, 5, 3, hide);

  // Broad hide loincloth & bone belt
  rect(-7, -14 - bob, 14, 7, hide);
  rect(-7, -14 - bob, 14, 2, paint);
  rect(-5, -13 - bob, 2, 2, bone);
  rect(-1, -13 - bob, 2, 2, bone);
  rect(3, -13 - bob, 2, 2, bone);

  // Hulking muscular orc torso with spiked shoulder hide & war-paint
  rect(-8, -24 - bob, 16, 11, skin);
  rect(-8, -24 - bob, 4, 11, skinShade);
  rect(1, -22 - bob, 5, 6, skinLight);
  rect(-9, -25 - bob, 5, 4, hide);
  rect(-8, -27 - bob, 2, 2, bone);
  rect(-6, -21 - bob, 12, 2, paint);
  rect(-3, -18 - bob, 7, 1, bone);

  // Pointed orc ears, horned skull-tusk war mask & giant upturned boar tusks
  polygon([[-6, -29 - bob], [-12, -32 - bob], [-10, -27 - bob], [-5, -27 - bob]], skinShade);
  polygon([[4, -29 - bob], [9, -31 - bob], [5, -27 - bob]], skinLight);
  rect(-6, -32 - bob, 12, 8, skinShade);
  rect(-5, -31 - bob, 10, 7, '#d8ceb2');
  rect(-1, -29 - bob, 2, 2, '#181416');
  rect(3, -29 - bob, 2, 2, '#181416');
  rect(0, -29 - bob, 1, 1, '#ffcf54');
  rect(4, -29 - bob, 1, 1, '#ffcf54');
  // Prominent lower-jaw orc tusks
  rect(-2, -26 - bob, 8, 3, skin);
  polygon([[0, -24 - bob], [2, -29 - bob], [2, -24 - bob]], bone);
  polygon([[4, -24 - bob], [6, -29 - bob], [6, -24 - bob]], bone);
  polygon([[-5, -31 - bob], [-9, -37 - bob], [-3, -33 - bob]], bone);
  polygon([[3, -31 - bob], [7, -37 - bob], [5, -31 - bob]], bone);
  rect(-3, -35 - bob, 6, 3, paint);

  // Massive spiked hardwood war-club
  if (windingUp) {
    rect(-2, -26 - bob, 5, 4, skinLight);
    rect(-6, -40 - bob, 4, 16, clubDark);
    rect(-8, -46 - bob, 8, 9, club);
    rect(-9, -44 - bob, 2, 2, bone);
    rect(-1, -43 - bob, 2, 2, bone);
    if (mob.windup <= tribalBruteSpec.bracedWindup) {
      rect(-8, -46 - bob, 8, 2, '#ff954a');
      rect(-8, -46 - bob, 7, 1, '#fff1ac');
      rect(-2, -44 - bob, 2, 5, '#ffc56e');
    }
  } else if (slamming) {
    rect(4, -18 - bob, 6, 4, skinLight);
    rect(8, -14 - bob, 14, 4, clubDark);
    rect(16, -16 - bob, 8, 9, club);
    rect(19, -8 - bob, 3, 3, bone);
    rect(23, -14 - bob, 3, 2, bone);
    if (mob.slamFlash > .12) {
      polygon([[6,-1],[16,-5],[22,-2],[28,-7],[34,-2],[40,-4],[44,0],[6,0]], '#f4b87099');
      rect(13, -2, 22, 2, '#fbe1ab');
    }
  } else {
    rect(4, -20 - bob, 5, 4, skinLight);
    rect(7, -21 - bob, 4, 14, clubDark);
    rect(6, -11 - bob, 7, 8, club);
    rect(5, -9 - bob, 2, 2, bone);
    rect(12, -8 - bob, 2, 2, bone);
  }
}

// Light directional cues in world space, before the sprite is mirrored.
function drawVolley(ctx, rect, polygon, mob, remaining) {
  const { x, y, angles } = mob.volley;
  const length = 45 - remaining * 32;
  for (const angle of angles) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    polygon([[0, -2], [length, -1], [length + 6, 0], [length, 1], [0, 2]], '#73edc84d');
    rect(length - 10, -1, 9, 2, '#84ffc5');
    polygon([[length - 4, 0], [length, -2], [length + 4, 0], [length, 2]], '#fff6bf');
    ctx.restore();
  }
}

function drawTempleSwing(ctx, polygon, radius, remaining) {
  const tip = radius - remaining * 14;
  polygon([[6,-16],[tip-6,-35],[tip,-22],[tip,-11],[tip-6,-2]], '#ffb75d30');
  polygon([[tip-10,-37],[tip-1,-28],[tip+1,-18],[tip-1,-8],[tip-10,0],
    [tip-4,-9],[tip-2,-18],[tip-4,-27]], remaining < .2 ? '#ffefaa' : '#ecae71');
}

export function drawJadeSerpent(ctx, rect, polygon, mob, time) {
  const flap = Math.sin(time * 13 + (mob.phase ?? 0));
  const wingLift = Math.round(flap * 5);
  const biting = mob.biteFlash > 0 || mob.windup > 0 || mob.dash > 0;
  const enraged = mob.health <= mob.maxHealth / 2;
  if (mob.windup > 0 || mob.dash > 0) {
    ctx.save();
    ctx.translate(0, -7);
    ctx.rotate(mob.dashAngle);
    for (const side of [-1, 1]) {
      if (mob.windup > 0) {
        const wing = side * (5 + mob.windup * 18);
        polygon([[9, 0], [20, wing], [43, 0], [23, wing * .55]], '#aaff8d66');
        polygon([[20, wing], [30, wing * .72], [37, 0], [28, wing * .4]],
          mob.windup <= .28 ? '#f4ffab' : '#79ec9e');
      } else {
        polygon([[-31, 0], [2, side * 7], [9, 0]], '#a2fc995e');
      }
    }
    ctx.restore();
  }

  ctx.scale(mob.facing, 1);

  // Back wing membrane
  polygon([
    [-2, -9],
    [-10, -17 + wingLift],
    [-16, -12 + wingLift],
    [-6, -6],
  ], '#265c40');

  // Coiled serpentine emerald body & gold belly scales
  polygon([
    [-12, -3],
    [-7, -9],
    [-1, -11],
    [5, -9],
    [3, -4],
    [-4, -3],
    [-9, -1],
  ], '#245238');
  polygon([
    [-10, -4],
    [-6, -8],
    [0, -9],
    [4, -7],
    [1, -5],
    [-5, -4],
  ], '#4db874');
  rect(-7, -6, 6, 2, '#c8a956');
  // Tail rattle crest
  polygon([[-12, -3], [-17, -6], [-15, -1]], '#88ed9b');
  for (let i = 0; i < 3; i++) {
    rect(-8 + i * 3, -7 - i, 2, 1, '#a5ed9c');
    rect(-7 + i * 3, -6 - i, 2, 1, '#237251');
  }
  rect(-14, -4, 2, 3, '#d9a745');
  rect(-13, -4, 1, 1, '#ffeb8c');

  // Front feathered jade wing
  polygon([
    [-1, -8],
    [-7, -18 - wingLift],
    [-14, -14 - wingLift],
    [-5, -5],
  ], '#3e965f');
  polygon([
    [-2, -9],
    [-7, -16 - wingLift],
    [-11, -13 - wingLift],
  ], '#7de696');

  // Horned serpent head & venomous fangs
  rect(2, -13, 9, 7, '#2d6e4a');
  rect(3, -12, 8, 5, '#58c97d');
  polygon([[3, -13], [0, -17], [5, -13]], '#c8a956');
  rect(7, -11, 2, 2, enraged ? '#ff8a48' : '#f7ff9c');
  if (enraged) polygon([[4,-12],[-3,-17],[0,-13],[-3,-11]], '#ffbe62');
  if (biting) {
    rect(8, -8, 4, 2, '#1d1218');
    rect(10, -7, 1, 2, '#f2fff0');
  }
}

export function drawTempleGuardian(ctx, rect, polygon, mob, time) {
  const dormant = !mob.awakened;
  const moving = !dormant && Math.abs(mob.dx) > 2;
  const stride = moving ? Math.round(Math.sin(time * 9 + (mob.phase ?? 0)) * 2) : 0;
  const cleaving = (mob.cleaveTimer ?? 0) > 0;
  const casting = (mob.windup ?? 0) > 0;
  const pulse = 0.55 + 0.35 * Math.sin(time * 4 + (mob.phase ?? 0));
  const enraged = mob.health <= mob.maxHealth / 2;
  if (casting && mob.pendingBurst && mob.volley) drawVolley(ctx, rect, polygon, mob, mob.windup);
  const coreGlow = dormant ? '#2c473c' : `rgba(116, 245, 178, ${pulse.toFixed(2)})`;

  const dark = '#1d2825';
  const stone = '#30423c';
  const edge = '#4d695e';
  const gold = enraged ? '#ffb04f' : '#c89e52';

  ctx.scale(mob.facing, 1);
  if (casting && !mob.pendingBurst) drawTempleSwing(ctx, polygon, 44, mob.windup);
  if (cleaving) drawTempleSwing(ctx, polygon, 44, 0);

  // Heavy stepped stone legs
  rect(-7 - stride, -10, 5, 10, dark);
  rect(2 + stride, -10, 5, 10, stone);
  rect(-8 - stride, -3, 6, 3, edge);
  rect(2 + stride, -3, 6, 3, edge);

  // Carved obsidian-jade armor torso & glowing chest core
  rect(-9, -25, 18, 16, dark);
  rect(-8, -24, 16, 14, stone);
  rect(-8, -24, 4, 14, edge);
  rect(-10, -24, 20, 4, gold);
  rect(-3, -20, 6, 6, '#141e1b');
  rect(-2, -19, 4, 4, coreGlow);

  // Monolithic headdress & glowing eyes
  rect(-6, -34, 12, 9, stone);
  rect(-7, -36, 14, 3, gold);
  rect(-5, -33, 10, 2, edge);
  rect(0, -30, 3, 2, coreGlow);
  rect(4, -30, 2, 2, coreGlow);
  for (const side of [-1, 1]) {
    rect(side * 7 - 1, -34, 2, 7, edge);
    rect(side * 7 - 1, -29, 2, 2, gold);
    rect(side * 5 - 1, -38, 2, 3, stone);
  }
  drawSeal(rect, 0, -36, '#162420', gold, coreGlow);

  // Jade halberd / rune staff
  if (cleaving) {
    rect(4, -20, 7, 4, stone);
    rect(9, -22, 16, 3, gold);
    polygon([[20, -28], [28, -20], [20, -12]], '#74f0a8');
  } else if (casting) {
    rect(4, -26, 5, 4, edge);
    rect(9, -36, 3, 26, gold);
    rect(7, -40, 7, 7, '#7cf7b4');
    rect(9, -38, 3, 3, '#f2fff7');
  } else {
    rect(5, -20, 4, 5, stone);
    rect(8, -32, 2, 30, gold);
    polygon([[7, -36], [12, -31], [8, -27]], dormant ? '#3c5c4e' : '#6ee6a8');
  }
}

export function drawTemplePriest(ctx, rect, polygon, mob, time) {
  const praying = Boolean(mob.praying && !mob.cultAggro);
  const hover = praying ? Math.round(Math.sin(time * 2.5) * 1.5) : Math.round(Math.sin(time * 4.5) * 2.5);
  const enraged = Boolean(mob.enraged);
  const casting = mob.orbWindup > 0 || mob.waveWindup > 0 || mob.windup > 0;
  if (mob.orbWindup > 0 && mob.volley) drawVolley(ctx, rect, polygon, mob, mob.orbWindup);
  const glow = enraged ? '#a6ffb8' : '#6ef4b2';

  const robeDark = '#291a38';
  const robe = '#472b5c';
  const robeTrim = '#c89e52';
  const skin = '#4e7844';
  const crown = '#66b57f';

  ctx.scale(mob.facing, 1);

  if (mob.windup > 0) drawTempleSwing(ctx, polygon, 40, mob.windup);
  if (mob.waveWindup > 0) {
    for (const side of [-1, 1]) {
      const end = side * (56 - mob.waveWindup * 62);
      rect(Math.min(0, end), -3, Math.abs(end), 2, '#8ef5b7b0');
      polygon([[end - side * 10, -1], [end - side * 6, -12], [end, -2]], '#ceffc6');
    }
  }
  if (!praying) {
    // A broken, rotating sun disk framed by the horns of the headdress.
    ctx.save();
    ctx.translate(0, -24 + hover);
    ctx.rotate(time * (enraged ? .55 : .22));
    for (let i = 0; i < 12; i++) {
      ctx.rotate(Math.PI / 6);
      const r = (enraged ? 24 : 20) + (casting ? 3 : 0);
      polygon([[-5, -r], [5, -r], [0, -5]], '#78ffbf22');
      rect(-4, -r, 8, 1, enraged ? '#ffce79' : '#79e7b0ac');
      if (i % 2 === 0) polygon([[-2, -r-2], [0, -r-7], [2, -r-2], [0, -r]], glow);
    }
    ctx.restore();
  }

  // Floating ceremonial robes & gold hems
  polygon([[-9, -2 + hover], [-7, -23 + hover], [7, -23 + hover], [9, -2 + hover]], robeDark);
  polygon([[-7, -4 + hover], [-5, -22 + hover], [5, -22 + hover], [7, -4 + hover]], robe);
  rect(-3, -21 + hover, 6, 17, robeTrim);
  rect(-1, -19 + hover, 2, 13, glow);

  // Draped shoulder mantle & amphibian priest visage
  rect(-10, -25 + hover, 20, 5, robeTrim);
  rect(-6, -33 + hover, 12, 9, skin);
  rect(-2, -30 + hover, 3, 2, '#f5ffbf');
  rect(3, -30 + hover, 3, 2, '#f5ffbf');

  // Grand horned jade-gold headdress
  polygon([[-8, -33 + hover], [-12, -42 + hover], [-4, -36 + hover]], robeTrim);
  polygon([[4, -36 + hover], [12, -42 + hover], [8, -33 + hover]], robeTrim);
  polygon([[-5, -34 + hover], [0, -44 + hover], [5, -34 + hover]], crown);
  rect(-2, -39 + hover, 4, 4, glow);

  // Floating eldritch scepter & channeling orb
  const staffLift = casting ? -5 : 0;
  rect(6, -28 + hover + staffLift, 2, 24, robeTrim);
  rect(3, -34 + hover + staffLift, 8, 8, casting ? '#9effc4' : '#42b878');
  rect(5, -32 + hover + staffLift, 4, 4, '#f0fff4');
}

export function drawGiantSpider(ctx, rect, polygon, mob, time) {
  const windup = (mob.windup ?? 0) > 0;
  const speed = Math.hypot(mob.dx ?? 0, mob.dy ?? 0);
  const stride = speed > 8 ? Math.sin(time * 16 + (mob.phase ?? 0)) * 2.5 : Math.sin(time * 4 + (mob.phase ?? 0)) * 0.6;
  const pitch = Math.max(-0.32, Math.min(0.32, ((mob.dy ?? 0) * 0.0024) * mob.facing));

  ctx.save();
  ctx.scale(mob.facing || 1, 1);
  ctx.rotate(pitch);

  // Far-side articulated legs
  for (let i = 0; i < 4; i++) {
    const baseX = -7 + i * 5;
    const step = (i % 2 ? 1 : -1) * stride;
    polygon([[baseX, -3], [baseX - 3, -12 + step], [baseX - 8 + step, -3], [baseX - 6 + step, -2], [baseX - 3, -9 + step], [baseX + 1, -2]], '#2c382f');
  }

  // Bulbous mossy jungle-arachnid abdomen with emerald markings
  rect(-15, -10, 14, 11, '#232b26');
  rect(-14, -11, 12, 10, '#364d3b');
  rect(-13, -10, 9, 2, '#577d56');
  rect(-11, -7, 4, 2, '#86e374');
  rect(-7, -5, 3, 2, '#6bc75d');

  // Cephalothorax, fangs & venomous eyes
  rect(-2, -7, 10, 8, '#2d3b31');
  rect(0, -8, 7, 5, '#466149');
  // Curved fangs
  polygon([[7, -1], [12, 1], [9, 4], [6, 1]], '#e4ead8');
  polygon([[6, 1], [10, 4], [7, 5]], '#b9c9b2');
  // Eye cluster
  const eye = windup ? '#b4ff96' : '#ff6b57';
  rect(4, -6, 2, 2, eye);
  rect(7, -5, 2, 2, eye);
  rect(5, -4, 1, 1, '#fff8e8');

  // Near-side 4 long splayed legs
  for (let i = 0; i < 4; i++) {
    const baseX = -6 + i * 5;
    const step = (i % 2 ? -1 : 1) * stride;
    polygon([[baseX, 0], [baseX + 4, -8 + step], [baseX + 9 + step, 6], [baseX + 7 + step, 7], [baseX + 3, -5 + step], [baseX - 1, 2]], '#3b5240');
    rect(baseX + 7 + step, 5, 2, 2, '#7da376');
  }
  ctx.restore();
}

export function drawPlayerWebOverlay(ctx, player, time = 0, reducedMotion = false) {
  if (!player?.webbed) return;
  const shake = !reducedMotion && (player.webShake ?? 0) > 0 ? Math.sin(time * 60) * 1.5 : 0;
  const cx = player.x + shake;
  const cy = player.y + (player.height ?? 22) * 0.5;
  const progress = Math.max(0, Math.min(1, player.webStruggle ?? 0));
  const alpha = 0.85 - progress * 0.35;

  ctx.save();
  ctx.strokeStyle = `rgba(236, 245, 232, ${alpha.toFixed(2)})`;
  ctx.lineWidth = 1.4;
  for (const [x1, y1, x2, y2] of [
    [-9, -11, 9, 10],
    [9, -11, -9, 10],
    [-10, -4, 10, -2],
    [-10, 4, 10, 3],
    [-5, -12, 6, 12],
  ]) {
    ctx.beginPath();
    ctx.moveTo(cx + x1, cy + y1);
    ctx.lineTo(cx + x2, cy + y2);
    ctx.stroke();
  }
  ctx.fillStyle = `rgba(220, 238, 214, ${(alpha * 0.28).toFixed(2)})`;
  ctx.beginPath();
  ctx.arc(cx, cy, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
