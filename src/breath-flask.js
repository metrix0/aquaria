export const BREATH_FLASK = Object.freeze({ id: 'breath-flask', name: 'Breath Flask', cooldown: 600, kelpCost: 1 });
export const BREATH_FLASK_CHEST = 'western-wreck-captain';
export function breathFlaskCooldown(game) {
  return Math.max(0, (game.breathFlaskReadyAt ?? 0) - game.elapsed);
}
export function breathFlaskTimeLabel(seconds) {
  const n = Math.ceil(seconds);
  return Math.floor(n / 60) + ':' + String(n % 60).padStart(2, '0');
}
export function normalizeBreathFlaskCooldown(value) {
  return Number.isFinite(value) ? Math.max(0, Math.min(BREATH_FLASK.cooldown, value)) : 0;
}
