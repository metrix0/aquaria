import { awakenGuardian, PYRAMID_ALTARS, pyramidAltarItem } from './gameplay/enemies/pyramid-guardians.js';
import { ringPalaceChime } from './gameplay/palace.js';
import { CITY_COLS, MARBLE_CITY_ZONE } from './world/marble-city.js';
import { cityExposure, cityGateItem } from './gameplay/city-gates.js';
import { createRenderBudget } from './render-budget.js';
import { createRuneSync } from './multiplayer/rune-sync.js';
import { createTossSync, previewToss } from './multiplayer/toss.js';
import { ensureCrew } from './multiplayer/crew.js';
import { toggleCarry, checkCarry } from './gameplay/carry.js';
import { renderRuneOffers } from './rune-ui.js';
import { canReachRune, RUNE_HALF_WIDTH } from './gameplay/runes.js';
import { RUNE_BREAK_SECONDS } from './rune-art.js';
import { createAudioDirector } from './audio/director.js';
import { bossArrival, cameraLead, createBossHud, createBossTracker } from './boss-hud.js';
import { emitBreath, emitBurst, emitStride, updateParticles } from './particles.js';
import { createCombatFeedback, incomingContact } from './combat-feedback.js';
import { createEnvironmentAudio } from './world/environment-audio.js';
import { stepCreatureAudio } from './gameplay/enemies/creature-audio.js';
import { reducedEffects } from './display-preferences.js';
import { audio, playSound } from './audio/engine.js';
import { createWorldAudio } from './gameplay/world-audio.js';
import { lootCatalog } from './loot-catalog.js';
import { bindAudioControls } from './audio/controls.js';
import { deselectWorld, eliminated, loseRoom, loseWorld, lostWorld, record, roomKey, roomLost, syncWorlds } from './world-library.js';
import { session } from './play-session.js';
import { bindPauseSave } from './pause-save.js';
import { ringBelfry, stepBelfry } from './gameplay/leviathan-belfry.js';
import { skyCamera } from './sky-camera.js';
import { nearestDowned } from './gameplay/revival.js';
import { cycleCoralMark } from './world/ocean-layout.js';
import { Inventory, ITEMS, WOODEN_SHIELD } from './inventory.js';
import { MAP_ID } from './charts.js';
import { activateClass, unlockSkill as purchaseSkill, absorbSouls, grantDebugSouls, equipSkill, equippedSkill } from './classes.js';
import { ARROW, BOW, FIREPLACE, CAULDRON, MORNINGSTAR, POISON_ARROW, WORKBENCH } from './content.js';
import { useRootRing } from './gameplay/root-ring.js';
import { maintainRaft, reclaimRaft, placeOnRaft, removeFromRaft, toggleRaftHelm } from './gameplay/raft.js';
import { createCombatSync } from './multiplayer/combat-sync.js';
import { applyRemoteRafts, pruneRemoteRafts, raftBroadcast } from './multiplayer/raft-sync.js';
import { equippedHook, useGrapplingHook } from './gameplay/hook.js';
import { wakeMimic } from './gameplay/enemies/mimic.js';
import { killNearestBoss, stepMobs, targetMobAt } from './gameplay/mobs.js';
import { spawnEnemyNear } from './gameplay/enemy-spawner.js';
import { spawnPirateShip } from './gameplay/pirates.js';
import { createScreenShake, nearbyShake } from './gameplay/screen-shake.js';
import { CRAWL_HEIGHT, PLAYER_SIZE, playerHeadInWater, playerImmobilized, playerInWater, toggleGodMode } from './gameplay/player.js';
import { config } from './config.js';
import { WEATHER_MODES, worldConditions } from './environment.js';
import { beginSpellDraw, releaseSpellDraw, beginBowDraw, aimBow, releaseBowDraw, beginMorningstarSwing, aimMorningstar, releaseMorningstar, advanceMining, applyTerrain, awardTileAction, chestAt, collectChest, commitTileAction, activateColiseumPedestal, activatePistonHelm, activateTelescope, activateTempleSign, advanceTempleSignAwakening, coliseumPedestalAt, exitTelescope, exitTempleSign, beginClassStatueAwakening, advanceClassStatueAwakening, craftItem, cauldronAt, createGame, equippedFeet, equippedRing, equippedSnorkel, equippedAddon, fireplaceAt, grantItem, moveInventoryStack, nearestItem, pistonHelmAt, planTileAction, prepareChestLoot, resetRoomProgress, retrievePlacedRope, stepGame, targetTile, telescopeAt, templeDoorAt, templeSignAt, toggleCheat, transitionZone, useDressing, useFood, useUtilityItem, useWeapon, workbenchAt } from './gameplay/simulation.js';
import { bindInput } from './input.js';
import { TELEPORT_DESTINATIONS, teleportPlayer } from './gameplay/teleport.js';
import { useScholarSkill, receiveFeasts } from './gameplay/scholar.js';
import { receiveMends } from './gameplay/spell-combat.js';
import { useWayfarerSkill } from './gameplay/wayfarer.js';
import { useWardenSkill, updateWardenAllies, wardenAttackBlocked } from './gameplay/warden.js';
import { connectRoom, roomCode } from './multiplayer/client.js';
import { createRenderer } from './render.js';
import { createTelescopeOverlay } from './telescope-view.js';
import { createPerformanceStats } from './performance-stats.js';
import { encodeSave, decodeSave, createBrowserSave } from './save.js';
import { createIslandReveal } from './start-flow.js';
import { createUI } from './ui.js';
import { createZoneTitle, createZoneTracker, titleZoneAt } from './zone-title.js';
import { version } from './build-info.js';
import { inWater, worldCols, worldRows, worldTopRow } from './world.js';
import { OVERWORLD_ZONE, TEMPLE_ANCIENT_SIGN, TEMPLE_SIGN_PART_1, TEMPLE_SIGN_PART_2, WATER_TEMPLE_INTERIOR, WATER_TEMPLE_ZONE } from './world/water-temple-interior.js';
import { TILE, clamp } from './world/generation.js';

// Keep layout measurable for resize() without exposing an unpainted canvas.
const gameView = document.getElementById('game');
gameView.style.visibility = 'hidden';
document.documentElement.hidden = false;
const audioDirector = createAudioDirector();
const environmentAudio = createEnvironmentAudio();
const updateWorldAudio = createWorldAudio();
bindAudioControls();
const canvas = document.getElementById('scene');
const renderer = createRenderer(canvas);
const { dev, worldId, soloSave, invite, newAppearance } = session;
let hosting = false;
let combatSync;
let runeSync;
let throws;
let throwAim;
const reducedMotion = reducedEffects();
document.documentElement.classList.toggle('reduce-effects', reducedMotion);
let firstPaint = true;
let pausedScene;
const arrival = newAppearance ? createIslandReveal(reducedMotion) : null;
if (arrival) {
  // Resume the shared mixer after navigation when browser policy allows it.
  void audio.unlock().then(ready => {
    if (ready && arrival.active) playSound('sfx.world.landfall');
  });
}
const available = Boolean(config.url && config.publishableKey);
const camera = { x: 0, y: 0, width: 1, height: 1, swimSeconds: 0, swimBlend: 0, crawlSeconds: 0 };
const particles = [];
const drowningWarningSeconds = 8;
const screenShake = createScreenShake();
const combatFeedback = createCombatFeedback(screenShake, reducedMotion);
const bosses = createBossTracker();
const showBoss = createBossHud(document.getElementById('game'));
const zoomLevels = [3, 6, 12.5, 25, 50, 75, 100, 125, 150, 200];
const flightSpeedLevels = [0.5, 1, 2, 4, 8, 16];
let zoomIndex = zoomLevels.indexOf(100);

// Never write a temporary character to a personal slot while joining an invite.
let save = invite ? null : soloSave;
let game = createGame(invite ? null : session.snapshot);
let room;
let finished = false;
let closingRoom;
if (newAppearance) game.player.appearance = newAppearance;
if (newAppearance || session.migrated) {
  game.dirty = true;
  storeProgress();
}
let busy = false;
let editPending = false;
let mining = null;
let miningSwing = null;
let craftingBench;
let selected = 0;
let flightSpeedIndex = flightSpeedLevels.indexOf(1);
let weatherModeIndex = 0;
let count = 1;
let time = 0;
let drowning = 0;
let nextBreathBubble = 0;
let caveShadowsHidden = false;
let message = available ? 'Open this world to friends or join with an invite.' : 'Multiplayer is unavailable in this build.';

function restore(storage) {
  const { snapshot, migrated } = storage.load();
  const loaded = createGame(snapshot);
  if (migrated) {
    loaded.dirty = true;
    storage.write(loaded);
  }
  return loaded;
}

function storeProgress() {
  if (finished || !save) return;
  if (game.player.downed?.gameOver) {
    finishGame();
    return;
  }
  if (worldId && save === soloSave && lostWorld(worldId)) return;
  if (room && !hosting && eliminated(room.id)) return;
  if (!game.dirty) return true;
  save.write(game);
  if (!game.dirty && worldId && save === soloSave) {
    try {
      record(worldId, { modified: Date.now(), ...(worldId === 'legacy' ? {name:'Original world'} : {}) });
    } catch {
      game.dirty = true; // Retry if the browser saved the snapshot but not its metadata.
    }
  }
  return !game.dirty;
}

