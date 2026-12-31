import { combatSegments } from './enemies/kraken-pose.js';
import { CHARACTER_BODIES, COBALT_SPEAR } from '../content.js';
import { ITEMS } from '../inventory.js';
import { clamp } from '../world/generation.js';
import { CRAWL_HEIGHT } from './player.js';

export const PLAYER_SWING_ARC_SCALE = 1.15;

export function frontShoulder(player, appearance) {
  if (player.height === CRAWL_HEIGHT) return { x: 1, y: 10 };
  return { x: (CHARACTER_BODIES[appearance.body].shoulder - 5) / 2, y: 11 };
}

export function characterTilt(player, swimming, facing) {
  return swimming && player.height !== CRAWL_HEIGHT ? clamp(player.dy * 0.0022, -0.3, 0.3) * facing : 0;
}

export function pickaxePose(phase, aim = 0, tier = 1, arcScale = 1) {
  const head = tier === 1 ? [11, -5, 5, 9] : [11, -5, 7, 11];
  return swingPose(phase, aim, head, arcScale);
}

function swingPose(phase, aim, bounds, arcScale) {
  const raised = .22;
  const impact = .68;
  const swing = phase < raised ? -phase / raised
    : phase <= impact ? -1 + 1.3 * (phase - raised) / (impact - raised)
      : .3 * (1 - phase) / (1 - impact);
  return {
    angle: aim + swing * arcScale,
    sweep: clamp((phase - raised) * 3.25, 0, .86),
    bounds: phase >= raised && phase <= impact ? bounds : null,
  };
}

// Pose is in front-arm coordinates, with positive x toward the weapon tip.
export function meleePose(attack) {
  const elapsed = attack.duration - attack.timer;
  const strike = attack.contactTime;
  // For a direct attack, bring the weapon through the aimed angle early.
  // The rest of the original cooldown is follow-through and recovery.
  const contactPhase = .57; // Blade crosses the line of aim, thrust is at full reach.
  const phase = !strike ? clamp(elapsed / attack.duration, 0, 1)
    : elapsed < strike ? contactPhase * elapsed / strike
    : contactPhase + (1 - contactPhase) * (elapsed - strike) / (attack.duration - strike);
  const aim = Math.atan2(Math.sin(attack.angle), Math.abs(Math.cos(attack.angle)));
  if (attack.tier) return pickaxePose(phase, aim, attack.tier, PLAYER_SWING_ARC_SCALE);
  const blade = ITEMS[attack.kind]?.weapon?.blade;
  if (blade) return swingPose(phase, aim, blade, PLAYER_SWING_ARC_SCALE);

  const spear = attack.kind !== 'melee';
  const thrust = Math.round(Math.sin(phase * Math.PI) * (spear ? 9 : 5));
  const active = phase >= 0.18 && phase <= 0.66;
  const x = thrust + (spear ? 7 : 5);
  const reach = attack.kind === COBALT_SPEAR.id ? COBALT_SPEAR.reach : 0;
  const bounds = active ? [x, -2, spear ? 14 + reach : 2, 4] : null;
  return { angle: aim, thrust, bounds };
}

function weaponOrigin(player, facing, swimming) {
  const tilt = characterTilt(player, swimming, facing);
  const shoulder = frontShoulder(player, player.appearance);
  const shoulderX = Math.cos(tilt) * shoulder.x - Math.sin(tilt) * shoulder.y;
  const shoulderY = Math.sin(tilt) * shoulder.x + Math.cos(tilt) * shoulder.y;
  const x = Math.round(player.x) + facing * shoulderX;
  const y = Math.round(player.y) + shoulderY;
  return { x, y };
}

// The flail rotates about the shoulder. Keep the same local coordinates
// for the sprite, the spinning head and the chain's terrain checks.
export const FLAIL_HANDLE = 6;

export function flailReach(flail) {
  return Math.min(Math.sin(flail.progress * Math.PI) * flail.maxRange, flail.blockedDist ?? Infinity);
}

export function flailSpin(elapsed) {
  return { x: Math.cos(elapsed * 16) * 9, y: Math.sin(elapsed * 16) * 9 };
}

