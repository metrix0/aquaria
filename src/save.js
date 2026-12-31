import { pendingRelics } from './gameplay/guardian-loot.js';
import { MARBLE_CITY_ZONE } from './world/marble-city.js';
import { CITY_OUTFIT_BY_ID } from './city-outfits.js';
import { SITES } from './charts.js';
import { WEST_EXPANSION } from './world/western-reaches.js';
import { runeLevels } from './gameplay/runes.js';
import { decodeCrew } from './multiplayer/crew.js';
import { normalizeLives } from './lives.js';
import { breathFlaskCooldown, normalizeBreathFlaskCooldown } from './breath-flask.js';
import { normalizeCoralMarks } from './world/ocean-layout.js';
import { normalizeLearnedRecipes, normalizeRecipeRewards } from './recipe-scrolls.js';
import { restoreSpellCooldowns } from './spells.js';
import { ADDONS, ARMOR, COPPER_SNORKEL, FEET_GEAR, KRAKEN_CHEST_ID, MATERIAL, MATERIAL_IDS, SNORKEL_CHEST_ID, normalizeSnorkel } from './content.js';
import { HOOKS, WOODEN_SHIELD, ROOT_RING } from './inventory.js';
import { CRAWL_HEIGHT, PLAYER_SIZE, respawnPoint } from './gameplay/player.js';
import { editedTiles, isEditableTile } from './world.js';
import { decodeRafts, encodeRafts } from './gameplay/raft.js';
import { PIRATE_TUNING } from './gameplay/pirate-body.js';
import { pirateCooldownRemaining } from './gameplay/pirates.js';
import { SPAWN, TILE, WEST_EXTENSION, WORLD_VERSION } from './world/generation.js';

export const SAVE_FORMAT = 3;
const LEGACY_WIDTH = 224;
const LEGACY_EDIT_ROWS = 98;
const LEGACY_MATERIAL_IDS = ['air', 'sand', 'stone', 'reef', null, 'wood', 'bedrock', 'soil', 'copper', 'iron', 'cobalt'];

function decodedEdit(entry, format) {
  if (!Array.isArray(entry)) return;
  let [x, y, id] = entry;
  if (format === 1) {
    if (!Number.isInteger(x) || x < 0 || x >= LEGACY_WIDTH * LEGACY_EDIT_ROWS) return;
    id = LEGACY_MATERIAL_IDS[y];
    y = Math.floor(x / LEGACY_WIDTH);
    x %= LEGACY_WIDTH;
  }
  if (format === 2) id = LEGACY_MATERIAL_IDS[id];
  if (!Number.isInteger(x)) return;
  x += WEST_EXTENSION;
  if (!isEditableTile(x, y) || typeof id !== 'string' || !Object.hasOwn(MATERIAL, id) || (id === 'bedrock' || id === 'door')) return;
  return [x, y, MATERIAL[id]];
}