function disconnectRoom() {
  game.player.carryTarget = null;
  game.wayfarerPeers = game.wayfarerPeersAll = [];
  combatSync?.close();
  combatSync = undefined;
  room.close();
  room = undefined;
  count = 1;
}

function finishGame() {
  // Only a completed death is final. A downed teammate can still be revived.
  finished = true;
  input.clear();
  for (const panel of document.querySelectorAll('dialog[open]')) panel.close();
  const guest = room && !hosting;
  if (guest) {
    loseRoom(room.id);
    document.querySelector('#life-outcome').textContent = 'You have no lives left in this room.';
  } else if (worldId) {
    loseWorld(worldId);
    void syncWorlds().catch(() => {});
  } else {
    save.clear();
  }
  if (room) {
    if (hosting) {
      const host = room;
      closingRoom = host.endHosting().catch(() => host.endHosting()).catch(() => {
        document.querySelector('#life-outcome').textContent = 'World lost. Could not confirm the room closed.';
      });
    }
    disconnectRoom();
    hosting = false;
  }
}

function select(slot) {
  if (selected !== slot) {
    pausedScene = null;
    if (game.attack) game.attack.followUp = null;
    input.stopMining();
    miningSwing = null;
    game.bowDraw = null; game.morningstarDraw = null;
    game.player.spellDraw = null;
    playSound('sfx.ui.hotbar');
  }
  selected = slot;
  const held = game.inventory.hotbar[slot]?.id;
  if (held === 'explorers-map' || held === MAP_ID) input.stopMining();
  ui.select(slot);
}

function showAndSave(note) {
  if (note) ui.notify(note);
  storeProgress();
}

function aimedTile() {
  const { pointer } = input;
  return pointer.active ? targetTile(game, pointer.x + camera.x, pointer.y + camera.y) : null;
}

function aimedMob() {
  const { pointer } = input;
  return pointer.active ? targetMobAt(game, pointer.x + camera.x, pointer.y + camera.y) : null;
}

function mineAtPointer(current, dt) {
  const attempt = advanceMining(game, aimedTile(), current, dt, selected);
  const held = game.inventory.hotbar[selected]?.id;
  return ITEMS[held]?.weapon && !attempt?.tool ? null : attempt;
}

function startMiningSwing({ tx, ty, tier, duration }) {
  const cycles = Math.max(1, Math.round(duration / 0.42));
  miningSwing = { tx, ty, tier, duration: Math.max(0.36, duration / cycles), phase: 0 };
}

function showTileEffect({ tx, ty, before, amount, item }) {
  if (amount < 0) return;
  const x = (tx + .5) * TILE, y = (ty + .5) * TILE;
  emitBurst(particles, {
    x, y, mining: true, count: 10, spread: 60, material: before,
    color: item === 'kelp' ? '#72a78a' : undefined,
  }, inWater(game.world, x, y), reducedMotion);
}

function craftingStation() {
  if (!craftingBench) return;
  if (craftingBench.kind === WORKBENCH.id && workbenchAt(game, craftingBench.tx, craftingBench.ty)) return WORKBENCH.id;
  if (craftingBench.kind === CAULDRON.id && cauldronAt(game,craftingBench.tx,craftingBench.ty)) return CAULDRON.id;
  if (craftingBench.kind === FIREPLACE.id && fireplaceAt(game, craftingBench.tx, craftingBench.ty)) return FIREPLACE.id;
}

function inventoryChanged() {
  pausedScene = null;
  ui.select(selected);
  if (ui.activePanel() === 'backpack-panel') {
    ui.updateBackpack(game);
    if (!ui.openChestId()) ui.updateCraft(game, craftingStation());
  }
  game.dirty = true;
  storeProgress();
}

function emitEffect(effect) {
  const { x, y, count, message, shake, contact } = effect;
  if (contact) combatFeedback.hit(contact, game, camera, time);
  const visible = x >= camera.x - 96 && x <= camera.x + camera.width + 96 &&
    y >= camera.y - 96 && y <= camera.y + camera.height + 96;
  if (visible && count) emitBurst(particles, effect, inWater(game.world, x, y), reducedMotion);
  // A global camera shake is only justified by a nearby impact.
  // World mobs (notably the roaming Kraken) can act far off screen.
  const localShake = nearbyShake(shake, x, y, game.player);
  if (localShake) screenShake.trigger(localShake);
  const boss = bosses.encounter?.mob;
  const shownOnBar = boss && (contact?.hitTarget === (boss.id ?? boss.kind) || effect.bossCueFor === boss.kind);
  if (message && !shownOnBar && !effect.damageOnBar) ui.notify(message);
}

async function editTile(action) {
  if (!action || editPending) return;
  const rewards = action.amount > 0 ? new Inventory(game.inventory) : null;
  const missing = rewards && [
    [action.item, action.amount], ['door', action.supportedDoor ? 1 : 0], ['kelp', action.supportedKelp?.amount ?? 0],
    [action.supportedGem?.gem, action.supportedGem?.amount ?? 0],
    ['wood', action.supportedTree ? Math.round(action.supportedTree.height / TILE) : 0],
    ['seed', action.seedAmount ?? 0],
    ['tent', action.supportedTent ? 1 : 0],
  ].find(([item, amount]) => amount > 0 && !rewards.add(item, amount, { preferHotbar: true }));
  if (missing) {
    input.stopMining();
    ui.notify('No room for more ' + ITEMS[missing[0]].name.toLowerCase() + '.');
    return;
  }
  if (!room || action.fixtureId) commitTileAction(game, action);
  else {
    editPending = true;
    try {
      const response = await room.edit(action);
      if (!response?.accepted) {
        ui.notify('That tile changed. Try again.');
        return;
      }
      awardTileAction(game, action, response.removedDoor);
    } catch {
      ui.notify('Could not confirm the terrain edit.');
      return;
    } finally {
      editPending = false;
    }
  }
  if (action.tentPlace || action.tent || action.supportedTent) playSound('sfx.world.tent');
  if (action.item === 'door' || action.supportedDoor) playSound('sfx.world.door.wood');
  showTileEffect(action);
  if (action.message) ui.notify(action.message);
  inventoryChanged();
}

function inviteLink(id, base = '/play') {
  const url = new URL(base, location.origin);
  url.hash = 'room=' + id;
  return url.href;
}

function updateRoomUI() {
  ui.room({ room, hosting, busy, available, message, count, link: room && inviteLink(room.id) });
}

async function enterRoom(value) {
  if (busy || room || !available || finished || game.player.downed) return;
  const invite = value === undefined ? null : roomCode(value);
  if (value !== undefined && !invite) {
    message = 'Enter a valid room link or code.';
    updateRoomUI();
    return;
  }
  if (invite && roomLost(invite)) {
    message = 'You have no lives left in this room.';
    updateRoomUI();
    return;
  }
  busy = true;
  message = 'Connecting…';
  updateRoomUI();
  const pendingTiles = [];
  try {
    const connection = await connectRoom(config, invite, {
      ended: () => { if (room) void leaveRoom(); },
      tile: (...args) => room ? applyTerrain(game, ...args) : pendingTiles.push(args),
      rune: (sender,message) => runeSync?.receive(sender,message),
      toss: (sender,message) => throws?.receive(sender,message),
      combat: (sender, message) => combatSync?.receive(sender,message),
      raft: (sender, message) => { if (room) applyRemoteRafts(game, sender, message, game.elapsed); },
      status: (status) => {
        message = status;
        updateRoomUI();
      },
      count: (players) => {
        count = players;
        updateRoomUI();
      },
    }, invite ? null : {world:encodeSave(game).world, weatherSeed:game.weatherSeed, worldTime:game.worldTime});
    storeProgress();
    room = connection;
    hosting = !invite;
    if (!hosting) {
      save = createBrowserSave(roomKey(room.id), { saveTerrain: false });
      game = restore(save);
      if (connection.opening) game = createGame(decodeSave({...encodeSave(game), ...connection.opening}));
    }

    game.localPeerId=room.peerId;
    combatSync=createCombatSync(room,hosting,game);
    for (const tile of pendingTiles) applyTerrain(game, ...tile);
    switchView();
    if (hosting) {
      if (message === 'Connecting…') message = 'Share the invite link to bring friends into this world.';
      if (ui.activePanel() !== 'room-panel') ui.open('room-panel');
    } else {
      history.replaceState(null, '', inviteLink(room.id, location.href));
      ui.close('room-panel');
    }
    return true;
  } catch (error) {
    if (!save) return;
    message = error instanceof Error ? error.message : 'Could not connect to the room. Try again.';
    if (ui.activePanel() !== 'room-panel') ui.open('room-panel');
  } finally {
    busy = false;
    updateRoomUI();
  }
}

async function leaveRoom() {
  if (!room || busy || editPending) return;
  storeProgress();
  if (hosting) {
    busy = true;
    message = 'Closing multiplayer…';
    updateRoomUI();
    try {
      await room.endHosting();
    } catch {
      message = 'Could not close multiplayer. Try again.';
      return;
    } finally {
      busy = false;
      updateRoomUI();
    }
  }
  disconnectRoom();
  save = soloSave;
  if (!hosting) {
    if (!save || (worldId && lostWorld(worldId))) {
      location.replace('/start/');
      return;
    }
    game = restore(save);
  }
  hosting = false;
  message = 'Open this world to friends or join with an invite.';
  const url = new URL(location.href);
  url.hash = '';
  history.replaceState(null, '', url);
  switchView();
  updateRoomUI();
  ui.close('room-panel');
}

