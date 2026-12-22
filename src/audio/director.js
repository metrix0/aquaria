import { audio } from './engine.js';
import { catalog } from './catalog.js';
import { TILE, WEST_EXTENSION } from '../world/generation.js';
import { zoneAt } from '../world/zones.js';
import { groveDistance, inRootGrove, isDryIslandCave, ROOT_GROVE } from '../world/island-cave.js';
import { shipwreckOrigin, WRECK_WIDTH, WRECK_HEIGHT } from '../world/shipwreck.js';
import { WATER_TEMPLE_ZONE } from '../world/water-temple-interior.js';
import { playerHeadInWater, playerInWater } from '../gameplay/player.js';
import { bossEncounter } from '../gameplay/boss-encounter.js';

export { bossIds } from '../gameplay/boss-encounter.js';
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
  const boss = bossEncounter(game);
  return boss && { id: boss.id, phase: boss.phase };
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
  let previousGame, previousPlayer, previousHealth, previousDowned, previousInWater, previousBoss, previousCombatSerial;
  let combatUntil = 0, area, pendingArea, areaSince = 0, next = 0;
  let nextSplash = 0;
  let stableUnderwater = false, pendingUnderwater = false, waterSince = 0;
  function update(game, conditions, { now, arrival = false, playing = true, encounter } = {}) {
    if (!Number.isFinite(now) || now < next) return;
    next = now + 100;
    const p = game.player, underwater = playerHeadInWater(game.world, p);
    const inWater = playerInWater(game.world, p);
    const combatSerial = p.audioCombatSerial ?? 0;
    if (previousGame !== game) {
      previousGame = game; previousHealth = p.health; previousDowned = !!p.downed;
      previousInWater = inWater; nextSplash = now; stableUnderwater = pendingUnderwater = underwater; waterSince = now; previousBoss = null; previousPlayer = p; previousCombatSerial = combatSerial;
      combatUntil = 0; area = null; pendingArea = null;
    }
    if (underwater !== pendingUnderwater) { pendingUnderwater = underwater; waterSince = now; }
    if (now - waterSince >= 450) stableUnderwater = pendingUnderwater;
    engine.setListener({ x: p.x, y: p.y + p.height / 2, underwater: stableUnderwater });
    if (playing) {
      if (p.health < previousHealth) { combatUntil = now + 8000; void engine.play('sfx.player.hurt'); }
      if (combatSerial > (previousPlayer === p ? previousCombatSerial : 0)) combatUntil = now + 8000;
      if (!!p.downed !== previousDowned) void engine.play(p.downed ? 'sfx.player.death' : 'sfx.player.respawn');
      // A swimmer taking a breath has not left the water.
      if (inWater !== previousInWater && now >= nextSplash) {
        void engine.play(inWater ? 'sfx.movement.water-enter' : 'sfx.movement.water-exit');
        nextSplash = now + 600;
      }
    }
    previousHealth = p.health; previousDowned = !!p.downed; previousInWater = inWater; previousPlayer = p; previousCombatSerial = combatSerial;
    const candidate = areaFor(game, underwater || (inWater && !p.raftId && !p.isSailingOnRaft));
    if (candidate !== pendingArea) { pendingArea = candidate; areaSince = now; }
    if (!area || now - areaSince >= 1200) area = candidate;
    const boss = encounter === undefined ? bossFor(game) : encounter;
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
    engine.setLoop('weather', !stableUnderwater && ['island','sailing','jungle'].includes(area) && conditions.rain > .04 ? 'ambience.rain' : null, { fade: 1.2, gain: Math.min(1, conditions.rain ?? 0) });
  }
  return { update };
}
