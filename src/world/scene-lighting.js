import { solidAt } from '../world.js';
import { SPELLS } from '../spells.js';
import { TILE, clamp } from './generation.js';

// Use the same hues as the spells and enemy projectiles. Non-luminous shots
// (arrows, webbing, etc.) never become light sources.
const magic = {
  'temple-bolt': '#63efab', 'temple-wave': '#58eca2', 'temple-orb': '#63efab',
  'shaman-skull': '#72ea8c', 'scholar-bolt': '#bc8dff', 'scholar-orb': '#bc8dff',
  'neurotoxin-cloud': '#b879ec',
};
const MAX_LIGHTS = 12;

export function movingLights(world, arrows, bounds, time) {
  const lights = [];
  function add(actor, color, radius, power) {
    const { x, y } = actor;
    if (!color || !Number.isFinite(x) || !Number.isFinite(y) || !(power > 0) || lights.length >= MAX_LIGHTS ||
        x + radius < bounds.left * TILE || x - radius > bounds.right * TILE ||
        y + radius < bounds.top * TILE || y - radius > bounds.bottom * TILE) return;
    // Close volleys should not bleach the scene or multiply the ray budget.
    if (lights.some(l => l.color === color && (l.x-x)**2 + (l.y-y)**2 < 32**2)) return;
    lights.push({ x, y, color, radius, power });
  }
  for (const shot of arrows) {
    const color = SPELLS[shot.spell ?? shot.spellFx]?.color;
    if (shot.spellFx) add(shot, color, 86, .48 * clamp(shot.life / shot.duration, 0, 1));
    else add(shot, color, 70, .36);
  }
  for (const shot of world.projectiles ?? []) add(shot, magic[shot.kind], 60, .27);
  for (const mob of world.mobs ?? []) {
    if (mob.health <= 0 || mob.respawn > 0) continue;
    if (mob.kind === 'jellyfish') {
      const active = mob.shock > 0 || mob.windup > 0;
      add(mob, '#72dafa', active ? 70 : 44, active ? .32 : .13 + .025 * Math.sin(3*time + (mob.phase ?? 0)));
    } else if (mob.enemyType?.name === 'Lanternfish') {
      add(mob, '#a3ffd2', 52, .19 * clamp((mob.remainingLife ?? 2) / 2, 0, 1));
    } else if (mob.kind === 'ghost') add(mob, '#77e1d6', 52, .12);
  }
  for (const light of lights) {
    let overlap = 0;
    for (const other of lights) {
      if (other !== light) overlap += Math.max(0, 1 - Math.hypot(other.x-light.x, other.y-light.y)/other.radius);
    }
    light.power /= 1 + overlap;
  }
  return lights;
}

// Return the distance (in pixels) along a unit ray to the first solid face.
// Step at grid crossings so very thin corners and closed doors cast shadows.
export function rayLength(blocked, x, y, dx, dy, radius) {
  let tx = Math.floor(x / TILE), ty = Math.floor(y / TILE);
  const stepX = Math.sign(dx), stepY = Math.sign(dy);
  const strideX = dx ? TILE / Math.abs(dx) : Infinity;
  const strideY = dy ? TILE / Math.abs(dy) : Infinity;
  let nextX = dx ? ((tx + Number(dx > 0)) * TILE - x) / dx : Infinity;
  let nextY = dy ? ((ty + Number(dy > 0)) * TILE - y) / dy : Infinity;
  let distance = 0;
  while (distance < radius) {
    if (blocked(tx, ty)) return distance;
    distance = Math.min(nextX, nextY);
    if (distance >= radius) break;
    if (Math.abs(nextX-nextY) < 1e-7) {
      if (blocked(tx+stepX, ty) && blocked(tx, ty+stepY)) return distance;
      tx += stepX;
      ty += stepY;
      nextX += strideX;
      nextY += strideY;
    } else if (nextX < nextY) {
      tx += stepX;
      nextX += strideX;
    } else {
      ty += stepY;
      nextY += strideY;
    }
  }
  return radius;
}

const directions = Array.from({ length: 128 }, (_, i) => {
  const angle = i * Math.PI / 64;
  return [Math.cos(angle), Math.sin(angle)];
});

