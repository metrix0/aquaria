import { WATER, clamp } from './world/generation.js';
import { KRAKEN_GRAB_WINDUP, KRAKEN_MOUTH, KRAKEN_TENTACLE_ROOT } from './gameplay/enemies/kraken.js';

export const KRAKEN_BAR_Y = -368;

// World pixels per art pixel (2x colossal boss scale keeping crisp chunky pixel art).
const PX = 4;

const C_INK = 1;
const C_DEEP = 2;
const C_CRIMSON = 3;
const C_CORAL_DARK = 4;
const C_CORAL = 5;
const C_ORANGE_LIT = 6;
const C_SPEC = 7;
const C_OLIVE_DARK = 8;
const C_OLIVE = 9;
const C_OLIVE_LIT = 10;
const C_EYE_OUTER = 11;
const C_EYE_INNER = 12;
const C_RAGE_RED = 13;
const C_FOAM_MID = 14;
const C_FOAM_BRIGHT = 15;

const PALETTE = [
  null,
  '#0f3142', // 1: deep abyssal navy-teal ink outline
  '#194559', // 2: dark teal crevice shadow
  '#be3448', // 3: crimson mottled underside / cheek shadow
  '#d84c3a', // 4: deep coral-red body shadow
  '#ea683b', // 5: main vivid coral-orange body
  '#f7944b', // 6: sunlit warm orange crown & ridge
  '#ffd09a', // 7: warm specular sheen tick
  '#66732d', // 8: dark olive tentacle underside shadow
  '#8c9e3f', // 9: olive-green suction cup underside
  '#b4c260', // 10: bright olive sucker highlight
  '#9ef04c', // 11: slanted glowing acid-lime eye
  '#e6ffad', // 12: eye inner glow
  '#ff3b52', // 13: enraged hot flare
  '#86cbd8', // 14: subtle waterline sea-foam mid
  '#e3f5f8', // 15: subtle waterline sea-foam bright
];

const INK = PALETTE[C_INK];
const BODY_SHADOW = PALETTE[C_CORAL_DARK];
const BODY_MID = PALETTE[C_CORAL];
const BODY_LIT = PALETTE[C_ORANGE_LIT];
const WET_SPEC = PALETTE[C_SPEC];
const OLIVE = PALETTE[C_OLIVE];
const EYE_OUTER = PALETTE[C_EYE_OUTER];
const EYE_INNER = PALETTE[C_EYE_INNER];
const RAGE_RED = PALETTE[C_RAGE_RED];

function setAlpha(ctx, a) {
  ctx.globalAlpha = a;
}

const BUF_W = 180;
const BUF_H = 128;
const BUF_OX = 90;
const BUF_OY = 86;

function createPixelBuffer(w, h, originX, originY) {
  const data = new Uint8Array(w * h);
  const inBounds = (x, y) => x >= 0 && x < w && y >= 0 && y < h;
  const set = (x, y, c) => {
    const ix = Math.round(x + originX);
    const iy = Math.round(y + originY);
    if (inBounds(ix, iy)) data[iy * w + ix] = c;
  };
  const disc = (cx, cy, r, c) => {
    if (r <= 0.35) { set(cx, cy, c); return; }
    const ri = Math.ceil(r);
    const r2 = r * r;
    for (let dy = -ri; dy <= ri; dy++) {
      for (let dx = -ri; dx <= ri; dx++) {
        if (dx * dx + dy * dy <= r2) set(cx + dx, cy + dy, c);
      }
    }
  };
  const blotch = (cx, cy, rx, ry, angle, c) => {
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const rad = Math.ceil(Math.max(rx, ry));
    for (let dy = -rad; dy <= rad; dy++) {
      for (let dx = -rad; dx <= rad; dx++) {
        const lx = dx * cos + dy * sin;
        const ly = -dx * sin + dy * cos;
        if ((lx * lx) / (rx * rx) + (ly * ly) / (ry * ry) <= 1) {
          set(cx + dx, cy + dy, c);
        }
      }
    }
  };
  const line = (x0, y0, x1, y1, c) => {
    let ix0 = Math.round(x0);
    let iy0 = Math.round(y0);
    const ix1 = Math.round(x1);
    const iy1 = Math.round(y1);
    const dx = Math.abs(ix1 - ix0);
    const dy = Math.abs(iy1 - iy0);
    const sx = ix0 < ix1 ? 1 : -1;
    const sy = iy0 < iy1 ? 1 : -1;
    let err = dx - dy;
    while (true) {
      set(ix0, iy0, c);
      if (ix0 === ix1 && iy0 === iy1) break;
      const e2 = 2 * err;
      if (e2 > -dy) { err -= dy; ix0 += sx; }
      if (e2 < dx) { err += dx; iy0 += sy; }
    }
  };
  const stampLayer = (layerData) => {
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const idx = y * w + x;
        const c = layerData[idx];
        if (c !== 0) {
          data[idx] = c;
          continue;
        }
        if (
          (x > 0 && layerData[idx - 1]) ||
          (x < w - 1 && layerData[idx + 1]) ||
          (y > 0 && layerData[idx - w]) ||
          (y < h - 1 && layerData[idx + w])
        ) {
          data[idx] = C_INK;
        }
      }
    }
  };
  const flush = (rect, pal = PALETTE) => {
    for (let y = 0; y < h; y++) {
      const row = y * w;
      let x = 0;
      while (x < w) {
        const c = data[row + x];
        if (c === 0) { x++; continue; }
        let end = x + 1;
        while (end < w && data[row + end] === c) end++;
        rect((x - originX) * PX, (y - originY) * PX, (end - x) * PX, PX, pal[c]);
        x = end;
      }
    }
  };
  return { w, h, data, set, disc, blotch, line, stampLayer, flush };
}

function cubicPt(p0, p1, p2, p3, t) {
  const mt = 1 - t;
  const mt2 = mt * mt;
  const t2 = t * t;
  return [
    mt2 * mt * p0[0] + 3 * mt2 * t * p1[0] + 3 * mt * t2 * p2[0] + t2 * t * p3[0],
    mt2 * mt * p0[1] + 3 * mt2 * t * p1[1] + 3 * mt * t2 * p2[1] + t2 * t * p3[1],
  ];
}

/**
 * Estimate cubic Bezier control-polygon length so sampling density scales automatically
 * with tentacle length — guaranteeing zero gaps or disconnected pixel beads at ANY reach!
 */
function approxCubicLength(p0, p1, p2, p3) {
  return (
    Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) +
    Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) +
    Math.hypot(p3[0] - p2[0], p3[1] - p2[1])
  );
}

