import { WATER, clamp } from './world/generation.js';
import { KRAKEN_PIXEL as PX, KRAKEN_STRIKES, KRAKEN_TENTACLE_ROOT, NOVA_RADIUS, SURGE_DURATION, SURGE_IMPACT, armRadius, bodyArms } from './gameplay/enemies/kraken-pose.js';

export const KRAKEN_BAR_Y = -368;

const C_INK = 1;
const C_DEEP = 2;
const C_SPOT = 3;
const C_SHADOW = 4;
const C_SKIN = 5;
const C_RIDGE = 6;
const C_SPEC = 7;
const C_PAD_DARK = 8;
const C_PAD = 9;
const C_PAD_LIT = 10;
const C_EYE_OUTER = 11;
const C_EYE_INNER = 12;
const C_FLARE = 13;
const C_FOAM_MID = 14;
const C_FOAM_BRIGHT = 15;

const C_INDIGO = 16;
const C_LILAC = 17;
const C_GLINT = 18;
const C_BOUNCE = 19;
const C_PAD_INNER = 20;
const C_PAD_EDGE = 21;
const C_RIM = 22;
const C_HALF = 23;
const C_CHARGED = 24;

const PALETTE = [
  null,
  '#251d40', // ink
  '#241d4b', // deepest folds
  '#352267', // mantle spots
  '#50348b', // rear arms
  '#6942b5', // violet skin
  '#9268d6', // raised ridges
  '#dcc6ff', // wet sheen
  '#723c84', // shaded underside
  '#b575b6', // suction pads
  '#efafc6', // sucker rims
  '#8bdfd0', // sea-glass eyes
  '#f1f3e5', // eye glint
  '#ffdc86', // warm gold warning
  '#86cbd8', // foam
  '#e3f5f8',
  '#362972', // indigo
  '#a18bfa', // lilac
  '#f2f3ff', // sharp specular
  '#5965b4', // reflected sea light
  '#51275f', // cup hollow
  '#ffddd2', // edge of cup
  '#83a7df', // rim light
  '#7051ce', // half light
  '#ff9048', // attacking arm
];

// One band of contact shadow where the arms cross each other.
const SHADE = [0, C_INK, C_DEEP, C_DEEP, C_SPOT, C_SHADOW, C_SKIN, C_LILAC,
  C_PAD_INNER, C_PAD_DARK, C_PAD, C_EYE_OUTER, C_EYE_INNER, C_FLARE,
  C_FOAM_MID, C_FOAM_BRIGHT, C_DEEP, C_RIDGE, C_SPEC, C_INDIGO,
  C_PAD_INNER, C_PAD_LIT, C_BOUNCE, C_SHADOW, C_PAD_DARK];

// Lighten only the skin on impact so the silhouette and eyes stay visible.
const HIT_PALETTE = PALETTE.slice();
HIT_PALETTE[C_HALF] = '#a37cde';
HIT_PALETTE[C_SHADOW] = '#7953ba';
HIT_PALETTE[C_LILAC] = '#cfabfa';
HIT_PALETTE[C_SKIN] = '#8962c9';
HIT_PALETTE[C_RIDGE] = '#ba94e6';

const STORM_PALETTE = PALETTE.slice();
STORM_PALETTE[C_SHADOW] = '#49205f';
STORM_PALETTE[C_SKIN] = '#812f96';
STORM_PALETTE[C_HALF] = '#a138a5';
STORM_PALETTE[C_RIDGE] = '#d260bf';
STORM_PALETTE[C_LILAC] = '#ff9bc8';
STORM_PALETTE[C_PAD] = '#db5f85';
STORM_PALETTE[C_PAD_LIT] = '#ffa692';
STORM_PALETTE[C_RIM] = '#ffcf94';

const INK = PALETTE[C_INK];
const BODY_SHADOW = PALETTE[C_SHADOW];
const BODY_MID = PALETTE[C_SKIN];
const BODY_LIT = PALETTE[C_RIDGE];
const WET_SPEC = PALETTE[C_SPEC];
const PAD = PALETTE[C_PAD];
const EYE_OUTER = PALETTE[C_EYE_OUTER];
const FLARE = PALETTE[C_FLARE];

function setAlpha(ctx, a) {
  ctx.globalAlpha = a;
}