export function flailPose(player, attack, swimming) {
  const facing = attack.facing ?? (Math.cos(attack.angle) < 0 ? -1 : 1);
  const origin = weaponOrigin(player, facing, swimming);
  const dx = Math.cos(attack.angle), dy = Math.sin(attack.angle);
  const handX = origin.x + dx * FLAIL_HANDLE, handY = origin.y + dy * FLAIL_HANDLE;
  const offset = attack.flail ? { x: flailReach(attack.flail), y: 0 } : flailSpin(attack.elapsed);
  return {
    origin, handX, handY,
    bx: handX + dx * offset.x - facing * dy * offset.y,
    by: handY + dy * offset.x + facing * dx * offset.y,
  };
}

export function meleeHitbox(player, attack, swimming) {
  const { angle, bounds } = meleePose(attack);
  if (!bounds) return null;
  const { facing } = attack;
  const { x, y } = weaponOrigin(player, facing, swimming);
  const hitbox = toolHitbox(x, y, facing, angle, bounds);
  // Include the visible grip and forearm up to the cutting edge. This closes
  // the gap at point-blank range without extending the tip or hitting behind.
  hitbox.shaft = toolHitbox(x, y, facing, angle, [1, -1, bounds[0] - 1, 3]);
  return hitbox;
}

// The shell and raised stinger extend above the movement boxes. Keep the
// extra contact area separate so these enemies can still navigate low caves.
const spiderShell = { width: 13, height: 10, centerY: -5 };
const scorpionTail = { width: 9, height: 8, centerY: -16 };

export function meleeContact(hitbox, mob, spec) {
  if (mob.kind === 'spider') return bodyContact(hitbox, mob, spiderShell);
  const body = bodyContact(hitbox, mob, spec);
  if (body || mob.kind !== 'scorpion') return body;
  return bodyContact(hitbox, { x: mob.x - mob.facing * 8, y: mob.y }, scorpionTail);
}

function bodyContact(hitbox, mob, spec) {
  const box = overlapsMob(hitbox, mob, spec) ? hitbox : hitbox.shaft;
  if (!box || (box !== hitbox && !overlapsMob(box, mob, spec))) return null;
  // Keep separate sparks on each body when a thrust catches a group.
  const scale = mob.inflateScale ?? 1;
  const halfWidth = spec.width * scale / 2;
  const halfHeight = spec.height * scale / 2;
  const y = mob.y + spec.centerY;
  return {
    x: clamp(box.x, mob.x - halfWidth, mob.x + halfWidth),
    y: clamp(box.y, y - halfHeight, y + halfHeight),
  };
}

export function toolHitbox(x, y, facing, angle, bounds) {
  const [left, top, width, height] = bounds;
  const localX = left + width / 2;
  const localY = top + height / 2;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  return {
    x: x + facing * (cos * localX - sin * localY),
    y: y + sin * localX + cos * localY,
    ux: facing * cos, uy: sin, halfWidth: width / 2, halfHeight: height / 2,
  };
}

export function overlapsMob(hitbox, mob, spec) {
  const segments = combatSegments(mob);
  if (mob.kind === 'kraken') {
    // Test each round cross-section against the rotated weapon in its local axes.
    return segments.some((part) => {
      const dx = part.x - hitbox.x, dy = part.y - hitbox.y;
      const along = Math.abs(dx * hitbox.ux + dy * hitbox.uy);
      const across = Math.abs(dy * hitbox.ux - dx * hitbox.uy);
      return Math.hypot(Math.max(0, along - hitbox.halfWidth), Math.max(0, across - hitbox.halfHeight)) <= part.radius;
    });
  }
  if (segments) {
    return segments.some((seg) => overlapsMob(hitbox, seg, { width: seg.radius * 2, height: seg.radius * 2, centerY: 0 }));
  }
  const { x, y, ux, uy, halfWidth, halfHeight } = hitbox;
  const dx = mob.x - x;
  const dy = mob.y + spec.centerY - y;
  const scale = mob.inflateScale ?? 1;
  const mx = (spec.width * scale) / 2;
  const my = (spec.height * scale) / 2;
  const cos = Math.abs(ux);
  const sin = Math.abs(uy);
  // Check the two world axes and the two rotated weapon axes.
  return Math.abs(dx) <= mx + halfWidth * cos + halfHeight * sin &&
    Math.abs(dy) <= my + halfWidth * sin + halfHeight * cos &&
    Math.abs(dx * ux + dy * uy) <= halfWidth + mx * cos + my * sin &&
    Math.abs(-dx * uy + dy * ux) <= halfHeight + mx * sin + my * cos;
}