function bindCrew() {
  throws = createTossSync({game,send:msg=>room?.sendToss(msg),changed:inventoryChanged,notice:ui.notify});
  runeSync?.cancel();
  const button = document.getElementById('pending-rune');
  button.hidden = true;
  button.onclick = () => runeSync.resume();
  if (room) {
    ensureCrew(game);
    storeProgress();
  }
  runeSync = createRuneSync({
    game, host: !room || hosting, self: room?.peerId ?? 'solo',
    peer: id => game.wayfarerPeersAll?.find(p => p.id === id),
    send: message => room?.sendRune(message), authority: () => combatSync?.authority(),
    canShow: () => !finished && !ui.activePanel() && !game.usingTelescope &&
      !game.readingTempleSign && !game.world.statueAwakening && !arrival?.active,
    setPending: visible => { button.hidden = !visible; },
    show: rune => {
      document.getElementById('rune-hint').textContent = rune.receipt?.party
        ? 'Everyone in the room can choose one permanent power.'
        : 'Choose one permanent power. The stone will fall silent.';
      renderRuneOffers(rune,game.progress.runes,id => runeSync.choose(id));
      ui.open('rune-panel',rune);
      playSound('sfx.world.puzzle.turn');
    },
    awaken: rune => {
      const world = game.world;
      if (world !== game.worlds.overworld) return;
      playSound('sfx.world.rune.awaken', { position: {x:rune.x, y:rune.y-rune.height/2}, emitter:rune.id });
      if (!reducedMotion) setTimeout(() => {
        if (game.world !== world || performance.now() - rune.flash.at > (RUNE_BREAK_SECONDS + .2) * 1000) return;
        const kick = nearbyShake({ intensity: 5.5, duration: .24, frequency: 38, angle: -.2 },
          rune.x, rune.y - rune.height / 2, game.player);
        if (kick) screenShake.trigger(kick);
      }, RUNE_BREAK_SECONDS * 1000);
    },
    dismiss: () => ui.close('rune-panel'),
    notice: text => ui.notify(text), save: storeProgress,
  });
}

function switchView() {
  ui.close('rune-panel');
  bindCrew();
  ui.close('backpack-panel');
  ui.close('items-panel');
  ui.close('spawn-panel');
  ui.close('teleport-panel');
  ui.close('drops-panel');
  craftingBench = undefined;
  input.clear();
  input.pointer.active = false;
  miningSwing = null;
  ui.godMode(false);
  ui.setCaveShadowsHidden(false);
  ui.setCheats(game.cheats);
  ui.toggleGodModeMenu(false);
  particles.length = 0;
  select(0);
  resetCameraFraming();
  updateCamera(0, true);
}

async function copyRoom() {
  if (!room) return;
  try {
    await navigator.clipboard.writeText(inviteLink(room.id));
    message = 'Invite copied.';
    updateRoomUI();
  } catch {
    document.getElementById('room-invitation').select();
  }
}

function restart() {
  if (editPending) return;
  const question = room
    ? 'Reset your progress in this room? The shared terrain will stay.'
    : 'Start a new game and erase the save in this browser?';
  if (!confirm(question)) return;
  save.clear();
  if(room) {
    // Reset only this character; resetting room combat would revive shared bosses.
    Object.assign(game,resetRoomProgress(game,true),{zone:OVERWORLD_ZONE,overworldReturn:null});
  } else game=createGame();
  weatherModeIndex = 0;
  switchView();
  game.dirty = true;
  storeProgress();
  ui.close('pause-panel');
  ui.clearNotice();
  if (game.dirty) ui.notify('World reset for this session. The browser could not save it.');
}

const pauseSave = bindPauseSave({
  accountWorld: () => available && save === soloSave && worldId,
  saveLocal(manual) {
    if (!save || finished || game.player.downed) return false;
    // A personal world was already flushed when the menu opened. Do not give
    // an unchanged snapshot a newer timestamp than a save from another tab.
    if (manual && (!worldId || save !== soloSave)) game.dirty = true;
    return storeProgress();
  },
  checkWorld,
});

const ui = createUI({
  dev,
  beforePanel(id, source) {
    pausedScene = null;
    input.clear();
    if (id === 'backpack-panel') {
      craftingBench = source?.kind === 'chest' ? undefined : source;
      if (craftingBench) {
        playSound('sfx.world.' + source.kind, { position: { x: source.x, y: source.y } });
      }
      if (source?.kind !== 'chest') ui.updateCraft(game, craftingStation());
      const firstOpen = source?.kind === 'chest' && !game.openedChests?.has(source.id);
      prepareChestLoot(game, source, room ? game.wayfarerPeers ?? [] : []);
      if (source?.kind === 'chest' && game.chests.has(source.id)) {
        playSound('sfx.world.chest.open', { position: { x: source.x, y: source.y }, emitter: source.id });
        if (firstOpen) {
          const rare = new Set(lootCatalog().filter(entry => entry.kind !== 'Mob').flatMap(entry =>
            entry.entries.filter(drop => ['Rare', 'Epic'].includes(drop.rarity)).map(drop => drop.id)));
          if (game.chests.get(source.id).some(stack => stack && rare.has(stack.id))) playSound('sfx.world.chest.rare');
        }
      }
      ui.updateBackpack(game);
      ui.select(selected);
    }
    if (id === 'customize-panel') ui.updateCustomize(game);
    if (id === 'pause-panel') void pauseSave();
    else storeProgress();
  },
  leaveRune: () => runeSync?.cancel(),
  select, enterRoom, leaveRoom, copyRoom, restart, inventoryChanged,
  getGame: () => game,
  chooseClass(id) {
    const error = activateClass(game, id);
    if (!error) storeProgress();
    playSound(error ? 'sfx.ui.invalid' : 'sfx.ui.confirm');
    return error;
  },
  unlockSkill(id) {
    const error = purchaseSkill(game, id);
    if (!error) storeProgress();
    playSound(error ? 'sfx.ui.invalid' : 'sfx.ui.confirm');
    return error;
  },
  equipSkill(slot, id) {
    const error = equipSkill(game, slot, id);
    if (!error) storeProgress();
    playSound(error ? 'sfx.ui.invalid' : 'sfx.ui.confirm');
    return error;
  },
  grantDebugSouls() {
    grantDebugSouls(game);
    storeProgress();
    ui.notify("Lesser and Greater Souls refilled.");
  },
  absorbSoul(type, quantity) {
    const error = absorbSouls(game, type, quantity);
    if (!error) inventoryChanged();
    return error;
  },
  zoomBy,
  hideCaveShadows: (hidden) => { caveShadowsHidden = hidden; pausedScene = null; },
  toggleGodMode: toggleGodModeState,
  toggleCheat: toggleCheatState,
  emitEmoji,
  dance: toggleDance,
  adjustFlightSpeed,
  teleportMenu,
  teleportTo,
  adjustWeather(step) {
    pausedScene = null;
    weatherModeIndex = (weatherModeIndex + step + WEATHER_MODES.length) % WEATHER_MODES.length;
    const mode = WEATHER_MODES[weatherModeIndex];
    ui.notify('Weather: ' + mode.label + (mode.id === 'auto' ? ' (natural cycle)' : ''));
  },
  getGame: () => game,
  getInventory: () => game.inventory,
  getChest: (id) => game.chests.get(id),
  canMoveInventory: () => !editPending,
  aimThrow: point => { throwAim = point; },
  throwFromSlot(source, point, fromPanel) {
    return throwItem(source, dragAim(point), fromPanel);
  },
  moveInventoryStack: (id, from, to) => moveInventoryStack(game, id, from, to),
  collectChest: (id) => collectChest(game, id),
  getSnorkel: () => equippedSnorkel(game),
  getFeet: () => equippedFeet(game),
  getRing: () => equippedRing(game),
  getOffhand: () => equippedHook(game) ?? (game.progress.offhand === WOODEN_SHIELD.id ? WOODEN_SHIELD : null),
  getAddon: (slot) => equippedAddon(game, slot),
  customize(appearance) {
    game.player.appearance = appearance;
    game.dirty = true;
    storeProgress();
    if (game.dirty) ui.notify('Appearance updated for this session. The browser could not save it.');
  },
  killNearestBoss() {
    if (!dev || finished) return;
    const error = killNearestBoss(game);
    if (error) ui.notify(error);
  },
  spawnEnemy(kind) {
    if (editPending) return 'Wait for the terrain edit to finish.';
    // Spawned closer than a natural encounter so it is on screen quickly.
    if(game.world.remoteMobAction){game.world.remoteMobAction('spawn',kind);return;}
    if (kind === 'pirate-ship') return spawnPirateShip(game, Math.random, 14) ?? undefined;
    const result = spawnEnemyNear(game.world, game.player, kind);
    return result.error;
  },
  giveItem(id, amount) {
    if (editPending) return 'Wait for the terrain edit to finish.';
    if (!grantItem(game, id, amount)) return 'No room in your inventory.';
    inventoryChanged();
  },
  makeItem(recipe) {
    if (editPending || !craftItem(game, recipe, craftingStation())) return false;
    inventoryChanged();
    if (recipe.equipment && game.player.perfectArmor) ui.notify('Perfect Armor forged! +5% protection.');
    return true;
  },
}, version);

