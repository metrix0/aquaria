import { MATERIAL } from './content.js';
import { mobSpec } from './gameplay/mobs.js';
import { tileAt, treeAt, waterTileAt } from './world.js';
import { JUNGLE_ISLAND, TILE, WEST_EXTENSION, clamp, groundAt, noise } from './world/generation.js';
import { inRootGrove } from './world/island-cave.js';
import { currentAt } from './world/immersion.js';

// Index by horizontal reach so a grove of hundreds of blades only checks nearby bodies.
export function plantMotion(world, camera, player, peers, time, conditions, still) {
  if (still) return () => 0;
  const bands = new Map();
  function add(actor, y, radius) {
    const vx = actor.dx || 0, vy = actor.dy || 0;
    if (Math.abs(vx) + Math.abs(vy) < 3 || y < camera.y - 64 || y > camera.y + camera.height + 64 ||
        actor.x < camera.x - 64 || actor.x > camera.x + camera.width + 64) return;
    const body = { x: actor.x - clamp(vx * .07, -9, 9), y, vx, vy, radius };
    for (let i = Math.floor((body.x - radius) / 64); i <= Math.floor((body.x + radius) / 64); i++) {
      if (!bands.has(i)) bands.set(i, []);
      bands.get(i).push(body);
    }
  }
  add(player, player.y + player.height * .7, 26);
  for (const peer of peers) add(peer, peer.y + peer.height * .7, 26);
  for (const mob of world.mobs ?? []) {
    if (mob.health <= 0 || mob.respawn > 0 || mob.dying || mob.x < camera.x - 64 ||
        mob.x > camera.x + camera.width + 64 || mob.y < camera.y - 100 || mob.y > camera.y + camera.height + 100) continue;
    const spec = mobSpec(mob);
    if (spec) add(mob, mob.y + spec.centerY, clamp(12 + spec.width * .65, 16, 48));
  }
  const wind = (conditions.rainSlope || 0) * (conditions.rain || 0) * 4;
  return (x, y, length, exposed = false) => {
    const wave = Math.sin(time * 1.8 + x * .047 + y * .019);
    let bend = wave * .095 + (exposed ? wind * (.22 + wave * .08) : 0);
    if (!exposed && waterTileAt(world, Math.floor(x/TILE), Math.floor((y-Math.sign(length))/TILE)))
      bend += currentAt(x,y,time)*.32;
    const nearby = bands.get(Math.floor(x / 64));
    if (nearby) for (const body of nearby) {
      const dx = x - body.x, dy = y - length * .4 - body.y;
      const weight = 1 - (dx * dx + dy * dy) / (body.radius * body.radius);
      if (weight > 0) bend += weight * weight *
        clamp((body.vx + Math.sign(dx) * Math.abs(body.vy) * .6) / 130, -.85, .85);
    }
    return clamp(bend, -.88, .88) * Math.min(length, 15);
  };
}

// Signed height supports both hanging tendrils and upright blades.
export function drawStem(rect, x, y, height, width, bend, color) {
  const rise = Math.max(1, Math.round(Math.abs(height) - Math.abs(bend) * .34));
  const steps = Math.min(rise - 1, Math.abs(Math.round(bend)));
  if (!steps) return rect(x, height < 0 ? y : y - rise, width, rise, color);
  for (let i = 0; i <= steps; i++) {
    const bottom = Math.round(rise * i / (steps + 1));
    const top = Math.round(rise * (i + 1) / (steps + 1));
    rect(x + Math.sign(bend) * i, height < 0 ? y + bottom : y - top, width, top - bottom, color);
  }
}

// Fixed world cells keep motes stable through camera pans, zooms and resizes.
export function drawMotes(rect, world, camera, player, time, conditions) {
  const cell = 56;
  const speed = Math.min(1, Math.hypot(player.dx, player.dy) / 90);
  for (let i = Math.floor((camera.x - 36) / cell); i <= (camera.x + camera.width + 36) / cell; i++) {
    for (let j = Math.floor((camera.y - 36) / cell); j <= (camera.y + camera.height + 36) / cell; j++) {
      const seed = noise(i, j, 712);
      const phase = time * (.48 + seed * .4) + seed * 36;
      let x = (i + noise(i, j, 713)) * cell + Math.sin(phase) * 13;
      let y = (j + noise(i, j, 714)) * cell + Math.sin(phase * .73) * 9;
      const dx = x - player.x, dy = y - player.y - player.height / 2;
      const distance = Math.hypot(dx, dy);
      if (distance < 36 && speed > 0) {
        const push = speed * (1 - distance / 36) * 16 / Math.max(1, distance);
        x += dx * push;
        y += dy * push;
      }
      const tx = Math.floor(x / TILE), ty = Math.floor(y / TILE);
      if (tileAt(world, tx, ty)) continue;
      const column = tx - WEST_EXTENSION;
      const shimmer = Math.cos(phase * 1.8) > .4;
      if (waterTileAt(world, tx, ty)) {
        const drift = x + currentAt(x,y,time)*14;
        if (waterTileAt(world, Math.floor(drift/TILE), ty)) x = drift;
        rect(x, y, seed > .73 ? 2 : 1, 1, shimmer ? '#c3faf5a6' : '#99dfdb62');
      } else if (!world.grid && inRootGrove(column, ty)) {
        if (shimmer) rect(x - 1, y - 1, 4, 4, '#ffc55529');
        rect(x, y, 2, 2, shimmer ? '#ffdf85ed' : '#ecc463a0');
      } else if (world.grid || ty >= groundAt(tx)) {
        rect(x, y, 1, seed > .85 ? 2 : 1, shimmer ? '#ffe6b480' : '#e9d9c247');
      } else if (groundAt(tx) - ty <= 9 && conditions.rain < .35) {
        const jungle = Math.abs(column - JUNGLE_ISLAND.center) <= JUNGLE_ISLAND.halfWidth;
        if (jungle || seed > .55) rect(x, y, shimmer ? 2 : 1, 1, jungle ? '#def488be' : '#fff1af99');
      }
    }
  }
}