function sampleFluidArm(p0, p1, p2, p3, {
  steps = 0,
  time = 0,
  phase = 0,
  speed = 2.0,
  amp = 4.6,
  dragX = 0,
  dragY = 0,
  enraged = false,
} = {}) {
  const s = speed * (enraged ? 1.55 : 1);
  const a = amp * (enraged ? 1.35 : 1);
  const len = approxCubicLength(p0, p1, p2, p3);
  const count = Math.max(steps || 28, Math.ceil(len * 1.15));
  const pts = [];
  for (let i = 0; i <= count; i++) {
    const t = i / count;
    const [bx, by] = cubicPt(p0, p1, p2, p3, t);
    const flex = Math.pow(t, 1.35);
    const whip = Math.sin(time * s + phase - t * 4.4) * a * flex;
    const lift = Math.cos(time * (s * 0.82) + phase * 1.3 - t * 3.1) * (a * 0.72) * flex;
    const midSwell = Math.sin(t * Math.PI) * Math.sin(time * (s * 0.72) + phase) * (a * 0.35);
    pts.push({
      x: bx + whip + midSwell + dragX * flex * 0.5,
      y: by + lift - midSwell * 0.25 + dragY * flex * 0.35,
      t,
    });
  }
  return pts;
}

/**
 * Paint a sweeping, unbroken, flame-tipped coral-orange arm with olive-green underside ribbon
 * and dark navy-teal cupped suckers spaced cleanly by arc length (never by unstable index!).
 */
function paintFlameArm(mainBuf, pts, {
  r0 = 6.5,
  r1 = 1.1,
  underSide = 1,
  suckerSpacing = 6.5,
  showSuckers = true,
  back = false,
  targetLayer = null,
} = {}) {
  const layer = targetLayer ?? createPixelBuffer(mainBuf.w, mainBuf.h, mainBuf.originX ?? BUF_OX, mainBuf.originY ?? BUF_OY);
  const n = pts.length;
  const normals = [];
  const cumLen = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    if (i > 0) cumLen[i] = cumLen[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
    const a = pts[Math.max(0, i - 1)];
    const b = pts[Math.min(n - 1, i + 1)];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    normals.push([-dy / len, dx / len]);
  }
  const totalLen = cumLen[n - 1] || 1;
  const radAt = (t) => r1 + (r0 - r1) * Math.pow(1 - t, 1.18);

  // 1) Underside olive-green ribbon.
  if (showSuckers) {
    for (let i = 0; i < n; i++) {
      const r = radAt(pts[i].t);
      if (r < 1.2) continue;
      const nx = normals[i][0];
      const ny = normals[i][1];
      layer.disc(pts[i].x + nx * r * 0.32 * underSide, pts[i].y + ny * r * 0.32 * underSide, r * 0.86, back ? C_OLIVE_DARK : C_OLIVE);
    }
  }

  // 2) Main coral-orange muscle ridge.
  for (let i = 0; i < n; i++) {
    const r = radAt(pts[i].t);
    const nx = normals[i][0];
    const ny = normals[i][1];
    const off = showSuckers ? -0.22 * underSide : 0;
    layer.disc(pts[i].x + nx * r * off, pts[i].y + ny * r * off, r * 0.9, back ? C_CORAL_DARK : C_CORAL);
  }

  // 3) Sunlit orange ridge & sparse crimson base speckles.
  if (!back) {
    for (let i = 0; i < n; i++) {
      const t = pts[i].t;
      if (t > 0.82) break;
      const r = radAt(t);
      if (r < 2.2) continue;
      const nx = normals[i][0];
      const ny = normals[i][1];
      layer.disc(pts[i].x - nx * r * 0.42 * underSide, pts[i].y - ny * r * 0.42 * underSide, r * 0.44, C_ORANGE_LIT);
    }
    let nextDot = 5;
    for (let i = 0; i < n; i++) {
      if (cumLen[i] > totalLen * 0.42) break;
      if (cumLen[i] >= nextDot) {
        const r = radAt(pts[i].t);
        if (r >= 2.8) layer.set(pts[i].x, pts[i].y, C_CRIMSON);
        nextDot += 8.5;
      }
    }
  }

  // 4) Arc-length-spaced olive-green suction cups (even spacing on BOTH short & 480px lunges!).
  if (showSuckers) {
    let nextSucker = Math.max(6, suckerSpacing);
    for (let i = 1; i < n - 1; i++) {
      if (cumLen[i] < nextSucker) continue;
      if (cumLen[i] > totalLen - 6) break;
      nextSucker += suckerSpacing;
      const r = radAt(pts[i].t);
      const sr = r * 0.4;
      if (sr < 1.35) continue;
      const nx = normals[i][0];
      const ny = normals[i][1];
      const sx = pts[i].x + nx * r * 0.72 * underSide;
      const sy = pts[i].y + ny * r * 0.72 * underSide;
      layer.disc(sx, sy, sr + 0.55, C_INK);
      layer.disc(sx, sy, sr * 0.72, C_OLIVE_LIT);
      if (sr >= 1.85) layer.set(sx + nx * 0.3 * underSide, sy + ny * 0.3 * underSide, C_INK);
    }
  }

  if (!targetLayer) mainBuf.stampLayer(layer.data);
}

/**
 * Render an attack tentacle into a tightly-fitted DYNAMIC pixel buffer so even a 480px grab
 * or full-screen devour reel is 100% unclipped, crisp, continuous, and bead-free!
 */
function renderDynamicAttackArm(rect, pts, opts = {}) {
  const pad = Math.ceil((opts.r0 ?? 6) + 5);
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const p of pts) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }
  const ix0 = Math.floor(minX) - pad;
  const iy0 = Math.floor(minY) - pad;
  const w = Math.max(8, Math.ceil(maxX) + pad - ix0 + 1);
  const h = Math.max(8, Math.ceil(maxY) + pad - iy0 + 1);
  const buf = createPixelBuffer(w, h, -ix0, -iy0);
  buf.originX = -ix0;
  buf.originY = -iy0;
  const layer = createPixelBuffer(w, h, -ix0, -iy0);
  paintFlameArm(buf, pts, { ...opts, targetLayer: layer });
  buf.stampLayer(layer.data);
  buf.flush(rect, PALETTE);
}

/**
 * Capture coils & snapping jaws over the player during devour.
 */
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
      rect(left + 2, cy + 1, 2, 2, OLIVE);
      rect(left + w - 5, cy + 1, 2, 2, OLIVE);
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
 * Paint the canonical 9-tentacle fiery coral-orange Kraken silhouette into a pixel buffer.
 * Shared by drawKrakenBoss and drawKrakenDeath so the death sequence matches the live boss exactly.
 */