function flushEffects() {
  for (const effect of game.effects) {
    emitEffect(effect);
    if (effect.inventoryChanged) inventoryChanged();
  }
  game.effects.length = 0;
}

function dismissTempleSign() {
  const { exited } = exitTempleSign(game);
  if (!exited) return false;
  zoneTitle.clear();
  flushEffects();
  return true;
}

const telescopeOverlay = createTelescopeOverlay({
  onClose: () => {
    if (exitTelescope(game)) {
      input.clear();
      input.stopMining();
    }
  },
});
window.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && game.usingTelescope) {
    event.preventDefault();
    event.stopPropagation();
    exitTelescope(game);
    input.clear();
    input.stopMining();
  }
}, true);
window.addEventListener('resize', () => {
  telescopeOverlay.resize();
});

function carry() {
  if (room && !ui.activePanel() && !game.usingTelescope && !game.readingTempleSign) toggleCarry(game);
}
document.getElementById('carry').addEventListener('click',carry);
function dragAim(point) {
  return {x:point.x*camera.width, y:point.y*camera.height};
}
function throwItem(source = selected, point, fromPanel = false) {
  const panel = ui.activePanel();
  if (finished || !save || busy || editPending || (fromPanel ? panel !== 'backpack-panel' : panel) ||
      game.usingTelescope || game.readingTempleSign || game.world.statueAwakening ||
      game.attack || game.player.spellDraw || game.bowDraw || game.morningstarDraw) return false;
  const aim = point ? {x:point.x+camera.x,y:point.y+camera.y} : null;
  if (!throws.toss(source,aim,performance.now())) return false;
  input.stopMining();
  if (fromPanel) ui.close('backpack-panel');
  playSound('sfx.ui.hotbar');
  return true;
}
function useCityGate() {
  const gate = cityGateItem(game.world, game.player);
  if (!gate || playerImmobilized(game.player) || !transitionZone(game, gate.targetZone)) return;
  input.clear();
  input.stopMining();
  particles.length = 0;
  zoneTitle.clear();
  zoneTracker = createZoneTracker('desert');
  updateCamera(0, true);
  if (!reducedMotion) canvas.animate([{opacity: .15}, {opacity: 1}], {duration: 360, easing:'ease-out'});
  playSound('sfx.world.door');
  storeProgress();
}

function awakenAtAltar(item) {
  if (!awakenGuardian(game, item.id)) return;
  zoneTitle.clear();
  zoneTracker = createZoneTracker('desert');
  input.stopMining();
  playSound('sfx.world.belfry.bell');
  flushEffects();
}

function isCityService(item) {
  return item?.kind === 'merchant' ||
    item?.kind === 'palace-chime' || item?.kind === 'city-stage';
}

function useCityService(item) {
  input.stopMining();
  if (item.kind === 'city-stage') {
    toggleDance();
  } else if (item.kind === 'palace-chime') {
    if (ringPalaceChime(game)) {
      playSound('sfx.world.belfry.bell');
      flushEffects();
    }
  } else if (!item.shop) {
    ui.open('market-panel');
  } else ui.open('city-shop-panel', item);
}

