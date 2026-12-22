import { WATER, clamp } from './world/generation.js';
import { KRAKEN_MOUTH } from './gameplay/enemies/kraken.js';
import { krakenPose } from './gameplay/enemies/kraken-pose.js';

export const KRAKEN_BAR_Y = -343;
const PX = 2;
const INK = '#251d40';
const DEEP = '#352953';
const BODY_SHADOW = '#50348b';
const BODY_MID = '#6942b5';
const BODY_LIT = '#9268d6';
const WET_SPEC = '#d4b5fa';
const PAD = '#b575b6';
const EYE_OUTER = '#8bdfd0';
const FLARE = '#da9292';
const PEARL = '#f1f3e5';
const GOLD = '#f0c88b';

function setAlpha(ctx, a) {
  ctx.globalAlpha = a;
}

// Shade each continuous arm along its curved spine. A darker, cooler set
// of bands pushes the arms behind the hood back into the water.
function drawArm(rect, polygon, arm, flash) {
  const { points, side, rear } = arm;
  const ribs = points.map((p, i) => {
    const a = points[Math.max(0, i - 1)];
    const b = points[Math.min(points.length - 1, i + 1)];
    const dx = b.x - a.x, dy = b.y - a.y;
    const length = Math.hypot(dx, dy) || 1;
    return { ...p, nx: -side * dy / length, ny: side * dx / length };
  });
  const edge = (p, fraction, extra = 0) => {
    const offset = p.radius * fraction + extra;
    return [p.x + p.nx * offset, p.y + p.ny * offset];
  };
  function stripe(from, to, color, padding = 0) {
    const strip = [];
    for (const p of ribs) strip.push(edge(p, from, -padding));
    for (let i = ribs.length - 1; i >= 0; i--) strip.push(edge(ribs[i], to, padding));
    polygon(strip, color);
  }
  stripe(-1, 1, INK, 2);
  stripe(-1, 1, rear ? DEEP : BODY_SHADOW);
  stripe(-.94, .47, rear ? '#51417d' : flash ? '#9465c4' : BODY_MID);
  stripe(-.82, -.42, rear ? '#685595' : flash ? WET_SPEC : BODY_LIT);
  stripe(.53, .95, rear ? '#73507c' : PAD);

  let nextCup = 24, distance = 0;
  for (let i = 1; i < ribs.length; i++) {
    const end = ribs[i], prev = ribs[i - 1];
    const length = Math.hypot(end.x - prev.x, end.y - prev.y);
    distance += length;
    if (distance < nextCup || end.radius < 5 || !length) continue;
    // Interpolate along the spine. Snapping to the next sample makes suckers
    // jump several pixels whenever the arm stretches.
    const u = 1 - (distance - nextCup) / length;
    const p = {
      x: prev.x + (end.x - prev.x) * u,
      y: prev.y + (end.y - prev.y) * u,
      nx: prev.nx + (end.nx - prev.nx) * u,
      ny: prev.ny + (end.ny - prev.ny) * u,
      radius: prev.radius + (end.radius - prev.radius) * u,
    };
    nextCup += p.radius * .86 + 4;
    const [x, y] = edge(p, .8);
    const r = p.radius * .29;
    const cup = (a, b) => [x + r * (a * p.nx - b * p.ny), y + r * (a * p.ny + b * p.nx)];
    polygon([cup(-.9,-.65),cup(-.45,-1.1),cup(.56,-.97),cup(1.1,-.3),cup(.97,.63),cup(.13,1.1),cup(-.78,.65)], INK);
    polygon([cup(-.66,-.4),cup(-.12,-.85),cup(.63,-.52),cup(.75,.35),cup(-.08,.8),cup(-.59,.47)], rear ? PAD : '#f1b8c6');
    if (r > 3) polygon([cup(-.45,-.3),cup(.25,-.44),cup(.28,.33),cup(-.3,.39)], DEEP);
    if (!rear && r > 3) {
      const [sx, sy] = edge(p, -.65);
      rect(sx - 1, sy, 3, 2, WET_SPEC);
      const [mx, my] = edge(p, -.14);
      rect(mx - 2, my, 4, 3, BODY_SHADOW);
      rect(mx + 3, my - 3, 2, 2, BODY_LIT);
    }
  }
}

