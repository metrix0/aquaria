import { WATER } from '../world/generation.js';
import { collides } from './player.js';
import { damageMob, isOrdinaryEnemy, mobSpec } from './mobs.js';
import { spellLineClear, spellVisual } from './spell-combat.js';

const HOURGLASS = 'hourglass-of-regret';

// Only keep a short history in this life and zone. Never rewind loot, timers or lives.
function remember(game) {
  const p = game.player;
  if (p.flightOrigin || p.health <= 0 || !game.inventory.count(HOURGLASS)) {
    p.rewindHistory = null;
    return;
  }
  const history = p.rewindHistory ??= [];
  if (history.length && history[0].zone !== game.zone) history.length = 0;
  if (history.length && game.elapsed - history.at(-1).time < .095) return;
  history.push({ zone: game.zone, time: game.elapsed, x: p.x, y: p.y, height: p.height, health: p.health });
  while (history.length > 1 && history[1].time <= game.elapsed - 4 + 1e-8) history.shift();
}

export function rewind(game) {
  const p = game.player, past = p.rewindHistory?.[0];
  const remaining = game.rewindReadyAt - game.elapsed;
  if (remaining > 0) return { message: 'Hourglass recharging · ' + Math.ceil(remaining) + 's' };
  if (p.downed || p.flightOrigin || p.isSailingOnRaft || game.world.gatekeeperGrab)
    return { message: 'Cannot rewind right now.' };
  if (!past || past.zone !== game.zone || game.elapsed - past.time < 3.999 || game.elapsed - past.time > 4.2)
    return { message: 'The hourglass needs four seconds of memories.' };
  if (collides(game.world, past.x, past.y, past.height)) return { message: 'The way back is blocked.' };
  spellVisual(game, 'beam', p.x, p.y + 10, 0, '#ffe6a2', past.x, past.y + 10);
  Object.assign(p, { x: past.x, y: past.y, height: past.height, health: past.health, dx: 0, dy: 0,
    fallDistance: 0, hook: null, climb: null, grounded: false, rewindHistory: null });
  game.rewindReadyAt = game.elapsed + 90;
  game.dirty = true;
  return { message: 'Time rewound four seconds.' };
}

export function spendScarab(game) {
  const p = game.player;
  if (p.addons?.chest !== 'scarab-brooch') return false;
  game.progress.addons.chest = p.addons.chest = null;
  p.health = Math.max(15, p.health);
  p.oxygen = Math.max(5, p.oxygen);
  p.hurt = 1.5;
  game.effects.push({ x: p.x, y: p.y + 12, count: 24, spread: 65, color: '#fbd36d', inventoryChanged: true });
  game.dirty = true;
  return true;
}

export function sunStrike(game, mob) {
  if (!game.relicNight || !(game.sunCharge >= 1)) return;
  game.sunCharge -= 1;
  game.player.solarPips = Math.floor(game.sunCharge);
  game.dirty = true;
  game.effects.push({ x: mob.x, y: mob.y + mobSpec(mob).centerY, count: 12, spread: 50, color: '#ffba5c' });
  if (mob.health <= 0) return;
  // A quick follow-up extends the burn without delaying the next damage tick.
  mob.sunBurn = Math.min(6, (mob.sunBurn || 0) + 3);
  game.world.remoteMobStatus?.(mob, ['sunBurn']);
}

// A shade is bound to its wearer. It never enters the spawn or loot pools.
function stepShade(game, dt) {
  const p = game.player, shade = p.shade;
  if (!shade) return;
  if (p.addons?.head !== 'pharaohs-mask' || shade.zone !== game.zone || (shade.life -= dt) <= 0) {
    p.shade = null;
    return;
  }
  shade.cooldown = Math.max(0, shade.cooldown - dt);
  let target, tx = p.x - p.facing * 17, ty = p.y - 6, best = 115;
  for (const mob of game.world.mobs) {
    if (mob.health <= 0 || mob.respawn > 0 || !isOrdinaryEnemy(mob) || Math.abs(mob.x - p.x) > best) continue;
    const spec = mobSpec(mob);
    if (!spec) continue;
    const y = mob.y + spec.centerY, dist = Math.hypot(mob.x - p.x, y - p.y - 10);
    if (dist >= best || !spellLineClear(game.world, p.x, p.y + 10, mob.x, y)) continue;
    target = mob;
    best = dist;
    tx = mob.x;
    ty = y;
  }
  const dx = tx - shade.x, dy = ty - shade.y, distance = Math.hypot(dx, dy);
  const step = Math.min(1, 175 * dt / (distance || 1));
  shade.x += dx * step;
  shade.y += dy * step;
  if (target && distance < 15 && !shade.cooldown) {
    damageMob(game.world, target, 2, Math.atan2(dy, dx), 45, game.effects, { attacker: p });
    shade.cooldown = 1.2;
  }
}

export function stepRelics(game, input, dt) {
  const p = game.player;
  if (p.downed) {
    p.rewindHistory = p.shade = p.mirage = null;
    game.world.maskWearer = null;
    return;
  }
  if (game.rewindReadyAt > 0) {
    if (game.elapsed >= game.rewindReadyAt) game.rewindReadyAt = 0;
    game.dirty = true;
  }
  remember(game);
  game.relicNight = Boolean(input.night);
  if (!game.relicNight && !game.world.grid && p.y < WATER && !p.flightOrigin &&
      game.sunCharge < 6 && game.inventory.count('sunforged-scimitar')) {
    game.sunCharge = Math.min(6, game.sunCharge + dt / 10 + 1e-12);
    game.dirty = true;
  }
  p.solarPips = Math.floor(game.sunCharge);
  game.world.maskWearer = p.addons?.head === 'pharaohs-mask' ? p : null;
  stepShade(game, dt);
}