const input = bindInput(canvas, camera, {
  dev,
  throwItem,
  blocked: ui.activePanel,
  worldMap() {
    if (!finished && save && !game.usingTelescope && !game.readingTempleSign) ui.open('world-map-panel');
  },
  chestOpen: ui.openChestId,
  interact() {
    if (editPending || game.player.downed || game.world.statueAwakening || nearestDowned(game.player, game.wayfarerPeers)) return;
    if (game.usingTelescope) {
      exitTelescope(game);
      input.clear();
      input.stopMining();
      return;
    }
    if (game.readingTempleSign) {
      if (dismissTempleSign()) input.stopMining();
      return;
    }
    const item = nearestItem(game);
    if (item?.kind === 'city-gate') return useCityGate();
    if (item?.kind === 'pyramid-altar') return awakenAtAltar(item);
    if (isCityService(item)) return useCityService(item);
    if (item?.kind === 'rune') { runeSync.open(item); return; }
    if (item?.kind === 'raft-reclaimer') {
      const outcome = maintainRaft(game, item);
      if (outcome?.inventoryChanged) inventoryChanged();
      if (outcome?.message) ui.notify(outcome.message);
      if (!outcome?.inventoryChanged) playSound('sfx.ui.invalid');
      input.stopMining();
      return;
    }
    if (item?.kind === 'raft-sail' || item?.kind === 'raft-leak' || item?.kind === 'raft-anchor') {
      const outcome = maintainRaft(game, item);
      if (outcome) ui.notify(outcome);
      if (!outcome || outcome.startsWith('Only')) playSound('sfx.ui.invalid');
      input.stopMining();
      return;
    }
    if (item?.kind === 'raft-helm') {
      const wasSailing = game.player.isSailingOnRaft;
      const outcome = toggleRaftHelm(game);
      if (outcome) ui.notify(outcome);
      if (wasSailing === game.player.isSailingOnRaft) playSound('sfx.ui.invalid');
      input.stopMining();
      return;
    }
    if (item?.kind === 'temple-sign') {
      const outcome = activateTempleSign(game, item);
      if (outcome) {
        if (outcome.alreadyLit) {
          zoneTitle.show(outcome.part1, { color: '#9ef2e4', persistent: true, dramatic: true, subtitle: outcome.part2 });
        } else {
          zoneTitle.clear();
          screenShake.trigger({ intensity: 3.5, duration: 0.75, frequency: 20 });
        }
        input.clear();
        input.stopMining();
      }
      return;
    }
    if (item?.kind === 'coliseum-pedestal') {
      if (activateColiseumPedestal(game, item)) {
        input.clear();
        input.stopMining();
        flushEffects();
      }
      return;
    }
    if (item?.kind === 'piston-helm') {
      if (activatePistonHelm(game, item)) {
        input.clear();
        input.stopMining();
        flushEffects();
      }
      return;
    }
    if (item?.kind === 'telescope') {
      if (activateTelescope(game, item)) {
        input.clear();
        input.stopMining();
      }
      return;
    }
    if (item?.kind === 'class-statue') {
      if (beginClassStatueAwakening(game, item)) { input.clear(); input.stopMining(); }
      return;
    }
    if (item?.kind === 'temple-door') {
      if (transitionZone(game, item.targetZone)) {
        playSound('sfx.world.door');
        input.stopMining();
        updateCamera(0, true);
      }
      return;
    }
    if (item?.kind === 'leviathan-bell') {
      ringBelfry(game, item, emitEffect);
      return;
    }
    if (item?.kind === 'placed-rope') {
      const outcome = retrievePlacedRope(game, item.rope);
      if (outcome.inventoryChanged) inventoryChanged();
      if (outcome.message) ui.notify(outcome.message);
      return;
    }
    if (item?.kind === 'coral-dial') {
      const solved = cycleCoralMark(game.world, item.slot);
      playSound('sfx.world.puzzle.turn', { position: { x: item.x, y: item.y }, emitter: item.id });
      if (solved) {
        playSound('sfx.world.puzzle.solved');
        ui.notify('The ancient marks align. The coral wall opens!');
      }
      game.dirty = true;
    }
    else if (item?.kind === WORKBENCH.id || item?.kind === FIREPLACE.id || item?.kind === CAULDRON.id) ui.openInventory('craft', item);
    else if (item?.kind === 'mimic') {
      if (wakeMimic(game.world, item.mob, game.player, game.effects)) {
        for (const effect of game.effects) {
        emitEffect(effect);
        if (effect.inventoryChanged) inventoryChanged();
      }
        game.effects.length = 0;
      }
    } else if (item) ui.openInventory('inventory', item);
    else this.useHook();
  },
  useHook() {
    if (editPending || game.usingTelescope) return;
    const { pointer } = input;
    const shot = pointer.active
      ? useGrapplingHook(game, pointer.x + camera.x, pointer.y + camera.y)
      : useGrapplingHook(game);
    if (shot) game.dirty = true;
  },
  interactAtPointer() {
    if (game.player.downed || game.usingTelescope || game.world.statueAwakening) return true;
    const { pointer } = input;
    const worldX = pointer.x + camera.x;
    const worldY = pointer.y + camera.y;
    if (!editPending && !ui.activePanel() && !playerImmobilized(game.player)) {
      const gate = cityGateItem(game.world, game.player)?.gate;
      if (gate && Math.abs(worldX - gate.x) <= 2 * TILE && worldY >= gate.y - 5 * TILE && worldY <= gate.y) {
        useCityGate();
        return true;
      }
      const altar = pyramidAltarItem(game.world, game.player);
      if (altar && Math.abs(worldX - altar.x) < 42 && worldY >= altar.y - 96 && worldY <= altar.y + TILE) {
        awakenAtAltar(altar);
        return true;
      }
      if (game.zone === MARBLE_CITY_ZONE) {
        const service = nearestItem(game);
        if (isCityService(service) && Math.abs(worldX - service.x) < 3*TILE &&
            worldY >= service.y - 4*TILE && worldY <= service.y + TILE) {
          useCityService(service);
          return true;
        }
      }
      const reclaimed = reclaimRaft(game, worldX, worldY);
      if (reclaimed) {
        if (reclaimed.inventoryChanged) inventoryChanged();
        if (reclaimed.message) ui.notify(reclaimed.message);
        if (!reclaimed.inventoryChanged) playSound('sfx.ui.invalid');
        return true;
      }
    }
    const rune = !editPending && [...(game.world.runes?.values() ?? [])].find(r =>
      !r.receipt && Math.abs(r.x - worldX) <= RUNE_HALF_WIDTH &&
      worldY >= r.y - r.height && worldY <= r.y && canReachRune(game.player, r));
    if (rune) { runeSync.open(rune); input.stopMining(); return true; }
    const sign = templeSignAt(game, worldX, worldY);
    if (sign && !editPending) {
      if (game.readingTempleSign) {
        dismissTempleSign();
      } else {
        const outcome = activateTempleSign(game, sign);
        if (outcome) {
          if (outcome.alreadyLit) {
            zoneTitle.show(outcome.part1, { color: '#9ef2e4', persistent: true, dramatic: true, subtitle: outcome.part2 });
          } else {
            zoneTitle.clear();
            screenShake.trigger({ intensity: 3.5, duration: 0.75, frequency: 20 });
          }
          input.clear();
        }
      }
      input.stopMining();
      return true;
    }
    const pedestal = coliseumPedestalAt(game, worldX, worldY);
    if (pedestal && !editPending && activateColiseumPedestal(game, pedestal)) {
      input.clear(); input.stopMining(); flushEffects(); return true;
    }
    const helm = pistonHelmAt(game, worldX, worldY);
    if (helm && !editPending && activatePistonHelm(game, helm)) {
      input.clear(); input.stopMining(); flushEffects(); return true;
    }
    const scope = telescopeAt(game, worldX, worldY);
    if (scope && !editPending && activateTelescope(game, scope)) {
      input.clear(); input.stopMining(); return true;
    }
    const statue = game.world.items.find(item => {
      if (item.kind !== 'class-statue' || !item.bounds) return false;
      const b = item.bounds;
      return worldX >= b.x && worldX <= b.x + b.width && worldY >= b.y && worldY <= b.y + b.height;
    });
    if (statue && !editPending && beginClassStatueAwakening(game, statue)) {
      input.clear(); input.stopMining(); return true;
    }
    const bell = nearestItem(game);
    const bellBounds = bell?.kind === 'leviathan-bell' ? bell.bounds : null;
    if (!editPending && bellBounds && worldX >= bellBounds.x-12 && worldX <= bellBounds.x+bellBounds.width+12 &&
        worldY >= bellBounds.y-12 && worldY <= bellBounds.y+bellBounds.height+12) {
      ringBelfry(game,bell,emitEffect);
      return true;
    }
    return false;
  },
  castSkill(slot) {
    if (game.player.downed || game.usingTelescope || game.readingTempleSign || editPending) return;
    const skill = equippedSkill(game.classes, slot);
    if (!skill) return;
    const resolved = skill.ability;
    const pointer = input.pointer;
    const wayfarer = game.classes.active === 'wayfarer';
    const error = wayfarer
      ? useWayfarerSkill(game, resolved, selected, pointer.active ? pointer.x+camera.x : game.player.x+game.player.facing*100, pointer.active ? pointer.y+camera.y : game.player.y+game.player.height/2, camera)
      : game.classes.active === 'scholar' ? useScholarSkill(game,resolved,pointer.active ? pointer.x+camera.x : game.player.x+game.player.facing*100,pointer.active ? pointer.y+camera.y : game.player.y+game.player.height/2,camera)
      : useWardenSkill(game, resolved);
    if (!error && wayfarer) inventoryChanged();
    if (error) ui.notify(error);
    else input.stopMining();
  },
  castRing() {
    if (editPending || game.usingTelescope || game.readingTempleSign || wardenAttackBlocked(game.player)) return;
    const { pointer } = input;
    const cast = pointer.active
      ? useRootRing(game, pointer.x + camera.x, pointer.y + camera.y)
      : useRootRing(game);
    if (cast) storeProgress();
  },
  beginBow() {
    if (game.usingTelescope || game.readingTempleSign) return true;
    if (!editPending && beginSpellDraw(game, selected)) return true;
    const weaponId = ITEMS[game.inventory.hotbar[selected]?.id]?.weapon?.id;
    if (weaponId !== BOW.id && weaponId !== MORNINGSTAR.id) return false;
    if (editPending || playerImmobilized(game.player)) return true;
    const {pointer} = input;
    const result = weaponId === MORNINGSTAR.id
      ? beginMorningstarSwing(game, selected, pointer.x + camera.x, pointer.y + camera.y)
      : beginBowDraw(game, selected, pointer.x + camera.x, pointer.y + camera.y);
    if (result?.message) ui.notify(result.message);
    return true;
  },
  releaseBow() {
    if (ui.activePanel() || document.hidden) { game.bowDraw = null; game.morningstarDraw = null; game.player.spellDraw = null; return; }
    const {pointer} = input;
    if (game.player.spellDraw) {
      if (editPending || !pointer.active) { game.player.spellDraw = null; return; }
      const result = releaseSpellDraw(game, selected, pointer.x + camera.x, pointer.y + camera.y);
      if (result?.inventoryChanged) inventoryChanged();
      if (result?.message) ui.notify(result.message);
      return;
    }
    if (game.morningstarDraw) {
      aimMorningstar(game, pointer.x + camera.x, pointer.y + camera.y);
      const result = releaseMorningstar(game);
      if (result?.message) ui.notify(result.message);
      return;
    }
    aimBow(game,pointer.x+camera.x,pointer.y+camera.y);
    const result=releaseBowDraw(game);
    if (result?.inventoryChanged) inventoryChanged();
    if (result?.message) ui.notify(result.message);
  },
  cancelBow: () => { game.bowDraw = null; game.morningstarDraw = null; game.player.spellDraw = null; },
  fend() {
    if (game.usingTelescope || game.readingTempleSign) return true;
    if (wardenAttackBlocked(game.player) || game.player.counterTime > 0) return true;
    if (editPending || playerImmobilized(game.player)) return false;
    const { pointer } = input;
    const wx = pointer.x + camera.x;
    const wy = pointer.y + camera.y;
    if (game.inventory.hotbar[selected]?.id === MAP_ID) { ui.open('folio-panel'); return true; }
    if (game.inventory.hotbar[selected]?.id === 'explorers-map') return true;
    if (ITEMS[game.inventory.hotbar[selected]?.id]?.spell) {
      const result = useWeapon(game, selected, wx, wy);
      if (result.inventoryChanged) inventoryChanged();
      if (result.message) ui.notify(result.message);
      return true;
    }
    const utility = useUtilityItem(game, selected, aimedTile());
    if (utility) {
      if (utility.inventoryChanged) inventoryChanged();
      ui.notify(utility.message);
      return true;
    }
    const dressing = useDressing(game, selected);
    if (dressing) {
      if (dressing.inventoryChanged) inventoryChanged();
      ui.notify(dressing.message);
      return true;
    }
    const food = useFood(game, selected);
    if (food) {
      if (food.inventoryChanged) inventoryChanged();
      ui.notify(food.message);
      return true;
    }
    if (!aimedMob()) {
      const raftPart = removeFromRaft(game, wx, wy);
      if (raftPart) {
        if (raftPart.inventoryChanged) inventoryChanged();
        if (raftPart.message) ui.notify(raftPart.message);
        return true;
      }
      const next = mineAtPointer(null, 0);
      if (next) {
        if (!next.blocked && !miningSwing && !game.attack) {
          mining = next;
          startMiningSwing(next);
        }
        return false;
      }
    }
    // Releasing the pointer ends mining before the cosmetic swing finishes.
    // A fresh attack must be able to interrupt that remaining animation.
    miningSwing = null;
    const result = useWeapon(game, selected, wx, wy);
    if (result.inventoryChanged) inventoryChanged();
    if (result.message) ui.notify(result.message);
    return result.handled;
  },
  place() {
    if (editPending || game.player.downed) return;
    const target = aimedTile();
    if (!target) return;
    const { pointer } = input;
    const raftBuild = placeOnRaft(game, selected, pointer.x + camera.x, pointer.y + camera.y);
    if (raftBuild) {
      if (raftBuild.inventoryChanged) inventoryChanged();
      if (raftBuild.message) ui.notify(raftBuild.message);
      if (!raftBuild.ok) playSound('sfx.ui.invalid');
      return;
    }
    const bench = workbenchAt(game, target.tx, target.ty) ?? fireplaceAt(game, target.tx, target.ty) ?? cauldronAt(game,target.tx,target.ty);
    if (bench) ui.openInventory('craft', bench);
    else void editTile(planTileAction(game, target, true, selected));
  },
  stopMining: () => { mining = null; },
  select,
  craft: () => { if (!game.player.downed) ui.openInventory('craft'); },
  backpack: () => { if (!game.player.downed) ui.openInventory('inventory'); },
  character: () => { if (!game.player.downed) ui.open('customize-panel'); },
  pause: () => { if (!game.player.downed) ui.open('pause-panel'); },
  toggleGodMode: toggleGodModeState,
  cycleFlightSpeed,
  zoomBy,
  teleportMenu,
  teleportTo,
  emotes: () => { if (!game.player.downed) ui.toggleEmotes(); },
  dance: toggleDance,
});

function teleportMenu() {
  if (game.player.downed || game.usingTelescope || game.world.statueAwakening || editPending) return;
  ui.toggleEmotes(false);
  ui.open('teleport-panel');
}

