import { clamp } from '../../world/generation.js';

export const KRAKEN_PIXEL = 4;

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

function spline(a, b, c, d, t) {
  const v = (c - a) * .5;
  const w = (d - b) * .5;
  return b + t * (v + t * (3 * (c - b) - 2 * v - w + t * (2 * (b - c) + v + w)));
}

function sample(path, radius, tip = 2) {
  const points = [];
  const last = path.length - 1;
  for (let i = 0; i < last; i++) {
    const a = path[Math.max(0, i - 1)], b = path[i], c = path[i + 1], d = path[Math.min(last, i + 2)];
    const steps = Math.max(4, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / 7));
    for (let j = 0; j < steps; j++) {
      const t = j / steps;
      points.push({
        x: spline(a[0], b[0], c[0], d[0], t),
        y: spline(a[1], b[1], c[1], d[1], t),
        radius: mix(radius, tip, Math.pow((i + t) / last, .8)),
      });
    }
  }
  points.push({ x: path[last][0], y: path[last][1], radius: tip });
  return points;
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

// Scale sampling density with the control polygon to keep the pixel stroke continuous.
function approxCubicLength(p0, p1, p2, p3) {
  return (
    Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) +
    Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) +
    Math.hypot(p3[0] - p2[0], p3[1] - p2[1])
  );
}

export function sampleFluidArm(p0, p1, p2, p3, {
  steps = 0,
  time = 0,
  phase = 0,
  speed = 2.0,
  amp = 4.6,
  dragX = 0,
  dragY = 0,
  enraged = false,
} = {}) {
  const s = speed * 0.75;
  const a = amp * (enraged ? 1 : 0.8);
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

export function bodyArms(mob, time, still = false) {
  const t = still ? 0 : time;
  const lag = still ? 0 : (.15 + (mob.submergeProgress ?? 0) * .08) / KRAKEN_PIXEL;
  const dragX = -clamp(mob.roamVx ?? 0, -100, 100) * lag;
  const dragY = -clamp(mob.roamVy ?? 0, -150, 150) * lag;
  const breath = Math.sin(t * 1.6 + .6);
  return restArms.map(arm => {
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
      const angle = wave + bend * tip * tip + side * breath * .044 * (1 - u);
      const c = Math.cos(angle), s = Math.sin(angle);
      const [dx, dy] = arm.joints[i];
      x += dx * c - dy * s;
      y += dx * s + dy * c;
      pixels.push({ x: x + dragX * u * u, y: y + dragY * u * u, t: u });
    }
    return { ...arm, pixels };
  });
}

export function armRadius(r0, r1, t) {
  return r1 + (r0 - r1) * Math.pow(1 - t, 1.18);
}

export const KRAKEN_TENTACLE_ROOT = Object.freeze({ x: -8, y: -96 });

// A lash winds up beside the cheek and straightens along the locked strike.
// The tip follows the simulation exactly, including the grip and withdrawal.
export function strikeArms(mob) {
  const tackle = mob.attackMode === 'tackle';
  const winding = mob.windup > 0;
  const releasing = mob.armRelease > 0;
  const aim = winding ? mob.aim : mob.tentacleTarget;
  if (!aim || (!tackle && mob.attackMode !== 'grab' && !releasing)) return [];
  const { x, y } = KRAKEN_TENTACLE_ROOT;
  const reach = releasing ? Math.sin(mob.armRelease / .32 * Math.PI / 2) : Math.max(0, mob.tentacleReach || 0);
  const dx = aim.x - mob.x - x, dy = aim.y - mob.y - y;
  const length = Math.hypot(dx, dy) || 1;
  const dir = dx < 0 ? -1 : 1;
  const loading = winding ? 1 - mob.windup / (mob.windupTotal || (tackle ? .52 : .75)) : 1;
  const launching = tackle ? mob.actionTime > .33 : mob.actionTime > 1.3;
  let coil = 0;
  if (winding) coil = Math.sin(Math.max(0, loading) * Math.PI / 2);
  else if (launching) {
    // Transfer the windup's curve into the lash over the entire extension.
    coil = 1 - reach * reach * (3 - 2 * reach);
  }
  if (!coil && reach < .015) return [];
  return (tackle ? [-1, 1] : [-1]).map(side => {
    const bend = side * Math.min(tackle ? 21 : 30, length * reach * .14);
    const path = [[x,y]];
    const curl = tackle
      ? [[48,26],[96,48],[130,40],[140,17],[126,5],[108,9]]
      : [[51,9],[102,37],[128,81],[116,116],[88,124],[76,105]];
    for (let i = 0; i < curl.length; i++) {
      const u = (i + 1) / curl.length;
      const wave = Math.sin(u * Math.PI) * bend * (tackle ? 1 : Math.cos(u * Math.PI) * 1.4);
      const unwind = coil * (1 - reach * (1 - u));
      // Swing beside the face before curling up, keeping the eyes clear.
      const sweep = unwind * (1 + .65 * (1 - unwind));
      path.push([
        x + dx * u * reach - dy / length * wave + dir * curl[i][0] * sweep,
        y + dy * u * reach + dx / length * wave + side * curl[i][1] * unwind,
      ]);
    }
    const thickness = Math.min(1, (coil + reach) * 4);
    return { side: side * dir, points: sample(path, (tackle ? 16 : 19) * thickness, (tackle ? 4 : 7) * thickness) };
  });
}

export function krakenPose(mob, time, still = false) {
  const body = bodyArms(mob, time, still).map(({ pixels, r0, r1 }) => ({
    points: pixels.map(({ x, y, t }) => ({
      x: x * KRAKEN_PIXEL, y: y * KRAKEN_PIXEL, radius: armRadius(r0, r1, t) * KRAKEN_PIXEL,
    })),
  }));
  const strikes = strikeArms(mob);
  return { body, strikes };
}

// Keep derived geometry out of save games and multiplayer packets. Only
// sample it when an attack or pointer query actually needs the silhouette.
const hitCache = new WeakMap();
export function combatSegments(mob) {
  if (mob.kind !== 'kraken') return mob.segments?.length ? mob.segments : null;
  const cached = hitCache.get(mob);
  if (cached && cached.time === mob.poseTime && cached.x === mob.x && cached.y === mob.y &&
      cached.release === mob.armRelease && cached.reach === mob.tentacleReach && cached.target === mob.tentacleTarget && cached.windup === mob.windup) {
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
  hitCache.set(mob, { time: mob.poseTime, release: mob.armRelease, x: mob.x, y: mob.y, reach: mob.tentacleReach, target: mob.tentacleTarget, windup: mob.windup, parts });
  return parts;
}