export function decodeSave(data) {
  const legacy = data?.format === 1 || (data?.format === 2 && !data.world);
  if (!legacy && (data?.format !== SAVE_FORMAT || data.world?.generator !== WORLD_VERSION)) return null;
  const world = legacy ? data : data.world;
  // Pre-expansion ropes and planted trees stored array indices instead of
  // chart longitudes. Rebase only those fixtures, once per legacy save.
  const offset = world.fixtureOrigin === undefined ? WEST_EXPANSION : WEST_EXTENSION-world.fixtureOrigin;
  const fixtures = entries => Array.isArray(entries) ? entries.filter(e=>Number.isInteger(e?.tx)).map(e=>{
    if (!offset) return e;
    const copy={ ...e, tx:e.tx+offset };
    if (Number.isFinite(e.x)) copy.x+=offset*TILE;
    if (Array.isArray(e.trunk)) copy.trunk=e.trunk.map(pt=>({...pt,x:pt.x+offset*TILE}));
    return copy;
  }) : [];
  const edits = Array.isArray(world.edits) ? world.edits.map((entry) => decodedEdit(entry, data.format)).filter(Boolean) : [];
  const doors = Array.isArray(world.doors) ? world.doors.filter((entry) => Array.isArray(entry) &&
    Number.isInteger(entry[0]) && isEditableTile(entry[0] + WEST_EXTENSION, entry[1]))
    .map(([x, y]) => [x + WEST_EXTENSION, y]) : [];
  const tent = Array.isArray(world.tent) && Number.isInteger(world.tent[0]) && isEditableTile(world.tent[0] + WEST_EXTENSION, world.tent[1])
    ? { tx: world.tent[0] + WEST_EXTENSION, ty: world.tent[1] }
    : null;
  const player = legacy ? data : data.player;
  const harvested = Array.isArray(world.harvested) ? [...world.harvested] : [];
  const gear = data.progress ?? {};
  const legacyHelmet = gear['reinforced-helmet'] === true ? 'reinforced-helmet'
    : (legacy ? data.helmet : gear['swimming-helmet']) === true ? 'swimming-helmet' : null;
  const oldWreckClaim = legacyHelmet || gear.snorkel === 'snorkel' || harvested.includes('shore-chest');
  if (oldWreckClaim && !harvested.includes(SNORKEL_CHEST_ID)) harvested.push(SNORKEL_CHEST_ID);
  const snorkel = Object.hasOwn(gear, 'snorkel') ? normalizeSnorkel(gear.snorkel)
    : normalizeSnorkel(legacyHelmet) ?? (harvested.includes(SNORKEL_CHEST_ID) ? COPPER_SNORKEL.id : null);
  const wreckSlots = world.chests?.[SNORKEL_CHEST_ID];
  const chests = harvested.includes(SNORKEL_CHEST_ID) && Array.isArray(wreckSlots)
    ? { ...world.chests, [SNORKEL_CHEST_ID]: wreckSlots.map((stack) =>
      stack?.id === 'snorkel' || stack?.id === 'swimming-helmet' ? null : stack) }
    : world.chests;
  const krakenChest = Number.isFinite(world.krakenChest?.x) && Number.isFinite(world.krakenChest?.y)
    ? { x: world.krakenChest.x + WEST_EXTENSION * TILE, y: world.krakenChest.y }
    : null;
  const krakenDefeated = world.krakenDefeated === true || Boolean(krakenChest);
  const crew = decodeCrew(gear.crew);
  return {
    inventory: data.inventory,
    appearance: data.appearance,
    ...(Number.isFinite(data.city?.x) && Number.isFinite(data.city?.y) ? { city: {
      x: data.city.x, y: data.city.y, facing: data.city.facing === -1 ? -1 : 1,
    } } : {}),
    armor: Object.hasOwn(ARMOR, player?.armor) ? player.armor : null,
    perfectArmor: player?.perfectArmor === true,
    feet: Object.hasOwn(FEET_GEAR, player?.feet) ? player.feet : null,
    worldTime: Number.isFinite(data.worldTime) && data.worldTime >= 0 ? data.worldTime : 0,
    weatherSeed: Number.isInteger(data.weatherSeed) && data.weatherSeed >= 0 && data.weatherSeed < 0x80000000 ? data.weatherSeed : undefined,
    player: {
      x: player?.x + WEST_EXTENSION * TILE, y: player?.y,
      health: player?.health, lives: normalizeLives(player?.lives), oxygen: player?.oxygen, crawling: player?.crawling === true,
    },
    progress: { snorkel,
      ...(gear.pendingRelics ? {pendingRelics: pendingRelics(gear.pendingRelics)} : {}),
      ...(Array.isArray(gear.cityOutfits) ? {
        cityOutfits: [...new Set(gear.cityOutfits.filter(id => CITY_OUTFIT_BY_ID.has(id)))],
      } : {}),
      charts: Number.isInteger(gear.charts) ? Math.max(0,Math.min(gear.charts,SITES.length)) : 0,
      craftHintDismissed: gear.craftHintDismissed === true,
      ...(gear.runes ? {runes:runeLevels(gear.runes)} : {}),
      ...(crew ? {crew} : {}),
      ...(typeof gear.runeChoice?.token === 'string' && typeof gear.runeChoice?.id === 'string' ? {runeChoice:gear.runeChoice} : {}),
      learnedRecipes: normalizeLearnedRecipes(gear.learnedRecipes),
      recipeRewards: normalizeRecipeRewards(gear.recipeRewards),
      classes: gear.classes,
      ...(Array.isArray(gear.openedChests) && gear.openedChests.length ? { openedChests: [...new Set(gear.openedChests.filter(id => typeof id === 'string' && id.length <= 150))].slice(0, 10000) } : {}),
      ...(Object.values(gear.addons ?? {}).some((id) => Object.hasOwn(ADDONS, id)) ? {
        addons: Object.fromEntries(['head', 'chest', 'legs', 'feet', 'hands'].map((slot) => {
          const id = gear.addons?.[slot];
          return [slot, ADDONS[id]?.addonSlot === slot ? id : null];
        })),
      } : {}),
      ...(Number.isFinite(gear.rewindCooldown) && gear.rewindCooldown > 0 ? { rewindCooldown: Math.min(90, gear.rewindCooldown) } : {}),
      ...(Number.isFinite(gear.sunCharge) && gear.sunCharge > 0 ? { sunCharge: Math.min(6, gear.sunCharge) } : {}),
      ...(Number.isFinite(gear.glowSeconds) && gear.glowSeconds > 0
        ? { glowSeconds: Math.min(104, gear.glowSeconds) } : {}),
      ring: gear.ring === ROOT_RING.id ? gear.ring : null,
      offhand: (Object.hasOwn(HOOKS, gear.offhand ?? gear.hands) || (gear.offhand ?? gear.hands) === WOODEN_SHIELD.id) ? (gear.offhand ?? gear.hands) : null,
      ...(Object.values(restoreSpellCooldowns(gear.spellCooldowns)).some(Boolean) ? { spellCooldowns: restoreSpellCooldowns(gear.spellCooldowns) } : {}),
      ...(Number.isFinite(gear.mana) ? { mana: Math.max(0,Math.min(30,gear.mana)) } : {}),
      breathFlaskCooldown: normalizeBreathFlaskCooldown(gear.breathFlaskCooldown),
      ringCooldown: Number.isFinite(gear.ringCooldown) ? Math.max(0, Math.min(ROOT_RING.cooldown, gear.ringCooldown)) : 0 },
    world: { ...(world.runes ? {runes:world.runes} : {}), edits, doors, tent, rafts: decodeRafts(world.rafts, WEST_EXTENSION * TILE), harvested, chests, pendingWreckLoot: world.pendingWreckLoot,
      breathFlaskLootAdded: world.breathFlaskLootAdded === true,
      ...(world.fixtureOrigin === undefined ? { legacyChestRolls: true } : {}),
      kelpRegrowth: world.kelpRegrowth && typeof world.kelpRegrowth === 'object' ? world.kelpRegrowth : {},
      coralMarks: normalizeCoralMarks(world.coralMarks),
      placedRopes: fixtures(world.placedRopes),
      saplings: fixtures(world.saplings),
      plantedTrees: fixtures(world.plantedTrees),
      soulRewards: Array.isArray(world.soulRewards) ? world.soulRewards.filter((reward) =>
        typeof reward?.id === 'string' && reward.id.length <= 120 &&
        (reward.type === 'lesser' || reward.type === 'greater')).slice(0, 100) : [],
      ...(krakenChest ? { krakenChest } : {}),
      ...(Number.isFinite(world.pirateCooldown) && world.pirateCooldown > 0
        ? { pirateCooldown: Math.min(PIRATE_TUNING.encounterCooldown, world.pirateCooldown) } : {}),
      ...(world.gatekeeperDefeated === true ? { gatekeeperDefeated: true } : {}),
       ...(krakenDefeated ? { krakenDefeated: true } : {}) },
  };
}