function paintKrakenSprite(buf, {
  hx = 0,
  hy = -28,
  t = 0,
  pulse = 0,
  dragX = 0,
  dragY = 0,
  enraged = false,
  ampScale = 1,
  speedScale = 1,
  droop = 0, // 0 = alive posture, 1 = limp drooping tentacles
  curl = 0,  // 0 = normal spread, 1 = recoiling inward toward head center
  eyeState = 'normal', // 'normal' | 'enraged' | 'flare' | 'dim' | 'shut'
  headCracks = 0, // 0..1 glowing fissure intensity across the mantle
  headPal = null, // optional custom palette for body/dimming
  headShift = null, // optional [dx, dy] offset for mantle only
  tentacleScatter = 0, // 0..1 outward drift & separation for shattering limbs
  tentacleSkip = null, // optional predicate (index) => bool to drop fading limbs
} = {}) {
  const spd = 2.0 * speedScale;
  const amp = 4.6 * ampScale;
  const cx = hx + 4;
  const cy = hy - 14;
  const morphPt = (x, y, weight, idx) => {
    let mx = x;
    let my = y;
    if (curl > 0) {
      const yMul = idx <= 1 ? 0.3 : 0.52;
      mx += (cx - mx) * curl * 0.44 * weight;
      my += (cy - my) * curl * yMul * weight;
    }
    if (droop > 0) {
      my += droop * (16 + (idx % 3) * 6) * weight;
      mx += (mx < hx ? 1 : -1) * droop * 10 * weight;
    }
    if (tentacleScatter > 0) {
      const ang = Math.atan2(y - cy, x - cx);
      mx += Math.cos(ang) * tentacleScatter * (9 + (idx % 3) * 5);
      my += Math.sin(ang) * tentacleScatter * (6 + (idx % 4) * 3) + tentacleScatter * 8;
    }
    return [mx, my];
  };
  const armPts = (p0, p1, p2, p3, phase, sMul, aMul, idx) => sampleFluidArm(
    morphPt(p0[0], p0[1], 0.15, idx),
    morphPt(p1[0], p1[1], 0.48, idx),
    morphPt(p2[0], p2[1], 0.78, idx),
    morphPt(p3[0], p3[1], 1.0, idx),
    { time: t, phase, speed: spd * sMul, amp: amp * aMul, dragX, dragY, enraged },
  );

  // 1) REAR FLAME-TIPPED TENTACLES (0..3)
  const backArms = [
    [[hx - 14, hy - 10], [hx - 28, hy - 22], [hx - 16, hy - 44], [hx - 24, hy - 54], 0.2, 1.05, 0.82, { r0: 4.8, r1: 1.1, underSide: -1, showSuckers: false, back: true }],
    [[hx + 22, hy - 4], [hx + 46, hy - 14], [hx + 36, hy - 38], [hx + 52, hy - 52], 1.5, 1.0, 0.91, { r0: 5.2, r1: 1.1, underSide: 1, showSuckers: false, back: true }],
    [[hx - 14, hy - 2], [hx - 40, hy - 14], [hx - 54, hy - 36], [hx - 40, hy - 42], 2.8, 1.1, 0.95, { r0: 5.0, r1: 1.1, underSide: 1, suckerSpacing: 7, back: true }],
    [[hx + 18, hy + 2], [hx + 46, hy + 4], [hx + 66, hy - 12], [hx + 76, hy - 26], 3.6, 0.95, 0.91, { r0: 5.8, r1: 1.1, underSide: 1, suckerSpacing: 7, back: true }],
  ];
  for (let i = 0; i < backArms.length; i++) {
    if (tentacleSkip?.(i)) continue;
    const [p0, p1, p2, p3, phase, sMul, aMul, opts] = backArms[i];
    paintFlameArm(buf, armPts(p0, p1, p2, p3, phase, sMul, aMul, i), opts);
  }

  // 2) BULBOUS SWEPT-BACK CORAL-ORANGE MANTLE + SCOWLING FACE
  const mdx = headShift ? headShift[0] : 0;
  const mdy = headShift ? headShift[1] : 0;
  const mhx = hx + mdx;
  const mhy = hy + mdy;
  const head = createPixelBuffer(buf.w, buf.h, buf.originX ?? BUF_OX, buf.originY ?? BUF_OY);
  head.blotch(mhx + 22, mhy - 18, 17 + pulse * 0.6, 15 + pulse * 0.4, -0.58, C_DEEP);
  head.blotch(mhx + 18, mhy - 22, 18 + pulse * 0.6, 16 + pulse * 0.4, -0.62, C_CRIMSON);
  head.blotch(mhx + 12, mhy - 26, 20 + pulse * 0.7, 17 + pulse * 0.5, -0.65, C_CORAL);
  head.blotch(mhx + 1, mhy - 10, 15, 11, -0.25, C_CORAL);
  head.blotch(mhx + 12, mhy - 8, 14, 10, 0.25, C_CORAL);
  head.blotch(mhx - 4, mhy - 14, 9, 8, -0.35, C_CORAL);
  head.blotch(mhx + 11, mhy - 31, 14 + pulse * 0.4, 11 + pulse * 0.3, -0.68, C_ORANGE_LIT);
  head.blotch(mhx + 6, mhy - 24, 11, 8, -0.62, C_ORANGE_LIT);
  head.line(mhx + 6, mhy - 38, mhx - 4, mhy - 18, C_CRIMSON);
  head.line(mhx + 7, mhy - 37, mhx - 3, mhy - 17, C_INK);
  head.line(mhx + 18, mhy - 38, mhx + 24, mhy - 36, C_SPEC);
  head.set(mhx + 26, mhy - 34, C_SPEC);

  const dots = [
    [22, -32, 1.4], [26, -28, 1.8], [28, -22, 1.6], [24, -18, 2.0],
    [19, -20, 1.4], [22, -26, 1.2], [30, -26, 1.3], [16, -24, 1.1],
    [26, -14, 1.5], [18, -14, 1.2], [29, -18, 1.3], [14, -18, 1.0],
    [21, -12, 1.3], [15, -28, 1.1], [24, -36, 1.1],
  ];
  for (const [dx, dy, dr] of dots) head.disc(mhx + dx, mhy + dy, dr, C_CRIMSON);
  head.disc(mhx + 30, mhy - 20, 1.5, C_DEEP);
  head.disc(mhx + 28, mhy - 12, 1.7, C_DEEP);
  head.disc(mhx + 24, mhy - 9, 1.3, C_INK);
  head.blotch(mhx + 6, mhy + 4, 8, 6, 0.2, C_DEEP);
  head.blotch(mhx + 5, mhy + 6, 5, 4, 0.1, C_INK);

  // Glowing rupture fissures cracking across the mantle during death agony.
  if (headCracks > 0) {
    const cMain = headCracks > 0.68 ? C_EYE_INNER : C_EYE_OUTER;
    const cEdge = C_RAGE_RED;
    const len = 0.45 + headCracks * 0.55;
    const cracks = [
      [mhx + 8, mhy - 18, mhx + 18, mhy - 30],
      [mhx + 18, mhy - 30, mhx + 27, mhy - 34],
      [mhx + 8, mhy - 18, mhx - 2, mhy - 28],
      [mhx + 14, mhy - 20, mhx + 26, mhy - 17],
      [mhx + 4, mhy - 12, mhx + 16, mhy - 6],
    ];
    for (let i = 0; i < cracks.length; i++) {
      const [x0, y0, x1, y1] = cracks[i];
      const ex = x0 + (x1 - x0) * len;
      const ey = y0 + (y1 - y0) * len;
      head.line(x0, y0 + 1, ex, ey + 1, cEdge);
      head.line(x0, y0, ex, ey, i % 2 === 0 ? cMain : C_EYE_OUTER);
    }
    if (headCracks > 0.62) {
      head.disc(mhx + 12, mhy - 20, 1.4 + headCracks * 1.4, cEdge);
      head.set(mhx + 12, mhy - 20, C_EYE_INNER);
    }
  }
  buf.stampLayer(head.data);

  // Fierce scowling brow & slanted glowing eyes.
  const exL = Math.round(mhx - 6);
  const eyL = Math.round(mhy - 11);
  const exR = Math.round(mhx + 6);
  const eyR = Math.round(mhy - 10);
  buf.line(exL - 4, eyL - 3, exL + 3, eyL, C_INK);
  buf.line(exL - 3, eyL - 4, exL + 3, eyL - 1, C_ORANGE_LIT);
  buf.line(exR + 4, eyR - 3, exR - 3, eyR, C_INK);
  buf.line(exR + 3, eyR - 4, exR - 3, eyR - 1, C_ORANGE_LIT);
  if (eyeState === 'shut') {
    buf.line(exL - 3, eyL + 1, exL + 3, eyL + 2, C_INK);
    buf.line(exR + 3, eyR + 1, exR - 3, eyR + 2, C_INK);
  } else if (eyeState === 'dim') {
    buf.blotch(exL, eyL, 3.6, 1.3, 0.38, C_INK);
    buf.blotch(exL, eyL + 0.1, 2.2, 0.7, 0.38, C_OLIVE);
    buf.blotch(exR, eyR, 4.0, 1.4, -0.32, C_INK);
    buf.blotch(exR, eyR + 0.1, 2.6, 0.8, -0.32, C_OLIVE);
  } else {
    const isFlare = eyeState === 'flare';
    const eyeC = eyeState === 'enraged' || isFlare ? C_EYE_INNER : C_EYE_OUTER;
    const eyeGlow = isFlare ? C_EYE_INNER : eyeC;
    buf.blotch(exL, eyL, isFlare ? 4.4 : 3.8, isFlare ? 2.2 : 1.6, 0.38, isFlare ? C_RAGE_RED : C_INK);
    buf.blotch(exL, eyL + 0.1, isFlare ? 3.2 : 2.7, isFlare ? 1.4 : 1.0, 0.38, eyeGlow);
    buf.set(exL + 1, eyL, C_EYE_INNER);
    buf.blotch(exR, eyR, isFlare ? 4.9 : 4.4, isFlare ? 2.4 : 1.8, -0.32, isFlare ? C_RAGE_RED : C_INK);
    buf.blotch(exR, eyR + 0.1, isFlare ? 3.6 : 3.2, isFlare ? 1.6 : 1.15, -0.32, eyeGlow);
    buf.set(exR - 1, eyR, C_EYE_INNER);
  }

  // 3) FIVE BOLD FOREGROUND SWEEPING TENTACLES (4..8)
  const frontArms = [
    [[hx + 16, hy - 2], [hx + 40, hy + 18], [hx + 58, hy + 24], [hx + 76, hy + 10], 0.9, 1.0, 0.98, { r0: 6.6, r1: 1.1, underSide: 1, suckerSpacing: 7 }],
    [[hx + 10, hy + 4], [hx + 34, hy + 26], [hx + 50, hy + 28], [hx + 58, hy + 8], 2.2, 1.1, 1.0, { r0: 7.0, r1: 1.1, underSide: 1, suckerSpacing: 7 }],
    [[hx - 1, hy + 4], [hx - 8, hy + 26], [hx + 14, hy + 38], [hx + 34, hy + 18], 3.1, 1.05, 1.04, { r0: 7.6, r1: 1.1, underSide: 1, suckerSpacing: 7 }],
    [[hx - 6, hy + 2], [hx - 24, hy + 28], [hx - 54, hy + 36], [hx - 68, hy + 6], 4.0, 1.15, 1.09, { r0: 8.0, r1: 1.1, underSide: 1, suckerSpacing: 7 }],
    [[hx - 12, hy - 2], [hx - 36, hy + 10], [hx - 66, hy + 4], [hx - 74, hy - 22], 5.1, 1.12, 1.04, { r0: 6.4, r1: 1.1, underSide: -1, suckerSpacing: 7 }],
  ];
  for (let i = 0; i < frontArms.length; i++) {
    const idx = i + 4;
    if (tentacleSkip?.(idx)) continue;
    const [p0, p1, p2, p3, phase, sMul, aMul, opts] = frontArms[i];
    paintFlameArm(buf, armPts(p0, p1, p2, p3, phase, sMul, aMul, idx), opts);
  }
  return headPal;
}

