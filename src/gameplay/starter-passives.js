// Transient state belongs to the current attunement. The passives themselves
// are granted by the statue, independent of purchases and the Q/R slots.
export const GUARD_SECONDS = 10;
export const RUN_SECONDS = 2;
export const CHARGE_SECONDS = 1.2;
export const CHARGE_BONUS = .5;
const TAP_SECONDS = .15;

export function resetPassives(player) {
  player.guardTime = player.guardFlash = player.momentum = 0;
  player.spellDraw = null;
}

export function guardReady(player) {
  return player.skillBonuses?.passive === 'unbreakable' && player.guardTime >= GUARD_SECONDS;
}

export function stepGuard(player, dt) {
  if (player.skillBonuses?.passive !== 'unbreakable') return;
  player.guardFlash = Math.max(0, (player.guardFlash || 0) - dt);
  player.guardTime = Math.min(GUARD_SECONDS, (player.guardTime || 0) + dt + 1e-10);
}

// Only real movement builds momentum. Keep the gain through jumps, never
// from riding the raft, pushing into a wall or being thrown by a monster.
export function stepMomentum(player, direction, running, dt) {
  if (player.skillBonuses?.passive !== 'momentum') return;
  if (!running || !direction || direction * player.dx <= 0) {
    player.momentum = 0;
  } else if (player.grounded) {
    player.momentum = Math.min(1, (player.momentum || 0) + dt / RUN_SECONDS + 1e-10);
  }
}

export function spellCharge(player) {
  if (!player.spellDraw) return 0;
  return Math.min(1, Math.max(0, (player.spellDraw.elapsed - TAP_SECONDS) / (CHARGE_SECONDS - TAP_SECONDS)));
}
