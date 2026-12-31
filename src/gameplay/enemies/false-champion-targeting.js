export const FALSE_CHAMPION_THREAT_WINDOW = 8;
export const FALSE_CHAMPION_TARGET_LOCK_SECONDS = 2.5;
export const FALSE_CHAMPION_THREAT_SWITCH_MARGIN = 1.15;

export function targetKey(player) {
  if (!player) return null;
  return player.netPeerId ?? player.id ?? player;
}

function isEligibleTarget(player) {
  return Boolean(player && !player.downed && player.health > 0 && !player.godMode && !player.flightOrigin);
}

function isChampionMidAction(mob) {
  if (mob.kind === 'false-warden') return Boolean(mob.wardenAttack);
  if (mob.kind === 'false-wayfarer') return Boolean(mob.wayfarerAttack);
  if (mob.kind === 'false-scholar') {
    return Boolean(mob.falseScholarAttack || (mob.beastDrinkTime ?? 0) > 0 || (mob.scholarSpawn ?? 0) > 0);
  }
  return false;
}

function distanceToPlayer(mob, player) {
  const py = player.y + (player.height ?? 22) / 2;
  return Math.hypot(player.x - mob.x, py - mob.y);
}

function nearestTarget(mob, candidates) {
  return candidates.reduce((best, candidate) => (
    distanceToPlayer(mob, candidate) < distanceToPlayer(mob, best) ? candidate : best
  ));
}

function recentDamageByKey(mob) {
  const totals = new Map();
  for (const entry of mob.threatLog ?? []) {
    totals.set(entry.key, (totals.get(entry.key) ?? 0) + entry.amount);
  }
  return totals;
}

function highestDamageTarget(mob, candidates, currentTarget) {
  const totals = recentDamageByKey(mob);
  let best = null;
  let bestDamage = 0;
  for (const candidate of candidates) {
    const dmg = totals.get(targetKey(candidate)) ?? 0;
    if (dmg > bestDamage) {
      best = candidate;
      bestDamage = dmg;
    }
  }
  if (!best || bestDamage <= 0) return null;
  if (currentTarget && best !== currentTarget) {
    const currentDamage = totals.get(targetKey(currentTarget)) ?? 0;
    if (currentDamage > 0 && bestDamage <= currentDamage * FALSE_CHAMPION_THREAT_SWITCH_MARGIN) {
      return currentTarget;
    }
  }
  return best;
}

function lowestHealthTarget(candidates) {
  let minHp = Infinity;
  let maxHp = -Infinity;
  let lowest = null;
  for (const candidate of candidates) {
    const hp = candidate.health ?? 0;
    if (hp < minHp) {
      minHp = hp;
      lowest = candidate;
    }
    if (hp > maxHp) maxHp = hp;
  }
  return minHp < maxHp ? lowest : null;
}

/** Record damage dealt by an attacker for False Champion threat-based targeting. */
export function recordFalseChampionThreat(mob, attacker, amount) {
  if (!mob || !attacker || !(amount > 0)) return;
  const key = targetKey(attacker);
  if (key == null) return;
  mob.threatLog ??= [];
  mob.threatLog.push({ key, amount, age: 0 });
}

/** Age threat entries and target lock timers each simulation tick. */
export function advanceFalseChampionTargeting(mob, dt) {
  if (!mob) return;
  if ((mob.focusLockTimer ?? 0) > 0) {
    mob.focusLockTimer = Math.max(0, mob.focusLockTimer - dt);
  }
  if (!mob.threatLog?.length) return;
  for (let i = mob.threatLog.length - 1; i >= 0; i--) {
    mob.threatLog[i].age += dt;
    if (mob.threatLog[i].age > FALSE_CHAMPION_THREAT_WINDOW) {
      mob.threatLog.splice(i, 1);
    }
  }
}

/**
 * Select the target player for a False Champion using Option B rules:
 * - False Warden: highest recent damage (fallback: nearest)
 * - False Wayfarer: lowest current HP when HP differs (fallback: nearest)
 * - False Scholar: highest recent damage normally, lowest HP during Beast Flask (fallback: nearest)
 * Respects Warden taunts, mid-attack locks, and short target-stickiness hysteresis.
 */
export function selectFalseChampionTarget(world, mob, localPlayer) {
  const targets = world.combatTargets?.length ? world.combatTargets : [localPlayer];
  const alive = targets.filter(isEligibleTarget);
  if (alive.length === 0) return targets[0] ?? localPlayer;
  if (alive.length === 1) {
    mob.focusTargetKey = targetKey(alive[0]);
    return alive[0];
  }

  if ((mob.wardenTaunt ?? 0) > 0 && mob.wardenTauntBy != null) {
    const taunter = alive.find((p) => targetKey(p) === mob.wardenTauntBy);
    if (taunter) {
      mob.focusTargetKey = targetKey(taunter);
      mob.focusLockTimer = FALSE_CHAMPION_TARGET_LOCK_SECONDS;
      return taunter;
    }
  }

  const current = mob.focusTargetKey != null
    ? alive.find((p) => targetKey(p) === mob.focusTargetKey) ?? null
    : null;

  if (current && (isChampionMidAction(mob) || (mob.focusLockTimer ?? 0) > 0)) {
    return current;
  }

  let chosen = null;
  if (mob.kind === 'false-warden') {
    chosen = highestDamageTarget(mob, alive, current);
  } else if (mob.kind === 'false-wayfarer') {
    chosen = lowestHealthTarget(alive);
  } else if (mob.kind === 'false-scholar') {
    chosen = (mob.beastTime ?? 0) > 0
      ? lowestHealthTarget(alive)
      : highestDamageTarget(mob, alive, current);
  }

  chosen ??= nearestTarget(mob, alive);
  const chosenKey = targetKey(chosen);
  if (chosenKey !== mob.focusTargetKey || (mob.focusLockTimer ?? 0) <= 0) {
    mob.focusTargetKey = chosenKey;
    mob.focusLockTimer = FALSE_CHAMPION_TARGET_LOCK_SECONDS;
  }
  return chosen;
}
