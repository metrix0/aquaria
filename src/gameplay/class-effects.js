// Mechanics shared by the three starter classes. The class definitions own the
// numbers; these hooks keep combat and consumable behavior in the simulation.
import { sunStrike } from './relic-effects.js';
import { combatSound, meleeCue } from './combat-audio.js';
import { beneficial } from './effect-potency.js';
import { MAX_HEALTH, playerInWater } from './player.js';
import { damageMob, mobSpec } from './mobs.js';
import { runeValue } from './runes.js';

export function skillAttackDamage(player, base, bow = false, meleeWeapon = !bow) {
  const bonus = player.skillBonuses || {};
  if (bonus.passive === 'momentum' && player.momentum >= 1) base *= 1.1;
  if (meleeWeapon && !bow) base *= (1 + (bonus.meleePower || 0)) * (1 + (player.heatBonus || 0));
  base *= ((player.beastTime || 0) > 0 ? 3 : 1) * ((player.spinachTime || 0) > 0 ? 1 + beneficial(player,.2) : 1);
  return base + Math.round(base * (bonus.missingHealthAttack || 0) * (1 - Math.max(0, player.health) / MAX_HEALTH)) + (bonus.attack || 0) + (bow ? bonus.bowDamage || 0 : 0)
    + (player.health <= MAX_HEALTH * .4 ? bonus.lowHealthAttack || 0 : 0)
    + ((player.catalystSeconds || 0) > 0 ? bonus.catalystAttack || 0 : 0);
}

export function classHit(game, mob, damageDealt, bow = false) {
  if (damageDealt <= 0) return;
  const bonus = game.player.skillBonuses || {};
  if (bonus.heat && !bow) {
    const hits = game.player.heatHits ??= [];
    hits.push({ time: game.elapsed, damage: damageDealt });
    game.player.heatBonus = Math.min(.30, hits.reduce((sum, hit) => sum + hit.damage, 0) * .01);
  }
  if (bonus.huntersMark && game.player.markArmed) {
    game.player.markArmed = 0;
    if (mob.health > 0) mob.markedTime = 12;
    game.effects.push({ x: mob.x, y: mob.y, color: '#c5ed99', count: 8, spread: 28, message: 'Enemy marked!' });
    if (mob.health > 0) combatSound('skill.hunters-mark.hit', mob);
  }
  const lifesteal = (bonus.lifesteal || 0) + (bonus.rage && game.player.rageTime > 0 ? .30 : 0);
  if (lifesteal && game.player.health > 0) {
    const health = game.player.health;
    game.player.health = Math.min(MAX_HEALTH, health + damageDealt * lifesteal);
    if (game.player.health > health) combatSound('skill.lifesteal');
  }
  if (bow && bonus.snare && mob.health > 0 && mob.kind !== 'kraken') {
    mob.rooted = Math.max(mob.rooted || 0, bonus.snare);
    mob.rootLift = 0;
    combatSound('snare', mob);
  }
  if (bonus.poison && mob.health > 0 && mob.kind !== 'kraken') {
    mob.skillVenom = {
      remaining: 3 + (bonus.poisonDuration || 0),
      accumulated: 0,
      damage: bonus.poison,
    };
    combatSound('poison.apply', mob);
  }
  game.world.remoteMobStatus?.(mob,[...(bonus.huntersMark&&mob.markedTime===12?['markedTime']:[]),...(bow&&bonus.snare?['rooted','rootLift']:[]),...(bonus.poison?['skillVenom']:[])]);
  game.dirty = true;
}

// Shared by both melee and projectile hits, so the damage source never matters.
export function strikeMob(game, mob, damage, angle, knockback, bow = false, weapon = null, impact = null) {
  if (mob.health <= 0 || mob.respawn > 0) return;
  const player = game.player, levels = game.progress?.runes;
  const weaponHit = bow || Boolean(weapon && weapon !== 'melee' && weapon !== 'pickaxe');
  const melee = weaponHit && !bow;
  const vengeance = weaponHit && player.runeRiposteReady ? runeValue(levels,'riposte') : 0;
  if (weaponHit) {
    const modifiers = (melee ? runeValue(levels,'razor') : 0) +
      (runeValue(levels,'surge') && playerInWater(game.world,player) ? runeValue(levels,'surge') : 0) +
      (player.health <= MAX_HEALTH*.35 ? runeValue(levels,'desperate') : 0) +
      (mob.health <= (mob.maxHealth ?? mobSpec(mob)?.maxHealth ?? mob.health)*.3 ? runeValue(levels,'execution') : 0);
    damage *= 1 + modifiers + vengeance;
  }
  if (melee && knockback) knockback *= 1+runeValue(levels,'crush');
  const before = mob.health;
  const result = damageMob(game.world, mob, damage, angle, knockback, game.effects,
    { melee: !bow, attacker: game.player, impact });
  if (result?.bounced) combatSound('impact.armor', mob);
  else if (result) {
    if (vengeance) {
      player.runeRiposteReady = false;
      game.effects.push({x:mob.x,y:mob.y,color:'#faab84',count:8,spread:45});
    }
    combatSound(bow ? 'arrow.hit' : weapon === 'pickaxe' ? 'impact.metal' : meleeCue(weapon, 'hit'), mob);
    if (['armored-skeleton', 'greatsword', 'gatekeeper', 'false-warden', 'temple-guardian'].includes(mob.kind)) {
      combatSound('impact.armor', mob, { gain: .65 });
    }
  }
  if (weapon === 'sunforged-scimitar' && mob.health < before) sunStrike(game, mob);
  classHit(game, mob, Math.max(0, before - mob.health), bow);
}

export function stepClassEffects(game, dt) {
  const player = game.player;
  player.catalystSeconds = Math.max(0, (player.catalystSeconds || 0) - dt);
  player.wardCooldown = Math.max(0, (player.wardCooldown || 0) - dt);
  const maxWard = player.skillBonuses?.ward || 0;
  if (maxWard && player.wardCooldown <= 0) {
    player.wardShield = Math.min(maxWard, (player.wardShield || 0) + 4 * dt);
  }
  if (game.world.combatReplica) return;
  for (const mob of [...game.world.mobs]) {
    const venom = mob.skillVenom;
    if (!venom) continue;
    if (mob.health <= 0 || mob.respawn > 0) {
      mob.skillVenom = null;
      continue;
    }
    const time = Math.min(dt, venom.remaining);
    venom.remaining -= dt;
    venom.accumulated += time;
    if (venom.accumulated >= 1) {
      const ticks = Math.floor(venom.accumulated);
      venom.accumulated -= ticks;
      damageMob(game.world, mob, venom.damage * ticks, 0, 0, game.effects, { poisonTick: true });
      if (!game.world.combatTargets) combatSound('poison.tick', mob);
      game.effects.push({ x: mob.x, y: mob.y, color: '#b3dc71', count: 3, spread: 20 });
      game.dirty = true;
    }
    if (venom.remaining <= 0 || mob.health <= 0) mob.skillVenom = null;
  }
}

export function activateWard(player, fill = false) {
  const capacity = player.skillBonuses?.ward || 0;
  player.wardShield = fill ? capacity : Math.min(capacity, player.wardShield || 0);
  player.wardCooldown = fill ? 0 : player.wardCooldown || 0;
}
