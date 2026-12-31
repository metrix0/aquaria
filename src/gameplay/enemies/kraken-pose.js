import { TILE, WATER, clamp } from '../../world/generation.js';

export const KRAKEN_PIXEL = 4;
export const SURGE_DURATION = 3.1;
export const SURGE_IMPACT = 1.48;
export const NOVA_RADIUS = 8 * TILE;

// The four rear and five front arms use the original sprite's pixel grid.
const arms = [
  { path: [[-14, -38], [-31, -50], [-13, -71], [-23, -81]], phase: 0.2, speed: 2.1, amp: 3.8, r0: 4.8, curl: -2.1, underSide: -1, showSuckers: false, back: true },
  { path: [[22, -32], [50, -46], [31, -68], [52, -79]], phase: 1.5, speed: 2.0, amp: 4.2, r0: 5.2, curl: 1.45, underSide: 1, showSuckers: false, back: true },
  { path: [[-14, -30], [-40, -42], [-54, -64], [-40, -70]], phase: 2.8, speed: 2.2, amp: 4.4, r0: 5.0, curl: 1.9, underSide: 1, suckerSpacing: 7, back: true },
  { path: [[18, -26], [46, -24], [66, -40], [76, -54]], phase: 3.6, speed: 1.9, amp: 4.2, r0: 5.8, curl: -1.75, underSide: 1, suckerSpacing: 7, back: true },
  { path: [[16, -30], [39, -17], [64, -11], [77, -23]], phase: 0.9, speed: 2.0, amp: 4.5, r0: 6.6, curl: -1.4, underSide: 1, suckerSpacing: 7 },
  { path: [[10, -24], [34, -5], [52, 7], [58, -16]], phase: 2.2, speed: 2.2, amp: 4.6, r0: 7.0, curl: -2, underSide: 1, suckerSpacing: 7 },
  { path: [[-1, -24], [-9, -2], [9, 10], [26, -7]], phase: 3.1, speed: 2.1, amp: 4.8, r0: 7.6, curl: -2.2, underSide: 1, suckerSpacing: 7 },
  { path: [[-6, -26], [-24, 1], [-52, 8], [-65, -18]], phase: 4.0, speed: 2.3, amp: 5.0, r0: 8.0, curl: 1.8, underSide: 1, suckerSpacing: 7 },
  { path: [[-12, -30], [-36, -15], [-66, -28], [-74, -50]], phase: 5.1, speed: 2.25, amp: 4.8, r0: 6.4, curl: 1.15, underSide: -1, suckerSpacing: 7 },
];

const mix = (a, b, t) => a + (b - a) * t;

function cubicPt(p0, p1, p2, p3, t) {
  const mt = 1 - t;
  const mt2 = mt * mt;
  const t2 = t * t;
  return [
    mt2 * mt * p0[0] + 3 * mt2 * t * p1[0] + 3 * mt * t2 * p2[0] + t2 * t * p3[0],
    mt2 * mt * p0[1] + 3 * mt2 * t * p1[1] + 3 * mt * t2 * p2[1] + t2 * t * p3[1],
  ];
}

// Scale sampling density with the control polygon to keep the pixel stroke continuous.
function approxCubicLength(p0, p1, p2, p3) {
  return (
    Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) +
    Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) +
    Math.hypot(p3[0] - p2[0], p3[1] - p2[1])
  );
}

export const KRAKEN_TENTACLE_ROOT = Object.freeze({ x: -8, y: -96 });
// The ring is centered on the head. Its ink jets must start underwater,
// even while surfaced. Lock the fan to the original aim, like the arms.
export function inkVolley(mob, aim = mob.aim) {
  const x = mob.x + KRAKEN_TENTACLE_ROOT.x;
  const y = Math.max(WATER + 38, mob.y + KRAKEN_TENTACLE_ROOT.y);
  const count = mob.enraged ? 10 : 8;
  const angle = aim ? Math.atan2(aim.y - y, aim.x - x) : 0;
  return { x, y, count, angle, interval: 2 * Math.PI / count };
}
export const KRAKEN_RELEASE_TIME = .92;
export const KRAKEN_STRIKES = Object.freeze({
  smash: { windup: .87, drive: .48, liveAt: 1, hold: .18, recover: .63, range: 660 },
  tackle: { windup: .94, drive: .62, liveAt: .65, hold: .2, recover: .72, range: 280 },
  grab: { windup: 1.04, drive: .76, liveAt: .9, hold: .2, recover: .82, range: 480 },
});

const smooth = t => t * t * (3 - 2 * t);

