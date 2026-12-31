import { harmful } from './effect-potency.js';
import { applyConfusion, applyDamage } from './player.js';
import { MATERIAL } from '../content.js';
import { editTile, hasTileEdit, tileAt } from '../world.js';
import { TILE } from '../world/generation.js';

const TRAP_IMMUNE_MOBS = new Set([
  'worm', 'giant-spider', 'shaman', 'cave-frog', 'frog',
  'tribal-brute', 'jade-serpent', 'temple-guardian', 'temple-priest',
]);
export const BLEED_DURATION = 10;
export const SWING_CONFUSED_DURATION = 2.4;

function mobOnTrap(world, x, y) {
  return world.mobs.find((mob) => mob.respawnDelay && !TRAP_IMMUNE_MOBS.has(mob.kind) && mob.health > 0 &&
    Math.abs(mob.x - x) < 10 && Math.abs(mob.y - y) < 5);
}

export function isTrapIntact(world, { tx, ty, kind, dir = 1 }) {
  if (kind === 'false-ground') {
    return !hasTileEdit(world, tx, ty) && Boolean(tileAt(world, tx, ty)) && tileAt(world, tx, ty - 1) === MATERIAL.air;
  }
  if (kind === 'dart') {
    return Boolean(tileAt(world, tx, ty)) && tileAt(world, tx + dir, ty) === MATERIAL.air;
  }
  if (kind === 'spear-drop') {
    return !hasTileEdit(world, tx, ty) && tileAt(world, tx, ty) === MATERIAL.air && Boolean(tileAt(world, tx, ty - 1));
  }
  return !hasTileEdit(world, tx, ty) && tileAt(world, tx, ty) === MATERIAL.air &&
    (kind === 'swing' || Boolean(tileAt(world, tx, ty + 1)));
}

export function caveTrapAt(world, tx, ty) {
  return world.caveTraps.find((trap) => trap.tx === tx && trap.ty === ty && isTrapIntact(world, trap));
}

export function swingHead(trap, time) {
  const anchorX = (trap.tx + .5) * TILE;
  const anchorY = trap.ty * TILE + 4;
  const angle = Math.sin(time * 2 + trap.phase) * 1.04;
  return { anchorX, anchorY, x: anchorX + Math.sin(angle) * 44, y: anchorY + Math.cos(angle) * 44 };
}

export function sawTrapPosition(trap, elapsed) {
  const span = Math.max(2, trap.span ?? 5);
  const speed = trap.speed ?? 1.7;
  const travel = (span - 1) * TILE;
  const t = 0.5 - 0.5 * Math.cos(elapsed * speed + (trap.phase ?? 0));
  return {
    x: (trap.tx + 0.5) * TILE + t * travel,
    y: (trap.ty + 1) * TILE - 7,
    startX: trap.tx * TILE,
    endX: (trap.tx + span) * TILE,
    trackY: (trap.ty + 1) * TILE,
  };
}

export function flameJetPhase(trap, elapsed) {
  const cycle = 3.6;
  const t = (((elapsed + (trap.phase ?? 0)) % cycle) + cycle) % cycle;
  if (t < 1.65) return { mode: 'idle', height: 0, progress: t / 1.65 };
  if (t < 2.25) return { mode: 'telegraph', height: 0, progress: (t - 1.65) / 0.6 };
  return { mode: 'burning', height: 54, progress: (t - 2.25) / (cycle - 2.25) };
}

function spearDropClearancePx(world, tx, ty) {
  let openRows = 0;
  for (let r = 0; r < 4; r++) {
    if (tileAt(world, tx, ty + r) !== MATERIAL.air) break;
    openRows++;
  }
  return openRows * TILE;
}

function flameJetReachPx(world, tx, ty, maxPx) {
  let reach = 0;
  for (let r = 0; r < 4; r++) {
    if (tileAt(world, tx, ty - r) !== MATERIAL.air) break;
    reach = (r + 1) * TILE;
  }
  return Math.min(maxPx, reach);
}

