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
 * Fiery coral, crimson & acid-lime implosion when the Kraken is defeated.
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
      const col = s % 3 === 0 ? EYE_OUTER : s % 3 === 1 ? OLIVE : BODY_LIT;
      rect(Math.round(Math.cos(a) * r) - 2, Math.round(headY + Math.sin(a) * r) - 2, 6, 6, col);
    }

    ctx.save();
    ctx.translate(jx, headY + jy);
    ctx.scale(scale, scale);
    ctx.translate(0, -headY);

    polygon(
      [
        [-38, -22], [-30, -82], [6, -138], [52, -148], [80, -110],
        [68, -46], [28, -20], [-20, -10],
      ],
      INK,
    );
    polygon(
      [
        [-32, -26], [-24, -78], [10, -130], [48, -140], [72, -106],
        [60, -50], [24, -26], [-18, -16],
      ],
      BODY_SHADOW,
    );
    polygon(
      [
        [-22, -38], [-16, -78], [12, -122], [44, -128], [60, -96],
        [44, -56], [10, -34],
      ],
      BODY_MID,
    );
    rect(-12, -62, 14, 6, EYE_OUTER);
    rect(12, -64, 14, 6, EYE_OUTER);
    for (let c = 0; c < 5; c++) {
      const cy = -124 + c * 22;
      const w = Math.round(34 + collapse * 44);
      rect(-16 + (c % 2) * 14, cy, w, 4, c % 2 ? EYE_OUTER : RAGE_RED);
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
      const col = d % 4 === 0 ? BODY_MID : d % 4 === 1 ? OLIVE : d % 4 === 2 ? EYE_OUTER : RAGE_RED;
      rect(px - sz / 2, py - sz / 2, sz, sz, col);
    }
    ctx.restore();
  }
  } finally {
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

  // ── CORE PIXEL-ART FIERY KRAKEN BUFFER (PX = 2, sweeping radially from the fierce face!) ──
  const buf = createPixelBuffer(BUF_W, BUF_H, BUF_OX, BUF_OY);
  buf.originX = BUF_OX;
  buf.originY = BUF_OY;

  // 1) REAR FLAME-TIPPED TENTACLES
  paintFlameArm(
    buf,
    sampleFluidArm(
      [hx - 14, hy - 10], [hx - 28, hy - 22], [hx - 16, hy - 44], [hx - 24, hy - 54],
      { time: t, phase: 0.2, speed: 2.1, amp: 3.8, dragX, dragY, enraged },
    ),
    { r0: 4.8, r1: 1.1, underSide: -1, showSuckers: false, back: true },
  );
  paintFlameArm(
    buf,
    sampleFluidArm(
      [hx + 22, hy - 4], [hx + 46, hy - 14], [hx + 36, hy - 38], [hx + 52, hy - 52],
      { time: t, phase: 1.5, speed: 2.0, amp: 4.2, dragX, dragY, enraged },
    ),
    { r0: 5.2, r1: 1.1, underSide: 1, showSuckers: false, back: true },
  );
  paintFlameArm(
    buf,
    sampleFluidArm(
      [hx - 14, hy - 2], [hx - 40, hy - 14], [hx - 54, hy - 36], [hx - 40, hy - 42],
      { time: t, phase: 2.8, speed: 2.2, amp: 4.4, dragX, dragY, enraged },
    ),
    { r0: 5.0, r1: 1.1, underSide: 1, suckerSpacing: 7, back: true },
  );
  paintFlameArm(
    buf,
    sampleFluidArm(
      [hx + 18, hy + 2], [hx + 46, hy + 4], [hx + 66, hy - 12], [hx + 76, hy - 26],
      { time: t, phase: 3.6, speed: 1.9, amp: 4.2, dragX, dragY, enraged },
    ),
    { r0: 5.8, r1: 1.1, underSide: 1, suckerSpacing: 7, back: true },
  );

  // 2) BULBOUS SWEPT-BACK CORAL-ORANGE MANTLE + SCOWLING FACE
  const head = createPixelBuffer(BUF_W, BUF_H, BUF_OX, BUF_OY);
  head.blotch(hx + 22, hy - 18, 17 + pulse * 0.6, 15 + pulse * 0.4, -0.58, C_DEEP);
  head.blotch(hx + 18, hy - 22, 18 + pulse * 0.6, 16 + pulse * 0.4, -0.62, C_CRIMSON);
  head.blotch(hx + 12, hy - 26, 20 + pulse * 0.7, 17 + pulse * 0.5, -0.65, C_CORAL);
  head.blotch(hx + 1, hy - 10, 15, 11, -0.25, C_CORAL);
  head.blotch(hx + 12, hy - 8, 14, 10, 0.25, C_CORAL);
  head.blotch(hx - 4, hy - 14, 9, 8, -0.35, C_CORAL);
  head.blotch(hx + 11, hy - 31, 14 + pulse * 0.4, 11 + pulse * 0.3, -0.68, C_ORANGE_LIT);
  head.blotch(hx + 6, hy - 24, 11, 8, -0.62, C_ORANGE_LIT);
  head.line(hx + 6, hy - 38, hx - 4, hy - 18, C_CRIMSON);
  head.line(hx + 7, hy - 37, hx - 3, hy - 17, C_INK);
  head.line(hx + 18, hy - 38, hx + 24, hy - 36, C_SPEC);
  head.set(hx + 26, hy - 34, C_SPEC);

  const dots = [
    [22, -32, 1.4], [26, -28, 1.8], [28, -22, 1.6], [24, -18, 2.0],
    [19, -20, 1.4], [22, -26, 1.2], [30, -26, 1.3], [16, -24, 1.1],
    [26, -14, 1.5], [18, -14, 1.2], [29, -18, 1.3], [14, -18, 1.0],
    [21, -12, 1.3], [15, -28, 1.1], [24, -36, 1.1],
  ];
  for (const [dx, dy, dr] of dots) head.disc(hx + dx, hy + dy, dr, C_CRIMSON);
  head.disc(hx + 30, hy - 20, 1.5, C_DEEP);
  head.disc(hx + 28, hy - 12, 1.7, C_DEEP);
  head.disc(hx + 24, hy - 9, 1.3, C_INK);
  head.blotch(hx + 6, hy + 4, 8, 6, 0.2, C_DEEP);
  head.blotch(hx + 5, hy + 6, 5, 4, 0.1, C_INK);
  buf.stampLayer(head.data);

  // Fierce scowling brow & slanted glowing acid-lime eyes.
  const exL = Math.round(hx - 6);
  const eyL = Math.round(hy - 11);
  const exR = Math.round(hx + 6);
  const eyR = Math.round(hy - 10);
  buf.line(exL - 4, eyL - 3, exL + 3, eyL, C_INK);
  buf.line(exL - 3, eyL - 4, exL + 3, eyL - 1, C_ORANGE_LIT);
  buf.line(exR + 4, eyR - 3, exR - 3, eyR, C_INK);
  buf.line(exR + 3, eyR - 4, exR - 3, eyR - 1, C_ORANGE_LIT);
  const eyeC = enraged ? C_EYE_INNER : C_EYE_OUTER;
  buf.blotch(exL, eyL, 3.8, 1.6, 0.38, C_INK);
  buf.blotch(exL, eyL + 0.1, 2.7, 1.0, 0.38, eyeC);
  buf.set(exL + 1, eyL, C_EYE_INNER);
  buf.blotch(exR, eyR, 4.4, 1.8, -0.32, C_INK);
  buf.blotch(exR, eyR + 0.1, 3.2, 1.15, -0.32, eyeC);
  buf.set(exR - 1, eyR, C_EYE_INNER);

  // 3) FIVE BOLD FOREGROUND SWEEPING TENTACLES
  paintFlameArm(
    buf,
    sampleFluidArm(
      [hx + 16, hy - 2], [hx + 40, hy + 18], [hx + 58, hy + 24], [hx + 76, hy + 10],
      { time: t, phase: 0.9, speed: 2.0, amp: 4.5, dragX, dragY, enraged },
    ),
    { r0: 6.6, r1: 1.1, underSide: 1, suckerSpacing: 7 },
  );
  paintFlameArm(
    buf,
    sampleFluidArm(
      [hx + 10, hy + 4], [hx + 34, hy + 26], [hx + 50, hy + 28], [hx + 58, hy + 8],
      { time: t, phase: 2.2, speed: 2.2, amp: 4.6, dragX, dragY, enraged },
    ),
    { r0: 7.0, r1: 1.1, underSide: 1, suckerSpacing: 7 },
  );
  paintFlameArm(
    buf,
    sampleFluidArm(
      [hx - 1, hy + 4], [hx - 8, hy + 26], [hx + 14, hy + 38], [hx + 34, hy + 18],
      { time: t, phase: 3.1, speed: 2.1, amp: 4.8, dragX, dragY, enraged },
    ),
    { r0: 7.6, r1: 1.1, underSide: 1, suckerSpacing: 7 },
  );
  paintFlameArm(
    buf,
    sampleFluidArm(
      [hx - 6, hy + 2], [hx - 24, hy + 28], [hx - 54, hy + 36], [hx - 68, hy + 6],
      { time: t, phase: 4.0, speed: 2.3, amp: 5.0, dragX, dragY, enraged },
    ),
    { r0: 8.0, r1: 1.1, underSide: 1, suckerSpacing: 7 },
  );
  paintFlameArm(
    buf,
    sampleFluidArm(
      [hx - 12, hy - 2], [hx - 36, hy + 10], [hx - 66, hy + 4], [hx - 74, hy - 22],
      { time: t, phase: 5.1, speed: 2.25, amp: 4.8, dragX, dragY, enraged },
    ),
    { r0: 6.4, r1: 1.1, underSide: -1, suckerSpacing: 7 },
  );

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
