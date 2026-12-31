import { audio } from './engine.js';
import { catalog } from './catalog.js';
import { TILE, WEST_EXTENSION } from '../world/generation.js';
import { rainDensity } from '../world/immersion.js';
import { zoneAt } from '../world/zones.js';
import { groveDistance, inRootGrove, isDryIslandCave, ROOT_GROVE } from '../world/island-cave.js';
import { shipwreckOrigin, WRECK_WIDTH, WRECK_HEIGHT } from '../world/shipwreck.js';
import { WATER_TEMPLE_ZONE } from '../world/water-temple-interior.js';
import { playerHeadInWater, playerInWater, soundedWaterJump } from '../gameplay/player.js';
import { bossEncounter, musicEncounter } from '../gameplay/boss-encounter.js';

export { bossIds } from '../gameplay/boss-encounter.js';
const AREA_SETTLE_MS = 1200;
const BOSS_RELEASE_MS = 1200;
const COMBAT_HOLD_MS = 8000;
const SCORE_FADE_SECONDS = 3;
// Scores fade out and then in. Fit both halves inside the reveal, and
// inside the Gatekeeper's .75s armor break for phase two.
const BOSS_SCORE_FADE_SECONDS = .55;
const BOSS_PHASE_FADE_SECONDS = .32;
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
  let previousGame, previousPlayer, previousHealth, previousDowned, previousInWater, previousCombatSerial;
  let previousWorld, combatArea, boss, lastBossAt;
  let combatUntil = 0, area, pendingArea, areaSince = 0, next = 0;
  let nextSplash = 0, groveGain = 0;
  let stableUnderwater = false, pendingUnderwater = false, waterSince = 0;
  function update(game, conditions, { now, arrival = false, playing = true, encounter } = {}) {
    if (!Number.isFinite(now) || now < next) return;
    next = now + 100;
    const p = game.player, underwater = playerHeadInWater(game.world, p);
    const inWater = playerInWater(game.world, p);
    const combatSerial = p.audioCombatSerial ?? 0;
    const reset = previousGame !== game || previousPlayer !== p || previousWorld !== game.world;
    if (reset) {
      previousWorld = game.world;
      boss = null;
      groveGain = 0;
      if (previousGame !== game) previousDowned = !!p.downed;
      previousGame = game; previousHealth = p.health;
      previousInWater = inWater; nextSplash = now; stableUnderwater = pendingUnderwater = underwater; waterSince = now;
      previousPlayer = p; previousCombatSerial = combatSerial;
      combatUntil = 0; area = null; pendingArea = null;
    }
    if (underwater !== pendingUnderwater) { pendingUnderwater = underwater; waterSince = now; }
    if (now - waterSince >= 450) stableUnderwater = pendingUnderwater;
    engine.setListener({ x: p.x, y: p.y + p.height / 2, underwater: stableUnderwater });
    const contact = playing && combatSerial > previousCombatSerial;
    if (playing) {
      if (!!p.downed !== previousDowned) void engine.play(p.downed ? 'sfx.player.death' : 'sfx.player.respawn');
      else if (!p.downed && p.health < previousHealth) void engine.play('sfx.player.hurt');
      // Takeoff already splashed. Keep the next splash available for re-entry.
      if (inWater !== previousInWater && now >= nextSplash && (inWater || !soundedWaterJump(p))) {
        void engine.play(inWater ? 'sfx.movement.water-enter' : 'sfx.movement.water-exit');
        nextSplash = now + 600;
      }
    }
    previousHealth = p.health; previousDowned = !!p.downed; previousInWater = inWater; previousCombatSerial = combatSerial;
    const candidate = areaFor(game, underwater || (inWater && !p.raftId && !p.isSailingOnRaft));
    if (candidate !== pendingArea) { pendingArea = candidate; areaSince = now; }
    // The tree theme follows distance immediately. On leaving its reach, the
    // cave must take over even if a previous surface transition is still pending.
    const leavingGrove = groveGain > 0 && candidate === 'cave';
    groveGain = groveMusicGain(p, candidate);
    if (!area || now - areaSince >= AREA_SETTLE_MS || (leavingGrove && !groveGain)) area = candidate;

    // Follow the HUD, but give previews and pursuits without a HUD the same
    // grace as a brief gap between attacks. Crossing mobs mustn't loop intros.
    const previousBoss = boss;
    const active = musicEncounter(game, encounter);
    const retain = !encounter && boss?.mob?.health > 0 && !(boss.mob.respawn > 0) &&
      now - lastBossAt < BOSS_RELEASE_MS && game.world.mobs?.includes(boss.mob);
    if (active && (!retain || active.mob === boss.mob)) {
      // Lifesteal can take the Warden back over half health mid-phrase.
      if (!boss || active.mob !== boss.mob || active.phase >= boss.phase) boss = active;
      lastBossAt = now;
      if (boss.id !== previousBoss?.id) void engine.play('sfx.boss.' + boss.id + '.intro');
    } else if (!active && (p.downed || p.flightOrigin || p.godMode || !retain)) {
      boss = null;
    }

    // Boss hits must not leave an ordinary battle queued behind the boss.
    if (boss || previousBoss || p.downed || p.flightOrigin || p.godMode) {
      combatUntil = 0;
    } else if (contact) {
      combatArea = candidate;
      combatUntil = now + COMBAT_HOLD_MS;
    } else if (area === candidate && combatArea !== area) {
      combatUntil = 0;
    }
    const combat = now < combatUntil && combatArea === area;
    const score = musicFor({ area, night: conditions.night, boss, combat, downed: p.downed, arrival, grove: groveGain > 0 }, registry);
    // Let the cavern bed gradually come forward below the ruined halls.
    // Keep one uninterrupted score as the player climbs across the boundary.
    const depth = area === 'underground' ? Math.max(0, Math.min(1, (p.y / TILE - 465) / 36)) : 0;
    const scoreGain = score === 'music.area.root-grove' ? groveGain :
      score === 'music.area.underground' ? 1 - depth * .18 : 1;
    const fade = boss?.phase === 2 ? BOSS_PHASE_FADE_SECONDS : boss ? BOSS_SCORE_FADE_SECONDS : SCORE_FADE_SECONDS;
    engine.setLoop('score', score, { fade, gain: scoreGain * (playing ? 1 : .65) });
    engine.setLoop('environment', 'ambience.area.' + area, { fade: 1.8, gain: 1 + depth * .07 });
    // The ocean and underwater areas already have their own pressure beds.
    // Do not stack an unrelated muffled layer over them.
    engine.setLoop('underwater', null, { fade: .6 });
    // Rain reaches swimmers at the surface as well as the shore and raft.
    // Follow the visible rain front, independently of the score's area delay.
    const exposed = !stableUnderwater && ['island', 'sailing', 'jungle', 'ocean', 'mermaid'].includes(candidate);
    const rain = exposed ? Math.min(1, Math.max(0, conditions.rain ?? 0)) : 0;
    const density = rain > 0 ? rainDensity(p.x, conditions.front) : 0;
    engine.setLoop('weather', rain > 0 ? 'ambience.rain' : null, {
      fade: 1.2, gain: Math.sqrt(rain) * (.65 + .35 * density),
    });
  }
  return { update };
}