function hitPlayer(player, effects, damage, x, y, message, status = {}) {
  if (player.flightOrigin || player.hurt > 0) return;
  if (status.confused && ((player.confusedGrace ?? 0) > 0 ||
      ((player.confused ?? 0) > 0 && player.confusedStyle === 'stars'))) {
    return;
  }
  applyDamage(player, damage);
  player.hurt = 1;
  if (status.bleed) {
    player.bleed = Math.max(player.bleed ?? 0, harmful(player, status.bleed));
    if (!(player.bleedTick > 0)) player.bleedTick = 1;
  }
  if (status.poison) {
    player.poison = Math.max(player.poison ?? 0, harmful(player, status.poison));
    if (!(player.poisonTick > 0)) player.poisonTick = 1;
  }
  if (status.confused) {
    applyConfusion(player, status.confused, 'stars');
  }
  effects.push({
    x, y,
    color: status.bleed ? '#c4313d' : status.poison ? '#6de079' : '#ca8770',
    count: 9, spread: 56, message,
  });
}

function crackSiblingFalseGround(world, trap) {
  for (const neighbor of world.caveTraps) {
    if (neighbor === trap || neighbor.kind !== 'false-ground' || neighbor.ty !== trap.ty) continue;
    if (neighbor.state === 'armed' && Math.abs(neighbor.tx - trap.tx) === 1 && isTrapIntact(world, neighbor)) {
      neighbor.state = 'cracking';
      neighbor.timer = trap.timer;
      crackSiblingFalseGround(world, neighbor);
    }
  }
}