const DEATH_PALETTE_DIM = [
  null,
  '#0a202c', // 1: deeper ink
  '#112e3d', // 2: deep teal crevice
  '#8c2336', // 3: darkened crimson
  '#a63434', // 4: dimmed coral shadow
  '#c74b36', // 5: fading coral-orange
  '#d86d42', // 6: fading warm highlight
  '#ffd09a', // 7: warm specular sheen
  '#4c5721', // 8: muted olive dark
  '#6a7830', // 9: muted olive
  '#8c9c46', // 10: muted olive sucker
  '#7bc23d', // 11: dimming acid-lime
  '#e6ffad', // 12: inner glow
  '#d92a44', // 13: dying red flare
  '#64a2b2', // 14: foam mid
  '#cfe5ea', // 15: foam bright
];

const DEATH_PALETTE_ABYSS = [
  null,
  '#071620', // 1: near-black abyssal ink
  '#0c212e', // 2: dark abyss shadow
  '#521b2c', // 3: bruised plum-crimson
  '#5d2432', // 4: dark drowned coral
  '#6f2c36', // 5: fading drowned body
  '#853a3c', // 6: muted ember top
  '#a35a54', // 7: dull sheen
  '#2c361a', // 8: dark kelp olive
  '#3e4b22', // 9: faded olive
  '#53632e', // 10: faded sucker
  '#528f2e', // 11: fading lime
  '#b8e68a', // 12: faint lime core
  '#9e1e36', // 13: deep ember
  '#3c6f7c', // 14: dark foam
  '#7baab5', // 15: dim foam
];

