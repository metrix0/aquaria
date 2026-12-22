// Control points in world pixels relative to the Kraken. Each arm curls back
// on itself so the thin tips can trail the heavier muscle at the base.
const arms = [
  { rear: true, side: 1, radius: 24, path: [[-24,-117],[-104,-158],[-129,-220],[-118,-269],[-145,-296],[-165,-286],[-159,-268]] },
  { rear: true, side: -1, radius: 26, path: [[32,-126],[127,-163],[166,-218],[164,-261],[139,-274],[124,-257],[135,-244]] },
  { rear: true, side: -1, radius: 24, path: [[36,-108],[123,-96],[196,-126],[227,-185],[212,-221],[190,-217],[186,-198]] },
  { rear: true, side: 1, radius: 21, path: [[-20,-105],[-98,-111],[-174,-155],[-199,-212],[-179,-233],[-164,-226],[-164,-211]] },
  { side: -1, radius: 28, path: [[-27,-110],[-91,-77],[-173,-84],[-226,-135],[-254,-130],[-259,-99],[-237,-87],[-228,-99]] },
  { side: 1, radius: 28, path: [[24,-114],[99,-63],[179,-46],[229,-72],[253,-55],[248,-24],[223,-19],[217,-33]] },
  { side: -1, radius: 30, path: [[-13,-101],[-45,-53],[-113,-9],[-171,-20],[-187,-50],[-171,-66],[-153,-57],[-155,-44]] },
  { side: 1, radius: 27, path: [[14,-101],[23,-49],[82,12],[143,21],[168,-4],[152,-24],[134,-20],[132,-7]] },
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

function idleArm(arm, index, mob, time, still) {
  const phase = time * 1.55 + index * 2.4;
  const path = arm.path.map(([x, y], i) => {
    const u = i / (arm.path.length - 1);
    const lag = still ? 0 : u * .17;
    const wave = phase - u * 3.7;
    // A slow contraction draws the arms inward as the mantle expands.
    const sweep = still ? 0 : Math.sin(time * 1.65 - u * 2.4) * u;
    const flex = still ? 0 : u * (mob.enraged ? 23 : 17);
    // Roll each tip around its own bend, with a delay along the last joints.
    const [pivotX, pivotY] = arm.path[arm.path.length - 3];
    const angle = still ? 0 : Math.max(0, u - .65) * 1.85 * Math.sin(phase - u * 4);
    const turnX = (x - pivotX) * (Math.cos(angle) - 1) - (y - pivotY) * Math.sin(angle);
    const turnY = (y - pivotY) * (Math.cos(angle) - 1) + (x - pivotX) * Math.sin(angle);
    return [
      x + turnX + flex * Math.sin(wave) - x * sweep * .055 - (mob.roamVx || 0) * lag,
      y + turnY + flex * Math.cos(wave * .8 + index) + sweep * 9 - (mob.roamVy || 0) * lag,
    ];
  });
  return { rear: arm.rear, side: arm.side, points: sample(path, arm.radius) };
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
  else if (launching) coil = Math.max(0, 1 - reach * 3) ** 2;
  if (!coil && reach < .015) return [];
  return (tackle ? [-1, 1] : [-1]).map(side => {
    const bend = side * Math.min(18, length * reach * .11);
    const path = [[x,y]];
    const curl = tackle ? [[55,25],[110,48],[135,13],[102,8]] : [[69,19],[117,81],[99,127],[75,109]];
    for (let i = 0; i < curl.length; i++) {
      const u = (i + 1) / curl.length;
      const wave = Math.sin(u * Math.PI) * bend;
      path.push([
        x + dx * u * reach - dy / length * wave + dir * curl[i][0] * coil,
        y + dy * u * reach + dx / length * wave + side * curl[i][1] * coil,
      ]);
    }
    return { side: side * dir, points: sample(path, tackle ? 16 : 19, tackle ? 4 : 7) };
  });
}

export function krakenPose(mob, time, still = false) {
  const body = arms.map((arm, i) => idleArm(arm, i, mob, time, still));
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
    { x: mob.x + 22, y: mob.y - 197, radius: 76 },
    { x: mob.x - 5, y: mob.y - 142, radius: 69 },
    { x: mob.x + 51, y: mob.y - 154, radius: 48 },
    { x: mob.x - 70, y: mob.y - 200, radius: 24 },
    { x: mob.x + 103, y: mob.y - 204, radius: 24 },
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
