import { solidAt, waterTileAt } from '../world.js';
import { COLS, ROWS, TILE, generateMobs } from '../world/generation.js';
import { mobSpec } from './mobs.js';
import { pickEnemyType } from './enemies/enemy-fish.js';
import { KRAKEN_ENGAGE_RANGE, KRAKEN_SURFACE_Y, KRAKEN_VERTICAL_REACH } from './enemies/kraken.js';
import { FALSE_SCHOLAR_SPAWN_DURATION } from './enemies/false-scholar.js';
import { FALSE_WARDEN_SPAWN_DURATION } from './enemies/false-warden.js';
import { SPAWN_CATEGORIES } from './spawn-catalog.js';

export { SPAWN_CATEGORIES };

const allowed = new Map(SPAWN_CATEGORIES.flatMap(category => category.entries));
const groundedKinds = new Set([
  'crystal-mimic', 'lantern-keeper', 'ceiling-stalker', 'chained-knight', 'hollow-king',
  'spider', 'archer', 'miner', 'scorpion', 'hammer', 'greatsword', 'armored-skeleton', 'false-warden', 'false-wayfarer', 'false-scholar', 'mimic',
  'cannibal-spear', 'cannibal-bow', 'tribal-brute', 'shaman', 'cave-frog', 'frog', 'temple-guardian', 'temple-priest',
  'ambient-ant', 'ambient-spider',
]);
const waterKinds = new Set([
  'fish', 'jellyfish', 'squid', 'shark', 'sawfish', 'volt-angler', 'pink-dolphin', 'lionfish', 'pufferfish', 'kraken', 'reef-snapper', 'lanternfish', 'bone-parasite',
]);

function clearSpace(world, x, y, spec, ground = false) {
  const halfWidth = Math.max(3, spec.width / 2);
  const top = y + spec.centerY - spec.height / 2;
  const bottom = y + spec.centerY + spec.height / 2 - .01;
  for (let tx = Math.floor((x - halfWidth) / TILE); tx <= Math.floor((x + halfWidth) / TILE); tx++) {
    for (let ty = Math.floor(top / TILE); ty <= Math.floor(bottom / TILE); ty++) {
      if (solidAt(world, tx, ty)) return false;
    }
  }
  if (!ground) return true;
  const feet = y + spec.centerY + spec.height / 2;
  const floor = Math.floor((feet + 1) / TILE);
  return solidAt(world, Math.floor(x / TILE), floor)
    && !waterTileAt(world, Math.floor(x / TILE), floor - 1);
}

function spawnLocation(world, player, kind, spec) {
  const facing = player.facing < 0 ? -1 : 1;
  const center = player.y + player.height / 2;
  const sea = waterKinds.has(kind);
  const ground = groundedKinds.has(kind);
  const candidates = [];
  for (const distance of [4, 6, 8, 10, 12, -4, -6, -8, -10, -12]) {
    const x = Math.round((player.x + facing * distance * TILE) / TILE) * TILE + TILE / 2;
    if (x < TILE * 3 || x > (COLS - 3) * TILE) continue;
    for (const delta of [0, -1, 1, -2, 2, -3, 3, -4, 4, -6, 6, -8, 8, -10, 10]) {
      const y = ground
        ? Math.round((center + delta * TILE) / TILE) * TILE - (spec.centerY + spec.height / 2)
        : center + delta * TILE;
      if (y - spec.height < TILE || y + spec.height >= (ROWS - 2) * TILE) continue;
      if (kind !== 'worm' && kind !== 'giant-spider' && !clearSpace(world, x, y, spec, ground)) continue;
      if ((kind === 'worm' || kind === 'giant-spider') && solidAt(world, Math.floor(x / TILE), Math.floor(y / TILE))) continue;
      const wet = waterTileAt(world, Math.floor(x / TILE), Math.floor(y / TILE));
      // First prefer the intended habitat, but allow free testing anywhere.
      candidates.push({ x, y, wet, cost: Math.abs(distance) + Math.abs(delta) * 0.65 });
    }
  }
  // The island spawn is too high for the Kraken's full stance to fit in
  // the ordinary search. Look along the waterline for the nearest clear bay.
  if (!candidates.length && kind === 'kraken' && Math.abs(center - KRAKEN_SURFACE_Y) <= KRAKEN_VERTICAL_REACH) {
    const y = KRAKEN_SURFACE_Y;
    for (let d = 4 * TILE; d <= KRAKEN_ENGAGE_RANGE + spec.width / 2; d += TILE) {
      for (const side of [facing, -facing]) {
        const x = player.x + side * d;
        if (x < spec.width / 2 || x + spec.width / 2 >= COLS * TILE) continue;
        if (waterTileAt(world, Math.floor(x / TILE), Math.floor(y / TILE)) && clearSpace(world, x, y, spec)) {
          return { x, y, wet:true };
        }
      }
    }
  }
  if (!candidates.length) return null;
  candidates.sort((a, b) =>
    (sea && a.wet !== b.wet ? (a.wet ? -1 : 1) : 0) || a.cost - b.cost);
  return candidates[0];
}

let spawnSerial = 0;

function spawnMobFromMap(world, player, kind, registry) {
  if (!registry.has(kind)) return { error: 'Unknown creature.' };
  const fishType = kind === 'reef-snapper' || kind === 'lanternfish';
  const actualKind = fishType ? 'fish' : kind;
  const template = generateMobs().find(mob => mob.kind === actualKind) ?? { kind: actualKind };
  const spec = mobSpec(template);
  if (!spec) return { error: 'This creature cannot be spawned.' };
  const position = spawnLocation(world, player, actualKind, spec);
  if (!position) return { error: 'No clear space near your character. Move and try again.' };

  const index = ++spawnSerial;
  const mob = {
    ...template,
    ...position,
    id: 'test-spawn-' + index,
    kind: actualKind,
    homeX: position.x, homeY: position.y,
    health: spec.maxHealth, maxHealth: spec.maxHealth,
    respawn: 0, respawnDelay: 0, hurt: 0, flee: 0,
    dx: 0, dy: 0, cooldown: 0, windup: 0,
    facing: player.facing < 0 ? -1 : 1,
    phase: index * 0.83,
  };
  if (fishType) {
    mob.enemyType = pickEnemyType(kind === 'lanternfish', kind === 'lanternfish' ? .999 : 0);
    mob.remainingLife = 600;
  }
  if (kind === 'ghost') {
    mob.resident = true;
    mob.remainingLife = 600;
  }
  if (kind === 'mimic') {
    mob.awakened = true;
    mob.attackTimer = .5;
  }
  if (kind === 'frog' || kind === 'temple-priest') {
    mob.praying = false;
    mob.cultAggro = true;
  }
  if (kind === 'temple-guardian') {
    mob.awakened = true;
  }
  if (kind === 'false-warden') {
    mob.wardenSpawn = FALSE_WARDEN_SPAWN_DURATION;
  }
  if (kind === 'false-scholar') {
    mob.scholarSpawn = FALSE_SCHOLAR_SPAWN_DURATION;
    mob.hyperBeamCooldown = 3.5;
    mob.beastCooldown = 0;
    mob.feastCooldown = 2.5;
  }
  // Test spawns are ephemeral and won't silently respawn or pollute saved games.
  mob.testSpawn = true;
  world.mobs.push(mob);
  return { mob, name: registry.get(kind) };
}

export function spawnEnemyNear(world, player, kind) {
  if (!allowed.has(kind)) return { error: 'Unknown enemy.' };
  return spawnMobFromMap(world, player, kind, allowed);
}

