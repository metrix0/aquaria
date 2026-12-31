import { inWater } from './world.js';
import { nearbyShake } from './gameplay/screen-shake.js';

const MAX_CONTACTS = 12;
const LIFE = .32;

export function incomingContact(player, previousHealth, previousHurt) {
  if (!(player.hurt > previousHurt && player.health < previousHealth)) return null;
  return {
    x: player.x, y: player.y + player.height / 2, incoming: true,
    angle: Math.atan2(player.dy, player.dx || -player.facing),
    heavy: previousHealth - player.health >= 12,
  };
}

// Use the mob's existing hit flash clock, including in co-op snapshots.
export function drawMobDamage(ctx, rect, mob, barX, barY, width, reducedMotion) {
  if (!(mob.hurt > 0 && mob.hitLoss > 0)) return;
  const t = Math.max(0, 1 - mob.hurt / LIFE);
  const fill = Math.ceil(width * mob.health / mob.maxHealth);
  const trail = Math.ceil(width * Math.min(1, (mob.health + mob.hitLoss * (1 - t * t)) / mob.maxHealth));
  if (trail > fill) rect(barX + fill, barY, trail - fill, 2, '#ffda92');
  if (typeof ctx.fillText !== 'function') return;
  const text = String(Math.round(mob.hitLoss * 10) / 10);
  const y = barY - (mob.poison > 0 ? 14 : 5) - (reducedMotion ? 0 : Math.round(t * (2 - t) * 7));
  ctx.save();
  ctx.globalAlpha *= Math.min(1, (1 - t) * 4);
  ctx.font = 'bold 9px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#141c29';
  ctx.strokeText?.(text, 0, y);
  ctx.fillStyle = '#ffe6a5';
  ctx.fillText(text, 0, y);
  ctx.restore();
}

export function createCombatFeedback(shake, reducedMotion) {
  const contacts = [];
  let nextKick, held, pose, release;
  function clear() {
    contacts.length = 0;
    nextKick = release = -Infinity;
    held = pose = null;
  }
  clear();

  function hit(contact, game, camera, time) {
    const { x, y, angle, heavy, melee, blocked, incoming } = contact;
    if (!Number.isFinite(x) || !Number.isFinite(y) ||
        x < camera.x - 40 || x > camera.x + camera.width + 40 ||
        y < camera.y - 40 || y > camera.y + camera.height + 40) return;
    if (contacts.length === MAX_CONTACTS) contacts.shift();
    contacts.push({ x, y, angle, start: time, heavy,
      water: !reducedMotion && heavy && inWater(game.world, x, y),
      color: incoming ? '#ff816c' : blocked ? '#b5cced' : melee ? '#ffc373' : '#7feaff' });
    if (reducedMotion || time < nextKick || !(heavy || melee || incoming)) return;
    const impulse = nearbyShake({
      angle, intensity: heavy ? 2.8 : 1.5, duration: heavy ? .16 : .11, frequency: 49,
    }, x, y, game.player);
    if (!impulse) return;
    shake.trigger(impulse);
    nextKick = time + .095;
    // Hold only the visible weapon pose. The simulation, inputs and peers keep ticking.
    if (melee && game.attack?.hitMobs) {
      held = game.attack;
      pose = { ...held };
      release = time + (heavy ? .048 : .032);
    }
  }

  function update(time) {
    while (contacts.length && time - contacts[0].start >= LIFE) contacts.shift();
    if (time >= release) held = pose = null;
  }
  return { clear, hit, update, contacts, attack: attack => held && attack === held ? pose : attack };
}

// World-space pixel marks. No offscreen buffers or per-particle simulation.
export function drawContacts(ctx, contacts, time, reducedMotion) {
  if (!contacts?.length) return;
  ctx.save();
  for (const hit of contacts) {
    const { angle, color, heavy, water } = hit;
    const x = Math.round(hit.x), y = Math.round(hit.y);
    const t = Math.min(1, (time - hit.start) / LIFE);
    if (t < .38) {
      const size = reducedMotion ? 2 : Math.ceil((heavy ? 10 : 7) * (1 - t * 2));
      ctx.globalAlpha = 1 - t * 1.8;
      ctx.fillStyle = color;
      ctx.fillRect(x - size, y - 1, size * 2 + 1, 3);
      ctx.fillRect(x - 1, y - size, 3, size * 2 + 1);
      ctx.fillStyle = '#fffde1';
      ctx.fillRect(x - size, y, size * 2 + 1, 1);
      ctx.fillRect(x, y - size, 1, size * 2 + 1);
    }
    if (reducedMotion) continue;
    const ease = t * (2 - t);
    const count = heavy ? 9 : 5;
    ctx.globalAlpha = 1 - t * t;
    for (let i = 0; i < count; i++) {
      const a = angle + (i / (count - 1) - .5) * 2.55;
      const dx = Math.cos(a), dy = Math.sin(a);
      const reach = 3 + ease * ((heavy ? 22 : 13) + (i * 7) % 11);
      const drop = (water ? -7 : 9) * t * t;
      ctx.fillStyle = i % 2 ? color : '#fff8d7';
      for (let j = 0; j < 4 * (1 - t); j++) {
        ctx.fillRect(x + Math.round(dx * (reach - j)), y + Math.round(dy * (reach - j) + drop), 1, 1);
      }
    }
    if (water) {
      ctx.fillStyle = '#b1faff';
      ctx.globalAlpha = .78 * (1 - t);
      const radius = 4 + 32 * ease;
      for (let i = 0; i < 48; i++) {
        if (i % 6 === 0) continue;
        const a = i * Math.PI / 24;
        ctx.fillRect(x + Math.round(Math.cos(a) * radius), y + Math.round(Math.sin(a) * radius * .66), 2, 1);
      }
    }
  }
  ctx.restore();
}