const DETAIL = 2; // Two world pixels per shaded texel.
const BUF_W = 188;
const BUF_H = 138;
const BUF_OX = 94;
const BUF_OY = 102;

// Reuse a single native-size sprite. Submitting thousands of little canvas
// fills can cost most of the frame when the whole Kraken is on screen.
function packPalette(palette) {
  const rgba = new Uint8ClampedArray(palette.length * 4);
  palette.forEach((color, i) => {
    if (!color) return;
    const rgb = parseInt(color.slice(1), 16);
    rgba.set([rgb >> 16, (rgb >> 8) & 255, rgb & 255, 255], i * 4);
  });
  return new Uint32Array(rgba.buffer);
}

const packed = new Map([PALETTE, HIT_PALETTE, STORM_PALETTE].map(palette => [palette, packPalette(palette)]));
let sprite;

function drawBody(ctx, rect, body, palette) {
  if (!ctx.drawImage || typeof OffscreenCanvas === 'undefined') {
    body.flush(rect, palette);
    return;
  }
  if (!sprite) {
    const w = BUF_W * DETAIL, h = BUF_H * DETAIL;
    const canvas = new OffscreenCanvas(w, h);
    const brush = canvas.getContext('2d');
    const image = brush.createImageData(w, h);
    sprite = { canvas, brush, image, pixels: new Uint32Array(image.data.buffer) };
  }
  const { canvas, brush, image, pixels } = sprite;
  const colors = packed.get(palette);
  for (let i = 0; i < pixels.length; i++) pixels[i] = colors[body.data[i]];
  brush.putImageData(image, 0, 0);
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(canvas, -BUF_OX * PX, -BUF_OY * PX, BUF_W * PX, BUF_H * PX);
  ctx.restore();
}

function createPixelBuffer(width, height, originX, originY) {
  const detail = DETAIL;
  const w = width * detail, h = height * detail;
  const data = new Uint8Array(w * h);
  const bounds = { left: w, top: h, right: -1, bottom: -1 };
  function include(left, top, right, bottom) {
    if (left < bounds.left) bounds.left = left;
    if (right > bounds.right) bounds.right = right;
    if (top < bounds.top) bounds.top = top;
    if (bottom > bounds.bottom) bounds.bottom = bottom;
  }
  const inBounds = (x, y) => x >= 0 && x < w && y >= 0 && y < h;
  const set = (x, y, c) => {
    const ix = Math.round((x + originX) * detail);
    const iy = Math.round((y + originY) * detail);
    if (inBounds(ix, iy)) {
      data[iy * w + ix] = c;
      include(ix, iy, ix, iy);
    }
  };
  const disc = (cx, cy, r, c) => {
    const x = (cx + originX) * detail, y = (cy + originY) * detail;
    const radius = Math.max(.72, r * detail);
    const r2 = radius * radius;
    const low = Math.max(0, Math.ceil(y - radius));
    const high = Math.min(h - 1, Math.floor(y + radius));
    include(Math.floor(x - radius), low, Math.ceil(x + radius), high);
    for (let row = low; row <= high; row++) {
      const span = Math.sqrt(r2 - (row - y) * (row - y));
      const end = row * w + Math.min(w - 1, Math.floor(x + span));
      for (let i = row * w + Math.max(0, Math.ceil(x - span)); i <= end; i++) data[i] = c;
    }
  };
  const blotch = (cx, cy, rx, ry, angle, c) => {
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    rx *= detail;
    ry *= detail;
    const rad = Math.ceil(Math.max(rx, ry));
    for (let dy = -rad; dy <= rad; dy++) {
      for (let dx = -rad; dx <= rad; dx++) {
        const lx = dx * cos + dy * sin;
        const ly = -dx * sin + dy * cos;
        if ((lx * lx) / (rx * rx) + (ly * ly) / (ry * ry) <= 1) {
          set(cx + dx / detail, cy + dy / detail, c);
        }
      }
    }
  };
  const stampLayer = ({ data: layerData, bounds }) => {
    const first = Math.max(0, bounds.left - 1), last = Math.min(w - 1, bounds.right + 3);
    for (let y = Math.max(0, bounds.top - 1); y <= bounds.bottom + 3 && y < h; y++) {
      for (let x = first; x <= last; x++) {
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
        } else if (data[idx] && layerData[idx - w * 3 - 2]) {
          data[idx] = SHADE[data[idx]];
        }
      }
    }
  };
  const flush = (rect, pal = PALETTE) => {
    const unit = PX / detail;
    for (let y = 0; y < h; y++) {
      const row = y * w;
      let x = 0;
      while (x < w) {
        const c = data[row + x];
        if (c === 0) { x++; continue; }
        let end = x + 1;
        while (end < w && data[row + end] === c) end++;
        rect(x * unit - originX * PX, y * unit - originY * PX, (end - x) * unit, unit, pal[c]);
        x = end;
      }
    }
  };
  return { w: width, h: height, originX, originY, data, bounds, set, disc, blotch, stampLayer, flush };
}