// Each stroke uses an existing foreground arm. The upper arm lifts and hooks
// back on itself. For a tackle the lower arm rises to meet it from below.
function stroke(mob) {
  const mode = mob.attackMode;
  const spec = KRAKEN_STRIKES[mode];
  const winding = mob.windup > 0;
  const target = winding ? mob.aim : mob.tentacleTarget;
  if (!target || (!spec && !mob.devour && !mob.armRelease)) return null;
  const dir = mob.strikeSide || (target.x < mob.x ? -1 : 1);
  const reach = mob.armRelease > 0 ? smooth(mob.armRelease / KRAKEN_RELEASE_TIME)
    : mob.devour ? (mob.devour.phase === 'lash' ? smooth(mob.devour.progress) : 1)
    : winding ? 0 : clamp(mob.tentacleReach ?? 0, 0, 1);
  const load = winding ? clamp(1 - mob.windup / (mob.windupTotal || spec.windup), 0, 1) : 1;
  return {
    upper: dir < 0 ? 8 : 4,
    lower: mode === 'tackle' ? (dir < 0 ? 7 : 5) : -1,
    x: (target.x - mob.x) / KRAKEN_PIXEL, y: (target.y - mob.y) / KRAKEN_PIXEL,
    dir, load, reach, smash: mode === 'smash',
    returning: !!(mob.armRelease || mob.devour || mob.grabbing || mob.armRecovering),
  };
}

function poseStroke(pixels, arm, stroke, lower) {
  const { dir, load, reach, returning } = stroke;
  const origin = pixels[0];
  const dx = stroke.x - origin.x, dy = stroke.y - origin.y;
  const span = Math.hypot(dx, dy);
  const sign = lower ? 1 : -1;
  const tackle = stroke.lower >= 0;
  const segment = (lower ? 74 : tackle ? 85 : 94) / (pixels.length - 1);
  const bow = stroke.smash ? 25 : Math.min(span * .24, tackle ? 10 : 13);
  const aimAngle = Math.atan2(dy * sign, Math.max(0, dx * dir));
  let prevX = 0, prevY = 0;
  let x = origin.x, y = origin.y;
  for (const point of pixels) {
    if (point === origin) {
      point.radius = arm.r0;
      continue;
    }
    const u = point.t;
    const arc = Math.sin(Math.PI * u);
    const wave = Math.sin(2 * Math.PI * u) * (tackle ? 0 : 3);
    const endX = dx * dir * u + Math.min(12, Math.abs(dy) * .22) * arc;
    const lift = stroke.smash && !returning ? 32 * u * Math.sin(reach * Math.PI) : 0;
    const endY = dy * sign * u + arc * (bow + wave) + lift;
    point.radius = armRadius(arm.r0, mix(arm.r1, tackle ? 2.25 : 2.7, reach), u);
    if (returning) {
      // Reel in from the base, leaving a trailing hook before the tip settles.
      const slack = reach * (1 - reach);
      const swing = reach + (2 * u - 1) * slack * .45;
      point.x = mix(point.x, origin.x + dir * endX, swing) - dir * 24 * slack * u * u;
      point.y = mix(point.y, origin.y + sign * endY, swing) + 36 * slack * arc;
      continue;
    }
    // Curvature increases toward the end of the tentacle, like a spiral.
    const start = -.12 + 4.78 * Math.pow(u, 1.9);
    if (reach === 0) {
      const delay = u * (lower ? .22 : .16);
      const charge = smooth(clamp((load - delay) / (1 - delay), 0, 1));
      x += dir * Math.cos(start) * segment;
      y += sign * Math.sin(start) * segment;
      point.x = mix(point.x, x, charge);
      point.y = mix(point.y, y, charge);
      continue;
    }
    // Rotate successive joints out of the coil. Interpolating the positions
    // directly would fold the tip through the arm halfway through a sweep.
    const ex = endX - prevX, ey = endY - prevY;
    prevX = endX; prevY = endY;
    let end = Math.atan2(ey, ex);
    if (end - aimAngle > Math.PI) end -= Math.PI * 2;
    if (end - aimAngle < -Math.PI) end += Math.PI * 2;
    const swing = reach + (.5 - u) * reach * (1 - reach) * .5;
    const angle = mix(start, end, swing);
    const length = mix(segment, Math.hypot(ex, ey), swing);
    x += dir * Math.cos(angle) * length;
    y += sign * Math.sin(angle) * length;
    point.x = x;
    point.y = y;
  }
}

// Bend the original curves joint by joint. A travelling bend changes direction
// without stretching the arm, so the cups stay attached all the way to the tip.
const restArms = arms.map(arm => {
  const joints = [];
  const steps = Math.ceil(approxCubicLength(...arm.path));
  let prev = arm.path[0];
  for (let k = 1; k <= steps; k++) {
    const p = cubicPt(...arm.path, k / steps);
    joints.push([p[0] - prev[0], p[1] - prev[1]]);
    prev = p;
  }
  // Continue the tangent into the fine curling end.
  const [dx, dy] = joints.at(-1);
  const length = Math.hypot(dx, dy);
  for (let k = 0; k < 8; k++) joints.push([dx / length, dy / length]);
  return { ...arm, joints, r1: .68 };
});