function drawMantle(ctx, rect, polygon, mob, player, t, still, flash) {
  const breath = still ? 0 : Math.sin(t * 1.65);
  const windup = mob.windup > 0;
  const recoil = still ? 0 : Math.sin(Math.PI * Math.min(1, (mob.hurt || 0) / .32)) * 5;
  const lean = still ? 0 : clamp((mob.roamVx || 0) * -.12, -10, 10) + recoil;
  const lift = breath * 6 + recoil;
  // Pivot at the beak. The crown lags the cheeks, which stay attached to the arms.
  function paint(points, color) {
    polygon(points.map(([x,y]) => {
      const weight = clamp((-y - 100) / 160, 0, 1);
      return [x + lean * weight + x * breath * weight * .035, y + lift * weight];
    }), color);
  }
  const mid = flash ? '#9668cb' : BODY_MID;
  const lit = flash ? '#c29de9' : BODY_LIT;
  const crest = mob.enraged ? FLARE : EYE_OUTER;

  // Paired fin webs fan out behind the mantle.
  for (const side of [-1,1]) {
    const fin = (points, color) => paint(points.map(([x,y]) => [19 + x * side, y]), color);
    const flare = breath * 5;
    fin([[32,-203],[78,-229],[113+flare,-261],[106,-218],[122,-225],[105,-188],[122,-188],[94,-159],[60,-145]], INK);
    fin([[46,-196],[83,-228],[108+flare,-252],[99,-210],[114,-218],[99,-184],[113,-184],[84,-156]], BODY_SHADOW);
    fin([[65,-193],[106+flare,-248],[94,-210]],lit);
    fin([[67,-181],[111,-214],[92,-187]],'#8460ad');
    fin([[65,-167],[111,-182],[86,-169]],mid);
    fin([[78,-223],[106+flare,-248],[95,-232]],WET_SPEC);
  }
  const shell = [[-69,-147],[-64,-190],[-52,-219],[-31,-247],[4,-269],[43,-279],[73,-273],[93,-253],[106,-220],[106,-188],[94,-155],[66,-120],[20,-98],[-40,-104]];
  paint(shell,INK);
  paint([[-64,-151],[-59,-191],[-46,-218],[-25,-244],[5,-265],[43,-274],[70,-269],[90,-249],[101,-221],[101,-191],[91,-159],[64,-126],[25,-108],[-40,-114]],DEEP);
  paint([[-63,-158],[-58,-193],[-46,-218],[-26,-244],[7,-265],[43,-274],[68,-268],[85,-248],[94,-216],[84,-183],[61,-153],[9,-126]],BODY_SHADOW);
  paint([[-61,-160],[-57,-193],[-44,-219],[-24,-244],[8,-264],[42,-273],[61,-268],[73,-248],[72,-219],[53,-190],[8,-150]],mid);
  paint([[-56,-193],[-45,-219],[-23,-244],[10,-264],[43,-272],[57,-267],[29,-256],[4,-239],[-14,-216],[-27,-189],[-45,-176]],lit);
  paint([[-47,-209],[-27,-239],[6,-261],[35,-268],[4,-254],[-20,-236]],WET_SPEC);
  paint([[-40,-209],[-28,-224],[-34,-210],[-45,-197]],'#b692e0');
  for (const [x,y] of [[-30,-214],[-22,-227],[-18,-230],[-3,-243],[10,-252],[14,-253],[23,-259]]) {
    rect(x + lean * .8, y + lift * .8, 3, 2, PEARL);
  }
  // Furrows taper toward the bridge of the nose.
  paint([[-22,-173],[-10,-215],[16,-242],[49,-259],[25,-241],[3,-210],[-7,-175]],BODY_SHADOW);
  paint([[-13,-189],[7,-222],[24,-235],[5,-205],[0,-183]],lit);
  paint([[3,-170],[34,-210],[54,-253],[50,-223],[40,-199],[18,-175]],'#58378d');
  paint([[24,-177],[50,-209],[62,-245],[61,-222],[45,-191]],lit);
  for (const [x,y,r] of [[73,-232,4],[78,-219,6],[67,-210,3],[72,-199,5],[59,-191,3],[87,-204,3],[82,-188,4],[-44,-190,3],[-34,-198,2]]) {
    paint([[x-r,y],[x-1,y-r],[x+r,y-1],[x+r-1,y+r-1],[x-2,y+r]],DEEP);
    paint([[x-r+1,y],[x,y-r+1],[x+r-1,y],[x,y+r-2]],r > 4 ? crest : lit);
  }
  if (mob.poison > 0 && 'filter' in ctx) {
    ctx.save();
    ctx.filter = 'sepia(1) hue-rotate(68deg) saturate(2.6) brightness(0.95)';
    paint(shell, '#6942b577');
    ctx.filter = 'none';
    ctx.restore();
  }

  // Deep eye sockets, overlapping cheek plates and a hooked ivory beak.
  paint([[-77,-172],[-55,-185],[-25,-178],[-7,-163],[24,-181],[64,-178],[78,-162],[68,-125],[34,-97],[-2,-84],[-49,-106],[-70,-131]],INK);
  for (const side of [-1,1]) {
    const cheek = (points, color) => paint(points.map(([x,y]) => [-7 + side * x, y]), color);
    cheek([[4,-135],[37,-127],[72,-154],[64,-124],[37,-99],[12,-97]],BODY_SHADOW);
    cheek([[9,-131],[34,-131],[67,-151],[54,-126],[28,-115],[11,-119]],mid);
    cheek([[13,-129],[34,-128],[60,-144],[46,-129],[28,-122]],lit);
    cheek([[28,-110],[56,-125],[40,-110]],DEEP);
    cheek([[4,-158],[25,-177],[55,-187],[76,-184],[62,-162],[21,-145],[7,-146]],INK);
    cheek([[5,-161],[27,-177],[56,-184],[70,-181],[51,-165],[15,-151]],mid);
    cheek([[9,-161],[32,-177],[54,-182],[43,-175],[22,-162]],lit);
    cheek([[16,-160],[43,-172],[36,-166]],WET_SPEC);
    const eye = windup ? FLARE : mob.enraged ? GOLD : EYE_OUTER;
    cheek([[12,-146],[51,-162],[47,-147],[36,-138],[21,-138]],eye);
    cheek([[15,-146],[48,-159],[40,-148],[27,-143]],PEARL);
    const look = windup && mob.aim ? mob.aim : player;
    const cx = -7 + side * 32;
    const gaze = Math.atan2(look.y - mob.y + 149, look.x - mob.x - cx);
    const px = cx + Math.round(Math.cos(gaze) * 6);
    const py = -149 + Math.round(Math.sin(gaze) * 3);
    rect(px - 3,py - 5,6,11,INK);
    rect(px - 2,py,5,4,'#192b3e');
    rect(px - 3,py - 4,3,3,PEARL);
    cheek([[57,-145],[65,-153],[62,-144],[56,-139]],crest);
  }
  paint([[-19,-157],[-7,-146],[5,-158],[9,-129],[-7,-112],[-24,-130]],DEEP);
  paint([[-17,-154],[-7,-146],[1,-153],[-4,-132],[-9,-121],[-16,-135]],lit);
  paint([[-25,-112],[-11,-125],[8,-120],[16,-106],[10,-89],[-9,-78],[-21,-90]],INK);
  paint([[-21,-110],[-10,-121],[5,-117],[10,-108],[-2,-104],[-12,-91]],'#784266');
  paint([[-21,-110],[-10,-121],[3,-116],[-9,-112],[-12,-97]],'#da9292');
  paint([[-17,-111],[-10,-119],[-5,-117]],PEARL);
  paint([[11,-105],[9,-93],[-7,-84],[0,-96]],PAD);
  for (const side of [-1,1]) {
    const curl = (points, color) => paint(points.map(([x,y]) => [-7 + side * x, y]), color);
    curl([[11,-117],[29,-126],[36,-103],[23,-77],[7,-69],[17,-92]],INK);
    curl([[14,-115],[26,-121],[32,-103],[21,-81],[15,-77],[22,-97]],mid);
    curl([[16,-115],[24,-119],[27,-103],[22,-95]],lit);
    curl([[23,-89],[27,-101],[29,-97]],crest);
  }
}

