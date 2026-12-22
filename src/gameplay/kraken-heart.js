import { combatSound } from './combat-audio.js';
import { ADDONS } from '../content.js';
import { TILE } from '../world/generation.js';
import { mobSpec } from './mobs.js';
import { MAX_HEALTH } from './player.js';

export const KRAKEN_HEART = ADDONS['kraken-heart'];
export const INK_CLOUD_DURATION = 1.4;
// Bosses shrug off the ink; everything else loses track of the player.
const INK_IMMUNE = new Set(['kraken', 'gatekeeper']);

export function inkCooldown(game) {
  return Math.max(0, (game.inkReadyAt ?? 0) - game.elapsed);
}

function wearsHeart(game) {
  return game.progress.addons?.chest === KRAKEN_HEART.id;
}

export function blindMobsAround(world, x, y, radius, seconds) {
  let blinded = 0;
  for (const mob of world.mobs) {
    if (mob.health <= 0 || mob.respawn > 0 || INK_IMMUNE.has(mob.kind)) continue;
    const spec = mobSpec(mob);
    if (!spec) continue;
    if (Math.hypot(mob.x - x, mob.y + spec.centerY - y) > radius + spec.radius) continue;
    mob.blind = Math.max(mob.blind ?? 0, seconds);
    mob.windup = 0;
    blinded++;
  }
  return blinded;
}

// Fires once per recharge when a hit leaves the wearer below the threshold.
export function stepKrakenHeart(game, dt, effects) {
  const { player, world } = game;
  if (game.inkCloud) {
    game.inkCloud.age += dt;
    if (game.inkCloud.age >= INK_CLOUD_DURATION) game.inkCloud = null;
  }
  const previous = game.inkHealth ?? player.health;
  game.inkHealth = player.health;
  if (!wearsHeart(game) || player.health <= 0 || player.downed || player.flightOrigin) return false;
  const { threshold, radius, blindSeconds, cooldown } = KRAKEN_HEART.inkBurst;
  if (!(player.health < previous) || player.health >= MAX_HEALTH * threshold || inkCooldown(game) > 0) return false;

  const x = player.x;
  const y = player.y + player.height / 2;
  const reach = radius * TILE;
  const blinded = blindMobsAround(world, x, y, reach, blindSeconds);
  game.inkReadyAt = game.elapsed + cooldown;
  game.inkCloud = { x, y, radius: reach, age: 0 };
  combatSound('relic.kraken-heart');
  effects.push({
    x, y, color: '#140d1f', count: 26, spread: reach * 1.4,
    message: blinded
      ? `The Kraken's heart bursts into ink! ${blinded === 1 ? '1 foe is' : blinded + ' foes are'} blinded.`
      : "The Kraken's heart bursts into ink!",
  });
  game.dirty = true;
  return true;
}