function teleportTo(index) {
  if (editPending || ui.activePanel() !== 'teleport-panel') return;
  const destination = TELEPORT_DESTINATIONS[index];
  if (!destination) { playSound('sfx.ui.invalid'); return; }
  if (!teleportPlayer(game, destination.id)) {
    playSound('sfx.ui.invalid');
    ui.notify('Teleport destination unavailable.');
    return;
  }
  playSound('sfx.world.teleport');
  ui.close('teleport-panel');
  input.clear();
  input.pointer.active = false;
  mining = null;
  miningSwing = null;
  particles.length = 0;
  ui.godMode(Boolean(game.player.flightOrigin));
  resetCameraFraming();
  updateCamera(0, true);
  storeProgress();
}

function zoomBy(delta) {
  zoomIndex = clamp(zoomIndex + delta, 0, zoomLevels.length - 1);
  updateViewport();
  ui.setZoom(zoomLevels[zoomIndex], zoomIndex === 0, zoomIndex === zoomLevels.length - 1);
}

function adjustFlightSpeed(step) {
  if (!game.player.flightOrigin) return;
  const last = flightSpeedLevels.length - 1;
  flightSpeedIndex = clamp(flightSpeedIndex + step, 0, last);
  ui.setFlightSpeed(flightSpeedLevels[flightSpeedIndex], flightSpeedIndex === 0, flightSpeedIndex === last);
}

function cycleFlightSpeed() {
  if (!game.player.flightOrigin) return;
  const last = flightSpeedLevels.length - 1;
  const next = flightSpeedIndex === last ? flightSpeedLevels.indexOf(1) : flightSpeedIndex + 1;
  adjustFlightSpeed(next - flightSpeedIndex);
}

function toggleGodModeState() {
  if (game.player.downed) return;
  const flying = toggleGodMode(game.world, game.player);
  ui.godMode(flying);
  if (flying) {
    ui.notify('Fly with WASD, arrow keys, or touch controls.');
  } else {
    game.dirty = true;
    storeProgress();
    ui.clearNotice();
  }
}

const CHEAT_LABELS = {
  infinityHealth: 'Infinity Health',
  infinityMana: 'Infinity Mana',
  infinityBreath: 'Infinity Breath',
  infinityDamage: 'Infinity Damage',
  noCooldown: 'No Cooldown',
  noDebuff: 'No debuff',
};

function toggleCheatState(key) {
  const enabled = toggleCheat(game, key);
  ui.setCheats(game.cheats);
  ui.notify((CHEAT_LABELS[key] ?? key) + ': ' + (enabled ? 'ON' : 'OFF'));
}

function emitEmoji(symbol) {
  if (!symbol || game.player.downed) return;
  game.player.emoji = { symbol, timer: 2.6, duration: 2.6 };
}

function toggleDance() {
  if (game.player.downed) return;
  game.player.dancing = (game.player.dancing ?? 0) > 0 ? 0 : 4.5;
  ui.dancing(game.player.dancing > 0);
}

function resetCameraFraming() {
  pausedScene = null;
  renderer.resetView();
  combatFeedback.clear();
  bosses.reset();
  screenShake.clear();
  camera.swimSeconds = 0;
  camera.swimBlend = 0;
  camera.crawlSeconds = 0;
}

let shortViewport = false;
function updateCamera(dt, snap = false) {
  const { player, world } = game;
  const boss = game.usingTelescope ? null : bosses.encounter;
  const kraken = boss?.id === 'kraken' ? boss.mob : null;
  // A fixed minimum width keeps ranged attackers visible on portrait screens
  // without zooming in and out as they move or changing the player's aim.
  const inCity = game.zone === MARBLE_CITY_ZONE;
  // Keep the attack lanes on screen even before the idol wakes, so drawing
  // a weapon or ending a fight never moves a player's aim.
  const chamber = game.zone === OVERWORLD_ZONE && player.y > 22*TILE && player.y < 44*TILE &&
    PYRAMID_ALTARS.some(a => Math.abs(player.x - a.x) < TILE * 16);
  // Streets use the player's usual zoom. Only the palace
  // needs extra headroom, and only on screens too short for its crown.
  const nearPalace = inCity ? clamp((360 - Math.abs(player.x - CITY_COLS*TILE/2)) / 240, 0, 1) : 0;
  const palace = nearPalace * nearPalace * (3 - 2 * nearPalace);
  const view = inCity ? 1 + palace * clamp(452 * zoomLevels[zoomIndex] / (100 * canvas.height) - 1, 0, .25) : kraken ? clamp(425 / canvas.width, 1.23, 2.35)
    : chamber ? clamp(300 / canvas.width, 1, 1.6)
    : boss ? clamp(348 / canvas.width, 1, 1.85) : 1;
  const factor = snap || reducedMotion ? 1 : Math.min(1, dt * 5);
  const width = canvas.width * view * 100 / zoomLevels[zoomIndex];
  const nextWidth = Math.abs(width - camera.width) < .1 ? width : camera.width + (width - camera.width) * factor;
  if (nextWidth !== camera.width) {
    const scale = nextWidth / camera.width;
    input.pointer.x *= scale;
    input.pointer.y *= scale;
    camera.x += (camera.width - nextWidth) / 2;
    camera.y += (camera.height - camera.height * scale) / 2;
    camera.width = nextWidth;
    camera.height = nextWidth * canvas.height / canvas.width;
  }
  const lead = kraken ? clamp((kraken.x - player.x) * .4, -camera.width * .24, camera.width * .24)
    : snap || reducedMotion || game.usingTelescope ? 0
    : cameraLead(player, camera.width, bosses.encounter, time - bosses.enteredAt);
  const focusX = game.readingTempleSign && world.zone === WATER_TEMPLE_ZONE
    ? (world.items.find(item => item.kind === 'temple-sign')?.x ?? TEMPLE_ANCIENT_SIGN.x) - camera.width / 2
    : player.x - camera.width / 2 + lead;
  const x = clamp(focusX, 0, Math.max(0, worldCols(world) * TILE - camera.width));
  const swimming = !player.flightOrigin && !player.climb && playerInWater(world, player);
  const transitionDelay = 2;
  const transitionDuration = 1.5;
  // Count consecutive time in the water as positive and consecutive time out as negative.
  camera.swimSeconds = swimming
    ? Math.min(transitionDelay, Math.max(0, camera.swimSeconds) + dt)
    : Math.max(-transitionDelay, Math.min(0, camera.swimSeconds) - dt);
  if (Math.abs(camera.swimSeconds) >= transitionDelay) {
    const direction = swimming ? 1 : -1;
    camera.swimBlend = clamp(camera.swimBlend + direction * dt / transitionDuration, 0, 1);
  }
  const standingY = player.y + player.height - PLAYER_SIZE.height;
  const centeredY = standingY + PLAYER_SIZE.height / 2 - camera.height / 2;
  const underwaterY = standingY - camera.height * 0.28;
  const crawling = input.holdingDown() && player.grounded && player.height === CRAWL_HEIGHT &&
    !player.downed && !player.flightOrigin && !player.climb && !swimming;
  camera.crawlSeconds = crawling ? Math.min(1, camera.crawlSeconds + dt) : 0;
  const crawlOffset = camera.crawlSeconds >= 1 ? camera.height * 0.25 : 0;
  const inUpperChamber = world.zone === WATER_TEMPLE_ZONE && standingY + PLAYER_SIZE.height <= WATER_TEMPLE_INTERIOR.upperFloorRow * TILE + 28;
  // On tall phones the lower arena has only six tiles beneath its floor.
  // Leave room for the hotbar and touch controls below the duel.
  const arena = boss && world.zone === WATER_TEMPLE_ZONE && !inUpperChamber;
  const floorLimit = arena ? WATER_TEMPLE_INTERIOR.lowerFloorRow * TILE - camera.height * .64 : 0;
  const maxY = inUpperChamber
    ? Math.max(0, (WATER_TEMPLE_INTERIOR.upperFloorRow + 6) * TILE - camera.height)
    : Math.max(0, floorLimit, worldRows(world) * TILE - camera.height);
  const worldMinY = worldTopRow(world) * TILE;
  const minY = game.readingTempleSign ? Math.min(worldMinY, -78) : worldMinY;
  const above = shortViewport ? .035 : .12;
  const verticalLead = inCity ? -camera.height * (.11 + (canvas.height < 380 ? .10 : .065) * palace) : chamber ? -camera.height * .128 : kraken ? clamp((kraken.y - 155 - standingY) * .39, -camera.height * above, camera.height * .12)
    : (underwaterY - centeredY) * camera.swimBlend + crawlOffset;
  const baseY = clamp(centeredY + verticalLead, worldMinY, maxY);
  const signOffset = game.readingTempleSign ? -68 : 0;
  const targetY = baseY + signOffset;
  const y = clamp(targetY, minY, maxY);
  camera.x += (x - camera.x) * factor;
  camera.y += (y - camera.y) * factor;
}

function resize() {
  shortViewport = canvas.clientHeight <= 500;
  const ratio = canvas.clientWidth / Math.max(1, canvas.clientHeight);
  canvas.height = ratio < 0.8 ? 420 : ratio > 2.1 ? 330 : 380;
  canvas.width = Math.max(1, Math.round(canvas.height * ratio));
  updateViewport();
}

function updateViewport() {
  pausedScene = null;
  const zoom = zoomLevels[zoomIndex] / 100;
  camera.width = canvas.width / zoom;
  camera.height = canvas.height / zoom;
  input.pointer.active = false;
  input.stopMining();
  updateCamera(0, true);
}