export function encodeSave(game, saveTerrain = true) {
  const { player, inventory, progress } = game;
  // The temple is a separate map: never overwrite the overworld save with its empty terrain.
  const world = game.worlds?.overworld ?? game.world;
  const ringCooldown = Math.max(0, game.rootReadyAt - game.elapsed);
  const spellCooldowns = restoreSpellCooldowns(Object.fromEntries(Object.entries(game.spellReadyAt ?? {}).map(([id, ready]) => [id, ready - game.elapsed])));
  const edits = saveTerrain ? Array.from(editedTiles(world), ([x, y, material]) => [x - WEST_EXTENSION, y, MATERIAL_IDS[material]]) : [];
  const doors = saveTerrain ? Array.from(world.doors.values(), ({ tx, ty }) => [tx - WEST_EXTENSION, ty]) : [];
  const tent = saveTerrain && world.tent ? [world.tent.tx - WEST_EXTENSION, world.tent.ty] : null;
  const returnPoint = game.world !== world ? game.overworldReturn : null;
  const { x, y, height } = player.downed ? { ...respawnPoint(world), height: PLAYER_SIZE.height }
    : game.world !== world ? { ...(returnPoint ?? respawnPoint(world)), height: PLAYER_SIZE.height }
    : (player.flightOrigin ?? player);
  const position = { x: x - WEST_EXTENSION * TILE, y, health: player.downed ? 100 : player.health, lives: Math.max(0, normalizeLives(player.lives) - (player.downed && !player.downed.gameOver ? 1 : 0)), oxygen: player.downed ? undefined : player.oxygen };
  if (player.armor) { position.armor = player.armor; if (player.perfectArmor) position.perfectArmor = true; }
  if (player.feet) position.feet = player.feet;
  if (height === CRAWL_HEIGHT) position.crawling = true;
  const droppedKrakenChest = world.items.find((item) => item.id === KRAKEN_CHEST_ID);
  const rafts = encodeRafts(game, world, WEST_EXTENSION * TILE);
  const pirateCooldown = Math.ceil(pirateCooldownRemaining(world));
  return {
    format: SAVE_FORMAT,
    worldTime: game.worldTime,
    weatherSeed: game.weatherSeed,
    appearance: { ...player.appearance },
    player: position,
    ...(game.zone === MARBLE_CITY_ZONE && !player.downed ? { city: {
      x: (player.flightOrigin ?? player).x, y: (player.flightOrigin ?? player).y, facing: player.facing,
    } } : {}),
    inventory: Object.fromEntries(['hotbar', 'backpack'].map((group) => [group, inventory[group].map((stack) => stack && { ...stack })])),
    progress: { snorkel: progress.snorkel,
      ...(progress.pendingRelics?.length ? {pendingRelics:pendingRelics(progress.pendingRelics)} : {}),
      ...(progress.cityOutfits?.length ? {cityOutfits:progress.cityOutfits.slice()} : {}),
      ...(world.charts ? {charts:world.charts} : {}),
      ...(progress.craftHintDismissed ? { craftHintDismissed: true } : {}),
      ...(Object.keys(progress.runes ?? {}).length ? {runes:runeLevels(progress.runes)} : {}),
      ...(progress.crew ? {crew:progress.crew} : {}),
      ...(progress.runeChoice ? {runeChoice:progress.runeChoice} : {}),
      learnedRecipes: normalizeLearnedRecipes(progress.learnedRecipes),
      recipeRewards: normalizeRecipeRewards(progress.recipeRewards),
      classes: game.classes,
      ...(game.openedChests?.size ? { openedChests: [...game.openedChests] } : {}),
      ...(Object.values(progress.addons ?? {}).some(Boolean) ? { addons: progress.addons } : {}),
      ...(game.rewindReadyAt > game.elapsed ? { rewindCooldown: game.rewindReadyAt - game.elapsed } : {}),
      ...(game.sunCharge > 0 ? { sunCharge: game.sunCharge } : {}),
      ...(player.glowSeconds > 0 ? { glowSeconds: player.glowSeconds } : {}),
      ...(progress.ring ? { ring: progress.ring } : {}),
      ...(progress.offhand ? { offhand: progress.offhand } : {}),
      ...(Object.values(spellCooldowns).some(Boolean) ? { spellCooldowns } : {}),
      ...(Number.isFinite(player.mana) && player.mana !== 30 ? { mana: player.mana } : {}),
      ...(ringCooldown ? { ringCooldown } : {}),
      ...(breathFlaskCooldown(game) > 0 ? { breathFlaskCooldown: breathFlaskCooldown(game) } : {}) },
    world: {
      generator: WORLD_VERSION, fixtureOrigin: WEST_EXTENSION, edits, doors,
      runes: Object.fromEntries(Array.from(world.runes ?? []).filter(([,rune]) => rune.receipt).map(([id,rune]) => [id,rune.receipt])), ...(tent ? { tent } : {}),
      ...(rafts.length ? { rafts } : {}),
      ...(pirateCooldown > 0 ? { pirateCooldown } : {}),
      harvested: Array.from(world.harvested),
      breathFlaskLootAdded: true,
      kelpRegrowth: Object.fromEntries(Array.from(world.kelpRegrowth ?? [], ([id, ready]) => [id, Math.max(0, ready - game.elapsed)])),
      ...(world.coralMarks?.some(Boolean) ? { coralMarks: normalizeCoralMarks(world.coralMarks) } : {}),
      placedRopes: world.placedRopes ?? [],
      ...(world.saplings?.length ? { saplings: world.saplings } : {}),
      ...(world.plantedTrees?.length ? { plantedTrees: world.plantedTrees } : {}),
      ...(world.soulRewards?.length ? { soulRewards: world.soulRewards } : {}),
      pendingWreckLoot: Object.fromEntries(world.pendingWreckLoot),
      ...(droppedKrakenChest ? { krakenChest: { x: droppedKrakenChest.x - WEST_EXTENSION * TILE, y: droppedKrakenChest.restY ?? droppedKrakenChest.y } } : {}),
      ...(world.gatekeeperDefeated ? { gatekeeperDefeated: true } : {}),
       ...(world.krakenDefeated ? { krakenDefeated: true } : {}),
      chests: Object.fromEntries(Array.from(game.chests, ([id, slots]) => [id, slots.map((stack) => stack && { ...stack })])),
    },
  };
}

export function createBrowserSave(key = 'aquaria.save', { saveTerrain = true } = {}) {
  let preserveUnsupported = false;
  return {
    load() {
      try {
        const data = JSON.parse(localStorage.getItem(key));
        const snapshot = decodeSave(data);
        preserveUnsupported = data !== null && !snapshot;
        return { snapshot, migrated: Boolean(snapshot && data.format < SAVE_FORMAT) };
      } catch {
        return { snapshot: null, migrated: false };
      }
    },
    write(game) {
      if (!game.dirty || preserveUnsupported) return;
      try {
        localStorage.setItem(key, JSON.stringify(encodeSave(game, saveTerrain)));
        game.dirty = false;
      } catch {
        // Keep the session playable if browser storage is unavailable.
      }
    },
    clear() {
      try {
        localStorage.removeItem(key);
        preserveUnsupported = false;
      } catch {
        // Resetting in memory is still possible if browser storage is unavailable.
      }
    },
  };
}