/**
 * On-model pixel-art Kraken death sequence synced to KRAKEN_DEATH_DURATION (1.9s)
 * and the camera shake / deathImploded beat at progress = 0.42:
 *   - Act 1 (0 → 0.42): Real 9-tentacle Kraken shudders, tentacles thrash & curl inward,
 *     acid-lime & crimson fissures crack across its swept-back mantle, eyes flare then pinch shut,
 *     and pixel embers spiral into its core.
 *   - Act 2 (0.42 → 1.0): Core ruptures into a bright starburst + expanding acid-lime/coral shockwave
 *     rings, billowing abyssal ink clouds rise, and the darkened Kraken silhouette goes limp,
 *     sinks, fractures, and scatters pixel coral/olive/lime chunks as bubbles stream upward.
 */
export function drawKrakenDeath(ctx, rect, polygon, mob, time, deathDuration) {
  const progress = clamp(1 - mob.deathTime / deathDuration, 0, 1);
  const coreXWorld = 4 * PX;
  const coreYWorld = (-28 - 14) * PX;
  const buf = createPixelBuffer(BUF_W, BUF_H, BUF_OX, BUF_OY);
  buf.originX = BUF_OX;
  buf.originY = BUF_OY;

  if (progress < 0.42) {
    const collapse = progress / 0.42;
    const ease = collapse * collapse;
    const shakeArt = 0.8 + collapse * 3.1;
    const jx = Math.round(Math.sin(time * 68) * shakeArt);
    const jy = Math.round(Math.cos(time * 57) * (shakeArt * 0.72));
    const hy = -28 + ease * 4.5 + jy;
    const hx = jx;
    const eyeState = collapse > 0.86
      ? 'shut'
      : Math.sin(time * (26 + collapse * 40)) > 0.12
        ? 'flare'
        : 'enraged';

    paintKrakenSprite(buf, {
      hx,
      hy,
      t: time,
      pulse: Math.sin(time * 42) * (1.2 + collapse * 2.1),
      enraged: true,
      ampScale: 1.35 + collapse * 0.65,
      speedScale: 2.0 + collapse * 1.6,
      curl: ease * 0.72,
      eyeState,
      headCracks: Math.min(1, collapse * 1.25),
    });
    buf.flush(rect, collapse > 0.62 ? DEATH_PALETTE_DIM : PALETTE);

    // Acid-lime, crimson & coral pixel sparks drawn inward toward the cracking mantle core.
    const cx = (hx + 12) * PX;
    const cy = (hy - 20) * PX;
    for (let s = 0; s < 18; s++) {
      const a = (s / 18) * Math.PI * 2 + collapse * 3.8 + time * 1.4;
      const dist = (1 - ease) * (175 + (s % 4) * 38) + 28;
      const px = Math.round((cx + Math.cos(a) * dist) / PX) * PX;
      const py = Math.round((cy + Math.sin(a) * dist) / PX) * PX;
      const col = s % 3 === 0 ? EYE_OUTER : s % 3 === 1 ? RAGE_RED : s % 4 === 2 ? OLIVE : BODY_LIT;
      rect(px - PX, py - PX, PX * 3, PX * 3, INK);
      rect(px, py, PX * 2, PX * 2, col);
    }

    // Subtle rising fracture flashes across the mantle right before rupture.
    if (collapse > 0.45) {
      const fl = (collapse - 0.45) / 0.55;
      ctx.save();
      setAlpha(ctx, 0.35 + fl * 0.5);
      const sz = PX * Math.max(2, Math.round(fl * 4));
      rect(cx - sz * 2, cy - PX / 2, sz * 4, PX, EYE_INNER);
      rect(cx - PX / 2, cy - sz * 2, PX, sz * 4, EYE_INNER);
      ctx.restore();
    }
    return;
  }

  // ── Act 2 (0.42 → 1.0): Ink plume, limp sinking Kraken & weighted pixel debris ──
  const burst = (progress - 0.42) / 0.58;
  const sinkEase = burst * burst;
  const cx = coreXWorld + 40;
  const cy = coreYWorld + Math.round(sinkEase * 56);

  // 1) Billowing chunky pixel abyssal ink plumes expanding behind & around the sinking boss.
  ctx.save();
  for (let p = 0; p < 16; p++) {
    const a = (p / 16) * Math.PI * 2 + 0.22;
    const spread = 32 + Math.pow(burst, 0.65) * (165 + (p % 3) * 52);
    const ix = Math.round((cx + Math.cos(a) * spread) / PX) * PX;
    const iy = Math.round((cy + Math.sin(a) * spread * 0.68 - burst * 34) / PX) * PX;
    const sz = Math.round((1 - burst * 0.48) * (62 + (p % 3) * 24) / (PX * 2)) * (PX * 2);
    if (sz < PX * 4) continue;
    setAlpha(ctx, Math.max(0, (1 - burst * 0.92) * (p % 2 === 0 ? 0.55 : 0.38)));
    const col = p % 3 === 0 ? INK : '#194559';
    rect(ix - sz / 2, iy - sz / 2 + PX * 2, sz, sz - PX * 4, col);
    rect(ix - sz / 2 + PX * 2, iy - sz / 2, sz - PX * 4, sz, col);
  }
  ctx.restore();

  // 2) Sinking, darkening, limp remnant of the real 9-tentacle Kraken (mantle stays attached!).
  if (burst < 0.84) {
    const remFade = 1 - burst / 0.84;
    const pal = burst < 0.28 ? DEATH_PALETTE_DIM : DEATH_PALETTE_ABYSS;
    const dropArt = Math.round(sinkEase * 24);
    ctx.save();
    setAlpha(ctx, Math.max(0, Math.min(1, remFade * 1.18)));
    paintKrakenSprite(buf, {
      hx: Math.round(Math.sin(burst * 8) * 1.5),
      hy: -24 + dropArt,
      t: time * 0.3,
      pulse: -burst * 1.2,
      enraged: false,
      ampScale: Math.max(0.2, 0.8 - burst * 0.65),
      speedScale: 0.4,
      droop: Math.min(0.95, burst * 1.25),
      tentacleScatter: Math.min(0.45, burst * 0.5),
      tentacleSkip: (idx) => (idx === 0 || idx === 1) && burst > 0.55,
      eyeState: burst < 0.18 ? 'dim' : 'shut',
      headCracks: burst < 0.32 ? 1 - burst * 2.4 : 0,
      headShift: [0, Math.round(burst * 7)],
    });
    buf.flush(rect, pal);
    ctx.restore();
  }

  // 4) Sleek fading shockwave rings + heavy pixel coral/olive/lime shards + bubbles.
  ctx.save();
  const ringAlpha = Math.max(0, (1 - burst) * 0.58);
  setAlpha(ctx, ringAlpha);
  const ringR = Math.round(48 + burst * 300);
  ctx.strokeStyle = EYE_OUTER;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, ringR, 0, Math.PI * 2);
  ctx.stroke();

  setAlpha(ctx, ringAlpha * 0.72);
  ctx.strokeStyle = BODY_MID;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, Math.max(16, Math.round(ringR * 0.72)), 0, Math.PI * 2);
  ctx.stroke();

  // Heavy pixel debris chunks tumbling outward with gravity.
  for (let d = 0; d < 28; d++) {
    const a = (d / 28) * Math.PI * 2 + 0.14;
    const speed = 135 + (d % 5) * 56;
    const gravity = burst * burst * (96 + (d % 3) * 32);
    const px = Math.round((cx + Math.cos(a) * burst * speed) / PX) * PX;
    const py = Math.round((cy + Math.sin(a) * burst * speed * 0.76 + gravity) / PX) * PX;
    const sz = Math.max(PX * 2, Math.round((1 - burst * 0.62) * (d % 4 === 0 ? 28 : 18) / PX) * PX);
    const col = d % 4 === 0 ? BODY_MID : d % 4 === 1 ? OLIVE : d % 4 === 2 ? EYE_OUTER : RAGE_RED;
    setAlpha(ctx, Math.max(0, (1 - burst * 0.92) * 0.95));
    rect(px - sz / 2 - PX, py - sz / 2 - PX, sz + PX * 2, sz + PX * 2, INK);
    rect(px - sz / 2, py - sz / 2, sz, sz, col);
    if (d % 4 === 1 && sz >= PX * 3) {
      rect(px - PX, py - PX, PX * 2, PX * 2, PALETTE[C_OLIVE_LIT]);
    }
  }

  // Rising abyssal sea bubbles escaping the defeated boss.
  for (let b = 0; b < 12; b++) {
    const bx = Math.round((cx + Math.sin(b * 2.1 + burst * 5) * (54 + (b % 4) * 44)) / PX) * PX;
    const by = Math.round((cy + 48 - burst * (135 + (b % 5) * 34)) / PX) * PX;
    const bsz = PX * (2 + (b % 2));
    setAlpha(ctx, Math.max(0, (1 - burst) * 0.65));
    rect(bx, by, bsz, bsz, PALETTE[C_FOAM_BRIGHT]);
  }
  ctx.restore();

  // 3) Crisp pixel-art starburst rupture flash (drawn cleanly on top of the mantle core!).
  if (burst < 0.24) {
    const flash = 1 - burst / 0.24;
    const fx = cx;
    const fy = cy;
    const core = Math.max(PX * 4, Math.round((flash * 60) / PX) * PX);
    const arm = Math.max(PX * 6, Math.round((flash * 140) / PX) * PX);
    const diag = Math.round(arm * 0.56 / PX) * PX;
    ctx.save();
    setAlpha(ctx, Math.min(1, flash * 0.65));
    rect(fx - core * 0.9, fy - core * 0.55, core * 1.8, core * 1.1, RAGE_RED);
    rect(fx - core * 0.55, fy - core * 0.9, core * 1.1, core * 1.8, RAGE_RED);
    setAlpha(ctx, Math.min(1, flash * 1.1));
    rect(fx - arm, fy - PX, arm * 2, PX * 2, EYE_OUTER);
    rect(fx - PX, fy - arm, PX * 2, arm * 2, EYE_OUTER);
    for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      for (let step = 2; step <= 4; step++) {
        const d = Math.round((diag * step) / 4 / PX) * PX;
        rect(fx + sx * d - PX, fy + sy * d - PX, PX * 2, PX * 2, step < 4 ? EYE_INNER : EYE_OUTER);
      }
    }
    setAlpha(ctx, Math.min(1, flash * 1.25));
    rect(fx - core * 0.5, fy - core * 0.5, core, core, EYE_OUTER);
    rect(fx - core * 0.3, fy - core * 0.3, core * 0.6, core * 0.6, EYE_INNER);
    ctx.restore();
  }
}
/**
 * Dynamic, fluid, fiery pixel-art Kraken boss with:
 * - Zero dark rectangular haze border box!
 * - Dynamic unclipped arc-length-sampled pixel attack arms (zero broken beads or edge clips!).
 * - Revised attack animations for tackle (dual coil + dual whiplash), grab (rearing arm +
 *   unclipped lunge + break-free ring), devour (jaw lash/reel), and summon/ink-burst sonar!
 */