// Paint along the tangent so the skin, edge light and recessed cups roll
// together. Each stroke narrows with the local radius of the muscle.
function paintArm(mainBuf, pts, {
  r0 = 6.5, r1 = 1.1, underSide = 1, suckerSpacing = 6.5,
  showSuckers = true, back = false, phase = 0, charge = 0,
} = {}) {
  const layer = mainBuf.layer ??= createPixelBuffer(mainBuf.w, mainBuf.h, mainBuf.originX, mainBuf.originY);
  const n = pts.length;
  let distance = 0;
  const joints = [];
  for (let i = 0; i < n; i++) {
    const p = pts[i];
    const a = pts[Math.max(0, i - 1)];
    const b = pts[Math.min(n - 1, i + 1)];
    const dx = b.x - a.x, dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    const step = Math.hypot(p.x - a.x, p.y - a.y);
    const nx = -dy / len * underSide, ny = dx / len * underSide;
    const r = p.radius ?? armRadius(r0, r1, p.t);
    const light = nx * .42 + ny * .9;
    // Add intermediate brush samples at fine tips and on stretched lashes.
    const prev = joints.at(-1);
    const steps = Math.ceil(step / (r < 2 ? .45 : 1.25));
    for (let j = 1; j < steps; j++) {
      const f = j / steps;
      joints.push({
        x: a.x + (p.x - a.x) * f, y: a.y + (p.y - a.y) * f,
        nx, ny, light, r: prev.r + (r - prev.r) * f, distance: distance + step * f,
      });
    }
    distance += step;
    joints.push({ x: p.x, y: p.y, nx, ny, light, r, distance });
  }

  function stroke(p, offset, width, color) {
    layer.disc(p.x + p.nx * offset * p.r, p.y + p.ny * offset * p.r, width * p.r, color);
  }

  // The gold edge advances from the shoulder to the tip as the strike becomes live.
  for (const p of joints) {
    const lit = charge > 0 && p.distance <= distance * charge;
    const rim = charge > 0 ? (lit ? C_FLARE : C_CHARGED) : (back ? C_DEEP : C_INDIGO);
    stroke(p, 0, lit ? 1.19 : charge > 0 ? 1.12 : 1, rim);
  }
  if (showSuckers) {
    for (const p of joints) stroke(p, .46, .55, back ? C_PAD_INNER : C_PAD_DARK);
    for (const p of joints) stroke(p, .61, .26, back ? C_PAD_DARK : C_PAD);
  }
  for (const p of joints) stroke(p, -.19, .79, back ? C_INDIGO : C_SHADOW);
  for (const p of joints) stroke(p, -.22 - p.light * .13, .61, back ? C_SHADOW : C_SKIN);
  for (const p of joints) stroke(p, -.21 - p.light * .36, .36, back ? C_SKIN : C_HALF);
  for (const p of joints) {
    if (p.r < 1.2) continue;
    const shine = Math.sin(p.distance * .19 + phase);
    const high = -.17 - p.light * .53;
    stroke(p, high, .13 + .08 * shine, back ? C_HALF : C_RIDGE);
    if (shine > .3 && p.r > 1.8) stroke(p, high, .085, back ? C_RIDGE : C_LILAC);
    if (p.light < -.3 && p.r > 1.45) {
      stroke(p, -.86, .085, back ? C_BOUNCE : C_RIM);
    }
    if (shine > .86 && p.light > .1 && p.r > 2) stroke(p, high, .075, back ? C_LILAC : C_SPEC);
  }

  // Alternate flecks on the folds. Keep markings pinned to their joints.
  for (let i = 6; i + 5 < joints.length; i += 9) {
    const p = joints[i];
    if (p.r < 2.6) break;
    stroke(p, .19, .13, back ? C_SPOT : C_SHADOW);
    stroke(joints[i + 2], .08, .07, back ? C_INDIGO : C_RIDGE);
  }
  if (showSuckers) {
    let next = suckerSpacing;
    for (const p of joints) {
      if (p.distance < next) continue;
      next += Math.max(2.9, p.r * 1.12);
      if (p.r < 1.65 || p.distance > distance - 2) break;
      const r = p.r * .39;
      const x = p.x + p.nx * p.r * .72, y = p.y + p.ny * p.r * .72;
      const angle = Math.atan2(-p.nx, p.ny);
      layer.blotch(x, y, r * 1.16, r * .93, angle, back ? C_DEEP : C_PAD_INNER);
      layer.blotch(x, y - .25, r, r * .74, angle, p.distance <= distance * charge ? C_FLARE : back ? C_PAD : C_PAD_LIT);
      if (r > .9) {
        layer.blotch(x, y, r * .61, r * .42, angle, back ? C_PAD_INNER : C_PAD_DARK);
        if (!back) layer.disc(x - r * .42, y - r * .54, .38, C_PAD_EDGE);
      }
    }
  }
  mainBuf.stampLayer(layer);
  layer.data.fill(0);
  Object.assign(layer.bounds, { left: layer.w * DETAIL, top: layer.h * DETAIL, right: -1, bottom: -1 });
}

