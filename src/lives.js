export const MAX_LIVES = 3;
export const HEART_GEMSTONE = 'heart-gemstone';
export const HEART_DROP_CHANCE = .001;
export function normalizeLives(value) {
  return Number.isInteger(value) ? Math.max(0, Math.min(MAX_LIVES, value)) : MAX_LIVES;
}
export function loseLife(player) {
  player.lives = Math.max(0, normalizeLives(player.lives) - 1);
  return player.lives;
}
export function rollHeartGemstone(random = Math.random) {
  return random() < HEART_DROP_CHANCE ? { id: HEART_GEMSTONE, count: 1 } : null;
}
// Independent, deterministic bonus per chest; never reroll on reload.
export function chestHeartGemstone(id, seed = 0) {
  let hash = (seed >>> 0) ^ 0x9e3779b9;
  for (const char of 'heart:' + id) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619);
  hash = Math.imul(hash ^ (hash >>> 16), 0x45d9f3b);
  hash = Math.imul(hash ^ (hash >>> 16), 0x45d9f3b);
  return rollHeartGemstone(() => ((hash ^ (hash >>> 16)) >>> 0) / 4294967296);
}
export function restoreLife(player) {
  if (player.downed || normalizeLives(player.lives) >= MAX_LIVES) return false;
  player.lives = normalizeLives(player.lives) + 1;
  return true;
}