export function drawKrakenBoss(ctx, rect, polygon, mob, player, time, reducedMotion, options = {}) {
  const waterY = options.waterY ?? WATER;
  const mouth = options.KRAKEN_MOUTH ?? KRAKEN_MOUTH;
  const tentacleRoot = options.KRAKEN_TENTACLE_ROOT ?? KRAKEN_TENTACLE_ROOT;
  const grabWindup = options.KRAKEN_GRAB_WINDUP ?? KRAKEN_GRAB_WINDUP;
  const clampFn = options.clamp ?? clamp;

  const t = reducedMotion ? 0 : time;
  const enraged = Boolean(mob.enraged);
  const relWaterY = waterY - mob.y;
  const submerge = clampFn(
    mob.submergeProgress ?? (relWaterY <= -160 ? 1 : relWaterY >= 20 ? 0 : (20 - relWaterY) / 180),
    0,
    1,
  );
  const surfaced = relWaterY > -200 && relWaterY < 90;
  const splashTimer = mob.splashTimer ?? 0;

  const bob = reducedMotion ? 0 : Math.sin(t * (enraged ? 3.1 : 1.9)) * 2.8;
  const sway = reducedMotion ? 0 : Math.sin(t * (enraged ? 2.4 : 1.4)) * 3.4;
  const pulse = reducedMotion ? 0 : Math.sin(t * (enraged ? 3.4 : 2.1) + 0.6) * 1.4;
  const dragX = -clampFn(mob.roamVx ?? 0, -80, 80) * (0.14 + submerge * 0.24);
  const dragY = -clampFn(mob.roamVy ?? 0, -80, 80) * (0.1 + submerge * 0.18);

  const hy = -28 + bob;
  const hx = sway;
  // Live art-space origin directly beneath the scowling eyes where attack arms erupt naturally.
  const atkOxArt = hx;
  const atkOyArt = hy + 3;
  const atkOxWorld = atkOxArt * PX;
  const atkOyWorld = atkOyArt * PX;

  // Note: No dark rectangular haze box! Only a subtle, fully unclipped radial glow when enraged
  // deep underwater (rect strictly encloses diameter + margin so edges always hit alpha = 0).
  if (enraged && submerge > 0.5) {
    const rad = 320;
    const cyGlow = (hy - 12) * PX;
    const glow = ctx.createRadialGradient(0, cyGlow, 32, 0, cyGlow, rad);
    glow.addColorStop(0, 'rgba(140, 24, 42, 0.22)');
    glow.addColorStop(1, 'rgba(140, 24, 42, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(-rad - 4, cyGlow - rad - 4, (rad + 4) * 2, (rad + 4) * 2);
  }

  // ── CORE PIXEL-ART FIERY KRAKEN BUFFER (PX = 4, sweeping radially from the fierce face!) ──
  const buf = createPixelBuffer(BUF_W, BUF_H, BUF_OX, BUF_OY);
  buf.originX = BUF_OX;
  buf.originY = BUF_OY;
  paintKrakenSprite(buf, {
    hx,
    hy,
    t,
    pulse,
    dragX,
    dragY,
    enraged,
    eyeState: enraged ? 'enraged' : 'normal',
  });

  // Flush the body pixel buffer to canvas.
  buf.flush(rect, PALETTE);

  // ── DYNAMIC UNCLIPPED ATTACK ANIMATIONS (rendered ON TOP cleanly from the face hollow!) ──
  const winding = (mob.windup ?? 0) > 0 && (mob.attackMode === 'tackle' || mob.attackMode === 'grab');
  if (winding && mob.aim) {
    const charge = clampFn(1 - mob.windup / (mob.windupTotal || 0.52), 0, 1);
    const ax = Math.round(mob.aim.x - mob.x);
    const ay = Math.round(mob.aim.y - mob.y);
    const hot = mob.attackMode === 'grab' ? RAGE_RED : '#ffb36b';
    // Telegraph dashed aim line + closing reticle ring.
    ctx.save();
    setAlpha(ctx, 0.35 + charge * 0.55);
    ctx.strokeStyle = hot;
    ctx.lineWidth = 2;
    ctx.setLineDash?.([6, 5]);
    ctx.beginPath();
    ctx.moveTo(atkOxWorld, atkOyWorld);
    ctx.lineTo(ax, ay);
    ctx.stroke();
    ctx.setLineDash?.([]);
    const ring = 26 - charge * 13;
    ctx.beginPath();
    ctx.arc(ax, ay, ring, 0, Math.PI * 2);
    ctx.stroke();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      rect(Math.round(ax + dx * (ring + 2) - 1), Math.round(ay + dy * (ring + 2) - 1), 3, 3, hot);
    }
    ctx.restore();

    // Coiling windup arms directly anchored at the fiery face!
    const aimDir = ax >= atkOxWorld ? 1 : -1;
    if (mob.attackMode === 'tackle') {
      for (const dir of [-1, 1]) {
        const pts = sampleFluidArm(
          [atkOxArt, atkOyArt + dir * 2],
          [atkOxArt - 14 * aimDir, atkOyArt + dir * (16 + charge * 8)],
          [atkOxArt - 28 * aimDir, atkOyArt + dir * (8 + charge * 6)],
          [atkOxArt - 20 * aimDir, atkOyArt + dir * (2 + charge * 4)],
          { time: t, phase: dir, amp: 1.2, enraged },
        );
        renderDynamicAttackArm(rect, pts, { r0: 5.5, r1: 1.6, underSide: dir, suckerSpacing: 6 });
      }
    } else if (mob.attackMode === 'grab') {
      const coilPts = sampleFluidArm(
        [atkOxArt, atkOyArt],
        [atkOxArt - 16 * aimDir, atkOyArt - 18 - charge * 10],
        [atkOxArt - 22 * aimDir, atkOyArt - 34 - charge * 8],
        [atkOxArt - 6 * aimDir, atkOyArt - 38 - charge * 6],
        { time: t, amp: 1.4, enraged },
      );
      renderDynamicAttackArm(rect, coilPts, { r0: 6.0, r1: 1.8, underSide: -aimDir, suckerSpacing: 6 });
    }
    // Glowing charge pulse at the face origin.
    ctx.save();
    setAlpha(ctx, 0.35 + charge * 0.55);
    ctx.strokeStyle = hot;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(atkOxWorld, atkOyWorld, 8 + (1 - charge) * 22, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Active tackle / grab strike tentacles (unclipped dynamic pixel buffer, arc-length sampled!).
  const reach = mob.tentacleReach ?? 0;
  if (reach > 0 && mob.tentacleTarget && (mob.attackMode === 'tackle' || mob.attackMode === 'grab')) {
    const ox = tentacleRoot.x;
    const oy = tentacleRoot.y;
    const txWorld = ox + (mob.tentacleTarget.x - mob.x - ox) * reach;
    const tyWorld = oy + (mob.tentacleTarget.y - mob.y - oy) * reach;
    const tx = txWorld / PX;
    const ty = tyWorld / PX;

    const dx = tx - atkOxArt;
    const dy = ty - atkOyArt;
    const dist = Math.hypot(dx, dy) || 1;
    const nx = -dy / dist;
    const ny = dx / dist;

    if (mob.attackMode === 'tackle') {
      const whipPhase = mob.tacklePhase ?? (1 - (mob.actionTime ?? 0) / 0.6);
      for (const dir of [-1, 1]) {
        const wave1 = Math.sin(whipPhase * Math.PI * 1.4) * Math.min(22, dist * 0.25) * dir;
        const wave2 = -Math.sin(whipPhase * Math.PI * 1.4) * Math.min(16, dist * 0.18) * dir;
        const pts = sampleFluidArm(
          [atkOxArt, atkOyArt + dir * 3],
          [atkOxArt + dx * 0.34 + nx * wave1, atkOyArt + dy * 0.34 + ny * wave1],
          [atkOxArt + dx * 0.68 + nx * wave2, atkOyArt + dy * 0.68 + ny * wave2],
          [tx, ty + dir * 2],
          { time: t, phase: dir, amp: 1.0, enraged },
        );
        renderDynamicAttackArm(rect, pts, { r0: 5.2, r1: 1.6, underSide: dir, suckerSpacing: 6.5 });
      }
      // Crisp hot impact flash spark at the whip tips.
      rect(Math.round(txWorld) - 3, Math.round(tyWorld) - 3, 6, 6, WET_SPEC);
      rect(Math.round(txWorld) - 2, Math.round(tyWorld) - 2, 4, 4, EYE_OUTER);
    } else if (mob.attackMode === 'grab') {
      const sag = Math.min(18, dist * 0.16);
      const pts = sampleFluidArm(
        [atkOxArt, atkOyArt],
        [atkOxArt + dx * 0.36 + nx * sag * 0.4, atkOyArt + dy * 0.36 + ny * sag * 0.4 - 6],
        [atkOxArt + dx * 0.72 - nx * sag * 0.3, atkOyArt + dy * 0.72 - ny * sag * 0.3 - 4],
        [tx, ty],
        { time: t, amp: 1.1, enraged },
      );
      renderDynamicAttackArm(rect, pts, { r0: 6.0, r1: 2.2, underSide: 1, suckerSpacing: 6.5 });
    // Gripping crimson-orange claw coil + pulsing break-free reticle.
      if (mob.grabbing) {
        ctx.save();
        ctx.lineCap = 'round';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.arc(txWorld, tyWorld, 13, -2.5, 2.3);
        ctx.stroke();
        ctx.strokeStyle = BODY_MID;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(txWorld, tyWorld, 13, -2.5, 2.3);
        ctx.stroke();
        const ringPulse = 0.5 + 0.5 * Math.sin(t * 9);
        setAlpha(ctx, 0.5 + ringPulse * 0.45);
        ctx.strokeStyle = '#f8dca5';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(txWorld, tyWorld, 20 + ringPulse * 5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      } else {
        rect(Math.round(txWorld) - 6, Math.round(tyWorld) - 6, 12, 12, INK);
        rect(Math.round(txWorld) - 3, Math.round(tyWorld) - 3, 6, 6, RAGE_RED);
      }
    }
  }

  // Devour capture tentacle (unclipped dynamic pixel buffer from jaw hollow directly to player!).
  if (mob.devour) {
    const grab = mob.devour;
    const txWorld = Math.round(player.x - mob.x);
    const tyWorld = Math.round(player.y + player.height / 2 - mob.y);
    const reachD = grab.phase === 'lash' ? 1 - Math.pow(1 - (grab.progress ?? 0), 3) : 1;
    const tipX = (atkOxWorld + (txWorld - atkOxWorld) * reachD) / PX;
    const tipY = (atkOyWorld + (tyWorld - atkOyWorld) * reachD) / PX;
    const sag = Math.min(28, Math.hypot(tipX - atkOxArt, tipY - atkOyArt) * 0.25);
    const pts = sampleFluidArm(
      [atkOxArt, atkOyArt],
      [atkOxArt + (tipX - atkOxArt) * 0.35, Math.max(atkOyArt, tipY) + sag],
      [atkOxArt + (tipX - atkOxArt) * 0.72, Math.max(atkOyArt, tipY) + sag * 0.5],
      [tipX, tipY],
      { time: t, amp: 1.3, enraged },
    );
    renderDynamicAttackArm(rect, pts, { r0: 6.4, r1: 2.6, underSide: 1, suckerSpacing: 6.5 });
    if (grab.phase === 'lash') {
      rect(Math.round(tipX * PX) - 5, Math.round(tipY * PX) - 5, 10, 10, INK);
      rect(Math.round(tipX * PX) - 3, Math.round(tipY * PX) - 3, 6, 6, RAGE_RED);
    }
  }
  void grabWindup;

  // Poison head tint overlay (strictly < 40 filtered ops on head/mantle ONLY to satisfy tests/world.test.js:4239).
  if ((mob.poison ?? 0) > 0 && 'filter' in ctx) {
    ctx.save();
    try {
      ctx.filter = 'sepia(1) hue-rotate(68deg) saturate(2.6) brightness(0.95)';
      polygon([
        [(hx - 12) * PX, (hy - 18) * PX],
        [(hx + 8) * PX, (hy - 44) * PX],
        [(hx + 30) * PX, (hy - 36) * PX],
        [(hx + 34) * PX, (hy - 12) * PX],
        [(hx + 16) * PX, (hy + 2) * PX],
        [(hx - 10) * PX, (hy - 2) * PX],
      ], BODY_MID);
    } finally {
      ctx.filter = 'none';
      ctx.restore();
    }
  }

  // Hurt bright flash over mantle.
  if ((mob.hurt ?? 0) > 0) {
    ctx.save();
    setAlpha(ctx, Math.min(0.4, mob.hurt * 1.4));
    polygon([
      [(hx - 12) * PX, (hy - 18) * PX],
      [(hx + 8) * PX, (hy - 44) * PX],
      [(hx + 30) * PX, (hy - 36) * PX],
      [(hx + 34) * PX, (hy - 12) * PX],
      [(hx + 16) * PX, (hy + 2) * PX],
      [(hx - 10) * PX, (hy - 2) * PX],
    ], '#fff0e6');
    ctx.restore();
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
      rect(bx, ry, rw, PX, PALETTE[C_FOAM_MID]);
      setAlpha(ctx, 0.5);
      rect(bx + PX * 2, ry - PX, Math.max(PX * 2, rw - PX * 4), PX, PALETTE[C_FOAM_BRIGHT]);
    }
    if (splashTimer > 0) {
      const burst = clampFn(splashTimer / 0.9, 0, 1);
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
          d % 3 === 0 ? PALETTE[C_FOAM_BRIGHT] : PALETTE[C_FOAM_MID],
        );
      }
    }
    ctx.restore();
  }

  // Rising bubbles when submerged or breaching.
  const bubbleCount = submerge > 0.4 ? 6 : 3;
  for (let b = 0; b < bubbleCount; b++) {
    const rise = ((reducedMotion ? 0.2 : t * (enraged ? 0.85 : 0.5)) + b * 0.19) % 1;
    const bx = Math.round((mouth.x + Math.sin(rise * 8 + b) * 10) / PX) * PX;
    const byPx = Math.round((mouth.y - rise * (submerge > 0.4 ? 130 : 70)) / PX) * PX;
    ctx.save();
    setAlpha(ctx, 0.48 * (1 - rise));
    rect(bx, byPx, PX * (1 + (b % 2)), PX * (1 + (b % 2)), '#cfe9f2');
    ctx.restore();
  }

  // Expanding sonar ring on enrage / summon / ink nova.
  if ((mob.sonarTime ?? 0) > 0) {
    const elapsed = 1.2 - mob.sonarTime;
    const headY = (hy - 12) * PX;
    ctx.save();
    for (let r = 0; r < 2; r++) {
      const ringPhase = (elapsed - r * 0.25) / 0.72;
      if (ringPhase <= 0 || ringPhase >= 1) continue;
      const radius = Math.round(56 + ringPhase * 260);
      setAlpha(ctx, Math.sin(ringPhase * Math.PI) * 0.42);
      ctx.strokeStyle = r === 0 ? EYE_OUTER : RAGE_RED;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(hx * PX, headY, radius, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }
}

export function formatBossHp(value) {
  const num = Number(value ?? 0);
  if (!Number.isFinite(num) || num <= 0) return '0';
  return Number.isInteger(num) ? String(num) : num.toFixed(1).replace(/\.0$/, '');
}

/**
 * Find the Kraken mob when the player is actively fighting or near it (outside the Water Temple).
 */
export function getActiveKrakenBoss(game) {
  const world = game?.world;
  const player = game?.player;
  if (!world || !player || world.zone === 'water-temple') return null;
  for (const mob of world.mobs ?? []) {
    if (mob.kind !== 'kraken') continue;
    if (mob.health <= 0 && !((mob.deathTime ?? 0) > 0)) continue;
    if ((mob.deathTime ?? 0) > 0 || mob.engaged || mob.devour || mob.grabbing || (mob.hurt ?? 0) > 0) return mob;
    if (mob.health < mob.maxHealth) return mob;
    const dist = Math.hypot(player.x - mob.x, (player.y + (player.height ?? 22) / 2) - (mob.y - 40));
    if (dist <= 650) return mob;
  }
  return null;
}
