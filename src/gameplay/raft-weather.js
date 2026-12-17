import { noise, clamp } from '../world/generation.js';

export const WIND_DELAY = 5;
export const WIND_RISE_SECONDS = 6;
export const WIND_FADE_SECONDS = 5;

// A voyage selects one prevailing wind (including a genuine calm).
// Direction is fixed in world space, not relative to subsequent steering.
export function chooseRaftWind(worldTime, weatherSeed, direction) {
  const tick = Math.floor((Number.isFinite(worldTime) ? worldTime : 0) * 10);
  const choice = Math.floor(noise(tick, 91, weatherSeed) * 3);
  if (choice === 0) return 0;
  return (choice === 1 ? direction : -direction) * (0.82 + noise(tick, 92, weatherSeed) * 0.18);
}

export function stepRaftWind(raft, moving, dt, worldTime, weatherSeed, direction) {
  if (moving) {
    raft.windRun = Math.min(WIND_DELAY, (raft.windRun ?? 0) + dt);
    if (raft.windRun >= WIND_DELAY && raft.windTarget == null) {
      raft.windTarget = chooseRaftWind(worldTime, weatherSeed, direction || 1);
    }
  } else {
    raft.windRun = 0;
    raft.windTarget = null;
  }
  const target = raft.windTarget ?? 0;
  const current = raft.wind ?? 0;
  const rate = dt / (target === 0 ? WIND_FADE_SECONDS : WIND_RISE_SECONDS);
  raft.wind = current + clamp(target - current, -rate, rate);
  if (Math.abs(raft.wind) < 1e-9) raft.wind = 0;
  return raft.wind;
}

// Keep the cue stable near zero speed and distinguish the actual calm state.
export function raftWindStatus(raft) {
  const wind = raft?.wind ?? 0;
  if (Math.abs(wind) < 0.12) return 'calm';
  if (Math.abs(raft?.vx ?? 0) < 3) return 'wind';
  return Math.sign(wind) === Math.sign(raft.vx) ? 'tailwind' : 'headwind';
}

export function sailRaised(raft) {
  return Boolean(raft?.sail && raft.sail.raised !== false);
}