export function drawKrakenCapture(ctx, rect, polygon, world, player) {
  for (const mob of world.mobs ?? []) {
    const grab = mob.kind === 'kraken' ? mob.devour : null;
    if (!grab?.phase || grab.phase === 'lash') continue;
    const px = Math.round(player.x);
    const py = Math.round(player.y + player.height / 2);
    const squeeze = grab.phase === 'wrap' ? grab.progress : 1;
    const turn = grab.phase === 'pull' ? grab.progress : grab.phase === 'bite' ? 1 : 0;
    for (let c = 0; c < 3; c++) {
      const cy = py - 9 + c * 8;
      const w = Math.round(22 - squeeze * 6);
      const shift = Math.round(Math.sin(turn * 7 + c * 1.3) * 2);
      const left = px - Math.floor(w / 2) + shift;
      rect(left - 2, cy - 3, w + 4, 6, INK);
      rect(left, cy - 2, w, 4, c % 2 ? BODY_MID : BODY_SHADOW);
      rect(left, cy - 2, w - 3, 2, BODY_LIT);
      rect(left + 2, cy + 1, 2, 2, PAD);
      rect(left + w - 5, cy + 1, 2, 2, PAD);
    }
    if (grab.phase === 'bite') {
      const gap = Math.round((1 - Math.min(1, grab.progress * 1.7)) * 14);
      polygon(
        [[px - 18, py - 2 - gap], [px + 2, py - 20 - gap], [px + 18, py - 6 - gap], [px + 4, py - 4 - gap]],
        INK,
      );
      polygon(
        [[px - 14, py - 3 - gap], [px + 2, py - 16 - gap], [px + 14, py - 7 - gap], [px + 3, py - 5 - gap]],
        BODY_SHADOW,
      );
      polygon(
        [[px - 18, py + 2 + gap], [px + 4, py + 4 + gap], [px + 16, py + 15 + gap], [px - 2, py + 16 + gap]],
        INK,
      );
      polygon(
        [[px - 14, py + 3 + gap], [px + 3, py + 5 + gap], [px + 12, py + 13 + gap], [px - 2, py + 14 + gap]],
        BODY_MID,
      );
    }
  }
}

