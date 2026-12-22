/**
 * Modular screen-shake controller that supports multiple concurrent shake impulses
 * triggered by any gameplay event or UI action.
 */
export function createScreenShake() {
  const impulses = [];

  function trigger({ intensity = 6, duration = 0.4, frequency = 42, angle } = {}) {
    if (!(intensity > 0) || !(duration > 0)) return;
    impulses.push({
      intensity,
      duration,
      remaining: duration,
      frequency,
      angle,
      phase: impulses.length * 1.7 + 0.4,
    });
  }

  function step(dt, time = 0, reducedMotion = false) {
    let x = 0;
    let y = 0;
    for (let i = impulses.length - 1; i >= 0; i--) {
      const impulse = impulses[i];
      impulse.remaining = Math.max(0, impulse.remaining - dt);
      if (impulse.remaining <= 0) {
        impulses.splice(i, 1);
        continue;
      }
      if (reducedMotion) continue;
      const decay = impulse.remaining / impulse.duration;
      const strength = impulse.intensity * decay * decay;
      if (Number.isFinite(impulse.angle)) {
        const kick = Math.cos((impulse.duration - impulse.remaining) * impulse.frequency) * strength;
        x += Math.cos(impulse.angle) * kick;
        y += Math.sin(impulse.angle) * kick;
        continue;
      }
      x += Math.sin(time * impulse.frequency + impulse.phase) * strength;
      y += Math.cos(time * impulse.frequency * 1.37 + impulse.phase) * strength * 0.85;
    }
    return { x, y };
  }

  function clear() {
    impulses.length = 0;
  }

  function activeCount() {
    return impulses.length;
  }

  return { trigger, step, clear, activeCount };
}

// Nearby combat and special interactions retain their full punch; an unseen
// event across the world cannot move the player's camera.
export function nearbyShake(shake, x, y, player) {
  if (!shake || !Number.isFinite(x) || !Number.isFinite(y)) return null;
  const distance = Math.hypot(x - player.x, y - (player.y + player.height / 2));
  const strength = Math.max(0, 1 - Math.max(0, distance - 135) / 175);
  return strength > 0 ? { ...shake, intensity: (shake.intensity ?? 6) * strength } : null;
}