export function drawMovingLights(ctx, lights, world, player) {
  if (!lights.length) return;
  // Memoize collision queries for rays crossing the same tiles.
  const reach = Math.ceil(Math.max(...lights.map(light => light.radius)) / TILE);
  const stride = 2 * reach + 1;
  const mask = new Uint8Array(stride * stride);
  for (const {x, y, radius, color, power} of lights) {
    const left = Math.floor(x/TILE)-reach, top = Math.floor(y/TILE)-reach;
    mask.fill(0);
    const blocked = (tx, ty) => {
      const i = (ty-top)*stride + tx-left;
      if (!mask[i]) mask[i] = solidAt(world, tx, ty, player) ? 2 : 1;
      return mask[i] === 2;
    };
    ctx.save();
    ctx.beginPath();
    for (let i = 0; i < directions.length; i++) {
      const [dx, dy] = directions[i];
      // Let a narrow rim of the hit surface catch the light.
      const d = rayLength(blocked, x, y, dx, dy, radius) + 3;
      const px = Math.round(x + dx*d), py = Math.round(y + dy*d);
      if (!i) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.clip();
    const g = ctx.createRadialGradient(x, y, 0, x, y, radius);
    g.addColorStop(0, color);
    g.addColorStop(.23, color + 'a8');
    g.addColorStop(.6, color + '37');
    g.addColorStop(1, color + '00');
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = power;
    ctx.fillStyle = g;
    ctx.fillRect(x-radius, y-radius, radius*2, radius*2);
    ctx.restore();
  }
}

// Cast shadows stay on the supporting surface and fade as the caster rises.
export function groundShadow(ctx, world, player, lights, conditions, x, feet, width, height, outdoor) {
  let strength = outdoor ? (1 - conditions.darkness) * (1 - conditions.rain) * .21 : 0;
  let slope = ((conditions.skyProgress ?? .5) - .5) * 1.6;
  for (const light of lights) {
    const dx = x - light.x, dy = feet - light.y;
    const distance = Math.hypot(dx, dy);
    const local = light.power * (1 - distance/light.radius);
    if (dy <= 0 || local <= strength) continue;
    const blocked = (tx, ty) => solidAt(world, tx, ty, player);
    if (rayLength(blocked, light.x, light.y, dx/distance, dy/distance, distance) < distance - 1) continue;
    strength = local;
    slope = clamp(dx / dy, -1, 1);
  }
  if (!strength) return;

  const radius = width * .55;
  const maxGap = TILE * 2;
  const supports = (col, row) => solidAt(world, col, row, player) && !solidAt(world, col, row - 1, player);
  let row = Math.ceil((feet - 1) / TILE);
  let col, distance;
  for (; row * TILE - feet < maxGap; row++) {
    distance = radius;
    for (let tx = Math.floor((x - radius) / TILE); tx * TILE < x + radius; tx++) {
      const offset = Math.max(0, tx * TILE - x, x - (tx + 1) * TILE);
      if (offset < distance && supports(tx, row)) {
        col = tx;
        distance = offset;
      }
    }
    if (col !== undefined) break;
  }
  if (col === undefined) return;
  const contact = clamp(1 - (row * TILE - feet) / maxGap, 0, 1) ** 2 * (1 - distance / radius);
  if (!contact) return;
  const length = Math.round(slope * height * .65);
  const start = Math.round(x - radius) + Math.min(0, length);
  const end = Math.round(x + radius) + Math.max(0, length);
  let left = start, right = end;
  for (let tx = col-1; tx*TILE+TILE > left; tx--) {
    if (!supports(tx, row)) left = (tx+1)*TILE;
  }
  for (let tx = col+1; tx*TILE < right; tx++) {
    if (!supports(tx, row)) right = tx*TILE;
  }
  if (right <= left) return;
  ctx.save();
  const shade = ctx.createLinearGradient(start, 0, end, 0);
  shade.addColorStop(0, '#09132600');
  shade.addColorStop(clamp((x - start) / (end - start), .15, .85), '#091326');
  shade.addColorStop(1, '#09132600');
  ctx.fillStyle = shade;
  ctx.globalAlpha = strength * contact;
  ctx.fillRect(left, row*TILE, right-left, 2);
  ctx.globalAlpha *= .4;
  if (right-left > 4) ctx.fillRect(left+2, row*TILE+2, right-left-4, 1);
  ctx.restore();
}