export function stepCaveTraps(world, player, elapsed, dt, effects, hurtMob, breakFloor) {
  const feet = player.y + player.height;
  const middle = player.y + player.height / 2;
  for (const trap of world.caveTraps) {
    const x = (trap.tx + .5) * TILE;
    const y = (trap.ty + 1) * TILE;
    const centerX = trap.kind === 'saw' ? x + ((trap.span ?? 5) * TILE) / 2 : x;
    if (Math.abs(centerX - player.x) > 280 || Math.abs(y - middle) > 144 || !isTrapIntact(world, trap)) continue;

    if (trap.kind === 'swing') {
      const head = swingHead(trap, elapsed);
      if (Math.abs(player.x - head.x) <= player.width / 2 + 6 && head.y + 7 >= player.y && head.y - 7 <= feet) {
        hitPlayer(player, effects, 24, head.x, head.y, 'Hit by a spiked pendulum! Confused!', { confused: SWING_CONFUSED_DURATION });
      }
      continue;
    }

    if (trap.kind === 'false-ground') {
      const topY = trap.ty * TILE;
      const steppedOn = !player.flightOrigin && player.grounded &&
        Math.abs(player.x - x) < 10 && Math.abs(feet - topY) < 4;
      if (trap.state === 'armed') {
        if (steppedOn) {
          trap.state = 'cracking';
          trap.timer = trap.delay ?? .14;
          crackSiblingFalseGround(world, trap);
        }
        continue;
      }
      if (trap.state === 'cracking') {
        trap.timer -= dt;
        if (trap.timer <= 0) {
          const mat = tileAt(world, trap.tx, trap.ty) || MATERIAL.stone;
          if (breakFloor) breakFloor(trap);
          else {
            editTile(world, trap.tx, trap.ty, MATERIAL.air);
            trap.state = 'broken';
          }
          effects.push({
            x, y: topY + 8, material: mat, count: 8, spread: 58,
            message: steppedOn ? 'The false floor gave way!' : undefined,
          });
        }
      }
      continue;
    }

    if (trap.kind === 'dart') {
      const dir = trap.dir ?? 1;
      const centerY = trap.ty * TILE + TILE / 2;
      if (trap.state === 'armed') {
        const ahead = (player.x - x) * dir;
        if (!player.flightOrigin && ahead > 0 && ahead <= 11 * TILE && Math.abs(middle - centerY) <= 18) {
          const playerTx = Math.floor(player.x / TILE);
          let clear = true;
          for (let stepTx = trap.tx + dir; dir > 0 ? stepTx <= playerTx : stepTx >= playerTx; stepTx += dir) {
            if (tileAt(world, stepTx, trap.ty)) {
              clear = false;
              break;
            }
          }
          if (clear) {
            trap.state = 'springing';
            trap.timer = 0.3;
          }
        }
        continue;
      }
      trap.timer -= dt;
      if (trap.timer > 0) continue;
      if (trap.state === 'springing') {
        world.projectiles ??= [];
        world.projectiles.push({
          kind: 'temple-dart',
          x: x + dir * 9,
          y: centerY,
          dx: dir * 280,
          dy: 0,
          life: 1.5,
          damage: 26,
          poisonDuration: 6,
        });
        trap.state = 'spent';
        trap.timer = 2.4;
      } else {
        trap.state = 'armed';
      }
      continue;
    }

    if (trap.kind === 'spear-drop') {
      const topY = trap.ty * TILE;
      const dropPx = spearDropClearancePx(world, trap.tx, trap.ty);
      const inSpearZone = !player.flightOrigin && Math.abs(player.x - x) < 16 &&
        feet >= topY && player.y <= topY + dropPx;
      if (trap.state === 'armed') {
        if (inSpearZone && dropPx >= TILE) {
          trap.state = 'springing';
          trap.timer = 0.34;
        }
        continue;
      }
      trap.timer -= dt;
      if (trap.state === 'extended' && inSpearZone && Math.abs(player.x - x) < 10) {
        hitPlayer(player, effects, 32, x, topY + 20, 'Skewered by a ceiling spear trap! Bleeding!', { bleed: 8 });
      }
      if (trap.timer > 0) continue;
      if (trap.state === 'springing') {
        if (inSpearZone && Math.abs(player.x - x) < 10) {
          hitPlayer(player, effects, 32, x, topY + 20, 'Skewered by a ceiling spear trap! Bleeding!', { bleed: 8 });
        }
        trap.state = 'extended';
        trap.timer = 0.65;
      } else if (trap.state === 'extended') {
        trap.state = 'spent';
        trap.timer = 2.1;
      } else {
        trap.state = 'armed';
      }
      continue;
    }

    if (trap.kind === 'flame-jet') {
      const jet = flameJetPhase(trap, elapsed);
      trap.state = jet.mode;
      if (jet.mode === 'burning') {
        const reach = flameJetReachPx(world, trap.tx, trap.ty, jet.height);
        if (!player.flightOrigin && Math.abs(player.x - x) < 11 && feet > y - reach && player.y < y) {
          hitPlayer(player, effects, 24, x, y - 18, 'Scorched by a temple flame jet!');
          if (!player.flightOrigin) player.dy = Math.min(player.dy, -90);
        }
      }
      continue;
    }

    if (trap.kind === 'saw') {
      const pos = sawTrapPosition(trap, elapsed);
      if (!player.flightOrigin && Math.hypot(player.x - pos.x, middle - pos.y) <= 13) {
        hitPlayer(player, effects, 28, pos.x, pos.y, 'Sliced by a temple sawblade! Bleeding!', { bleed: 8 });
      }
      continue;
    }

    if (trap.kind === 'spike') {
      const playerAtTrap = !player.flightOrigin && Math.abs(player.x - x) < 11 && Math.abs(feet - y) < 6;
      const playerOnSpikes = !player.flightOrigin && Math.abs(player.x - x) < 10 && feet >= y - 14 && player.y <= y;
      const mobAtTrap = mobOnTrap(world, x, y);
      if (trap.state === 'armed') {
        if (playerAtTrap || mobAtTrap) {
          trap.state = 'springing';
          trap.timer = .12;
        }
        continue;
      }
      trap.timer -= dt;
      if (trap.state === 'extended' && playerOnSpikes) {
        hitPlayer(player, effects, 20, x, y - 6, 'Impaled by floor spikes! Bleeding!', { bleed: BLEED_DURATION });
      }
      if (trap.timer > 0) continue;
      if (trap.state === 'springing') {
        if (mobAtTrap) hurtMob(mobAtTrap, x);
        if (playerOnSpikes) {
          hitPlayer(player, effects, 20, x, y - 6, 'Impaled by floor spikes! Bleeding!', { bleed: BLEED_DURATION });
          if (!player.flightOrigin) player.dy = Math.min(player.dy, -85);
        }
        trap.state = 'extended';
        trap.timer = 1.0;
      } else if (trap.state === 'extended') {
        trap.state = 'spent';
        trap.timer = 2.6;
      } else {
        trap.state = 'armed';
      }
      continue;
    }

    const playerAtTrap = !player.flightOrigin && Math.abs(player.x - x) < 9 && Math.abs(feet - y) < 5;
    const mobAtTrap = mobOnTrap(world, x, y);
    if (trap.state === 'armed') {
      if (playerAtTrap || mobAtTrap) {
        trap.state = 'springing';
        trap.timer = .23;
      }
      continue;
    }
    trap.timer -= dt;
    if (trap.timer > 0) continue;
    if (trap.state === 'springing') {
      if (mobAtTrap) hurtMob(mobAtTrap, x);
      if (playerAtTrap) hitPlayer(player, effects, 18, x, y, 'Caught in a bear trap! Bleeding!', { bleed: BLEED_DURATION });
      trap.state = 'spent';
      trap.timer = 4;
    } else {
      trap.state = 'armed';
    }
  }
}
