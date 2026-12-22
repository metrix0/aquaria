import { audio } from './engine.js';
import { catalog } from './catalog.js';
import { TILE, WEST_EXTENSION } from '../world/generation.js';
import { zoneAt } from '../world/zones.js';
import { groveDistance, inRootGrove, isDryIslandCave, GATEKEEPER_ARENA, ROOT_GROVE } from '../world/island-cave.js';
import { shipwreckOrigin, WRECK_WIDTH, WRECK_HEIGHT } from '../world/shipwreck.js';
import { WATER_TEMPLE_ZONE } from '../world/water-temple-interior.js';
import { playerHeadInWater } from '../gameplay/player.js';

export const bossIds = Object.freeze(['gatekeeper','kraken','false-warden','false-wayfarer','false-scholar','captain-ghost','bone-parasite','temple-priest','temple-guardian','jade-serpent']);
const GROVE_MUSIC_REACH = 112;
const GROVE_MUSIC_HORIZONTAL_REACH = GROVE_MUSIC_REACH + 30;
const GROVE_MUSIC_FULL_DISTANCE = 9;

function groveMusicGain(player, area) {
  if (area !== 'cave' && area !== 'root-grove') return 0;
  const column = player.x / TILE - WEST_EXTENSION;
  const row = (player.y + player.height / 2) / TILE;
  const horizontalOffset = column - ROOT_GROVE.column;
  const outerOffset = Math.max(0, Math.abs(horizontalOffset) - GROVE_MUSIC_FULL_DISTANCE);
  const horizontalScale = (GROVE_MUSIC_REACH - GROVE_MUSIC_FULL_DISTANCE) / (GROVE_MUSIC_HORIZONTAL_REACH - GROVE_MUSIC_FULL_DISTANCE);
  const adjustedColumn = column - Math.sign(horizontalOffset) * outerOffset * (1 - horizontalScale);
  const distance = groveDistance(adjustedColumn, row);
  const proximity = Math.max(0, Math.min(1, (GROVE_MUSIC_REACH - distance) / (GROVE_MUSIC_REACH - GROVE_MUSIC_FULL_DISTANCE)));
  return proximity * (.7 + .3 * proximity);
}