export function bodyArms(mob, time, still = false, strikesOnly = false) {
  const attack = stroke(mob);
  const t = still ? 0 : time;
  const lag = still ? 0 : (.15 + (mob.submergeProgress ?? 0) * .08) / KRAKEN_PIXEL;
  const dragX = -clamp(mob.roamVx ?? 0, -100, 100) * lag;
  const dragY = -clamp(mob.roamVy ?? 0, -150, 150) * lag;
  const breath = Math.sin(t * 1.6 + .6);
  const surgeAge = SURGE_DURATION - (mob.surgeTime ?? 0);
  const fan = smooth(clamp((surgeAge - .95) / .62, 0, 1)) * smooth(clamp((mob.surgeTime ?? 0) / 1.1, 0, 1));
  const result = [];
  for (const [index, arm] of restArms.entries()) {
    const active = index === attack?.upper || index === attack?.lower;
    if (strikesOnly && !active) continue;
    let [x, y] = arm.path[0];
    const pixels = [{ x, y, t: 0 }];
    const phase = t * arm.speed * .8 + arm.phase;
    const flex = arm.amp * (mob.enraged ? .064 : .05);
    const bend = arm.curl + .9 * Math.sin(phase - 4.7);
    const side = Math.sign(arm.path[3][0]);
    for (let i = 0; i < arm.joints.length; i++) {
      const u = (i + 1) / arm.joints.length;
      const tip = clamp((u - .76) / .24, 0, 1);
      const wave = Math.sin(phase - u * 5.8) * flex * (.4 + u);
      const flare = arm.back ? -.28 : .88;
      const angle = wave + bend * tip * tip + side * (breath * .044 * (1 - u) - fan * flare * (1 - u * .6));
      const c = Math.cos(angle), s = Math.sin(angle);
      const [dx, dy] = arm.joints[i];
      x += dx * c - dy * s;
      y += dx * s + dy * c;
      pixels.push({ x: x + dragX * u * u, y: y + dragY * u * u, t: u });
    }
    if (active) poseStroke(pixels, arm, attack, index === attack.lower);
    result.push({ ...arm, pixels, active, upper: index === attack?.upper });
  }
  return result;
}

export function armRadius(r0, r1, t) {
  return r1 + (r0 - r1) * Math.pow(1 - t, 1.18);
}

function worldArm({ pixels, r0, r1 }) {
  return { points: pixels.map(({ x, y, t, radius }) => ({
    x: x * KRAKEN_PIXEL, y: y * KRAKEN_PIXEL, radius: (radius ?? armRadius(r0, r1, t)) * KRAKEN_PIXEL,
  })) };
}

export function strikeArms(mob) {
  return bodyArms(mob, mob.poseTime ?? 0, false, true).map(worldArm);
}

export function krakenPose(mob, time, still = false) {
  const body = [], strikes = [];
  for (const arm of bodyArms(mob, time, still)) {
    (arm.active ? strikes : body).push(worldArm(arm));
  }
  return { body, strikes };
}

// Keep derived geometry out of save games and multiplayer packets. Only
// sample it when an attack or pointer query actually needs the silhouette.
const hitCache = new WeakMap();
export function combatSegments(mob) {
  if (mob.kind !== 'kraken') return mob.segments?.length ? mob.segments : null;
  const cached = hitCache.get(mob);
  if (cached && cached.time === mob.poseTime && cached.x === mob.x && cached.y === mob.y &&
      cached.release === mob.armRelease && cached.mode === mob.attackMode && cached.reach === mob.tentacleReach && cached.target === mob.tentacleTarget && cached.windup === mob.windup) {
    return cached.parts;
  }
  const { body, strikes } = krakenPose(mob, mob.poseTime ?? 0);
  const parts = [
    { x: mob.x + 48, y: mob.y - 216, radius: 72 },
    { x: mob.x + 88, y: mob.y - 184, radius: 62 },
    { x: mob.x, y: mob.y - 152, radius: 54 },
    { x: mob.x + 46, y: mob.y - 144, radius: 44 },
  ];
  for (const arm of [...body, ...strikes]) {
    let last;
    for (const p of arm.points) {
      if (last && Math.hypot(p.x - last.x, p.y - last.y) < Math.max(6, last.radius * .85) && p !== arm.points.at(-1)) continue;
      parts.push({ x: mob.x + p.x, y: mob.y + p.y, radius: p.radius + 2 });
      last = p;
    }
  }
  hitCache.set(mob, { time: mob.poseTime, mode: mob.attackMode, release: mob.armRelease, x: mob.x, y: mob.y, reach: mob.tentacleReach, target: mob.tentacleTarget, windup: mob.windup, parts });
  return parts;
}