function showStride(player, surface, impact) {
  emitStride(particles, player, surface, impact);
}

function updateDrowningWarning(dt) {
  const { player, world } = game;
  const urgency = !player.downed && !player.flightOrigin && playerHeadInWater(world, player)
    ? clamp(1 - player.oxygen / drowningWarningSeconds, 0, 1)
    : 0;
  const target = Math.pow(urgency, .65);
  drowning += (target - drowning) * Math.min(1, dt * (urgency ? 8 : 4));
  if (!urgency) {
    if (drowning < 0.005) drowning = 0;
    nextBreathBubble = 0;
    return;
  }
  if (time < nextBreathBubble) return;
  nextBreathBubble = time + 0.8 - urgency * 0.55;

  const count = reducedMotion ? 1 : 2 + Math.ceil(urgency * 3);
  emitBreath(particles, player, count);
}

window.addEventListener('blur', storeProgress);
window.addEventListener('pagehide', event => {
  // A real unload forfeits the pending respawn, just as reloading a downed save does.
  if (!event.persisted && !finished && save && game.player.downed && game.player.lives === 1) {
    finishGame();
  } else storeProgress();
});
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) return;
  input.stopMining();
  storeProgress();
});
if (dev) {
  const toolbar = document.querySelector('.bottom > footer');
  let toolbarHeight = 0;
  const fitToolbar = () => {
    toolbarHeight = toolbar.offsetHeight;
    const height = toolbarHeight + 'px';
    if (gameView.style.getPropertyValue('--toolbar-height') === height) return;
    // Only overlay UI needs the toolbar height; keep the camera unchanged.
    gameView.style.setProperty('--toolbar-height', height);
  };
  fitToolbar();
  new ResizeObserver(fitToolbar).observe(toolbar);
  // Watch proximity without placing an invisible hit area over the game.
  const mouseToolbar = matchMedia('(hover: hover) and (pointer: fine)');
  window.addEventListener('pointermove', event => {
    if (!mouseToolbar.matches || event.pointerType !== 'mouse') return;
    const wasNear = toolbar.classList.contains('toolbar-near');
    // Once revealed, keep it open across the whole bar and a small buffer.
    const threshold = wasNear ? toolbarHeight + 16 : Math.max(36, toolbarHeight * .1 + 16);
    const near = innerHeight - event.clientY <= threshold || toolbar.contains(event.target);
    if (near !== wasNear) toolbar.classList.toggle('toolbar-near', near);
  }, { passive: true });
  const foldToolbar = () => toolbar.classList.remove('toolbar-near');
  window.addEventListener('pointerout', event => {
    if (!event.relatedTarget) foldToolbar();
  });
  window.addEventListener('blur', foldToolbar);
  mouseToolbar.addEventListener('change', foldToolbar);
}
window.addEventListener('resize', resize);
setInterval(storeProgress, 4000);
resize();
select(0);
updateRoomUI();

bindCrew();
if (!invite && !dev && sessionStorage.getItem('aquaria.openRoom')) {
  sessionStorage.removeItem('aquaria.openRoom');
  ui.open('room-panel');
  void enterRoom();
}
// A death in another tab or on a synced device also invalidates this session.
async function checkWorld() {
  if (finished || !save) return;
  const lost = save === soloSave ? worldId && lostWorld(worldId) : room && eliminated(room.id);
  if (!lost) return;
  finished = true;
  if (save === soloSave) deselectWorld(worldId);
  if (room) {
    const closing = hosting && room.endHosting();
    disconnectRoom();
    if (closing) await closing.catch(() => {});
  }
  location.replace('/start/');
}
window.addEventListener('storage', checkWorld);
window.addEventListener('pageshow', checkWorld);
if (worldId) setInterval(() => {
  if (save !== soloSave) return;
  if (available && ui.activePanel() === 'pause-panel') void pauseSave({ background: true });
  else void syncWorlds().then(checkWorld).catch(() => {});
}, 15000);
document.querySelector('#pause-room').onclick = () => { ui.close('pause-panel'); ui.open('room-panel'); };
document.querySelector('#pause-account').onclick = document.querySelector('#life-menu').onclick = async () => {
  storeProgress();
  if (room) {
    await leaveRoom();
    if (room || !soloSave) return;
  }
  if (closingRoom) await closingRoom;
  deselectWorld(worldId);
  if (!reducedMotion) {
    // Keep the modal open (and simulation paused) while the screen fades.
    document.documentElement.classList.add('returning');
    await new Promise(resolve => setTimeout(resolve, 180));
  }
  location.replace('/start/');
};

const sampleBudget = createRenderBudget();
let renderLoad = 0;
const performanceStats = createPerformanceStats(document.getElementById('performance-stats'));
const zoneTitle = createZoneTitle(gameView);
let zoneGame = game;
const currentZoneLabel = () => game.zone === WATER_TEMPLE_ZONE ? 'Water Temple'
  : game.zone === MARBLE_CITY_ZONE ? 'desert' : titleZoneAt(game.player, game.world);
