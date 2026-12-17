const clamp = (n, min, max) => Math.max(min, Math.min(max, n));

// Match the ocean surface phase without rounding away subtle hull movement.
export function oceanWave(x, time) {
  return Math.sin(x * 0.062 + time * 1.8) * 1.6 +
    Math.sin(x * 0.026 - time * 1.4) * 1.4;
}

export function raftVisualMotion({ span, phaseX, time, vx = 0, prevailingWind = 0, conditions = {}, reducedMotion = false }) {
  if (reducedMotion) return { angle: 0, lift: 0, wind: 0, flutter: 0, time: 0 };
  const rain = clamp(conditions.rain ?? 0, 0, 1);
  const breeze = Math.sin(time * 0.62 + phaseX * 0.009) * 0.65 +
    Math.sin(time * 1.37 + phaseX * 0.017) * 0.35;
  // Use the same seeded ocean wind as sailing and wind streaks. Apparent
  // wind accounts for the raft moving through the air; rain increases flutter.
  const wind = clamp(prevailingWind * 1.25 + breeze * 0.28 - vx / 220, -1.7, 1.7);
  const half = Math.max(8, span / 2);
  const slope = (oceanWave(phaseX + half, time) - oceanWave(phaseX - half, time)) / (2 * half);
  const maxAngle = Math.min(0.045, 1.6 / half);
  return {
    angle: clamp(slope * 0.72, -maxAngle, maxAngle),
    lift: oceanWave(phaseX, time) * 0.32,
    wind,
    flutter: 0.42 + Math.abs(wind) * 0.72 + rain * 0.42,
    time,
  };
}

// The yardarm stays fixed; the cloth progressively flexes toward its loose hem.
export function raftSailRow(motion, t) {
  if (t === 0) return { offset: 0, halfWidth: 9, y: 0 };
  const envelope = Math.sin(Math.PI * t * 0.78);
  const bend = motion.wind * 4.6 * envelope;
  const ripple = Math.sin(motion.time * (4.4 + Math.abs(motion.wind) * 1.2) - t * 8) *
    motion.flutter * envelope;
  return {
    offset: bend + ripple,
    halfWidth: 9 + Math.sin(Math.PI * t) * (0.65 + Math.abs(motion.wind) * 0.9) - t * 0.9,
    y: t * 24 + Math.sin(motion.time * 5 - t * 7) * motion.flutter * t * 0.38,
  };
}

