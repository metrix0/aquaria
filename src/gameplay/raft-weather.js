import { noise, clamp } from '../world/generation.js';

// One shared, seeded ocean wind. Opposite prevailing directions alternate
// every 45 seconds, with a short calm transition as the wind turns.
export function raftWindAt(worldTime = 0, weatherSeed = 0) {
  const period = 45;
  const t = Math.max(0, Number.isFinite(worldTime) ? worldTime : 0);
  const index = Math.floor(t / period);
  const initial = noise(0, 91, weatherSeed) < 0.5 ? -1 : 1;
  const direction = initial * (index % 2 ? -1 : 1);
  const phase = t % period;
  const ramp = clamp(Math.min(phase, period - phase) / 3, 0, 1);
  return direction * ramp * (0.78 + noise(index, 92, weatherSeed) * 0.22);
}

export function sailRaised(raft) {
  return Boolean(raft?.sail && raft.sail.raised !== false);
}