// Fit the pixel grid to the full reach of a lash or capture.
function renderDynamicAttackArm(rect, pts, opts, palette) {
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
  paintArm(buf, pts, opts);
  buf.flush(rect, palette);
}

/**
 * Draw the coils at the captured swimmer, including when a teammate is pulled.
 */
export function drawKrakenCapture(ctx, rect, polygon, world, player) {
  for (const mob of world.mobs ?? []) {
    if (mob.kind !== 'kraken') continue;
    const grab = mob.devour;
    if (!mob.grabbing && (!grab || grab.phase === 'lash')) continue;
    const px = Math.round(mob.tentacleTarget?.x ?? player.x);
    const py = Math.round(mob.tentacleTarget?.y ?? player.y + player.height / 2);
    const squeeze = grab?.phase === 'wrap' ? grab.progress : 1;
    const turn = grab?.phase === 'pull' ? grab.progress : 0;
    for (let c = mob.grabbing ? 1 : 0; c < 3; c++) {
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

// The lids follow the slope of the mantle. Each row runs from temple to nose.
const EYE_ROWS = [
  '...lllll............',
  '.rrrlllllll.........',
  'rrrkkkkkrrrlll......',
  '.kkkkkkkkkkkrrrl....',
  '.kkksssskkkkkkkrr...',
  '..kkstttsssskkkkkr..',
  '..kkstttttttssskkkr.',
  '...kktttggggttttkkk.',
  '...kkktgggggggtttkk.',
  '....kkkttgggggttkkk.',
  '.....dkkktttttkkkkd.',
  '.......dkkkkkkkkdd..',
  '.........dddddd.....',
];

export function krakenStrikeWarning(mob) {
  return mob.windup > 0 || (mob.actionTime > 0 && !mob.strikeImpact && !mob.armRecovering);
}

const warnings = {
  geysers: 'Geysers · Find a gap',
  smash: 'Raft smash · Jump away',
  grab: 'Grab · Swim aside',
  tackle: 'Sweep · Swim clear',
  'ink-burst': 'Ink nova · Leave ring',
  summon: 'Squids · Dodge ink',
};

export function krakenCue(mob) {
  if (mob.devour) return 'Boundary · Pulled back';
  if (mob.surgeTime > 0) return 'Phase II · Wrath of the deep';
  if (mob.grabbing) return 'Grabbed · Hit the arm';
  if (krakenStrikeWarning(mob)) return warnings[mob.attackMode];
  if (mob.territoryWarning > 0) return 'Turn back ←';
  if (mob.stance === 'diving') return 'Follow the dive ↓';
  return mob.enraged ? 'Phase II' : '';
}

export function krakenCountdown(mob) {
  const spec = KRAKEN_STRIKES[mob.attackMode];
  if (!mob.windup && !spec) return 0;
  const travel = spec ? spec.drive * spec.liveAt : 0;
  const elapsed = mob.windup > 0 ? -mob.windup : spec.drive + spec.hold + spec.recover - mob.actionTime;
  return clamp((travel - elapsed) / ((mob.windupTotal || spec?.windup || mob.windup) + travel), 0, 1);
}

function drawKrakenEyes(rect, mob, player) {
  const winding = krakenStrikeWarning(mob);
  const look = winding && mob.aim ? mob.aim : player;
  const gaze = Math.atan2(look.y - mob.y + 156, look.x - mob.x);
  const dx = Math.round(Math.cos(gaze) * 5), dy = Math.round(Math.sin(gaze) * 3);
  const colors = {
    k: INK, d: PALETTE[C_SPOT], r: BODY_LIT, l: PALETTE[C_LILAC],
    s: winding ? '#d08049' : '#369897',
    t: winding ? FLARE : mob.enraged ? '#ff7860' : EYE_OUTER,
    g: winding ? '#fff2bf' : mob.enraged ? '#f4fff3' : '#bbf8e7',
  };
  for (const side of [-1, 1]) {
    const x = side * 24, y = side < 0 ? -156 : -152;
    for (let row = 0; row < EYE_ROWS.length; row++) {
      const pixels = EYE_ROWS[row];
      for (let i = 0; i < pixels.length;) {
        const color = pixels[i];
        let end = i + 1;
        while (pixels[end] === color) end++;
        const left = side < 0 ? i - 10 : 10 - end;
        if (color !== '.') rect(x + left * 2, y + (row - 7) * 2, (end - i) * 2, 2, colors[color]);
        i = end;
      }
    }
    // Keep a small vertical pupil and catchlight visible through the hit flash.
    const px = x + dx, py = y + dy;
    rect(px + 1, py - 3, 3, 8, INK);
    rect(px, py, 5, 4, '#192b3e');
    rect(px - 2, py - 2, 3, 3, PALETTE[C_EYE_INNER]);
  }
}

export function drawKrakenBoss(ctx, rect, polygon, mob, player, time, reducedMotion, options = {}) {
  const waterY = options.waterY ?? WATER;
  const clampFn = options.clamp ?? clamp;

  const t = reducedMotion ? 0 : mob.poseTime ?? time;
  const enraged = mob.enraged && !(mob.surgeTime > SURGE_DURATION - SURGE_IMPACT);
  const relWaterY = waterY - mob.y;
  const submerge = clampFn(
    mob.submergeProgress ?? (relWaterY <= -160 ? 1 : relWaterY >= 20 ? 0 : (20 - relWaterY) / 180),
    0,
    1,
  );
  const surfaced = relWaterY > -200 && relWaterY < 90;
  const splashTimer = mob.splashTimer ?? 0;

  // Only the mantle expands. The face stays anchored to the hitbox.
  const pulse = reducedMotion ? 0 : Math.sin(t * 1.6 + 0.6) * 0.9;
  const hy = -28;
  const hx = 0;
  // Keep the entire glow inside its drawing bounds.
  if (enraged && submerge > 0.5) {
    const rad = 320;
    const cyGlow = (hy - 12) * PX;
    const glow = ctx.createRadialGradient(0, cyGlow, 32, 0, cyGlow, rad);
    glow.addColorStop(0, 'rgba(130, 69, 184, 0.22)');
    glow.addColorStop(1, 'rgba(130, 69, 184, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(-rad - 4, cyGlow - rad - 4, (rad + 4) * 2, (rad + 4) * 2);
  }

  // Layer the rear arms, mantle and foreground arms on one pixel grid.
  const buf = createPixelBuffer(BUF_W, BUF_H, BUF_OX, BUF_OY);

  // Combat geometry follows the simulation even with cosmetic motion off.
  const arms = bodyArms(mob, mob.poseTime ?? t, reducedMotion && mob.poseTime == null);
  for (const arm of arms) {
    if (arm.back) paintArm(buf, arm.pixels, arm);
  }

  // The same swept mantle, with a cool reflected edge on its shadow side.
  const head = createPixelBuffer(BUF_W, BUF_H, BUF_OX, BUF_OY);
  const oval = (x, y, rx, ry, tilt, color) => head.blotch(hx + x, hy + y, rx, ry, tilt, color);
  oval(22, -18, 17 + pulse * .6, 15 + pulse * .4, -.58, C_DEEP);
  oval(21.5, -19, 16.7 + pulse * .6, 14.8 + pulse * .4, -.58, C_INDIGO);
  oval(20, -20, 17 + pulse * .6, 15 + pulse * .4, -.58, C_SPOT);
  oval(18, -22, 18 + pulse * .6, 16 + pulse * .4, -.62, C_SHADOW);
  oval(12, -26, 20 + pulse * .7, 17 + pulse * .5, -.65, C_SKIN);
  oval(1, -10, 15, 11, -.25, C_SHADOW);
  oval(12, -8, 14, 10, .25, C_INDIGO);
  oval(-4, -14, 9, 8, -.35, C_SKIN);
  oval(4, -13, 13, 11, -.14, C_SKIN);
  oval(10, -27, 18 + pulse * .6, 15 + pulse * .4, -.65, C_HALF);
  oval(10, -30, 15 + pulse * .4, 11 + pulse * .3, -.68, C_RIDGE);
  oval(10, -33, 12 + pulse * .3, 7 + pulse * .3, -.66, C_LILAC);
  oval(11, -31, 11, 6, -.61, C_RIDGE);
  oval(12, -29, 10, 5.5, -.53, C_RIDGE);
  oval(17, -25, 6, 3, -.54, C_HALF);
  oval(5, -23, 7, 4, -.75, C_RIDGE);
  oval(-5, -17, 5.5, 2, -.82, C_HALF);
  // Broken arcs follow the upper curve of the skin.
  oval(9, -38, 6.2, 1.6, -.55, C_SPEC);
  oval(10, -37, 5.4, 1.3, -.55, C_LILAC);
  oval(6, -36.5, 2.1, .7, -.68, C_GLINT);
  oval(15, -40.5, 1.6, .6, -.25, C_SPEC);
  oval(2, -32.5, 1.55, .75, -.98, C_SPEC);
  oval(-.5, -30, .55, .55, 0, C_LILAC);
  oval(-5, -24, 2.5, .6, -.98, C_LILAC);
  oval(-9, -19, 1.4, .65, -.69, C_RIDGE);
  oval(35.5, -22, 3.5, .8, 1.54, C_BOUNCE);
  oval(35, -17, 1.65, .6, -1.26, C_BOUNCE);
  oval(34, -14, .7, .5, 0, C_RIM);

  // Short reflected streaks and a few small freckles bridge the light and shadow bands.
  oval(3, -29, 3, .65, -.91, C_LILAC);
  oval(1, -26, .65, .45, -.91, C_SPEC);
  oval(11, -20, 3.2, .7, -.6, C_HALF);
  oval(13, -22.5, 1.2, .65, -.6, C_LILAC);
  oval(9.5, -23, .55, .55, 0, C_LILAC);
  oval(16, -28, 1.1, .65, -.6, C_HALF);
  oval(15, -27, .5, .4, 0, C_LILAC);
  oval(-7.5, -16.5, 2.4, .6, .18, C_RIDGE);
  oval(-10.5, -16, .7, .5, -.5, C_LILAC);
  oval(8, -15.5, 2.2, .55, -.35, C_RIDGE);

  // Offset lower lips give the existing mantle spots a recessed edge.
  const dots = [
    [21, -35, 1.35], [25, -31, 2.1], [28, -25, 2.7], [24, -19, 1.85],
    [20, -21, 1], [22, -27, 1.4], [30, -30, .85], [16, -25, .65],
    [28, -15, 1.5], [17, -16, 1], [31, -20, 1.2], [14, -19, .65],
    [21, -13, 1.3], [17, -31, .9], [24, -37, .6],
  ];
  for (const [x, y, r] of dots) {
    oval(x, y + .5, r * .88, r * 1.12, -.42, x > 26 ? C_SKIN : C_RIDGE);
    oval(x, y, r * .92, r * 1.12, -.42, x > 23 ? C_SPOT : C_SHADOW);
    if (r > 1.3) {
      oval(x + .25, y + .5, r * .54, r * .7, -.42, x > 23 ? C_SHADOW : C_SKIN);
      head.disc(x - r - .8, hy + y + 1.5, .44, C_LILAC);
    }
    if (enraged && r > 1.3) {
      head.disc(x, hy + y, r * .69, C_CHARGED);
      head.disc(x - .25, hy + y - .25, r * .41, C_FLARE);
    }
  }
  oval(6, 4, 8, 6, .2, C_DEEP);
  oval(5, 6, 5, 4, .1, C_INK);
  buf.stampLayer(head);

  // Render each limb once. Only a fully outstretched arm needs more room
  // than the normal sprite buffer (for example, towing a deep swimmer).
  const extended = [];
  for (const arm of arms) {
    if (arm.back) continue;
    if (arm.active && (krakenStrikeWarning(mob) || mob.grabbing)) arm.charge = Math.max(.01, 1 - krakenCountdown(mob));
    if (arm.active && arm.pixels.some(p =>
      p.x - p.radius < -BUF_OX + 2 || p.x + p.radius > BUF_W - BUF_OX - 2 ||
      p.y - p.radius < -BUF_OY + 2 || p.y + p.radius > BUF_H - BUF_OY - 2)) {
      extended.push(arm);
    } else {
      paintArm(buf, arm.pixels, arm);
    }
  }
  const palette = mob.hurt > .22 ? HIT_PALETTE : enraged ? STORM_PALETTE : PALETTE;
  drawBody(ctx, rect, buf, palette);
  for (const arm of extended) renderDynamicAttackArm(rect, arm.pixels, arm, palette);
  drawKrakenEyes(rect, mob, player);

  // A moving edge of spray follows the sweeping part of the limb.
  if (!reducedMotion && mob.actionTime > 0 && !mob.grabbing && !mob.armRecovering) {
    const speed = Math.sin(Math.PI * (mob.tentacleReach ?? 0));
    for (const arm of arms) {
      if (!arm.active || speed < .1) continue;
      for (let i = 0; i < 11; i++) {
        const u = .5 + i * .047;
        const p = arm.pixels[Math.round(u * (arm.pixels.length - 1))];
        const lift = (arm.upper ? -1 : 1) * (p.radius * PX + 4 + (i * 13 % 17) * speed);
        const x = Math.round(p.x * PX + Math.sin(i * 11 + t * 4) * 5);
        const y = Math.round(p.y * PX + lift);
        rect(x, y, 2 + Math.round(4 * speed), 2, PALETTE[i % 3 ? C_FOAM_MID : C_FOAM_BRIGHT]);
      }
    }
  }

  // Tint the existing mantle spots without covering the eyes or arms.
  if ((mob.poison ?? 0) > 0 && 'filter' in ctx) {
    ctx.save();
    try {
      ctx.filter = 'sepia(1) hue-rotate(68deg) saturate(2.6) brightness(0.95)';
      for (const [dx, dy, radius] of dots) {
        const r = Math.round(radius);
        rect((hx + dx - r) * PX, (hy + dy - r) * PX, (2 * r + 1) * PX, (2 * r + 1) * PX, BODY_MID);
      }
    } finally {
      ctx.filter = 'none';
      ctx.restore();
    }
  }

  // Trace the actual intersections with the water. Each moving edge pushes
  // a little crest and a pair of short wakes away from the skin.
  if (surfaced) {
    const wy = Math.round(relWaterY);
    const stride = BUF_W * DETAIL;
    const row = Math.round((BUF_OY + wy / PX) * DETAIL) * stride;
    ctx.save();
    for (let i = 1; i < stride; i++) {
      const enter = buf.data[row + i] && !buf.data[row + i - 1];
      const exit = !buf.data[row + i] && buf.data[row + i - 1];
      if (!enter && !exit) continue;
      const dir = enter ? -1 : 1;
      const x = (i / DETAIL - BUF_OX) * PX;
      const swell = Math.sin(t * 3 + x * .025);
      const y = wy + Math.round(swell * 1.5);
      const spread = 18 + Math.round(6 * swell);
      setAlpha(ctx, .62);
      rect(x - (enter ? spread : 6), y + 1, spread + 6, 3, PALETTE[C_FOAM_MID]);
      rect(x + dir * (spread + 9) - 6, y + 4, 12, 2, PALETTE[C_FOAM_MID]);
      setAlpha(ctx, .84);
      rect(x - (enter ? 12 : 4), y - 1, 16, 2, PALETTE[C_FOAM_BRIGHT]);
      rect(x + dir * 3 - 2, y - 3, 5, 2, PALETTE[C_FOAM_BRIGHT]);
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

  // The impact throws two fans of foam out from the waterline. Leave the
  // middle clear so a swimmer can see the arm that has caught them.
  if (!reducedMotion && mob.surfaceHit) {
    const age = clampFn((t - mob.surfaceHit.time) / .6, 0, 1);
    const x = mob.surfaceHit.x - mob.x;
    ctx.save();
    setAlpha(ctx, .88 * (1 - age * age));
    for (const side of [-1, 1]) {
      const front = side * (9 + age * 90);
      rect(Math.round(x + front - 13), Math.round(relWaterY), 26, 2, PALETTE[C_FOAM_BRIGHT]);
      for (let i = 0; i < 13; i++) {
        const spread = 9 + age * (24 + i * 5);
        const rise = age * ((i * 17 % 61) + 67 - age * 140);
        if (rise <= 0) continue;
        const size = i % 3 ? 3 : 5;
        rect(Math.round(x + side * spread), Math.round(relWaterY - rise), size, size - 1,
          PALETTE[i % 3 ? C_FOAM_BRIGHT : C_FOAM_MID]);
      }
    }
    ctx.restore();
  }

  // Bubbles peel off the submerged arms and pop at the surface.
  ctx.save();
  for (let i = 0; i < 10; i++) {
    const arm = arms[4 + i % 5].pixels;
    const p = arm[Math.floor(arm.length * (i < 5 ? .49 : .74))];
    const rise = (t * (enraged ? .67 : .41) + i * .37) % 1;
    const x = Math.round(p.x * PX + Math.sin(rise * 7 + i) * 8);
    const y = Math.round(p.y * PX - rise * 106);
    if (y < relWaterY + 5) continue;
    setAlpha(ctx, .6 * Math.sin(rise * Math.PI));
    rect(x, y, 3, 2, PALETTE[C_FOAM_BRIGHT]);
    if (i % 2) {
      rect(x - 1, y + 2, 1, 2, PALETTE[C_FOAM_MID]);
      rect(x + 1, y + 4, 2, 1, PALETTE[C_FOAM_MID]);
    }
  }
  ctx.restore();

  if (mob.windup > 0 && mob.attackMode === 'ink-burst') {
    // Fixed perimeter and advancing fill share the exact damage centre and radius.
    const y = KRAKEN_TENTACLE_ROOT.y;
    const charge = 1 - krakenCountdown(mob);
    ctx.save();
    ctx.fillStyle = '#ff753338';
    ctx.beginPath();
    ctx.arc(0, y, NOVA_RADIUS * charge, 0, Math.PI * 2);
    ctx.fill();
    ctx.setLineDash([10, 5]);
    ctx.strokeStyle = '#ffcb6e';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, y, NOVA_RADIUS, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  } else if ((mob.sonarTime ?? 0) > 0) {
    const elapsed = 1.2 - mob.sonarTime;
    const headY = (hy - 12) * PX;
    ctx.save();
    for (let r = 0; r < 2; r++) {
      const ringPhase = (elapsed - r * 0.25) / 0.72;
      if (ringPhase <= 0 || ringPhase >= 1) continue;
      const radius = Math.round(56 + ringPhase * 260);
      setAlpha(ctx, Math.sin(ringPhase * Math.PI) * 0.42);
      ctx.strokeStyle = r === 0 ? EYE_OUTER : FLARE;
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
    const dist = Math.hypot(player.x - mob.x, (player.y + (player.height ?? 22) / 2) - (mob.y - 40));
    const active = mob.deathTime > 0 || mob.engaged || mob.devour || mob.grabbing || mob.hurt > 0;
    if (dist <= (active ? 720 : 650)) return mob;
  }
  return null;
}