/**
 * Violet implosion when the Kraken is defeated.
 */
export function drawKrakenDeath(ctx, rect, polygon, mob, time, deathDuration) {
  const progress = clamp(1 - mob.deathTime / deathDuration, 0, 1);
  const headY = -72;
  ctx.save();
  ctx.scale(2, 2);
  try {

  if (progress < 0.42) {
    const collapse = progress / 0.42;
    const scale = Math.max(0.18, 1 - collapse * 0.78);
    const jx = Math.round(Math.sin(time * 72) * (3 + collapse * 7));
    const jy = Math.round(Math.cos(time * 60) * (2 + collapse * 5));

    for (let s = 0; s < 16; s++) {
      const a = (s / 16) * Math.PI * 2 + collapse * 3.6;
      const r = (1 - collapse) * (108 + (s % 3) * 28);
      const col = s % 3 === 0 ? EYE_OUTER : s % 3 === 1 ? PAD : BODY_LIT;
      rect(Math.round(Math.cos(a) * r) - 2, Math.round(headY + Math.sin(a) * r) - 2, 6, 6, col);
    }

    ctx.save();
    ctx.translate(jx, headY + jy);
    ctx.scale(scale, scale);
    ctx.translate(0, -headY);

    ctx.save();
    ctx.scale(.5, .5);
    const pose = krakenPose(mob, time);
    for (const arm of pose.body) drawArm(rect, polygon, arm, false);
    drawMantle(ctx, rect, polygon, mob, mob, time, false, true);
    ctx.restore();
    for (let c = 0; c < 5; c++) {
      const cy = -124 + c * 22;
      const w = Math.round(34 + collapse * 44);
      rect(-16 + (c % 2) * 14, cy, w, 4, c % 2 ? EYE_OUTER : FLARE);
    }
    ctx.restore();
  } else {
    const burst = (progress - 0.42) / 0.58;
    if (burst < 0.3) {
      const coreR = Math.max(4, Math.round((1 - burst / 0.3) * 34));
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(0, headY, coreR + 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = EYE_OUTER;
      ctx.beginPath();
      ctx.arc(0, headY, coreR, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = WET_SPEC;
      ctx.beginPath();
      ctx.arc(0, headY, Math.max(2, Math.round(coreR * 0.45)), 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.save();
    setAlpha(ctx, Math.max(0, 1 - burst));
    const ringR = Math.round(14 + burst * 200);
    ctx.strokeStyle = EYE_OUTER;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, headY, ringR, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = BODY_MID;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, headY, Math.max(4, Math.round(ringR * 0.72)), 0, Math.PI * 2);
    ctx.stroke();

    for (let d = 0; d < 20; d++) {
      const a = (d / 20) * Math.PI * 2 + 0.25;
      const dist = Math.round(burst * (60 + (d % 4) * 38));
      const px = Math.round(Math.cos(a) * dist);
      const py = Math.round(headY + Math.sin(a) * dist);
      const sz = Math.max(4, Math.round((1 - burst) * 10));
      const col = d % 4 === 0 ? BODY_MID : d % 4 === 1 ? PAD : d % 4 === 2 ? EYE_OUTER : FLARE;
      rect(px - sz / 2, py - sz / 2, sz, sz, col);
    }
    ctx.restore();
  }
  } finally {
    ctx.restore();
  }
}

export function drawKrakenBoss(ctx, rect, polygon, mob, player, time, reducedMotion, options = {}) {
  const mouth = options.KRAKEN_MOUTH ?? KRAKEN_MOUTH;
  const t = reducedMotion ? 0 : mob.poseTime ?? time;
  const enraged = Boolean(mob.enraged);
  const relWaterY = (options.waterY ?? WATER) - mob.y;
  const submerge = mob.submergeProgress ?? clamp(-relWaterY / 350, 0, 1);
  const surfaced = relWaterY > -200 && relWaterY < 90;
  const splashTimer = mob.splashTimer ?? 0;
  const flash = mob.hurt > .22;
  const { body, strikes } = krakenPose(mob, t, reducedMotion);
  for (const arm of body) drawArm(rect, polygon, arm, flash);
  for (const arm of strikes) drawArm(rect, polygon, arm, flash);
  drawMantle(ctx, rect, polygon, mob, player, t, reducedMotion, flash);

  if (mob.grabbing && mob.tentacleTarget) {
    const x = mob.tentacleTarget.x - mob.x, y = mob.tentacleTarget.y - mob.y;
    for (let i = -1; i <= 1; i++) {
      rect(x - 11, y + i * 7 - 3, 22, 6, INK);
      rect(x - 9, y + i * 7 - 2, 18, 4, i ? BODY_LIT : PAD);
    }
  } else if (mob.attackMode === 'tackle' && mob.tentacleReach > .8 && strikes.length) {
    const tip = strikes[0].points.at(-1);
    rect(tip.x - 2, tip.y - 2, 4, 4, GOLD);
  }

  if (mob.devour) {
    const reach = mob.devour.phase === 'lash' ? 1 - (1 - mob.devour.progress) ** 3 : 1;
    const dx = (player.x - mob.x - mouth.x) * reach;
    const dy = (player.y + player.height / 2 - mob.y - mouth.y) * reach;
    const sag = Math.min(85, Math.hypot(dx, dy) * .24);
    const points = Array.from({ length: 45 }, (_, i) => {
      const u = i / 44;
      return { x: mouth.x + dx * u, y: mouth.y + dy * u + Math.sin(u * Math.PI) * sag, radius: 20 - 12 * u };
    });
    drawArm(rect, polygon, { side: 1, points }, flash);
  }

  // ── Subtle organic pixel waterline ripples right along the surging 2x tentacles ──
  if (surfaced) {
    const wy = Math.round(relWaterY / PX) * PX;
    const waveShift = reducedMotion ? 0 : Math.round(Math.sin(t * 2.2) * 2) * PX;
    ctx.save();
    const ripples = [
      [-240, 40], [-148, 52], [-48, 56], [52, 52], [152, 44], [232, 32],
    ];
    for (let i = 0; i < ripples.length; i++) {
      const [rx, rw] = ripples[i];
      const ry = wy + (reducedMotion ? 0 : Math.round(Math.sin(t * 2.6 + i * 1.4)) * PX);
      const bx = rx + (i % 2 ? waveShift : -waveShift);
      setAlpha(ctx, 0.36);
      rect(bx, ry, rw, PX, '#86cbd8');
      setAlpha(ctx, 0.5);
      rect(bx + PX * 2, ry - PX, Math.max(PX * 2, rw - PX * 4), PX, '#e3f5f8');
    }
    if (splashTimer > 0) {
      const burst = clamp(splashTimer / 0.9, 0, 1);
      setAlpha(ctx, burst * 0.85);
      for (let d = 0; d < 14; d++) {
        const side = d % 2 === 0 ? -1 : 1;
        const spread = 84 + (d % 7) * 26 + (1 - burst) * 44;
        const rise = Math.sin(burst * Math.PI) * (58 + (d % 4) * 28);
        rect(
          Math.round((side * spread) / PX) * PX,
          Math.round((wy - rise) / PX) * PX,
          PX * 2,
          PX * 2,
          d % 3 === 0 ? '#e3f5f8' : '#86cbd8',
        );
      }
    }
    ctx.restore();
  }

  // Rising bubbles when submerged or breaching.
  const bubbleCount = submerge > 0.4 ? 6 : 3;
  for (let b = 0; relWaterY < mouth.y && b < bubbleCount; b++) {
    const rise = ((reducedMotion ? 0.2 : t * (enraged ? 0.85 : 0.5)) + b * 0.19) % 1;
    const bx = Math.round((mouth.x + Math.sin(rise * 8 + b) * 10) / PX) * PX;
    const byPx = Math.round((mouth.y - rise * (submerge > 0.4 ? 130 : 70)) / PX) * PX;
    if (byPx < relWaterY) continue;
    ctx.save();
    setAlpha(ctx, 0.48 * (1 - rise));
    rect(bx, byPx, PX * (1 + (b % 2)), PX * (1 + (b % 2)), '#cfe9f2');
    ctx.restore();
  }

  // Expanding sonar ring on enrage / summon / ink nova.
  if ((mob.sonarTime ?? 0) > 0) {
    const elapsed = 1.2 - mob.sonarTime;
    const headY = -152;
    ctx.save();
    for (let r = 0; r < 2; r++) {
      const ringPhase = (elapsed - r * 0.25) / 0.72;
      if (ringPhase <= 0 || ringPhase >= 1) continue;
      const radius = Math.round(56 + ringPhase * 260);
      setAlpha(ctx, Math.sin(ringPhase * Math.PI) * 0.42);
      ctx.strokeStyle = r === 0 ? EYE_OUTER : FLARE;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, headY, radius, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }
}