export function areaFor({ player, zone }, underwater) {
  if (zone === WATER_TEMPLE_ZONE) return 'water-temple';
  const col = player.x / TILE - WEST_EXTENSION, row = (player.y + player.height / 2) / TILE;
  if (col >= shipwreckOrigin.column && col <= shipwreckOrigin.column + WRECK_WIDTH &&
      row >= shipwreckOrigin.row && row <= shipwreckOrigin.row + WRECK_HEIGHT) return 'shipwreck';
  if (inRootGrove(col, row)) return 'root-grove';
  const region = zoneAt(player);
  if (region) return region;
  if (isDryIslandCave(Math.floor(col), Math.floor(row))) return 'cave';
  if (underwater) return 'ocean';
  if (player.raftId || player.isSailingOnRaft) return 'sailing';
  return 'island';
}
export function bossFor(game) {
  const p = game.player;
  if (p.downed || p.flightOrigin || p.godMode) return null;
  let nearest = null, distance = Infinity;
  for (const mob of game.world.mobs ?? []) {
    const id = mob.kind === 'ghost' && mob.resident ? 'captain-ghost' : mob.kind;
    if (!bossIds.includes(id) || !(mob.health > 0) || mob.respawn > 0) continue;
    const d = Math.hypot(mob.x - p.x, mob.y - p.y);
    const col = p.x / TILE - WEST_EXTENSION, row = (p.y + p.height) / TILE;
    const active = id === 'gatekeeper' ? mob.awakened && (mob.testSpawn ? d < 850 : col >= GATEKEEPER_ARENA.left && col <= GATEKEEPER_ARENA.right + 1 && row >= GATEKEEPER_ARENA.top && row <= GATEKEEPER_ARENA.floor + 1)
      : id === 'kraken' ? d < 600 && (mob.engaged || mob.devour || mob.grabbing)
      : d < 480 && (id.startsWith('false-') || mob.awakened || mob.cultAggro || mob.hurt > 0 || mob.aggroTimer > 0 || mob.biteFlash > 0 || mob.retreatTimer > 0 || (id === 'captain-ghost' || id === 'bone-parasite') && d < 280);
    if (active && d < distance) { distance = d; nearest = { id, phase: mob.health <= mob.maxHealth * .5 ? 2 : 1 }; }
  }
  return nearest;
}
export function musicFor({ area, night, boss, combat, downed, arrival, grove }, registry = catalog) {
  const choices = [
    ...(downed ? ['music.death'] : []),
    ...(boss ? [boss.phase === 2 ? 'music.boss.' + boss.id + '.phase2' : null, 'music.boss.' + boss.id, 'music.action.boss'] : []),
    ...(combat ? ['music.action.' + area, 'music.action.default'] : []),
    ...(arrival ? ['music.arrival'] : []),
    grove ? 'music.area.root-grove' : null,
    night ? 'music.area.' + area + '.night' : null, 'music.area.' + area, 'music.area.island'
  ];
  return choices.find(id => id && registry[id]) ?? null;
}
export function createAudioDirector(engine = audio, registry = catalog) {
  let previousGame, previousHealth, previousDowned, previousUnderwater, previousBoss, previousAttack, previousCombatSerial;
  let combatUntil = 0, area, pendingArea, areaSince = 0, next = 0;
  let stableUnderwater = false, pendingUnderwater = false, waterSince = 0;
  function update(game, conditions, { now, arrival = false, playing = true } = {}) {
    if (!Number.isFinite(now) || now < next) return;
    next = now + 100;
    const p = game.player, underwater = playerHeadInWater(game.world, p);
    if (previousGame !== game) {
      previousGame = game; previousHealth = p.health; previousDowned = !!p.downed;
      previousUnderwater = underwater; stableUnderwater = pendingUnderwater = underwater; waterSince = now; previousBoss = null; previousAttack = game.attack; previousCombatSerial = game.audioCombatSerial;
      combatUntil = 0; area = null; pendingArea = null;
    }
    if (underwater !== pendingUnderwater) { pendingUnderwater = underwater; waterSince = now; }
    if (now - waterSince >= 450) stableUnderwater = pendingUnderwater;
    engine.setListener({ x: p.x, y: p.y + p.height / 2, underwater: stableUnderwater });
    if (playing) {
      if (p.health < previousHealth) { combatUntil = now + 8000; void engine.play('sfx.player.hurt'); }
      if ((game.attack && game.attack !== previousAttack) || game.audioCombatSerial !== previousCombatSerial) combatUntil = now + 8000;
      if (!!p.downed !== previousDowned) void engine.play(p.downed ? 'sfx.player.death' : 'sfx.player.respawn');
      if (underwater !== previousUnderwater) void engine.play(underwater ? 'sfx.movement.water-enter' : 'sfx.movement.water-exit');
    }
    previousHealth = p.health; previousDowned = !!p.downed; previousUnderwater = underwater; previousAttack = game.attack; previousCombatSerial = game.audioCombatSerial;
    const candidate = areaFor(game, underwater);
    if (candidate !== pendingArea) { pendingArea = candidate; areaSince = now; }
    if (!area || now - areaSince >= 1200) area = candidate;
    const boss = bossFor(game);
    if (boss?.id !== previousBoss && boss) void engine.play('sfx.boss.' + boss.id + '.intro');
    previousBoss = boss?.id ?? null;
    const combat = now < combatUntil;
    const groveGain = groveMusicGain(p, candidate);
    const score = musicFor({ area, night: conditions.night, boss, combat, downed: p.downed, arrival, grove: groveGain > 0 }, registry);
    const scoreGain = score === 'music.area.root-grove' ? groveGain : 1;
    engine.setLoop('score', score, { fade: boss ? .85 : 2.4, gain: scoreGain * (playing ? 1 : .65) });
    engine.setLoop('environment', 'ambience.area.' + area, { fade: 1.8 });
    // The ocean and underwater areas already have their own pressure beds.
    // Do not stack an unrelated muffled layer over them.
    engine.setLoop('underwater', null, { fade: .6 });
    engine.setLoop('weather', !underwater && ['island','sailing','jungle'].includes(area) && conditions.rain > .04 ? 'ambience.rain' : null, { fade: 1.2, gain: Math.min(1, conditions.rain ?? 0) });
  }
  return { update };
}