let zoneTracker = createZoneTracker(currentZoneLabel());
let last;
document.addEventListener('visibilitychange', () => {
  // A suspended tab has no frames. Exclude that gap from the solo clock.
  last = performance.now();
  performanceStats.reset();
});
let accumulator = 0;
let lastWorldAudioAt = -Infinity;
let lastAudioGame, lastAudioPlaying;
const timestep = 1 / 60;
function frame(now) {
  const frameStart = performance.now();
  const elapsed = Math.max(0, (now - last) / 1000);
  const dt = Math.min(elapsed, 0.05);
  last = now;
  if (craftingBench && ui.activePanel() === 'backpack-panel' && !craftingStation()) {
    ui.close('backpack-panel');
    craftingBench = undefined;
  }
  if (!document.hidden && !ui.activePanel() && game.world.statueAwakening) {
    if (advanceClassStatueAwakening(game, dt, reducedMotion)) {
      input.clear();
      storeProgress();
      ui.open('skilltree-panel');
    }
  }
  if (!document.hidden && !ui.activePanel() && game.world.signAwakening) {
    const signMilestone = advanceTempleSignAwakening(game, dt, reducedMotion);
    if (signMilestone === 'part1') {
      if (game.readingTempleSign) {
        zoneTitle.show(TEMPLE_SIGN_PART_1, { color: '#9ef2e4', persistent: true, dramatic: true });
      }
      screenShake.trigger({ intensity: 2.5, duration: 0.45, frequency: 22 });
    } else if (signMilestone === 'part2') {
      if (game.readingTempleSign) {
        zoneTitle.show(TEMPLE_SIGN_PART_1, { color: '#9ef2e4', persistent: true, dramatic: true });
        zoneTitle.revealSubtitle(TEMPLE_SIGN_PART_2);
      }
      screenShake.trigger({ intensity: 5.5, duration: 0.75, frequency: 24 });
    }
  }
  const skyProgress = ui.updateSky(dt);
  const playing = !finished && Boolean(save) && !document.hidden && !game.world.statueAwakening && (game.player.downed || !ui.activePanel()) && !arrival?.active;
  const roomAge = room?.worldAge(now) ?? 0;
  if (room) {
    // Base every frame on the original hosted save, including after a rejoin.
    game.worldTime = room.worldStart + roomAge;
    if (hosting) game.dirty = true;
  } else if (playing) {
    game.worldTime += elapsed;
    game.dirty = true;
  }
  const worldTime = game.worldTime;
  const weatherMode = WEATHER_MODES[weatherModeIndex];
  const conditions = worldConditions(worldTime, game.weatherSeed, weatherMode.id);
  if (game.zone === MARBLE_CITY_ZONE) conditions.rain = 0;
  else if (conditions.rain && game.zone !== WATER_TEMPLE_ZONE) conditions.rain *= cityExposure(game.player.x);
  if (dev) ui.setWeather(weatherMode, conditions);
  let shake = { x: 0, y: 0 };
  if (!playing) {
    if (game.attack) game.attack.followUp = null;
    game.bowDraw = null;
    game.morningstarDraw = null;
    game.player.spellDraw = null;
    camera.crawlSeconds = 0;
  }
  combatSync?.prepare(game.wayfarerPeersAll??[],dt);
  if(room&&hosting&&!playing&&game.wayfarerPeersAll?.length){
    const world=game.worlds[OVERWORLD_ZONE];
    world.combatTargets=world.combatTargets?.filter(p=>p.remoteCombat);
    if(world.combatTargets?.length) {
      const anchor=world.combatTargets[0];
      stepMobs(world,anchor,dt,time,null,conditions.night,game.enemies,game.effects);
    }
  }
  if (playing) {
    if (game.bowDraw) aimBow(game,input.pointer.x+camera.x,input.pointer.y+camera.y);
    if (game.morningstarDraw) aimMorningstar(game,input.pointer.x+camera.x,input.pointer.y+camera.y);
    time += dt;
    combatFeedback.update(time);
    accumulator += dt;
    while (accumulator >= timestep) {
      const previousZone = game.zone;
      const previousPlayer = game.player;
      const health = previousPlayer.health;
      const hurt = previousPlayer.hurt;
      const note = stepGame(game, {
        ...input.sample(),
        multiplayer: Boolean(room),
        now,
        selectedSlot: selected,
        mining: input.holdingMine(),
        night: conditions.night,
        conditions,
        worldTime,
        flightSpeedMultiplier: flightSpeedLevels[flightSpeedIndex],
        reducedMotion,
        onStride: reducedMotion ? undefined : showStride,
        camera,
      }, timestep);
      stepCreatureAudio(game, timestep, true);
      const incoming = game.player === previousPlayer && incomingContact(previousPlayer, health, hurt);
      if (incoming) combatFeedback.hit(incoming, game, camera, time);
      flushEffects();
      if (game.player.downed && !previousPlayer.wasDowned) {
        input.clear();
        miningSwing = null;
        game.player.wasDowned = true;
      }
      if (!game.player.downed) game.player.wasDowned = false;
      if (game.player !== previousPlayer || game.zone !== previousZone) {
        input.stopMining();
        miningSwing = null;
        resetCameraFraming();
        if (game.zone !== previousZone) updateCamera(0, true);
      }
      if (note) showAndSave(note);
      accumulator -= timestep;
      if (finished) break;
    }
    stepBelfry(game,dt,emitEffect);
    updateParticles(particles, game.world, dt);
    updateDrowningWarning(dt);
    bosses.update(game, time);
    updateCamera(dt);
    ui.dancing((game.player.dancing ?? 0) > 0);
    if (game.bowDraw) aimBow(game,input.pointer.x+camera.x,input.pointer.y+camera.y);
    if (game.morningstarDraw) aimMorningstar(game,input.pointer.x+camera.x,input.pointer.y+camera.y);
    shake = screenShake.step(dt, time, reducedMotion);
    if (miningSwing) {
      miningSwing.phase += dt / miningSwing.duration;
      if (miningSwing.phase >= 1) miningSwing = null;
    }
    const heldItem = game.inventory.hotbar[selected]?.id;
    if (playerImmobilized(game.player) || game.usingTelescope || wardenAttackBlocked(game.player) || game.player.counterTime>0) {
      input.stopMining();
      miningSwing = null;
    } else if (game.attack) {
      mining = null;
    } else if (input.holdingMine() && !editPending && heldItem !== 'explorers-map' && heldItem !== MAP_ID) {
      if (ITEMS[heldItem]?.spell) {
        mining = null;
      } else if (aimedMob()) {
        mining = null;
        if (!miningSwing && !ITEMS[heldItem]?.weapon) useWeapon(game, selected, input.pointer.x + camera.x, input.pointer.y + camera.y);
      } else if (mining || !miningSwing) {
        mining = mineAtPointer(mining, dt);
        if (mining?.blocked) {
          ui.notify(mining.blocked);
          input.stopMining();
        } else if (mining) {
          if (!miningSwing) startMiningSwing(mining);
          if (mining.progress >= 1) {
            void editTile(mining.action);
            mining = null;
          }
        }
      }
    }
  }
  if (zoneGame !== game) {
    zoneGame = game;
    zoneTitle.clear();
    zoneTracker = createZoneTracker(currentZoneLabel());
  }
  if (playing && !game.player.downed) {
    const enteredZone = zoneTracker.update(currentZoneLabel(), now, game.player);
    if (enteredZone) zoneTitle.show(enteredZone);
  }
  if (!playing) stepCreatureAudio(game, dt, false);
  // Background tabs keep the last score/ambience running without selecting
  // new tracks or advancing transient world audio while gameplay is paused.
  if (!document.hidden) audioDirector.update(game, conditions, { now, playing, arrival: !!arrival?.active, encounter: bosses.encounter });
  if (!document.hidden && (game !== lastAudioGame || playing !== lastAudioPlaying || now - lastWorldAudioAt >= 100)) {
    lastAudioGame = game;
    lastAudioPlaying = playing;
    lastWorldAudioAt = now;
    environmentAudio.update(game, conditions, { worldTime, playing });
    updateWorldAudio(game, playing);
  }
  const activeZone = game.zone ?? OVERWORLD_ZONE;
  const snorkel = equippedSnorkel(game)?.id ?? null;
  const held = game.inventory.hotbar[selected]?.id;
  // Use the same peers as the simulation. A second tick can miss the
  // broadcast window if the first pose already consumed it.
  const reviveTarget = room && playing && input.holdingInteract()
    ? nearestDowned(game.player, (game.wayfarerPeersAll ?? []).filter(peer => (peer.zone ?? OVERWORLD_ZONE) === activeZone))?.downed.id
    : null;
  if (reviveTarget) game.player.carryTarget = null;
  const allPeers = room ? Array.from(room.tick(now, dt, game.player, snorkel, reviveTarget, held, activeZone, game.progress.crew?.id)) : [];
  const peers = room ? allPeers.filter((peer) => (peer.zone ?? OVERWORLD_ZONE) === activeZone) : allPeers;
  if (room) checkCarry(game,peers,now);
  ui.update(game, conditions, bosses.encounter, drowning);
  const visibleBoss = playing && !game.readingTempleSign && !game.usingTelescope ? bosses.encounter : null;
  showBoss(visibleBoss);
  game.wayfarerPeers = peers;
  game.wayfarerPeersAll = allPeers;
  combatSync?.tick(now,dt,allPeers);
  runeSync.tick(now);
  if (!finished && save && !editPending) throws.tick(now,playing || room ? dt : 0);
  game.localPeerId = room?.peerId ?? null;
  if (room) {
    // Share rafts this player steers, owns or just changed, and drop rafts whose owners left.
    const rafts = raftBroadcast(game, game.elapsed);
    if (rafts) room.sendRafts(rafts);
    pruneRemoteRafts(game, room.livePeerIds(), game.elapsed);
  }
  if (room) { receiveFeasts(game); receiveMends(game); }
  if (room && !game.player.downed) updateWardenAllies(game, peers.filter(peer => !peer.downed));
  else game.player.allyAegis = false;
  // Solo time and camera are stopped behind these panels. Keep the last
  // canvas after one clean frame, but keep UI, audio and room updates live.
  const panel = !playing && !room && !finished && !arrival?.active && !throwAim &&
    !game.usingTelescope && !game.player.downed && ui.activePanel();
  const still = panel === 'pause-panel' || panel === 'backpack-panel';
  if (still && pausedScene === game) {
    requestAnimationFrame(frame);
    return;
  }
  pausedScene = still ? game : null;
  const targetMob = aimedMob();
  const drawStart = performance.now();
  renderer.draw({
    renderLoad,
    tossPath: throwAim && previewToss(game.world,game.player,{
      x:camera.x+throwAim.x*camera.width, y:camera.y+throwAim.y*camera.height,
    }),
    world: game.world, player: game.player, activeClass: game.classes.active, snorkel, ring: Boolean(equippedRing(game)), camera: skyCamera(camera, skyProgress), time: reducedMotion ? 0 : time, elapsed: game.elapsed,
    aim: targetMob || activeZone === MARBLE_CITY_ZONE ? null : aimedTile(), mining, miningSwing, held: ITEMS[held]?.weapon?.id ?? held, attack: game.bowDraw ? {kind:BOW.id,angle:game.bowDraw.angle,drawProgress:Math.min(1,game.bowDraw.elapsed/BOW.drawTime),extra:game.bowDraw.extra,charging:true} : game.morningstarDraw ? {kind:MORNINGSTAR.id,angle:game.morningstarDraw.angle,drawProgress:Math.min(1,game.morningstarDraw.elapsed/MORNINGSTAR.drawTime),elapsed:game.morningstarDraw.elapsed,charging:true} : combatFeedback.attack(game.attack),
    hasArrow: game.inventory.count(ARROW.id) > 0 || game.inventory.count(POISON_ARROW.id) > 0, playerArrows: game.projectiles, rootWave: game.rootWave, inkCloud: game.inkCloud, hook: game.player.hook,
    contacts: combatFeedback.contacts, contactTime: time,
    hudBoss: visibleBoss?.mob,
    citySeals: game.worlds[OVERWORLD_ZONE].harvested,
    bossIntro: visibleBoss && !reducedMotion && !game.player.hurt
      ? bossArrival(bosses.encounter, time - bosses.enteredAt) : null,
    targetMob, particles, peers, reducedMotion, conditions, worldTime, weatherSeed: game.weatherSeed, stormStrike: game.stormStrike,
    caveShadowsHidden, chests: game.chests, openChestId: ui.openChestId(), shake, drowning,
  });
  const drawEnd = performance.now();
  renderLoad = sampleBudget(elapsed * 1000, drawEnd - frameStart, playing);
  telescopeOverlay.sync(game, {
    time: reducedMotion ? 0 : time,
    night: conditions?.night ?? 0,
    reducedMotion,
  });
  if (firstPaint) {
    firstPaint = false;
    gameView.style.removeProperty('visibility');
    if (!newAppearance && !reducedMotion) gameView.classList.add('resuming');
    arrival?.reveal();
  }
  if (still) performanceStats.reset();
  else if (!document.hidden) performanceStats.sample(now, drawStart - frameStart, drawEnd - drawStart, {
    x: Math.floor(game.player.x / TILE),
    y: Math.floor((game.player.y + Math.ceil(game.player.height / 2)) / TILE),
  });
  requestAnimationFrame(frame);
}

async function startRendering() {
  // Never paint the provisional solo world while the invite is loading.
  if (invite && !await enterRoom(invite)) {
    location.replace('/start/?room=unavailable');
    return;
  }
  last = performance.now();
  requestAnimationFrame(frame);
}
void startRendering();