// Short-lived cosmetic events belong to the renderer, never to saves or network snapshots.
export function createGroundEffects() {
  const events = [];
  let lastWorld, lastTime, lastX, lastY, grounded, lastSwing;
  let travel = 0, side = 1;
  return function draw(rect, world, player, time, swing, still) {
    const feet = player.y + player.height;
    const distance = Math.abs(player.x - lastX);
    if (still || world !== lastWorld || time < lastTime || time - lastTime > .5 ||
        distance > 48 || Math.abs(feet - lastY) > 48) {
      events.length = 0;
      travel = 0;
      grounded = player.grounded;
    } else if (time > lastTime && player.grounded) {
      travel += distance;
      if (!grounded || travel >= 13) {
        const tx = Math.floor(player.x / TILE), ty = Math.floor((feet + 1) / TILE);
        const material = tileAt(world, tx, ty);
        if (material === MATERIAL.sand || material === MATERIAL.soil) {
          events.push({ x: player.x, y: ty * TILE, tx, ty, material, side, start: time,
            wet: waterTileAt(world, tx, ty - 1), landing: !grounded });
          side *= -1;
        }
        travel %= 13;
      }
    } else if (!player.grounded) travel = 0;
    if (!still && swing && swing.phase >= .45 && swing !== lastSwing) {
      lastSwing = swing;
      const tree = treeAt(world, swing.tx, swing.ty);
      if (tree) events.push({ leaves: true, x: tree.x + tree.direction * 12, y: tree.y - tree.height, start: time });
    }
    lastWorld = world;
    lastTime = time;
    lastX = player.x;
    lastY = feet;
    grounded = player.grounded;
    while (events.length > 20 || (events.length && time - events[0].start > 2.2)) events.shift();
    for (const event of events) {
      const { x, y, wet, landing, material, tx, ty } = event;
      const age = time - event.start;
      if (event.leaves) {
        for (let i = 0; i < 5; i++) {
          const t = age * (.55 + i * .045);
          if (t >= 1) continue;
          const lx = x + (i - 2) * 7 + Math.sin(i + t * 10) * 8, ly = y + t * 68;
          if (tileAt(world, Math.floor(lx / TILE), Math.floor(ly / TILE))) continue;
          rect(lx, ly, 3, 2, t < .8 ? '#82a952' : '#82a95275');
          rect(lx + Math.sign(Math.cos(t * 12)), ly - 1, 2, 1, '#c4d87599');
        }
        continue;
      }
      if (tileAt(world, tx, ty) !== material || tileAt(world, tx, ty - 1)) continue;
      const sand = material === MATERIAL.sand;
      if (sand && !wet) {
        const px = clamp(Math.round(x + event.side * 2), tx * TILE, (tx + 1) * TILE - 4);
        rect(px, y + 1, 4, 1, age < 1 ? '#71433285' : age < 1.7 ? '#71433250' : '#71433225');
      }
      const t = age / (wet ? 1 : .46);
      if (t >= 1) continue;
      for (let i = 0; i < (landing ? 10 : 3); i++) {
        const spread = (i % 2 ? -1 : 1) * (4 + noise(tx, ty, i) * (landing ? 16 : 8));
        const px = x + t * spread, py = y - 2 - (wet ? t : 4 * t * (1 - t)) * (3 + i * 1.2);
        if (tileAt(world, Math.floor(px / TILE), Math.floor(py / TILE))) continue;
        rect(px, py, wet ? 3 : 2, wet ? 2 : 1,
          sand ? (t < .6 ? '#f5d698a6' : '#f5d69850') : (t < .6 ? '#b9946daa' : '#b9946d55'));
      }
    }
  };
}
