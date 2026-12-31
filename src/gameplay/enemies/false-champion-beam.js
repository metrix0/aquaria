import { TILE } from '../../world/generation.js';
import { solidAt } from '../../world.js';
import { clearPath } from './cave-shared.js';

export const HORIZON_SHOT = Object.freeze({ offset: 13, radius: 12, range: 420, windup: 0.65, lock: 0.34 });
export const HYPER_BEAM = Object.freeze({ offset: 20, radius: 14, range: 360, windup: 0.72, lock: 0.36 });

// Use the same ray for the warning and release. Stop tracking early enough for
// a jump, but keep checking for cover even after the direction is committed.
export function aimChampionBeam(world, mob, player, attack, spec) {
  const x = mob.x + attack.facing * spec.offset;
  const y = mob.y - 31;
  if (attack.angle == null || (attack.windup > spec.lock && (player.x - x) * attack.facing > 0)) {
    attack.angle = Math.atan2(player.y + player.height / 2 - y, player.x - x);
  }
  const dx = Math.cos(attack.angle);
  const dy = Math.sin(attack.angle);
  let reach = spec.range;
  for (let d = 4; d < reach; d += 4) {
    if (solidAt(world, Math.floor((x + dx * d) / TILE), Math.floor((y + dy * d) / TILE))) {
      reach = d;
      break;
    }
  }
  attack.beam = { x, y, endX: x + dx * reach, endY: y + dy * reach };
  return attack;
}

export function championBeamHitDistance(world, player, { beam, angle }, spec) {
  const vx = player.x - beam.x;
  const py = player.y + player.height / 2;
  const vy = py - beam.y;
  const dx = Math.cos(angle);
  const dy = Math.sin(angle);
  const along = vx * dx + vy * dy;
  if (player.flightOrigin || along < 0 || along > Math.hypot(beam.endX - beam.x, beam.endY - beam.y) ||
      Math.abs(vx * dy - vy * dx) > spec.radius + player.width / 2 ||
      !clearPath(world, beam.x, beam.y, player.x, py)) return null;
  return along;
}
