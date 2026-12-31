import { cityStageItem } from './city-stage.js';
import { palaceItem } from './palace.js';
import { PYRAMID_ALTARS, pyramidAltarItem } from './enemies/pyramid-guardians.js';
import { deferGuardianLoot, flushGuardianLoot } from './guardian-loot.js';
import { MARBLE_CITY_ZONE, CITY_EXITS, createMarbleCityWorld, cityStreetY } from '../world/marble-city.js';
import { cityWalkY } from '../world/city-walks.js';
import { cityLiftItem, boardCityLift } from '../world/city-tram.js';
import { CITY_GATES, cityGateItem, cityThreshold } from './city-gates.js';
import { stepRelics, rewind, spendScarab } from './relic-effects.js';
import { relicDrop } from '../relics.js';
import { mapDrop } from '../charts.js';
import { placeRunes } from '../world/rune-stones.js';
import { followCarrier } from './carry.js';
import { PACT_HEALTH_COST, runeDistance, runeLevels, runeValue, settleRune } from './runes.js';
import { combatSegments } from './enemies/kraken-pose.js';
import { combatSound, combatSurfaceSound, meleeCue } from './combat-audio.js';
import { playSound } from '../audio/engine.js';
import { normalizeLives, loseLife, restoreLife, HEART_GEMSTONE, chestHeartGemstone } from '../lives.js';
import { BREATH_FLASK, EMPTY_BREATH_FLASK, BREATH_FLASK_CHEST, breathFlaskCooldown, breathFlaskTimeLabel, normalizeBreathFlaskCooldown } from '../breath-flask.js';
import { scheduleKelpRegrowth, stepKelpRegrowth } from '../world.js';
import { wreckChestRareLoot } from '../world/shipwreck.js';
import { KRAKEN_CHEST_LOOT, RARITIES, WILD_CHEST_LOOT_TABLES, WRECK_RARE_DROP, fixedDrop } from '../loot.js';
import { itemCue, terrainItemCue } from '../audio/packs/items.js';
import { MATERIAL_IDS } from '../content.js';
import { claimRecipeRewards, learnRecipeScroll, normalizeLearnedRecipes, normalizeRecipeRewards, recipeKnown } from '../recipe-scrolls.js';
import { CORAL_OPEN_ID, normalizeCoralMarks } from '../world/ocean-layout.js';
import { CHARGE_BONUS, CHARGE_SECONDS, guardReady, resetPassives, spellCharge } from './starter-passives.js';
import { SPELLS, spellCooldown, restoreSpellCooldowns } from '../spells.js';
import { strikeStormvein, spellVisual, spellLineClear, burstSpell, castMend, castStormArc, mendTarget, spellImpact, stepMendPulses } from './spell-combat.js';
import { SOLO_DEATH_SECONDS, MULTIPLAYER_DEATH_SECONDS, advanceRevival } from './revival.js';
import { START_WORLD_TIME } from '../environment.js';
import { activateClass, absorbSouls, createClassProgress, skillBonuses, SOUL_ITEMS } from '../classes.js';
import { rollWildChestGroupLoot } from '../world/wild-chest.js';
import { stepRootWave } from './root-ring.js';
import { stepKrakenHeart } from './kraken-heart.js';
import { raftHelmItem, raftMaintenanceItem, stepRaft } from './raft.js';
import { clearPirates, stepPirates } from './pirates.js';
import { activateWard, skillAttackDamage, stepClassEffects, strikeMob } from './class-effects.js';
import { equippedHook, hasHook } from './hook.js';
import { stepWardenBefore, stepWardenAfter, finishWardenStep, wardenAttackBlocked } from './warden.js';
import { beneficial, harmful, foodYield, confuseOnHit, stepScholar, tomeEffect, spendTomeCooldown } from './scholar.js';
import { stepWayfarer, finishWayfarer, catchFallMultiplier } from './wayfarer.js';
import { caveTrapAt, stepCaveTraps } from './cave-traps.js';
import { MONOLITH_MINING_RULE, monolithAt, rootedMonolithAt, stepJungleMonoliths } from './jungle-monolith.js';
import { ADDONS, ARMOR, ARROW, BOW, BREATH_SECONDS, CHEST_SIZE, DIVING_FIN, DROPS, FEET_GEAR, FIREPLACE, CAULDRON, STEW, stewRecipe, FOODS, INTERACTION_RANGE, KELP_DRESSING, KELP_MINING_RULE, KRAKEN_CHEST_ID, MATERIAL, RAFT_HELM, RAFT_LOG, RAFT_SAIL, RAFT_ANCHOR, RAFT_RECLAIMER, PACKED_RAFT, MINING_RULES, MORNINGSTAR, ORE_MATERIALS, POISON_ARROW, SNORKELS, TENT, TREE_SEED, WOODEN_DOOR, WORKBENCH } from '../content.js';
import { ISLAND_TENT_ID, activeTent, buildCellFree, createWorld, doorAt, editTile, editedTiles, hasOpenFace, inWater, isEditableTile, gemGrowthAt, rootedGemGrowthAt, kelpAt, placeDoor, plantSapling, rootedKelpAt, rootedTreeAt, setDoor, solidAt, stepSaplings, tentAt, tileAt, treeAt, waterTileAt } from '../world.js';
import { COLS, ROWS, TILE, WATER, WEST_EXTENSION, clamp, generateMobs } from '../world/generation.js';
import { GATEKEEPER_ARENA, MAW_ARENA, isDryIslandCave } from '../world/island-cave.js';
import { OVERWORLD_ZONE, WATER_TEMPLE_ZONE, WATER_TEMPLE_INTERIOR, COLISEUM_PISTON_SECONDS, COLISEUM_TRIAL_TORCH_SECONDS, COLISEUM_TRIAL_WARDEN_DELAY, COLISEUM_TRIAL_AWAKEN_SECONDS, createColiseumPedestal, createColiseumTrial, createPistonHelm, createColiseumPiston, createTempleGate, createWaterTempleWorld, syncPistonHelm, STATUE_AWAKEN_SECONDS, SIGN_PART_1_DELAY_SECONDS, SIGN_PART_2_DELAY_SECONDS, SIGN_AWAKEN_SECONDS, TEMPLE_GATE_OPEN_SECONDS, TEMPLE_SIGN_PART_1, TEMPLE_SIGN_PART_2 } from '../world/water-temple-interior.js';
import { worldCols, worldRows, worldTopRow } from '../world.js';
import { jungleVillageStructures } from '../world/jungle-village.js';
import { GRAPPLING_HOOK, HOOKS, WOODEN_SHIELD, Inventory, ITEMS, ROOT_RING, isStackable, moveStack, restoreSlots, weaponDamageMultiplier } from '../inventory.js';
import { CRAWL_HEIGHT, PLAYER_SIZE, MAX_HEALTH, cityLanding, clearPlayerDebuffs, collides, collidesTerrain, movePlayer, playPistonMovement, playerImmobilized, playerInWater, respawnPoint, spawn, stepBleed, stepPoison, applyDamage, takeDamage, updateOxygen, settleDowned } from './player.js';
import { flailPose, FLAIL_HANDLE, meleeContact, meleeHitbox, overlapsMob } from './melee.js';
import { damageMob, isOrdinaryEnemy, mobSpec, resetHostiles, stepMobs, syncMobs, targetMobAt } from './mobs.js';
import { createFalseWarden, FALSE_WARDEN_SPAWN_DURATION } from './enemies/false-warden.js';
import { createFalseWayfarer, FALSE_WAYFARER_SPAWN_DURATION } from './enemies/false-wayfarer.js';
import { createFalseScholar, FALSE_SCHOLAR_SPAWN_DURATION } from './enemies/false-scholar.js';
import { stepStormLightning } from './storm-lightning.js';

export function equippedSnorkel(game) {
  return SNORKELS[game.progress.snorkel] ?? null;
}

export function equippedFeet(game) {
  return FEET_GEAR[game.player.feet] ?? null;
}

export function equippedRing(game) {
  return game.progress.ring === ROOT_RING.id ? ROOT_RING : null;
}

export function oxygenCapacity(game) {
  return BREATH_SECONDS + runeValue(game.progress?.runes,'breath') + (equippedSnorkel(game)?.bonusSeconds ?? 0) + skillBonuses(game.classes).oxygen;
}

function setSnorkel(game, id) {
  game.progress.snorkel = id;
  game.player.oxygen = Math.min(game.player.oxygen, oxygenCapacity(game));
}

function setFeet(game, id) {
  game.player.feet = Object.hasOwn(FEET_GEAR, id) ? id : null;
}

// Earlier dungeon layouts had rooms and stairs that are now solid rock.
// Recover only blocked positions, after applying the player's terrain edits.
function nearbyDungeonFloor(world, x, y, height) {
  const column = Math.floor(x / TILE) - WEST_EXTENSION;
  const floor = Math.round((y + height) / TILE);
  const first = GATEKEEPER_ARENA.floor + 3;
  if (!world.gatekeeperDefeated || column < -35 || column > 178 || floor < first || floor > MAW_ARENA.floor) return;
  let best, distance = 40 * TILE;
  for (let row = Math.max(first, floor - 40); row < MAW_ARENA.floor && row <= floor + 40; row++) {
    for (let col = column - 40; col <= column + 40; col++) {
      if (!isDryIslandCave(col, row - 1)) continue;
      const tx = col + WEST_EXTENSION;
      const px = (tx + .5) * TILE, py = row * TILE - height;
      const d = Math.hypot(px - x, py - y);
      if (d >= distance || !solidAt(world, tx, row) || waterTileAt(world, tx, row - 1) ||
          collides(world, px, py, height)) continue;
      if (world.caveTraps.some(t => Math.abs(t.tx - tx) <= 3 && Math.abs(t.ty - row) <= 4)) continue;
      if (world.mobs.some(m => Math.abs(m.x - px) < 3 * TILE && Math.abs(m.y - row * TILE) < 3 * TILE)) continue;
      best = { x: px, y: py };
      distance = d;
    }
  }
  return best;
}

export function createGame(snapshot) {
  const overworld = createWorld();
  const waterTemple = createWaterTempleWorld();
  const game = {
    zone: OVERWORLD_ZONE,
    worlds: {
      [OVERWORLD_ZONE]: overworld,
      [WATER_TEMPLE_ZONE]: waterTemple,
      [MARBLE_CITY_ZONE]: createMarbleCityWorld(),
    },
    world: overworld,
    overworldReturn: null,
    classes: createClassProgress(snapshot?.progress?.classes),
    openedChests: new Set(snapshot?.progress?.openedChests ?? []),
    inventory: new Inventory(snapshot?.inventory),
    progress: {
      pendingRelics: snapshot?.progress?.pendingRelics ?? [],
      cityOutfits: snapshot?.progress?.cityOutfits ?? [],
      craftHintDismissed: snapshot?.progress?.craftHintDismissed === true,
      learnedRecipes: normalizeLearnedRecipes(snapshot?.progress?.learnedRecipes),
      recipeRewards: normalizeRecipeRewards(snapshot?.progress?.recipeRewards),
      snorkel: snapshot?.progress?.snorkel ?? null,
      ring: snapshot?.progress?.ring ?? null,
      offhand: snapshot?.progress?.offhand ?? snapshot?.progress?.hands ?? null,
      addons: Object.fromEntries(['head', 'chest', 'legs', 'feet', 'hands'].map((slot) => {
        const id = snapshot?.progress?.addons?.[slot];
        return [slot, ADDONS[id]?.addonSlot === slot ? id : null];
      })),
    },
    dirty: false,
    elapsed: 0,
    rewindReadyAt: snapshot?.progress?.rewindCooldown ?? 0,
    sunCharge: snapshot?.progress?.sunCharge ?? 0,
    rootWave: null,
    rootReadyAt: snapshot?.progress?.ringCooldown ?? 0,
    inkReadyAt: 0,
    inkCloud: null,
    breathFlaskReadyAt: normalizeBreathFlaskCooldown(snapshot?.progress?.breathFlaskCooldown),
    spellReadyAt: restoreSpellCooldowns(snapshot?.progress?.spellCooldowns),
    worldTime: snapshot?.worldTime ?? START_WORLD_TIME,
    weatherSeed: snapshot?.weatherSeed ?? Math.floor(Math.random() * 0x80000000),
    enemies: { spawnIn: 14, hitCooldown: 0 },
    attack: null,
    autoResetWeaponCooldown: false,
    cheats: {
      infinityHealth: false,
      infinityMana: false,
      infinityBreath: false,
      infinityDamage: false,
      noCooldown: false,
      noDebuff: false,
    },
    readingTempleSign: false,
    usingTelescope: false,
    stormStrike: null,
    projectiles: [],
    effects: [],
  };
  const { world } = game;
  game.progress.runes = runeLevels(snapshot?.progress?.runes);
  if (snapshot?.progress?.crew) game.progress.crew = snapshot.progress.crew;
  if (snapshot?.progress?.runeChoice) game.progress.runeChoice = snapshot.progress.runeChoice;
  world.charts = snapshot?.progress?.charts ?? 0;
  placeRunes(world, game.weatherSeed, snapshot?.world?.runes);
  const pendingRune = game.progress.runeChoice;
  if (pendingRune) {
    const recovered = [...world.runes.values()].find(rune => rune.receipt?.token === pendingRune.token);
    if (recovered) {
      pendingRune.id = recovered.id;
      settleRune(game,recovered,recovered.receipt);
    }
  }
  world.coralMarks = normalizeCoralMarks(snapshot?.world?.coralMarks);
  for (const [x, y, material] of snapshot?.world.edits ?? []) editTile(world, x, y, material);
  if (Array.isArray(snapshot?.world.saplings)) world.saplings = snapshot.world.saplings.map((s) => ({ ...s }));
  for (const tree of snapshot?.world.plantedTrees ?? []) {
    world.trees.push(tree);
    world.plantedTrees.push(tree);
    world.fixtureIds.add(tree.id);
  }
  for (const altar of PYRAMID_ALTARS) world.fixtureIds.add(altar.id);
  for (const id of snapshot?.world.harvested ?? []) {
    if (world.fixtureIds.has(id)) world.harvested.add(id);
  }
  for (const [id, remaining] of Object.entries(snapshot?.world?.kelpRegrowth ?? {})) {
    if (world.harvested.has(id) && world.items.some(item => item.id === id && item.kind === 'kelp') &&
        Number.isFinite(remaining)) world.kelpRegrowth.set(id, Math.max(0, Math.min(300, remaining)));
  }
  if (snapshot?.world.krakenChest && !world.items.some((item) => item.id === KRAKEN_CHEST_ID)) {
    world.items.push({
      id: KRAKEN_CHEST_ID,
      name: 'Kraken chest',
      kind: 'chest',
      loot: { ...KRAKEN_CHEST_LOOT },
      x: snapshot.world.krakenChest.x,
      y: snapshot.world.krakenChest.y,
    });
  }
  world.placedRopes = [];
  for (const rope of snapshot?.world.placedRopes ?? []) {
    if (!Number.isInteger(rope?.tx) || !Number.isInteger(rope?.top) ||
      !Number.isInteger(rope?.bottom) || rope.bottom - rope.top !== 6 ||
      rope.tx < 1 || rope.tx >= COLS - 1 || rope.top < 1 || rope.bottom >= ROWS) continue;
    const placed = { tx: rope.tx, top: rope.top, bottom: rope.bottom, kind: 'rope', placed: true };
    if (!world.placedRopes.some((other) => other.tx === placed.tx && other.top === placed.top)) {
      world.placedRopes.push(placed);
      world.caveClimbs.push(placed);
    }
  }
  if (world.harvested.has('geode-maw')) world.mobs = world.mobs.filter(m => m.id !== 'geode-maw');
  if (snapshot?.world?.gatekeeperDefeated) {
    world.gatekeeperDefeated = true;
    world.mobs = world.mobs.filter(mob => mob.kind !== 'gatekeeper');
  }
  if (snapshot?.world.krakenDefeated) {
    world.krakenDefeated = true;
    world.mobs = world.mobs.filter((mob) => mob.kind !== 'kraken' || mob.testSpawn);
  }
  // A save includes every chest, even ones nobody has visited. Apply the
  // expansion roll to unopened supplies once, never to cleared or used boxes.
  const legacyOpened = snapshot?.world?.legacyChestRolls ? game.openedChests : null;
  game.chests = restoreChests(world, snapshot?.world.chests, snapshot?.world.pendingWreckLoot, game.weatherSeed, legacyOpened);
  // Existing saves with a previously opened captain's chest receive the new reward once.
  if (!snapshot?.world?.breathFlaskLootAdded && Array.isArray(snapshot?.world?.chests?.[BREATH_FLASK_CHEST])) {
    const slots = game.chests.get(BREATH_FLASK_CHEST);
    const chest = world.items.find(item => item.id === BREATH_FLASK_CHEST);
    if (slots && chest && !game.inventory.count(BREATH_FLASK.id) && !game.inventory.count(EMPTY_BREATH_FLASK.id) &&
        ![...game.chests.values()].some(list => list.some(stack => stack?.id === BREATH_FLASK.id || stack?.id === EMPTY_BREATH_FLASK.id)) &&
        !world.pendingWreckLoot.has(BREATH_FLASK_CHEST)) {
      stockWreckLoot(world, chest, slots, 1);
      game.dirty = true;
    }
  }
  for (const [id, chest] of restoreChests(waterTemple, snapshot?.world?.chests, null, game.weatherSeed, legacyOpened)) {
    game.chests.set(id, chest);
  }
  for (const [x, y] of snapshot?.world.doors ?? []) placeDoor(world, x, y);
  world.tent = snapshot?.world.tent ?? null;
  world.rafts = snapshot?.world.rafts ?? [];
  world.pirateCooldown = snapshot?.world.pirateCooldown ?? 0;
  game.player = spawn(world, oxygenCapacity(game), snapshot?.appearance,
    Object.hasOwn(ARMOR, snapshot?.armor) ? snapshot.armor : null,
    Object.hasOwn(FEET_GEAR, snapshot?.feet) ? snapshot.feet : null);

  const position = snapshot?.player;
  // Earlier saves could be anywhere along the former outdoor market.
  const halfWidth = game.player.width / 2;
  const oldStreet = Number.isFinite(position?.x) && position.x + halfWidth - .01 >= CITY_GATES[0].tx*TILE &&
    position.x - halfWidth < (CITY_GATES[1].tx + 1)*TILE;
  game.player.lives = normalizeLives(position?.lives);
  if (Number.isFinite(position?.x) && Number.isFinite(position?.y)) {
    const { player } = game;
    let x = clamp(position.x, player.width, COLS * TILE - player.width);
    const height = position.crawling ? CRAWL_HEIGHT : player.height;
    let y = clamp(position.y, worldTopRow(world) * TILE, ROWS * TILE - height);
    if (oldStreet || (snapshot?.city && collides(world, x, y, height))) {
      const gate = CITY_GATES[Number(x > (CITY_GATES[0].x + CITY_GATES[1].x) / 2)];
      ({ x, y } = cityLanding(world, gate, height));
    }
    // The raft reloads at its resting height; lift a saved rider back on top of it.
    for (let lift = 0; world.rafts.length && lift < 8 * TILE && !collidesTerrain(world, x, y, height) && collides(world, x, y, height); lift++) y -= 1;
    const landing = collides(world, x, y, height) ? nearbyDungeonFloor(world, x, y, height) : { x, y };
    if (landing) {
      Object.assign(player, landing, { height });
      if (Number.isFinite(position.health)) player.health = clamp(position.health, 1, MAX_HEALTH);
      if (Number.isFinite(position.oxygen)) player.oxygen = clamp(position.oxygen, 1, oxygenCapacity(game));
    }
  }
  game.player.runes = game.progress.runes;
  game.player.addons = game.progress.addons;
  game.player.perfectArmor = Boolean(game.player.armor && snapshot?.perfectArmor);
  game.player.skillBonuses = skillBonuses(game.classes);
  game.player.mana = Math.max(0, Math.min(30, snapshot?.progress?.mana ?? 30));
  activateWard(game.player, true);
  game.world.soulRewards = snapshot?.world?.soulRewards ?? [];
  game.player.glowSeconds = Math.max(0, snapshot?.progress?.glowSeconds ?? 0);
  if (game.player.lives === 0) {
    game.player.health = 0;
    game.player.downed = { id: crypto.randomUUID(), remaining: 0, progress: 0, gameOver: true };
  }
  syncMobs(world, game.player);
  const city = snapshot?.city ?? (oldStreet ? {
    x: CITY_EXITS[0].x + (CITY_EXITS[1].x - CITY_EXITS[0].x) *
      clamp((position.x - CITY_GATES[0].x) / (CITY_GATES[1].x - CITY_GATES[0].x), 0, 1),
    y: 0,
  } : null);
  if (Number.isFinite(city?.x) && Number.isFinite(city?.y) && !game.player.downed) {
    transitionZone(game, MARBLE_CITY_ZONE);
    const { player } = game;
    player.x = clamp(city.x, player.width / 2, game.world.cols * TILE - player.width / 2);
    // A save taken on a moving gondola resumes safely on the street below.
    const feet = city.y + player.height;
    const walk = cityWalkY(player.x, feet - .5, feet + .5, player.width / 2);
    player.y = Math.min(walk, cityStreetY(player.x)) - player.height;
    player.facing = city.facing === -1 ? -1 : 1;
  }
  return game;
}

export function resetRoomProgress(previous, preserveCombat = false) {
  const world = preserveCombat || previous.zone === MARBLE_CITY_ZONE ? previous.worlds[OVERWORLD_ZONE] : previous.world;
  world.charts = 0;
  if (!preserveCombat) {
  world.harvested.clear();
  world.kelpRegrowth?.clear();
  world.coralMarks = normalizeCoralMarks();
  world.soulRewards = [];
  for (const [tx, ty, material] of editedTiles(world)) {
    const uprooted = material === MATERIAL.air && rootedKelpAt(world, tx, ty);
    if (uprooted) world.harvested.add(uprooted.id);
  }
  world.items = world.items.filter((item) => world.fixtureIds.has(item.id));
  world.mobs = generateMobs();
  world.krakenDefeated = false;
  world.gatekeeperDefeated = false;
  world.gatekeeperGrab = null;
  world.ambientCells?.clear();
  world.projectiles = [];
  }
  const player = spawn(world, BREATH_SECONDS);
  const addons = { head: null, chest: null, legs: null, feet: null, hands: null };
  player.addons = addons;
  if (!preserveCombat) syncMobs(world, player);
  return {
    world,
    inventory: new Inventory(),
    chests: restoreChests(world, undefined, undefined, previous.weatherSeed),
    progress: { cityOutfits: [], snorkel: null, ring: null, offhand: null, addons, learnedRecipes: [], recipeRewards: [], craftHintDismissed: previous.progress.craftHintDismissed },
    classes: createClassProgress(),
    openedChests: new Set(),
    player,
    dirty: true,
    elapsed: 0,
    rewindReadyAt: 0,
    sunCharge: 0,
    rootWave: null,
    rootReadyAt: 0,
    inkReadyAt: 0,
    inkCloud: null,
    breathFlaskReadyAt: 0,
    spellReadyAt: {},
    worldTime: previous.worldTime,
    weatherSeed: previous.weatherSeed,
    enemies: { spawnIn: 14, hitCooldown: 0 },
    attack: null,
    autoResetWeaponCooldown: false,
    cheats: {
      infinityHealth: false,
      infinityMana: false,
      infinityBreath: false,
      infinityDamage: false,
      noCooldown: false,
      noDebuff: false,
    },
    readingTempleSign: false,
    usingTelescope: false,
    stormStrike: null,
    projectiles: [],
    effects: [],
  };
}

function stepProjectiles(game, dt) {
  const { world, projectiles, effects } = game;
  for (let i = projectiles.length - 1; i >= 0; i--) {
    const arrow = projectiles[i];
    arrow.life -= dt;
    if (arrow.spellFx) {
      if (arrow.life <= 0) projectiles.splice(i, 1);
      continue;
    }
    if (arrow.life <= 0) {
      if (arrow.spell === 'firebolt') spellImpact(game, arrow);
      projectiles.splice(i, 1);
      continue;
    }
    if (arrow.spell) { /* magic travels in a straight line in water and air */ }
    else if (inWater(world, arrow.x, arrow.y)) {
      const drag = Math.exp(-1.1 * dt);
      arrow.dx *= drag;
      arrow.dy = arrow.dy * drag + 45 * dt;
    } else {
      arrow.dy += 140 * dt;
    }
    // Sweep the distance from the bowstring to the tip on the first step.
    // Spawning ten pixels ahead used to skip nearby targets and thin cover.
    const launch = arrow.launch;
    const moveX = arrow.dx * dt + (launch?.x ?? 0);
    const moveY = arrow.dy * dt + (launch?.y ?? 0);
    const startX = arrow.x, startY = arrow.y;
    if (launch) arrow.launch = null;
    const steps = Math.max(1, Math.ceil(Math.hypot(moveX, moveY) / (launch ? 4 : 6)));
    let removed = false;
    for (let step = 0; step < steps; step++) {
      const prevX=arrow.x, prevY=arrow.y;
      arrow.x += moveX / steps;
      arrow.y += moveY / steps;
      const tx = Math.floor(arrow.x / TILE);
      const ty = Math.floor(arrow.y / TILE);
      if (tx < 0 || tx >= worldCols(world) || ty < worldTopRow(world) || ty >= worldRows(world) || solidAt(world, tx, ty)) {
        if (arrow.spell) { arrow.x=prevX; arrow.y=prevY; spellImpact(game,arrow); }
        else {
          combatSurfaceSound(tileAt(world, tx, ty), arrow);
          effects.push({ x: arrow.x, y: arrow.y, material: tileAt(world, tx, ty) || MATERIAL.wood, count: 4, spread: 42 });
        }
        removed = true;
        break;
      }
      for (const mob of world.mobs) {
        if (mob.health <= 0 || mob.respawn > 0 || arrow.hitMobs?.has(mob)) continue;
        const spec = mobSpec(mob);
        if (!spec) continue;
        const segments = combatSegments(mob);
        if (launch && !segments && (mob.x - startX) * launch.x + (mob.y + spec.centerY - startY) * launch.y < 0) continue;
        const hit = segments
          ? segments.some((seg) => Math.hypot(arrow.x - seg.x, arrow.y - seg.y) <= seg.radius + 4)
          : Math.hypot(arrow.x - mob.x, arrow.y - (mob.y + spec.centerY)) <= spec.radius * (mob.inflateScale ?? 1) + 4;
        if (hit) {
          const damage = arrow.damage + ((mob.rooted || 0) > 0 ? arrow.rootedDamage || 0 : 0);
          if (arrow.spell) {
            spellImpact(game,arrow,mob);
          } else strikeMob(game, mob, damage, Math.atan2(arrow.dy, arrow.dx), arrow.knockback, true, 'arrow', arrow);
          arrow.hitMobs?.add(mob);
          if (arrow.poisonDuration > 0 && mob.health > 0) {
            mob.poison = Math.max(mob.poison ?? 0, arrow.poisonDuration);
            world.remoteMobStatus?.(mob,['poison']);
            mob.poisonTick = mob.poisonTick ?? 1;
            combatSound('poison.apply', mob);
          }
          if ((arrow.pierce || 0) > 0) {
            arrow.pierce--;
            continue;
          }
          removed = true;
          break;
        }
      }
      if (removed) break;
    }
    if (removed) projectiles.splice(i, 1);
  }
}

export function useDressing(game, slot) {
  const { player, inventory } = game;
  if (inventory.hotbar[slot]?.id !== KELP_DRESSING.id) return;
  const buffs = player.skillBonuses || {};
  const healed = Math.min(beneficial(player, KELP_DRESSING.heal * (1 + (buffs.healBoost || 0))) * (1 + runeValue(game.progress?.runes,'herbal')), MAX_HEALTH - player.health);
  const afflicted = (player.bleed || 0) > 0 || (player.neurotoxin || 0) > 0 ||
    (player.stun || 0) > 0 || (player.confused || 0) > 0 ||
    (player.poison || 0) > 0 || (player.blindness || 0) > 0;
  const catalyst = (buffs.catalystSeconds || 0) > 0;
  if (healed < 1 && !(buffs.cleanse && afflicted) && !(catalyst && !(player.catalystSeconds > 0))) {
    return { message: 'Health is already full.' };
  }
  inventory.consume(inventory.hotbar, slot, 1);
  player.health += healed;
  if (buffs.cleanse) {
    player.bleed = 0;
    player.bleedTick = 0;
    player.neurotoxin = 0;
    player.poison = 0;
    player.poisonTick = 0;
    player.blindness = 0;
    player.stun = 0;
    player.confused = 0;
    player.confusedStyle = null;
  }
  if (catalyst) player.catalystSeconds = Math.max(player.catalystSeconds || 0, buffs.catalystSeconds);
  game.dirty = true;
  playSound(itemCue('use', KELP_DRESSING.id));
  return { inventoryChanged: true, message: 'Remedy used' +
    (healed ? ': +' + Math.round(healed) + ' health' : '') +
    (catalyst ? ' and invigorated for ' + buffs.catalystSeconds + 's' : '') + '.' };
}

export function useFood(game, slot, random = Math.random) {
  const { player, inventory } = game;
  const id = inventory.hotbar[slot]?.id;
  const stew = id === STEW.id ? stewRecipe(inventory.hotbar[slot].ingredients) : null;
  if(stew) {
    const heal = Math.min(MAX_HEALTH-player.health,beneficial(player,stew.heal) * (1 + runeValue(game.progress?.runes,'herbal')));
    const oxygen = Math.min(oxygenCapacity(game)-player.oxygen,beneficial(player,stew.oxygen));
    if(heal<=0 && oxygen<=0) return {message:'Health and oxygen are already full.'};
    inventory.consume(inventory.hotbar,slot,1);
    player.health += Math.max(0,heal); player.oxygen += Math.max(0,oxygen);
    let poisoned=false;
    for(const ingredient of stew.poisonIngredients) if(random()<harmful(player,FOODS[ingredient].poisonChance)) {
      player.poison=Math.max(player.poison||0,harmful(player,FOODS[ingredient].poisonDuration));poisoned=true;
    }
    game.dirty=true;
    playSound(itemCue('use', id));
    return {inventoryChanged:true,poisoned,message:'Stew: +'+Math.round(heal)+' health, +'+Math.round(oxygen)+' oxygen'+(poisoned?' (poisoned!)':'.')};
  }
  const food = FOODS[id];
  if (!food) return;

  let restored;
  let unit;
  if (food.heal) {
    const missing = MAX_HEALTH - player.health;
    if (missing <= 0) return { message: 'Health is already full.' };
    restored = Math.min(beneficial(player, food.heal) * (1 + runeValue(game.progress?.runes,'herbal')), missing);
    player.health += restored;
    unit = 'health';
  } else if (food.oxygen) {
    const capacity = oxygenCapacity(game);
    const missing = capacity - player.oxygen;
    if (missing <= 0) return { message: 'Oxygen is already full.' };
    restored = Math.min(beneficial(player, food.oxygen), missing);
    player.oxygen += restored;
    unit = 'seconds of oxygen';
  } else {
    return;
  }

  inventory.consume(inventory.hotbar, slot, 1);
  const poisoned = Boolean(food.poisonChance && random() < harmful(player, food.poisonChance));
  if (poisoned) {
    player.poison = Math.max(player.poison ?? 0, harmful(player, food.poisonDuration ?? 5));
  }
  game.dirty = true;
  playSound(itemCue('use', id));
  const amountText = Number.isInteger(restored) ? String(restored) : restored.toFixed(1).replace(/\.0$/, '');
  return {
    inventoryChanged: true,
    poisoned,
    message: food.name + ' restored ' + amountText + ' ' + unit + (poisoned ? ' — poisoned for ' + (food.poisonDuration ?? 5) + 's!' : '.'),
  };
}

export function resetWeaponCooldowns(game) {
  game.attack = null;
  game.morningstarCooldown = 0;
  game.spellReadyAt = {};
  if (game.player) game.player.wardenCooldowns = {};
}

export function toggleAutoResetWeaponCooldown(game, enabled = !game.autoResetWeaponCooldown) {
  game.autoResetWeaponCooldown = Boolean(enabled);
  if (game.cheats) game.cheats.noCooldown = game.autoResetWeaponCooldown;
  if (game.autoResetWeaponCooldown) resetWeaponCooldowns(game);
  return game.autoResetWeaponCooldown;
}

const CHEAT_KEYS = ['infinityHealth', 'infinityMana', 'infinityBreath', 'infinityDamage', 'noCooldown', 'noDebuff'];

export function toggleCheat(game, key, enabled) {
  if (!CHEAT_KEYS.includes(key)) return false;
  game.cheats ??= {
    infinityHealth: false,
    infinityMana: false,
    infinityBreath: false,
    infinityDamage: false,
    noCooldown: false,
    noDebuff: false,
  };
  const next = typeof enabled === 'boolean' ? enabled : !game.cheats[key];
  game.cheats[key] = next;
  if (key === 'noCooldown') {
    toggleAutoResetWeaponCooldown(game, next);
  } else if (game.player) {
    game.player[key] = next;
    if (key === 'infinityHealth' && next) {
      game.player.health = MAX_HEALTH;
      game.player.downed = null;
    } else if (key === 'infinityMana' && next) {
      const cap = game.player.skillBonuses?.manaCapacity || 0;
      if (cap) game.player.mana = cap;
    } else if (key === 'infinityBreath' && next) {
      game.player.oxygen = oxygenCapacity(game);
    } else if (key === 'noDebuff' && next) {
      clearPlayerDebuffs(game.player);
    }
  }
  return next;
}

function canChannel(game, slot, id) {
  const p = game.player;
  return p.skillBonuses?.passive === 'channel' && !playerImmobilized(p) &&
    !game.usingTelescope && !game.readingTempleSign && !game.world.statueAwakening &&
    !(p.beastDrinkTime > 0) && (!game.attack || game.autoResetWeaponCooldown) &&
    game.inventory.hotbar[slot]?.id === id;
}

// Reuse the bow's pointer capture. Nothing is spent until a valid release,
// including when the ally targeted by Mend moves out of range.
export function beginSpellDraw(game, slot) {
  const p = game.player, id = game.inventory.hotbar[slot]?.id;
  const spell = ITEMS[id]?.spell;
  if (!spell || p.skillBonuses?.passive !== 'channel') return false;
  if (!p.spellDraw && canChannel(game, slot, id)) p.spellDraw = { id, slot, spell, elapsed: 0 };
  return true;
}

export function releaseSpellDraw(game, slot, wx, wy) {
  const draw = game.player.spellDraw, charge = spellCharge(game.player);
  game.player.spellDraw = null;
  if (!draw || draw.slot !== slot || !canChannel(game, slot, draw.id)) return null;
  return useSpell(game, slot, wx, wy, charge);
}

export function useSpell(game, slot, wx, wy, charge = 0) {
  const item = ITEMS[game.inventory.hotbar[slot]?.id];
  const spell = SPELLS[item?.spell];
  if (!spell) return null;
  const player = game.player;
  if (game.autoResetWeaponCooldown) resetWeaponCooldowns(game);
  if (player.downed || player.stun > 0 || player.beastDrinkTime > 0 || game.attack || wardenAttackBlocked(player)) return { handled: true };
  const remaining = game.autoResetWeaponCooldown ? 0 : spellCooldown(game, item);
  if (!Number.isFinite(wx) || !Number.isFinite(wy)) return { handled:true };
  const healing = spell.heal ? mendTarget(game,wx,wy) : null;
  if (healing?.message) return {handled:true,message:healing.message};
  if (healing && healing.target.health >= MAX_HEALTH) return { handled: true, message: 'Health is already full.' };
  const tome = item.form === 'tome';
  const payment = tome ? spendTomeCooldown(player, spell.cooldown, remaining) : { allowed: true };
  if (!payment.allowed) return { handled: true, message: spell.name + ' recharging (' + Math.ceil(remaining) + 's).' };
  const boost = player.skillBonuses?.passive === 'channel' ? CHARGE_BONUS * clamp(charge, 0, 1) : 0;
  const power = amount => (tome ? tomeEffect(player, amount) : amount) * (1 + boost);
  if (boost > 0) game.effects.push({ x: player.x, y: player.y + 8, color: spell.color, count: Math.ceil(20 * boost), spread: 58 });
  if (spell.heal) {
    castMend(game,healing.target,healing.local,power(spell.heal));
  } else if (item.spell === 'storm-arc') {
    castStormArc(game,wx,wy,skillAttackDamage(player,power(spell.damage),false,false));
  } else if (item.spell === 'tidal-pulse') {
    burstSpell(game,item.spell,player.x,player.y+player.height/2,skillAttackDamage(player,power(spell.damage),false,false),spell.radius * (1 + boost * .4));
  } else {
    const x = player.x, y = player.y + player.height / 2;
    const angle = Math.atan2(wy - y, wx - x);
    const dx = Math.cos(angle), dy = Math.sin(angle);
    player.facing = Math.sign(dx) || player.facing;
    game.projectiles.push({ spell: item.spell, color: spell.color, x: x + dx * 8, y: y + dy * 8,
      dx: dx * spell.speed, dy: dy * spell.speed, damage: skillAttackDamage(player, power(spell.damage), false, false), root: spell.root ? power(spell.root) : undefined,
      splash: spell.splash ? skillAttackDamage(player,power(spell.splash),false,false) : undefined,
      pierce: spell.pierce ?? 0, hitMobs: new Set(), knockback: 110, life: 1.2 });
    game.effects.push({x:x+dx*8,y:y+dy*8,color:spell.color,count:8,spread:48});
    combatSound('spell.' + item.spell + '.cast');
  }
  if (item.form === 'scroll') game.inventory.consume(game.inventory.hotbar, slot, 1);
  else if (!payment.manaSpent && !game.autoResetWeaponCooldown) (game.spellReadyAt ??= {})[item.spell] = game.elapsed + payment.cooldown;
  game.dirty = true;
  return { handled: true, inventoryChanged: item.form === 'scroll', message: spell.name + ' cast.' };
}

export function useWeapon(game, slot, wx, wy, draw = null) {
  if (game.player.beastDrinkTime > 0) return { handled: true };
  const magic = useSpell(game, slot, wx, wy);
  if (magic) return magic;
  if (game.autoResetWeaponCooldown) {
    game.attack = null;
    game.morningstarCooldown = 0;
  }
  const itemId = game.inventory.hotbar[slot]?.id;
  const item = ITEMS[itemId];
  const weapon = item?.weapon;
  if (game.player.counterTime > 0 || wardenAttackBlocked(game.player)) return { handled: true };
  if (game.attack) {
    // Buffer one deliberate tap during the last third of the swing.
    // Keep the player's aim; don't turn the weapon to track a moving target.
    const attack = game.attack;
    if (attack.hitMobs && attack.slot === slot && attack.itemId === itemId &&
        attack.timer <= attack.duration / 3 && !attack.followUp) {
      const target = targetMobAt(game, wx, wy);
      if (target && isOrdinaryEnemy(target)) {
        attack.followUp = { slot, target, dx: wx - game.player.x, dy: wy - game.player.y };
      }
    }
    return { handled: true };
  }

  const ox = game.player.x;
  const oy = game.player.y + Math.ceil(game.player.height / 2);
  const cooldownFactor = 1 - runeValue(game.progress?.runes,'swift');
  const angle = wx === ox && wy === oy ? (game.player.facing < 0 ? Math.PI : 0) : Math.atan2(wy - oy, wx - ox);
  if (weapon?.id === MORNINGSTAR.id) {
    if ((game.morningstarCooldown ?? 0) > 0) return { handled: true };
    const charge = clamp((draw?.elapsed ?? 0) / MORNINGSTAR.drawTime, 0, 1);
    const maxRange = MORNINGSTAR.minRange + (MORNINGSTAR.maxRange - MORNINGSTAR.minRange) * charge;
    const duration = 0.26 + 0.24 * charge;
    const facing = Math.cos(angle) < 0 ? -1 : 1;
    game.player.facing = facing;
    game.morningstarCooldown = game.autoResetWeaponCooldown ? 0 : weapon.cooldown * cooldownFactor;
    game.attack = {
      kind: MORNINGSTAR.id, angle, facing, timer: duration, duration,
      damage: skillAttackDamage(game.player, weapon.damage * weaponDamageMultiplier(game.inventory.hotbar[slot]), false, true),
      knockback: weapon.knockback,
      flail: { progress: 0, angle, maxRange, hitMobs: new Set(), wallHit: false, blockedDist: null },
    };
    combatSound('melee.morningstar.swing');
    return { handled: true };
  }
  if (weapon?.id !== BOW.id) {
    const duration = (weapon?.cooldown ?? 0.28) * 1.4 * cooldownFactor;
    const facing = Math.sign(wx - ox) || game.player.facing;
    game.player.facing = facing;
    const target = targetMobAt(game, wx, wy);
    // Close the distance at five pixels per simulation tick, up to seven
    // ticks. Only the timing changes; the sprite still has to make contact.
    const contactTime = target && isOrdinaryEnemy(target)
      ? clamp(Math.round(Math.hypot(wx - ox, wy - oy) / 5), 1, 7) / 60 : null;
    game.attack = {
      kind: weapon?.id ?? 'melee', angle, facing, timer: duration, duration, contactTime, slot, itemId,
      tier: item?.pickaxe, emptyHand: !itemId, damage: skillAttackDamage(game.player, (weapon?.damage ?? 1) * weaponDamageMultiplier(game.inventory.hotbar[slot]), false, Boolean(weapon)), knockback: weapon?.knockback, hitMobs: new Set(),
    };
    if (!item?.pickaxe) combatSound(meleeCue(game.attack.kind, 'swing'));
    return { handled: true };
  }

  const dirX = Math.cos(angle);
  const dirY = Math.sin(angle);
  game.player.facing = dirX < 0 ? -1 : 1;
  const ammo = game.inventory.count(POISON_ARROW.id) > 0
    ? POISON_ARROW
    : game.inventory.count(ARROW.id) > 0
      ? ARROW
      : null;
  if (!ammo) {
    return { handled: true, message: 'Out of arrows. Craft more in Crafting.' };
  }
  game.inventory.spend(ammo.id, 1);
  combatSound('bow.release');
  game.dirty = true;
  const buffs = game.player.skillBonuses || {};
  const cooldown = game.autoResetWeaponCooldown ? 0 : weapon.cooldown * cooldownFactor / (1 + (buffs.bowCooldown || 0));
  const extra = Boolean(draw?.extra);
  const power = draw ? .5 + .5 * Math.min(1, draw.elapsed / BOW.drawTime) : 1;
  const arrowSpeed = ammo.speed * (1 + (buffs.arrowSpeed || 0)) * (extra ? 1.25 : 1) * power * (1 + runeValue(game.progress?.runes,'longshot'));
  game.attack = cooldown > 0 ? { kind: BOW.id, angle, timer: cooldown, duration: cooldown } : null;
  const arrow = {
    x: ox, y: oy, launch: { x: dirX * 10, y: dirY * 10 },
    dx: dirX * arrowSpeed,
    dy: dirY * arrowSpeed,
    damage: skillAttackDamage(game.player, ammo.damage * power * weaponDamageMultiplier(game.inventory.hotbar[slot]), true),
    rootedDamage: buffs.rootedDamage || 0,
    pierce: (buffs.arrowPierce || 0) + Number(extra),
    charged: extra,
    hitMobs: new Set(),
    knockback: ammo.knockback,
    poisonDuration: ammo.poisonDuration ?? 0,
    life: 2.5,
  };
  game.projectiles.push(arrow);
  const shoal = runeValue(game.progress?.runes,'shoal');
  if (shoal && draw?.elapsed >= BOW.drawTime - 1e-6) {
    for (const spread of [-.16,.16]) {
      game.projectiles.push({...arrow, ghost:true, hitMobs:new Set(),
        launch: { x: Math.cos(angle+spread)*10, y: Math.sin(angle+spread)*10 },
        dx:Math.cos(angle+spread)*arrowSpeed, dy:Math.sin(angle+spread)*arrowSpeed,
        damage:arrow.damage*shoal, poisonDuration:0});
    }
  }
  return { handled: true, inventoryChanged: true };
}

export function beginBowDraw(game, slot, wx, wy) {
  if (ITEMS[game.inventory.hotbar[slot]?.id]?.weapon?.id !== BOW.id) return false;
  if (game.autoResetWeaponCooldown) game.attack = null;
  if (game.attack || game.bowDraw || wardenAttackBlocked(game.player) || game.player.counterTime > 0) return true;
  if (!game.inventory.count(ARROW.id) && !game.inventory.count(POISON_ARROW.id)) return { message: 'Out of arrows. Craft more in Crafting.' };
  game.bowDraw = { slot, id: game.inventory.hotbar[slot].id, quality: game.inventory.hotbar[slot].quality, elapsed: 0, wx, wy };
  aimBow(game, wx, wy);
  combatSound('bow.draw');
  return true;
}
export function aimBow(game, wx, wy) {
  const draw = game.bowDraw;
  if (!draw) return;
  draw.wx = wx; draw.wy = wy;
  const p = game.player;
  draw.angle = Math.atan2(wy - p.y - Math.ceil(p.height / 2), wx - p.x);
  p.facing = Math.cos(draw.angle) < 0 ? -1 : 1;
}
export function releaseBowDraw(game) {
  const draw = game.bowDraw;
  game.bowDraw = null;
  if (!draw || game.inventory.hotbar[draw.slot]?.id !== draw.id || game.inventory.hotbar[draw.slot]?.quality !== draw.quality || wardenAttackBlocked(game.player) || game.player.stun > 0 || game.player.flightOrigin) return;
  return useWeapon(game, draw.slot, draw.wx, draw.wy, {
    elapsed: draw.elapsed, extra: Boolean(game.player.skillBonuses?.extraDraw && draw.elapsed >= BOW.drawTime + 1 - 1e-6),
  });
}
export function beginMorningstarSwing(game, slot, wx, wy) {
  if (ITEMS[game.inventory.hotbar[slot]?.id]?.weapon?.id !== MORNINGSTAR.id) return false;
  if (game.autoResetWeaponCooldown) {
    game.attack = null;
    game.morningstarCooldown = 0;
  }
  if (game.attack || game.bowDraw || game.morningstarDraw || (game.morningstarCooldown ?? 0) > 0 || wardenAttackBlocked(game.player) || game.player.counterTime > 0) return true;
  game.morningstarDraw = { slot, id: game.inventory.hotbar[slot].id, quality: game.inventory.hotbar[slot].quality, elapsed: 0, wx, wy };
  aimMorningstar(game, wx, wy);
  combatSound('melee.morningstar.windup');
  return true;
}
export function aimMorningstar(game, wx, wy) {
  const draw = game.morningstarDraw;
  if (!draw) return;
  draw.wx = wx; draw.wy = wy;
  const p = game.player;
  draw.angle = Math.atan2(wy - p.y - Math.ceil(p.height / 2), wx - p.x);
  p.facing = Math.cos(draw.angle) < 0 ? -1 : 1;
}
export function releaseMorningstar(game) {
  const draw = game.morningstarDraw;
  game.morningstarDraw = null;
  if (!draw || game.inventory.hotbar[draw.slot]?.id !== draw.id || game.inventory.hotbar[draw.slot]?.quality !== draw.quality || wardenAttackBlocked(game.player) || game.player.stun > 0 || game.player.flightOrigin) return;
  return useWeapon(game, draw.slot, draw.wx, draw.wy, { elapsed: draw.elapsed });
}
function stepMorningstarSpinHits(game, draw, dt) {
  const { player, world } = game;
  draw.hitCooldowns ??= new Map();
  for (const [mob, remaining] of draw.hitCooldowns) {
    if (remaining - dt <= 0) draw.hitCooldowns.delete(mob);
    else draw.hitCooldowns.set(mob, remaining - dt);
  }
  const { origin, handX, handY, bx, by } = flailPose(player, draw, playerInWater(world, player));
  if (!spellLineClear(world, origin.x, origin.y, handX, handY) ||
      !spellLineClear(world, handX, handY, bx, by) ||
      solidAt(world, Math.floor(bx / TILE), Math.floor(by / TILE))) return;
  const spinDamage = Math.max(1, Math.round(MORNINGSTAR.damage * 0.28));
  const damage = skillAttackDamage(player, spinDamage * weaponDamageMultiplier(game.inventory.hotbar[draw.slot]), false, true);
  for (let i = world.mobs.length - 1; i >= 0; i--) {
    const mob = world.mobs[i];
    if (mob.health <= 0 || mob.respawn > 0 || draw.hitCooldowns.has(mob)) continue;
    const spec = mobSpec(mob);
    if (!spec) continue;
    const segments = combatSegments(mob);
    const hit = segments
      ? segments.some((seg) => Math.hypot(bx - seg.x, by - seg.y) <= seg.radius + 6)
      : Math.hypot(bx - mob.x, by - (mob.y + spec.centerY)) <= spec.radius + 6;
    if (hit) {
      draw.hitCooldowns.set(mob, 0.32);
      strikeMob(game, mob, damage, draw.angle, 90, false, MORNINGSTAR.id, { x: bx, y: by });
    }
  }
}
function stepAttack(game, dt, selectedSlot) {
  const { attack, player, world } = game;
  if (!attack) return;
  const follow = attack.followUp;
  if (follow && (selectedSlot !== follow.slot || game.inventory.hotbar[follow.slot]?.id !== attack.itemId ||
      playerImmobilized(player) || game.usingTelescope || game.readingTempleSign ||
      player.counterTime > 0 || wardenAttackBlocked(player))) attack.followUp = null;
  attack.timer -= dt;
  if (attack.timer <= 0) {
    game.attack = null;
    if (attack.followUp && follow.target.health > 0 && !follow.target.respawn && world.mobs.includes(follow.target)) {
      useWeapon(game, follow.slot, player.x + follow.dx, player.y + follow.dy);
    }
    return;
  }
  if (attack.flail) {
    const flail = attack.flail;
    flail.progress = 1 - attack.timer / attack.duration;
    const { origin, bx, by } = flailPose(player, attack, playerInWater(world, player));
    const length = Math.hypot(bx - origin.x, by - origin.y);
    const steps = Math.ceil(length / 4);
    for (let s = 1; s <= steps; s++) {
      const sx = origin.x + (bx - origin.x) * s / steps;
      const sy = origin.y + (by - origin.y) * s / steps;
      if (!solidAt(world, Math.floor(sx / TILE), Math.floor(sy / TILE))) continue;
      if (!flail.wallHit) combatSurfaceSound(tileAt(world, Math.floor(sx / TILE), Math.floor(sy / TILE)), { x: sx, y: sy });
      flail.wallHit = true;
      flail.blockedDist = Math.max(0, length * (s - 1) / steps - FLAIL_HANDLE);
      return;
    }
    flail.bx = bx;
    flail.by = by;
    for (let i = world.mobs.length - 1; i >= 0; i--) {
      const mob = world.mobs[i];
      if (mob.health <= 0 || mob.respawn > 0 || flail.hitMobs.has(mob)) continue;
      const spec = mobSpec(mob);
      if (!spec) continue;
      const segments = combatSegments(mob);
      const hit = segments
        ? segments.some((seg) => Math.hypot(bx - seg.x, by - seg.y) <= seg.radius + 7)
        : Math.hypot(bx - mob.x, by - (mob.y + spec.centerY)) <= spec.radius + 4;
      if (hit) {
        flail.hitMobs.add(mob);
        strikeMob(game, mob, attack.damage, flail.angle, attack.knockback, false, MORNINGSTAR.id, { x: bx, y: by });
      }
    }
    return;
  }
  if (!attack.hitMobs) return;
  const hitbox = meleeHitbox(player, attack, playerInWater(world, player));
  if (!hitbox) return;
  const angle = Math.atan2(hitbox.uy, hitbox.ux);
  for (let i = world.mobs.length - 1; i >= 0; i--) {
    const mob = world.mobs[i];
    if (mob.health <= 0 || mob.respawn > 0 || attack.hitMobs.has(mob)) continue;
    const spec = mobSpec(mob);
    if (!spec) continue;
    let impact = hitbox;
    if (mob.segments?.length || !isOrdinaryEnemy(mob)) {
      if (!overlapsMob(hitbox, mob, spec)) continue;
    } else {
      impact = meleeContact(hitbox, mob, spec);
      if (!impact || !spellLineClear(world, player.x, player.y + player.height / 2, impact.x, impact.y)) continue;
    }
    attack.hitMobs.add(mob);
    const before = mob.health;
    strikeMob(game, mob, attack.damage, angle, attack.knockback, false, attack.tier ? 'pickaxe' : attack.kind, impact);
    if (attack.emptyHand && mob.health < before) confuseOnHit(game,mob);
  }
}

function stepDroppedChests(game, dt) {
  for (const item of game.world.items) {
    if (item.kind !== 'chest') continue;
    if (!game.chests.has(item.id)) {
      const newLoot = item.chestType === 'wild'
        ? rollWildChestGroupLoot(game.world.items.filter((fixture) => fixture.chestType === 'wild'), game.weatherSeed).get(item.id)
        : [item.loot, chestHeartGemstone(item.id, game.weatherSeed)].filter(Boolean);
      game.chests.set(item.id, restoreSlots(newLoot, CHEST_SIZE));
      game.dirty = true;
    }
    if (item.falling) {
      item.dy = Math.min(130, (item.dy ?? 0) + 260 * dt);
      item.y = Math.min(item.restY, item.y + item.dy * dt);
      if (item.y >= item.restY) {
        item.y = item.restY;
        item.dy = 0;
        item.falling = false;
      }
      game.dirty = true;
    }
  }
}

export function stepGame(game, input, dt) {
  if (game.readingTempleSign || game.usingTelescope) {
    input = { ...input, left: false, right: false, up: false, down: false, jump: false, mining: false };
  }
  const { player, world } = game;
  stepMendPulses(player,dt);
  stepRelics(game, input, dt);
  if (stepKelpRegrowth(game.worlds?.[OVERWORLD_ZONE] ?? world, game.elapsed)) game.dirty = true;
  if (breathFlaskCooldown(game) > 0) game.dirty = true;
  if (player.downed) {
    resetPassives(player);
    game.stormStrike = null;
    if (world.zone !== MARBLE_CITY_ZONE && world.combatTargets?.some(p=>p.remoteCombat&&!p.downed)) stepMobs(world,player,dt,game.elapsed,null,input.night,game.enemies,game.effects,input.camera);
    player.mendPulses = [];
    player.beastDrinkTime = player.beastTime = player.feastSelecting = player.spinachTime = player.carrotTime = player.hyperBeamTime = 0;
    player.feastPulse = null;
    game.elapsed += dt;
    if (player.downed.gameOver) return;
    if (!followCarrier(world,player,input.multiplayer ? game.wayfarerPeers ?? [] : [],input.now ?? 0)) {
      settleDowned(world, player, dt);
    }
    const state = advanceRevival(player, input.multiplayer ? (game.wayfarerPeers ?? []) : [], dt, input.now ?? 0);
    if (state === 'revive') {
      player.downed = null;
      player.health = MAX_HEALTH / 2;
      player.oxygen = oxygenCapacity(game);
      player.hurt = 0;
      game.dirty = true;
      return 'Revived by a teammate.';
    }
    if (state === 'respawn') return respawnAfterDeath(game);
    return;
  }
  if (player.hook && !hasHook(game)) player.hook = null;
  if (stepSaplings(world, game.worldTime)) game.dirty = true;
  const capacity = oxygenCapacity(game);
  const { x, y, health, oxygen } = player;
  stepWardenBefore(game, input, dt);
  stepWayfarer(game, input, dt);
  stepScholar(game,dt);
  if (player.spellDraw) {
    const draw = player.spellDraw;
    if (!canChannel(game, input.selectedSlot ?? draw.slot, draw.id) ||
        (input.selectedSlot != null && input.selectedSlot !== draw.slot)) player.spellDraw = null;
    else draw.elapsed = Math.min(CHARGE_SECONDS, draw.elapsed + dt);
  }
  // The raft moves first and carries its riders; at the wheel, steering input goes to the raft.
  const moveInput = stepRaft(game, input, dt);
  stepJungleMonoliths(world, player, dt);
  if (player.noDebuff) clearPlayerDebuffs(player);
  const prevPlayerBottom = player.y + player.height;
  const previousMoveX = player.x, previousMoveY = player.y, wasGrounded = player.grounded;
  const spentJumps = player.skyfinSpent ?? 0;
  player.runes = game.progress.runes;
  player.skyfinLevel = runeValue(player.runes,'skyfin');
  const diveDamage = runeValue(player.runes,'seaquake');
  const plunging = diveDamage && player.dy > 160 && !playerInWater(world,player) && !player.flightOrigin;
  let fallDamage = movePlayer(world, player, moveInput, dt);
  if (plunging && playerInWater(world,player)) burstSpell(game,'tidal-pulse',player.x,player.y+player.height/2,diveDamage,60);
  if (player.skyfinSpent > spentJumps) spellVisual(game,'tidal-pulse',player.x,player.y+player.height,18,'#80ffe2');
  const groundedDuringMove = player.grounded, pistonImpact = player.dy;
  const pistonSupported = advanceColiseumPiston(game, dt, input.reducedMotion, prevPlayerBottom, moveInput.jump);
  if (pistonSupported) fallDamage = 0;
  if (world.coliseumPiston) playPistonMovement(world, player, {
    supported: pistonSupported && !groundedDuringMove,
    previousX: previousMoveX, previousY: previousMoveY, wasGrounded, impact: pistonImpact, dt,
  });
  stepWardenAfter(game, x, dt);
  if (player.glowSeconds > 0) player.glowSeconds = Math.max(0, player.glowSeconds - dt);
  let fallLoss = 0;
  if (fallDamage) {
    const comet = runeValue(game.progress.runes,'comet');
    if (comet) burstSpell(game,'tidal-pulse',player.x,player.y+player.height-3,comet,76);
    fallLoss = applyDamage(player, Math.max(0, Math.round(fallDamage * (1 - runeValue(game.progress.runes,'feather')) * (1 - (equippedAddon(game, 'legs')?.fallProtection ?? 0)) * (1 - (player.skillBonuses?.fall ?? 0)) * catchFallMultiplier(game))));
    player.hurt = Math.max(player.hurt, 0.85);
  }
  const fatalFall = fallLoss > 0 && player.health === 0;
  game.morningstarCooldown = game.autoResetWeaponCooldown ? 0 : Math.max(0, (game.morningstarCooldown ?? 0) - dt);
  if (game.autoResetWeaponCooldown) {
    game.spellReadyAt = {};
    player.wardenCooldowns = {};
  }
  if (player.infinityHealth) player.health = MAX_HEALTH;
  if (player.infinityBreath) player.oxygen = capacity;
  if (player.infinityMana && player.skillBonuses?.manaCapacity) player.mana = player.skillBonuses.manaCapacity;
  // Hit sources apply impulses both before and after damage. Keep the
  // player's own jump or swim velocity when Unbreakable catches a hit.
  const guarded = guardReady(player), guardX = player.dx, guardY = player.dy;
  if (game.morningstarDraw) {
    const d = game.morningstarDraw;
    if (playerImmobilized(player) || wardenAttackBlocked(player) || player.flightOrigin || game.inventory.hotbar[d.slot]?.id !== d.id || game.inventory.hotbar[d.slot]?.quality !== d.quality) {
      game.morningstarDraw = null;
    } else {
      d.elapsed += dt;
      stepMorningstarSpinHits(game, d, dt);
    }
  }
  stepAttack(game, dt, input.selectedSlot);
  if (player.festivalAge != null) {
    player.festivalAge += dt;
    if (player.festivalAge >= 12) delete player.festivalAge;
  }
  game.elapsed += dt;
  const gatekeeperWasDefeated = world.gatekeeperDefeated;
  const hit = world.zone === MARBLE_CITY_ZONE ? null : stepMobs(world, player, dt, game.elapsed, input.mining, input.night, game.enemies, game.effects, input.camera);
  if (gatekeeperWasDefeated !== world.gatekeeperDefeated) game.dirty = true;
  // Pirate ships only ever spawn around a raft the player is aboard.
  if (!world.combatReplica) {
    const ship=world.pirates?.ship;
    const targets=world.combatTargets??[];
    const pirateTarget=ship ? targets.filter(p=>!p.downed&&p.health>0).sort((a,b)=>Math.abs(a.x-ship.x)-Math.abs(b.x-ship.x))[0] : (targets.find(p=>p.onRaft&&!p.downed&&p.health>0&&world.rafts?.some(r=>r.id===p.raftId&&!r.anchor?.lowered&&r.windRun>0)) ?? targets.find(p=>p.onRaft&&!p.downed));
    stepPirates(pirateTarget&&pirateTarget!==player?{...game,player:pirateTarget}:game, dt);
  }
  if (game.zone !== OVERWORLD_ZONE && game.worlds?.[OVERWORLD_ZONE]) {
    // Keep the overworld simulation advancing while the local player explores an interior zone.
    const overworldAnchor = {
      x: game.overworldReturn?.x ?? player.x,
      y: game.overworldReturn?.y ?? player.y,
      width: 0,
      height: 0,
      health: MAX_HEALTH,
      godMode: true,
    };
    stepMobs(game.worlds[OVERWORLD_ZONE], overworldAnchor, dt, game.elapsed, null, input.night, game.enemies, []);
  }
  stepClassEffects(game, dt);
  stepRootWave(game, dt);
  stepDroppedChests(game, dt);
  advanceTempleGate(game, dt, input.reducedMotion);
  advanceColiseumTrial(game, dt, input.reducedMotion);
  flushGuardianLoot(game);
  let soulMessage = null;
  const rewardWorlds = new Set([world, game.worlds?.[OVERWORLD_ZONE] ?? world]);
  for (const rewardWorld of rewardWorlds) for (const reward of [...(rewardWorld.soulRewards ?? [])]) {
    if (game.classes.claimed.includes(reward.id)) {
      rewardWorld.soulRewards.splice(rewardWorld.soulRewards.indexOf(reward), 1);
      continue;
    }
    const soulItem = SOUL_ITEMS[reward.type];
    if (!game.inventory.add(soulItem, 1)) continue;
    playSound(itemCue('pickup', soulItem));
    game.classes.claimed.push(reward.id);
    rewardWorld.soulRewards.splice(rewardWorld.soulRewards.indexOf(reward), 1);
    game.dirty = true;
    soulMessage = 'A ' + (reward.type === 'greater' ? 'Greater' : 'Lesser') + ' Soul entered your backpack.';
  }
  stepProjectiles(game, dt);
  stepCaveTraps(world, player, game.elapsed, dt, game.effects, (mob, x) => {
    if (!world.combatReplica) damageMob(world, mob, 4, mob.x >= x ? 0 : Math.PI, 65, game.effects);
  });
  for (const effect of game.effects) {
    if (!effect.drop || effect.collected) continue;
    effect.collected = true;
    const added = game.inventory.add(effect.drop.id, foodYield(player,effect.drop.id,effect.drop.count));
    const itemName = ITEMS[effect.drop.id]?.name ?? effect.drop.id;
    if (added) {
      playSound(itemCue('pickup', effect.drop.id));
      game.dirty = true;
      effect.inventoryChanged = true;
      effect.message = `${effect.message} Got ${itemName.toLowerCase()}.`;
    } else if (deferGuardianLoot(game, effect.drop)) {
      effect.message += ' Relic reserved until there is space.';
    } else {
      effect.message = `${effect.message} Inventory full!`;
    }
  }
  for (const scroll of claimRecipeRewards(game, game.worlds?.[OVERWORLD_ZONE] ?? world)) {
    game.effects.push({ x: player.x, y: player.y, color: '#f3d798', count: 12, spread: 25,
      inventoryChanged: true, message: scroll.name + ' received. Use it to learn the recipe.' });
  }
  stepBleed(player, dt, game.effects);
  stepPoison(player, dt, game.effects);
  if (player.health > 0) player.health = Math.min(MAX_HEALTH, player.health + ((player.skillBonuses?.regen ?? 0) + runeValue(game.progress.runes,'spring')) * dt);
  const fatalBleed = (player.bleed ?? 0) > 0 && player.health === 0;
  const fatalPoison = (player.poison ?? 0) > 0 && player.health === 0;
  stepKrakenHeart(game, dt, game.effects);
  const { fatalLightning } = stepStormLightning(game, input);
  if (guarded && player.guardFlash > 0) {
    player.dx = guardX;
    player.dy = guardY;
  }
  if (player.noDebuff) clearPlayerDebuffs(player);
  finishWayfarer(game,dt);
  const exhausted = updateOxygen(world, player, dt, capacity, game.enemies.hitCooldown === 0, game.elapsed);
  const pact = runeValue(game.progress.runes,'pact');
  if (exhausted && player.health > PACT_HEALTH_COST && player.oxygen === 0 && pact) {
    player.health -= PACT_HEALTH_COST;
    player.oxygen = Math.min(capacity,pact);
    spellVisual(game,'mend',player.x,player.y+player.height/2,18,'#b5a0ff');
    playSound('sfx.world.chest.rare');
    game.dirty = true;
  } else if (exhausted && spendScarab(game)) {
    return 'The Scarab Brooch shattered and saved your life.';
  } else if (exhausted) {
    player.health = 0;
    player.downed = { id: globalThis.crypto.randomUUID(), remaining: input.multiplayer ? MULTIPLAYER_DEATH_SECONDS : SOLO_DEATH_SECONDS, progress: 0, reviver: null };
    Object.assign(player, { dx: 0, climb: null, hook: null, hurt: 0, stun: 0, confused: 0, confusedGrace: 0, bleed: 0, bleedTick: 0, poison: 0, poisonTick: 0, blindness: 0, neurotoxin: 0, monolithSlow: 0, monolithTether: null, webbed: false, webStruggle: 0, webIdleTimer: 0, webGrace: 0, webShake: 0, rushTime: 0, rageTime: 0, aegisTime: 0, cryTime: 0, counterTime: 0, markedTime: 0, catching: false, bracing: false });
    game.attack = null;
    resetPassives(game.player);
    game.bowDraw = null;
    game.morningstarDraw = null;
    game.projectiles.length = 0;
    game.rootWave = null;
    game.inkCloud = null;
    game.stormStrike = null;
    game.dirty = true;
    return fatalFall ? 'Fatal fall.' : fatalLightning ? 'Struck by lightning.' : fatalBleed ? 'You bled out.' : fatalPoison ? 'You succumbed to poison.' : 'You are down.';
  }
  finishWardenStep(player, dt);
  if (player.x !== x || player.y !== y || player.health !== health || player.oxygen !== oxygen) game.dirty = true;
  if (hit) return hit.name + ' bite. −' + (hit.healthLoss ?? 10) + ' health';
  if (soulMessage) return soulMessage;
  if (fallLoss) return `Hard landing. −${fallLoss} health`;
}

function respawnAfterDeath(game) {
    const lives = loseLife(game.player);
    if (!lives) {
      game.player.downed = { ...game.player.downed, remaining: 0, progress: 0, reviver: null, gameOver: true };
      game.dirty = true;
      return "Your last heart has shattered.";
    }
    if (game.zone !== OVERWORLD_ZONE && game.worlds?.[OVERWORLD_ZONE]) {
      game.zone = OVERWORLD_ZONE;
      game.world = game.worlds[OVERWORLD_ZONE];
    }
    const { world, player } = game;
    const atTent = Boolean(world.tent && activeTent(world)?.placed);
    game.player = spawn(world, oxygenCapacity(game), player.appearance, player.armor, player.feet);
    game.player.lives = lives;
    game.player.runes = game.progress.runes;
    game.player.addons = game.progress.addons;
    game.player.perfectArmor = player.perfectArmor;
    game.player.damageSequence = player.damageSequence;
    game.player.wardenCooldowns = player.wardenCooldowns;
    game.player.mana = player.mana;
    game.player.skillBonuses = skillBonuses(game.classes);
    activateWard(game.player, true);
    game.player.glowSeconds = player.glowSeconds;
    game.attack = null;
    resetPassives(game.player);
    game.bowDraw = null;
    game.morningstarDraw = null;
    game.projectiles.length = 0;
    game.rootWave = null;
    game.inkCloud = null;
    if (!world.combatReplica && !world.combatTargets) { resetHostiles(world); clearPirates(world); }
    game.dirty = true;
    return atTent ? 'You woke up at your tent.' : 'You woke up back on the island.';
}

function stockWreckLoot(world, item, slots, remaining) {
  const first = item.bonusLoot.length - remaining;
  for (let index = first; index < item.bonusLoot.length; index++) {
    const emptySlot = slots.indexOf(null);
    if (emptySlot < 0) break;
    slots[emptySlot] = { ...item.bonusLoot[index] };
    remaining--;
  }
  if (remaining > 0) world.pendingWreckLoot.set(item.id, remaining);
  else world.pendingWreckLoot.delete(item.id);
}

function restoreChests(world, saved, pendingWreckLoot, worldSeed, legacyOpened = null) {
  const chests = new Map();
  const wildContents = rollWildChestGroupLoot(world.items.filter((item) => item.chestType === 'wild'), worldSeed);
  world.pendingWreckLoot.clear();
  for (const item of world.items) {
    if (item.kind !== 'chest') continue;
    const savedSlots = saved?.[item.id];
    const hasSavedSlots = Array.isArray(savedSlots);
    const initialLoot = item.chestType === 'wild'
      ? wildContents.get(item.id)
      : world.harvested.has(item.id) ? [] : [item.loot, ...wreckChestRareLoot(item.id, worldSeed), chestHeartGemstone(item.id, worldSeed)].filter(Boolean);
    const slots = restoreSlots(hasSavedSlots ? savedSlots : initialLoot, CHEST_SIZE);
    if (item.bonusLoot) {
      const savedCount = pendingWreckLoot?.[item.id];
      const remaining = !pendingWreckLoot || !hasSavedSlots ? item.bonusLoot.length
        : Number.isInteger(savedCount) ? clamp(savedCount, 0, item.bonusLoot.length) : 0;
      if (remaining) stockWreckLoot(world, item, slots, remaining);
    }
    const unopenedLegacy = legacyOpened && !legacyOpened.has(item.id) && slots.some(Boolean);
    if ((!hasSavedSlots || unopenedLegacy) && !world.harvested.has(item.id) && item.id !== KRAKEN_CHEST_ID) {
      for (const bonus of [mapDrop(item,worldSeed),relicDrop(item,worldSeed)]) {
        const free=slots.indexOf(null);
        if (bonus && free !== -1 && !slots.some(stack=>stack?.id===bonus.id)) slots[free]=bonus;
      }
    }
    chests.set(item.id, slots);
  }
  return chests;
}

function bellDistance(player,item) {
  const b=item.bounds;
  const px=player.x,py=player.y+Math.ceil(player.height/2);
  const dx=Math.max(b.x-px,0,px-(b.x+b.width));
  const dy=Math.max(b.y-py,0,py-(b.y+b.height));
  return Math.hypot(dx,dy);
}

function itemDistance(player, item) {
  if (item.kind === 'leviathan-bell' && item.bounds) return bellDistance(player,item);
  return Math.hypot(item.x - player.x, item.y - player.y - Math.ceil(player.height / 2));
}

export function chestAt(game, x, y) {
  const realChest = game.world.items.find((item) => item.kind === 'chest' &&
    Math.abs(x - item.x) < 12 && y >= item.y - 11 && y < item.y + 8 &&
    itemDistance(game.player, item) < INTERACTION_RANGE &&
    (!item.treasure || !tileAt(game.world,item.tx,item.ty)));
  if (realChest) return realChest;
  const mimic = game.world.mobs?.find((mob) => mob.kind === 'mimic' && !mob.awakened &&
    mob.health > 0 && !(mob.respawn > 0) &&
    Math.abs(x - mob.x) < 12 && y >= (mob.y - 8) - 11 && y < (mob.y - 8) + 8 &&
    itemDistance(game.player, { x: mob.x, y: mob.y - 8 }) < INTERACTION_RANGE);
  return mimic && { id: mimic.id, kind: 'mimic', name: 'Chest', mob: mimic, x: mimic.x, y: mimic.y - 8 };
}

export function equippedAddon(game, slot) {
  return ADDONS[game.progress.addons?.[slot]] ?? null;
}

const EQUIP_SLOTS = {
  head: { items: SNORKELS, get: equippedSnorkel, set: setSnorkel },
  feet: { items: FEET_GEAR, get: equippedFeet, set: setFeet },
  ring: { items: { [ROOT_RING.id]: ROOT_RING }, get: equippedRing, set: (game, id) => { game.progress.ring = id; } },
  offhand: { items: { ...HOOKS, [WOODEN_SHIELD.id]: WOODEN_SHIELD }, get: (game) => equippedHook(game) ?? (game.progress.offhand === WOODEN_SHIELD.id ? WOODEN_SHIELD : null), set: (game, id) => { game.progress.offhand = id; } },
  ...Object.fromEntries(['head', 'chest', 'legs', 'feet', 'hands'].map((slot) => ['addon-' + slot, {
    items: Object.fromEntries(Object.values(ADDONS).filter((addon) => addon.addonSlot === slot).map((addon) => [addon.id, addon])),
    get: (game) => equippedAddon(game, slot),
    set: (game, id) => { game.progress.addons[slot] = id; },
  }])),
};

// Apply the cooperative bonus to existing supplies once, without rerolling unique rewards.
export function prepareChestLoot(game, chest, peers = []) {
  if (chest?.kind !== 'chest') return 0;
  const slots = game.chests.get(chest.id);
  if (!slots) return 0;
  const opened = game.openedChests ??= new Set();
  if (opened.has(chest.id)) return 0;
  opened.add(chest.id);
  game.dirty = true;
  if (!peers.some(peer => !peer.downed && Math.hypot(
    (peer.targetX ?? peer.x) - game.player.x,
    (peer.targetY ?? peer.y) - game.player.y
  ) <= 100 * TILE)) return 0;
  const eligible = slots.filter(stack => stack && isStackable(stack.id)
    && ![HEART_GEMSTONE, 'kraken-heart', ...Object.values(SOUL_ITEMS)].includes(stack.id)
    && ITEMS[stack.id]?.type !== 'recipe');
  if (!eligible.length) return 0;
  const total = eligible.reduce((sum, stack) => sum + stack.count, 0);
  const extra = Math.max(1, Math.round(total * .2));
  eligible.reduce((best, stack) => stack.count > best.count ? stack : best).count += extra;
  return extra;
}

export function moveInventoryStack(game, chestId, from, to) {
  const slots = game.chests.get(chestId);
  const equipStacks = Object.fromEntries(Object.entries(EQUIP_SLOTS).map(([group, config]) => {
    const item = config.get(game);
    return [group, [item ? { id: item.id, count: 1 } : null]];
  }));
  const groups = { hotbar: game.inventory.hotbar, backpack: game.inventory.backpack, chest: slots, ...equipStacks };
  const source = groups[from.group];
  const target = groups[to.group];
  const isSoul = stack => Object.values(SOUL_ITEMS).includes(stack?.id);
  if (from.group !== to.group && ((to.group === 'chest' && isSoul(source?.[from.index])) ||
      (from.group === 'chest' && isSoul(target?.[to.index])))) return false;
  const movedItem = source?.[from.index]?.id;
  const fromEquip = Object.hasOwn(EQUIP_SLOTS, from.group);
  const toEquip = Object.hasOwn(EQUIP_SLOTS, to.group);

  if (fromEquip || toEquip) {
    if (fromEquip && toEquip) return false;
    const equipGroup = fromEquip ? from.group : to.group;
    if ((fromEquip ? from.index : to.index) !== 0) return false;
    const config = EQUIP_SLOTS[equipGroup];
    const current = config.get(game);
    const other = fromEquip ? target : source;
    const index = fromEquip ? to.index : from.index;
    if (!other || !Number.isInteger(index) || index < 0 || index >= other.length) return false;
    const stack = other[index];
    if (stack && !Object.hasOwn(config.items, stack.id)) return false;
    if (toEquip && (!stack || stack.id === current?.id)) return false;
    if (stack?.count > 1 && stack.id !== current?.id) {
      if (current) return false;
      stack.count--;
      equipStacks[equipGroup][0] = { id: stack.id, count: 1 };
    } else if (!moveStack(source, from.index, target, to.index)) return false;
    const equippedId = equipStacks[equipGroup][0]?.id ?? null;
    config.set(game, equippedId);
    playSound(itemCue('equip', equippedId ?? current?.id));
  } else {
    if (!moveStack(source, from.index, target, to.index)) return false;
    if (from.group !== to.group && from.group === 'chest') playSound(itemCue('pickup', movedItem));
    if (from.group !== to.group && to.group === 'chest') playSound(itemCue('drop', movedItem));
  }

  if (from.group === 'chest') restockPendingWreckLoot(game, chestId, slots);
  game.dirty = true;
  return true;
}

function restockPendingWreckLoot(game, chestId, slots) {
  const remaining = game.world.pendingWreckLoot.get(chestId);
  if (!remaining) return false;
  const item = game.world.items.find(({ id }) => id === chestId);
  stockWreckLoot(game.world, item, slots, remaining);
  return true;
}

export function collectChest(game, chestId) {
  const slots = game.chests.get(chestId);
  if (!slots) return false;

  const received = [];
  let collected = false;
  let freedSlot;
  do {
    freedSlot = false;
    for (const [index, stack] of slots.entries()) {
      if (!stack || !game.inventory.add(stack.id, stack.count, stack)) continue;
      slots[index] = null;
      received.push(stack);
      freedSlot = true;
      collected = true;
    }
  } while (freedSlot && restockPendingWreckLoot(game, chestId, slots));

  if (collected) {
    game.dirty = true;
    if (received.length === 1) playSound(itemCue('pickup', received[0].id));
    else {
      const chest = game.world.items.find(item => item.id === chestId);
      const table = WILD_CHEST_LOOT_TABLES[chest?.lootTable];
      const fixed = [chest?.loot, ...(chest?.bonusLoot ?? [])].filter(Boolean);
      const rank = stack => {
        if (stack.id === HEART_GEMSTONE || stack.id === 'kraken-heart') return 3;
        if (stack.id === WRECK_RARE_DROP.id) return RARITIES.indexOf(WRECK_RARE_DROP.rarity);
        const entry = table?.entries.find(loot => loot.id === stack.id);
        if (entry) return RARITIES.indexOf(entry.rarity);
        const original = fixed.find(loot => loot.id === stack.id);
        if (original) { try { return RARITIES.indexOf(fixedDrop(original).rarity); } catch { return 0; } }
        return 0;
      };
      const rarity = RARITIES[Math.max(0, ...received.map(rank))].toLowerCase();
      playSound(`sfx.items.loot.${rarity}`);
    }
  }
  return collected;
}

function stationAt(game, tx, ty, material, kind) {
  if (tileAt(game.world, tx, ty) !== material) return;
  const item = { kind, name: ITEMS[kind].name, tx, ty, x: (tx + .5) * TILE, y: (ty + .5) * TILE };
  if (itemDistance(game.player, item) < INTERACTION_RANGE) return item;
}

export function workbenchAt(game, tx, ty) {
  return stationAt(game, tx, ty, MATERIAL.workbench, WORKBENCH.id);
}

export function cauldronAt(game,tx,ty) { return stationAt(game,tx,ty,MATERIAL.cauldron,CAULDRON.id); }

export function fireplaceAt(game, tx, ty) {
  const placed = stationAt(game, tx, ty, MATERIAL.fireplace, FIREPLACE.id);
  if (placed) return placed;
  for (const [, kind, column, floor] of jungleVillageStructures) {
    if (kind !== 'campfire') continue;
    const vtx = column + WEST_EXTENSION;
    if (tx === vtx && ty === floor - 1 && tileAt(game.world, vtx, floor)) {
      const item = { kind: FIREPLACE.id, name: ITEMS[FIREPLACE.id].name, tx: vtx, ty: floor - 1, x: (vtx + .5) * TILE, y: (floor - 0.5) * TILE };
      if (itemDistance(game.player, item) < INTERACTION_RANGE) return item;
    }
  }
}

function templeDoorDistance(player, door) {
  const b = door.bounds;
  if (!b) return itemDistance(player, door);
  const targetX = clamp(player.x, b.x, b.x + b.width);
  const targetY = clamp(player.y + player.height / 2, b.y + 12, b.y + b.height);
  return Math.hypot(player.x - targetX, player.y + Math.ceil(player.height / 2) - targetY);
}

export function templeDoorAt(game, worldX, worldY) {
  for (const door of game.world.templeDoors ?? []) {
    const b = door.bounds;
    if (!b) continue;
    if (worldX >= b.x && worldX <= b.x + b.width && worldY >= b.y && worldY <= b.y + b.height) {
      if (templeDoorDistance(game.player, door) <= INTERACTION_RANGE + 24) return door;
    }
  }
  return null;
}

/** Activate the central Water Temple ancient sign, triggering the dramatic light/text sequence. */
export function activateTempleSign(game, item) {
  const world = game.world;
  if (world.zone !== WATER_TEMPLE_ZONE || game.player.downed) return null;
  const sign = world.items.find(entry => entry.kind === 'temple-sign' && (!item || entry.id === item.id));
  if (!sign || templeDoorDistance(game.player, sign) > INTERACTION_RANGE + 24) return null;
  const alreadyLit = Boolean(world.sanctuaryLit && !world.signAwakening);
  world.signActivated = true;
  game.readingTempleSign = true;
  if (!alreadyLit && !world.signAwakening) playSound('sfx.world.sign');
  if (!alreadyLit && !world.signAwakening) {
    world.signAwakening = { elapsed: 0, part1Shown: false, part2Shown: false };
  }
  return {
    part1: TEMPLE_SIGN_PART_1,
    part2: TEMPLE_SIGN_PART_2,
    alreadyLit,
    inscription: sign.inscription,
  };
}

export function advanceTempleSignAwakening(game, dt, reducedMotion = false) {
  const world = game.world;
  const state = world.signAwakening;
  if (!state) return null;
  state.elapsed += Math.max(0, dt) * (reducedMotion ? 4 : 1);
  let milestone = null;
  if (!state.part1Shown && state.elapsed >= SIGN_PART_1_DELAY_SECONDS) {
    state.part1Shown = true;
    milestone = 'part1';
  }
  if (!state.part2Shown && state.elapsed >= SIGN_PART_2_DELAY_SECONDS) {
    state.part2Shown = true;
    milestone = 'part2';
  }
  if (state.elapsed >= SIGN_AWAKEN_SECONDS) {
    world.signAwakening = null;
    world.sanctuaryLit = true;
    if (!milestone) milestone = 'complete';
  }
  return milestone;
}

/** Exit reading the Water Temple ancient sign and start opening the right gate if still closed. */
export function exitTempleSign(game) {
  if (!game.readingTempleSign) return { exited: false, gateOpened: false };
  const world = game.world;
  if (world.signAwakening && !world.signAwakening.part2Shown) return { exited: false, gateOpened: false };
  game.readingTempleSign = false;
  const gate = world.templeGate;
  if (world.zone === WATER_TEMPLE_ZONE && gate?.status === 'closed') {
    gate.status = 'opening';
    gate.elapsed = 0;
    gate.progress = 0;
    const gx = (gate.tx + gate.widthTiles * 0.5) * TILE;
    const gy = gate.floor * TILE - 4;
    game.effects?.push({
      x: gx, y: gy, color: '#8ef7ea', count: 16, spread: 70,
      shake: { intensity: 6.5, duration: TEMPLE_GATE_OPEN_SECONDS, frequency: 24 },
    });
    return { exited: true, gateOpened: true };
  }
  return { exited: true, gateOpened: false };
}

/** Advance Water Temple gates (opening animation + proximity triggers on the Coliseum gates). */
export function advanceTempleGate(game, dt, reducedMotion = false) {
  const world = game.world;
  const colGate = world?.coliseumGate;
  const exitGate = world?.coliseumExitGate;
  if (world?.zone === WATER_TEMPLE_ZONE && !game.player?.downed) {
    const trial = world.coliseumTrial;
    const trialCleared = Boolean(trial?.wardenDefeated && trial?.wayfarerDefeated && trial?.scholarDefeated);
    for (const proxGate of [colGate, exitGate]) {
      if (!proxGate || proxGate.status !== 'closed' || proxGate.locked) continue;
      if (proxGate === exitGate && !trialCleared) continue;
      const gateCenterX = (proxGate.tx + proxGate.widthTiles * 0.5) * TILE;
      const gateFloorY = proxGate.floor * TILE;
      if (
        Math.abs(game.player.x - gateCenterX) <= 5.5 * TILE &&
        Math.abs(game.player.y + game.player.height - gateFloorY) <= 4 * TILE
      ) {
        proxGate.status = 'opening';
        proxGate.elapsed = 0;
        proxGate.progress = 0;
        game.effects?.push({
          x: gateCenterX, y: gateFloorY - 4, color: '#8ef7ea', count: 16, spread: 72,
          shake: { intensity: 6.5, duration: TEMPLE_GATE_OPEN_SECONDS, frequency: 24 },
        });
      }
    }
    if (colGate && !colGate.locked && (colGate.status === 'open' || colGate.status === 'opening')) {
      const templePlayers = [
        game.player,
        ...(game.wayfarerPeers ?? []).filter((peer) => (peer.zone ?? WATER_TEMPLE_ZONE) === WATER_TEMPLE_ZONE),
      ];
      const colBraziers = (world.braziers ?? []).filter(
        (b) => b.tx >= WATER_TEMPLE_INTERIOR.coliseumStartCol && b.tx < WATER_TEMPLE_INTERIOR.coliseumExitGateCol,
      );
      const coliseumLeftX = colBraziers.length >= 2
        ? ((colBraziers[0].tx + colBraziers[1].tx + 1) * 0.5) * TILE
        : WATER_TEMPLE_INTERIOR.coliseumStartCol * TILE + 8;
      const coliseumRightX = WATER_TEMPLE_INTERIOR.coliseumExitGateCol * TILE;
      if (templePlayers.length > 0 && templePlayers.every((p) => p && !p.downed && p.x >= coliseumLeftX && p.x <= coliseumRightX)) {
        colGate.locked = true;
        colGate.status = 'closing';
        colGate.elapsed = (1 - (colGate.progress ?? 1)) * TEMPLE_GATE_OPEN_SECONDS;
        const gateCenterX = (colGate.tx + colGate.widthTiles * 0.5) * TILE;
        const gateFloorY = colGate.floor * TILE;
        game.effects?.push({
          x: gateCenterX, y: gateFloorY - 4, material: MATERIAL.stone, color: '#8aa5a0', count: 14, spread: 68,
          shake: { intensity: 6, duration: TEMPLE_GATE_OPEN_SECONDS, frequency: 24 },
        });
      }
    }
  }
  let finished = false;
  for (const gate of [world?.templeGate, colGate, exitGate]) {
    if (!gate || (gate.status !== 'opening' && gate.status !== 'closing')) continue;
    const closing = gate.status === 'closing';
    gate.elapsed += Math.max(0, dt) * (reducedMotion ? 100 : 1);
    const linear = clamp(gate.elapsed / TEMPLE_GATE_OPEN_SECONDS, 0, 1);
    const eased = linear >= 1 ? 1 : linear * linear * (3 - 2 * linear);
    gate.progress = closing ? 1 - eased : eased;
    if (linear >= 1) {
      gate.status = closing ? 'closed' : 'open';
      gate.progress = closing ? 0 : 1;
      const gx = (gate.tx + gate.widthTiles * 0.5) * TILE;
      const gy = gate.floor * TILE - 4;
      game.effects?.push({
        x: gx, y: gy, material: MATERIAL.stone, color: '#8aa5a0', count: 12, spread: 64,
        shake: { intensity: 4, duration: 0.25, frequency: 28 },
      });
      finished = true;
    }
  }
  return finished;
}

export function templeSignAt(game, worldX, worldY) {
  for (const item of game.world.items ?? []) {
    if (item.kind !== 'temple-sign' || !item.bounds) continue;
    const b = item.bounds;
    if (worldX >= b.x && worldX <= b.x + b.width && worldY >= b.y && worldY <= b.y + b.height) {
      if (templeDoorDistance(game.player, item) <= INTERACTION_RANGE + 24) return item;
    }
  }
  return null;
}

/** Nearby statues attune a starter class after their awakening animation. */
export function beginClassStatueAwakening(game, item) {
  const world = game.world;
  if (world.zone !== WATER_TEMPLE_ZONE || game.player.downed || world.statueAwakening) return false;
  const statue = world.items.find(s => s.kind === 'class-statue' && s.id === item?.id);
  if (!statue || itemDistance(game.player, statue) >= INTERACTION_RANGE) return false;
  // Reopening an already attuned class never resets its combat state.
  world.statueAwakening = { id: statue.id, classId: statue.classId, elapsed: 0 };
  playSound('sfx.world.class.awaken');
  return true;
}

/** Spin the piston-mounted ancient helm to raise or lower the stone piston while letting players move freely. */
export function activatePistonHelm(game, item) {
  const world = game.world;
  const piston = world?.coliseumPiston;
  if (world?.zone !== WATER_TEMPLE_ZONE || !piston || game.player.downed || world.statueAwakening || game.readingTempleSign) {
    return false;
  }
  if (piston.status !== 'idle' && piston.status !== 'raised') return false;
  const helm = world.items.find(entry => entry.kind === 'piston-helm' && (!item || entry.id === item.id));
  if (!helm || templeDoorDistance(game.player, helm) > INTERACTION_RANGE + 16) return false;
  playSound('sfx.world.lever', { position: { x: helm.x, y: helm.y } });
  if (piston.status === 'idle') {
    piston.status = 'rising';
    piston.elapsed = 0;
    piston.windup = 0;
    piston.progress = 0;
    piston.y = piston.bottomFloor * TILE;
    piston.riding = false;
    syncPistonHelm(helm, piston.y);
    helm.spinSpeed = 5.8;
    game.effects?.push({
      x: helm.x, y: helm.y, color: '#8ef7ea', count: 16, spread: 72,
      shake: { intensity: 6.5, duration: COLISEUM_PISTON_SECONDS, frequency: 24 },
    });
    return true;
  }
  piston.status = 'lowering';
  piston.elapsed = 0;
  piston.windup = 0;
  piston.riding = false;
  syncPistonHelm(helm, piston.y);
  helm.spinSpeed = -5.8;
  helm.prompt = 'Spin ancient helm';
  game.effects?.push({
    x: helm.x, y: helm.y, color: '#a88b60', count: 12, spread: 56,
    shake: { intensity: 4.5, duration: COLISEUM_PISTON_SECONDS * 0.65, frequency: 22 },
  });
  return true;
}

/** Advance the moving piston, its attached right-side helm, and free-moving passengers standing on it. */
export function advanceColiseumPiston(game, dt, reducedMotion = false, prevPlayerBottom = game.player.y + game.player.height, jumped = false) {
  const world = game.world;
  const piston = world?.coliseumPiston;
  if (!piston || (piston.status !== 'rising' && piston.status !== 'lowering')) return false;
  const { player } = game;
  const helm = world.items.find(entry => entry.kind === 'piston-helm');
  const stepDt = Math.max(0, dt) * (reducedMotion ? 100 : 1);
  if (helm && helm.spinSpeed) {
    helm.angle = (helm.angle + helm.spinSpeed * Math.max(0, dt)) % (Math.PI * 2);
  }
  const leftEdge = piston.tx * TILE;
  const rightEdge = (piston.tx + piston.widthTiles) * TILE;
  const startY = piston.bottomFloor * TILE;
  const targetY = piston.topFloor * TILE;
  const oldY = piston.y;
  const wasOnPiston = !player.downed && !player.flightOrigin && !jumped &&
    player.x >= leftEdge - 6 && player.x <= rightEdge + 6 &&
    Math.abs(prevPlayerBottom - oldY) <= 18;
  piston.riding = false;

  if (piston.status === 'rising') {
    if (piston.windup > 0) {
      piston.windup = Math.max(0, piston.windup - stepDt);
      return false;
    }
    piston.elapsed += stepDt;
    const linear = clamp(piston.elapsed / COLISEUM_PISTON_SECONDS, 0, 1);
    const eased = linear >= 1 ? 1 : linear < 0.82 ? (linear / 0.82) * 0.91 : 0.91 + 0.09 * Math.sin(((linear - 0.82) / 0.18) * Math.PI * 0.5);
    piston.progress = eased;
    piston.y = startY + (targetY - startY) * eased;
    syncPistonHelm(helm, piston.y);
    if (wasOnPiston) {
      player.y = piston.y - player.height;
      player.dy = 0;
      player.fallDistance = 0;
      player.grounded = true;
    }
    if (linear >= 1) {
      piston.status = 'raised';
      piston.progress = 1;
      piston.y = targetY;
      syncPistonHelm(helm, targetY);
      if (wasOnPiston) {
        player.y = targetY - player.height;
        player.dy = 0;
        player.grounded = true;
      }
      if (helm) {
        helm.spinSpeed = 0;
        helm.prompt = 'Lower ancient piston';
      }
      game.effects?.push({
        x: (piston.tx + piston.widthTiles * 0.5) * TILE,
        y: targetY,
        material: MATERIAL.stone,
        color: '#9ef8ee',
        count: 24,
        spread: 110,
        shake: { intensity: 7.5, duration: 0.45, frequency: 28 },
      });
      return wasOnPiston;
    }
    return wasOnPiston;
  }

  // Lowering back down
  const lowerDuration = COLISEUM_PISTON_SECONDS * 0.65;
  piston.elapsed += stepDt;
  const linear = clamp(piston.elapsed / lowerDuration, 0, 1);
  piston.progress = 1 - linear;
  piston.y = startY + (targetY - startY) * piston.progress;
  syncPistonHelm(helm, piston.y);
  if (wasOnPiston) {
    player.y = piston.y - player.height;
    player.dy = 0;
    player.fallDistance = 0;
    player.grounded = true;
  }
  if (linear >= 1) {
    piston.status = 'idle';
    piston.progress = 0;
    piston.y = startY;
    syncPistonHelm(helm, startY);
    if (helm) {
      helm.spinSpeed = 0;
      helm.prompt = 'Spin ancient helm';
    }
    return wasOnPiston;
  }
  return wasOnPiston;
}

/** Activate the middle pedestal inside the Ancient Coliseum to begin the trial. */
export function activateColiseumPedestal(game, item) {
  const world = game.world;
  if (world?.zone !== WATER_TEMPLE_ZONE || game.player?.downed || world.statueAwakening || game.readingTempleSign) return false;
  if (world.coliseumTrial && world.coliseumTrial.status !== 'idle') return false;
  const pedestal = world.items.find(entry => entry.kind === 'coliseum-pedestal' && (!item || entry.id === item.id));
  if (!pedestal || templeDoorDistance(game.player, pedestal) > INTERACTION_RANGE + 16) return false;
  playSound('sfx.world.pedestal', { position: { x: pedestal.x, y: pedestal.y } });
  world.coliseumTrial = {
    ...createColiseumTrial(),
    status: 'awakening',
  };
  game.effects?.push({
    x: pedestal.x,
    y: pedestal.y - 16,
    color: '#8ef7ea',
    count: 24,
    spread: 96,
    shake: { intensity: 7, duration: COLISEUM_TRIAL_TORCH_SECONDS + 0.35, frequency: 24 },
  });
  return true;
}

export function advanceColiseumTrial(game, dt, reducedMotion = false) {
  const world = game.world;
  const trial = world?.coliseumTrial;
  if (world?.zone !== WATER_TEMPLE_ZONE || !trial || trial.status === 'idle') return null;
  const colCenter = (WATER_TEMPLE_INTERIOR.coliseumStartCol + WATER_TEMPLE_INTERIOR.coliseumCols / 2) * TILE;
  const ceilingY = WATER_TEMPLE_INTERIOR.lowerRowOffset * TILE + 48;
  const floorY = WATER_TEMPLE_INTERIOR.lowerFloorRow * TILE;
  if (trial.status === 'active') {
    if (trial.wardenDefeated && !trial.wayfarerSpawned && !world.mobs.some(m => m.id === 'coliseum-false-wayfarer')) {
      trial.wayfarerLit = true;
      trial.wayfarerSpawned = true;
      const spawnY = ceilingY + 54;
      const facing = (game.player?.x ?? colCenter + 1) >= colCenter ? 1 : -1;
      world.mobs.push(createFalseWayfarer(colCenter, spawnY, { facing, grounded: false, wayfarerSpawn: FALSE_WAYFARER_SPAWN_DURATION }));
      game.effects?.push({
        x: colCenter, y: ceilingY + 76, color: '#b4dda1', count: 24, spread: 72,
        shake: { intensity: 5, duration: 0.45, frequency: 24 },
        message: 'False Wayfarer enters the Coliseum!',
      });
      return 'wayfarer-spawned';
    }
    if (trial.wayfarerDefeated && !trial.scholarSpawned && !world.mobs.some(m => m.id === 'coliseum-false-scholar')) {
      trial.scholarLit = true;
      trial.scholarSpawned = true;
      const scholarX = colCenter + 12 * TILE;
      const facing = (game.player?.x ?? scholarX - 1) >= scholarX ? 1 : -1;
      world.mobs.push(createFalseScholar(scholarX, floorY, { facing, scholarSpawn: FALSE_SCHOLAR_SPAWN_DURATION }));
      game.effects?.push({
        x: scholarX, y: ceilingY + 76, color: '#ceaff2', count: 24, spread: 72,
        shake: { intensity: 5, duration: 0.45, frequency: 24 },
        message: 'False Scholar enters the Coliseum!',
      });
      return 'scholar-spawned';
    }
    return null;
  }
  if (trial.status !== 'awakening') return null;
  trial.elapsed += Math.max(0, dt) * (reducedMotion ? 8 : 1);
  let milestone = null;
  if (!trial.torchesLit && trial.elapsed >= COLISEUM_TRIAL_TORCH_SECONDS) {
    trial.torchesLit = true;
    milestone = 'torches-lit';
  }
  if (!trial.wardenLit && trial.elapsed >= COLISEUM_TRIAL_WARDEN_DELAY) {
    trial.wardenLit = true;
    milestone = 'warden-lit';
    const wardenX = colCenter - 12 * TILE;
    game.effects?.push({
      x: wardenX,
      y: ceilingY + 76,
      color: '#e8ae88',
      count: 20,
      spread: 64,
      shake: { intensity: 4.5, duration: 0.45, frequency: 24 },
    });
  }
  if (trial.elapsed >= COLISEUM_TRIAL_AWAKEN_SECONDS) {
    trial.status = 'active';
    trial.torchesLit = true;
    trial.wardenLit = true;
    if (!trial.wardenSpawned) {
      trial.wardenSpawned = true;
      const wardenX = colCenter - 12 * TILE;
      const facing = (game.player?.x ?? wardenX + 1) >= wardenX ? 1 : -1;
      world.mobs.push(createFalseWarden(wardenX, floorY, { facing, wardenSpawn: FALSE_WARDEN_SPAWN_DURATION }));
      game.effects?.push({
        x: wardenX,
        y: floorY - 26,
        color: '#e8ae88',
        count: 30,
        spread: 112,
        shake: { intensity: 6.5, duration: 0.5, frequency: 24 },
        message: 'False Warden enters the Coliseum!',
      });
      milestone = 'warden-spawned';
    } else if (!milestone) {
      milestone = 'complete';
    }
  }
  return milestone;
}

export function coliseumPedestalAt(game, worldX, worldY) {
  const trial = game.world?.coliseumTrial;
  if (trial && trial.status !== 'idle') return null;
  for (const item of game.world.items ?? []) {
    if (item.kind !== 'coliseum-pedestal' || !item.bounds) continue;
    const b = item.bounds;
    if (worldX >= b.x && worldX <= b.x + b.width && worldY >= b.y && worldY <= b.y + b.height) {
      if (templeDoorDistance(game.player, item) <= INTERACTION_RANGE + 16) return item;
    }
  }
  return null;
}

export function pistonHelmAt(game, worldX, worldY) {
  const status = game.world?.coliseumPiston?.status;
  if (status !== 'idle' && status !== 'raised') return null;
  for (const item of game.world.items ?? []) {
    if (item.kind !== 'piston-helm' || !item.bounds) continue;
    const b = item.bounds;
    if (worldX >= b.x && worldX <= b.x + b.width && worldY >= b.y && worldY <= b.y + b.height) {
      if (templeDoorDistance(game.player, item) <= INTERACTION_RANGE + 16) return item;
    }
  }
  return null;
}

/** Interact with the Glass Dome's telescope to open the eastward horizon view. */
export function activateTelescope(game, item) {
  const world = game.world;
  if (world?.zone !== WATER_TEMPLE_ZONE || game.player?.downed || world.statueAwakening || game.readingTempleSign) {
    return false;
  }
  if (game.usingTelescope) return true;
  const scope = world.items.find(entry => entry.kind === 'telescope' && (!item || entry.id === item.id));
  if (!scope || templeDoorDistance(game.player, scope) > INTERACTION_RANGE + 16) return false;
  playSound('sfx.world.telescope');
  const { player } = game;
  player.hook = null;
  player.climb = null;
  player.dx = 0;
  player.dy = 0;
  player.facing = 1;
  player.spellDraw = null;
  player.momentum = 0;
  game.attack = null;
  game.bowDraw = null;
  game.morningstarDraw = null;
  game.usingTelescope = true;
  world.usingTelescope = true;
  return true;
}

export function exitTelescope(game) {
  if (!game?.usingTelescope) return false;
  game.usingTelescope = false;
  if (game.world) game.world.usingTelescope = false;
  return true;
}

export function telescopeAt(game, worldX, worldY) {
  if (game.zone !== WATER_TEMPLE_ZONE || game.usingTelescope || game.world?.statueAwakening) {
    return null;
  }
  for (const item of game.world.items ?? []) {
    if (item.kind !== 'telescope' || !item.bounds) continue;
    const b = item.bounds;
    if (worldX >= b.x - 4 && worldX <= b.x + b.width + 4 && worldY >= b.y - 4 && worldY <= b.y + b.height + 4) {
      if (templeDoorDistance(game.player, item) <= INTERACTION_RANGE + 16) return item;
    }
  }
  return null;
}

export function advanceClassStatueAwakening(game, dt, reducedMotion = false) {
  const state = game.world.statueAwakening;
  if (!state) return null;
  state.elapsed += Math.max(0, dt) * (reducedMotion ? 8 : 1);
  if (state.elapsed < STATUE_AWAKEN_SECONDS) return null;
  game.world.statueAwakening = null;
  if (game.player.downed) return null;
  if (game.classes.active !== state.classId && activateClass(game, state.classId)) return null;
  game.world.sanctuaryLit = true;
  return state.classId;
}

export function useCityLift(game) {
  const { player, world } = game;
  if (world.zone !== MARBLE_CITY_ZONE) return false;
  if (!boardCityLift(player)) return false;
  game.dirty = true;
  return true;
}

export function transitionZone(game, targetZone) {
  const nextWorld = game?.worlds?.[targetZone];
  if (!nextWorld || targetZone === game.zone) return false;
  const { player } = game;
  const fromCity = game.zone === MARBLE_CITY_ZONE;
  delete player.festivalAge;
  if (game.zone === OVERWORLD_ZONE) {
    const y = targetZone === MARBLE_CITY_ZONE ? player.y + player.height - PLAYER_SIZE.height : player.y;
    game.overworldReturn = { x: player.x, y, facing: player.facing };
  }
  if (game.world.statueAwakening) game.world.statueAwakening = null;
  if (game.world) game.world.usingTelescope = false;
  game.usingTelescope = false;
  game.readingTempleSign = false;
  game.world.maskWearer = null;
  player.shade = player.mirage = player.rewindHistory = null;
  game.zone = targetZone;
  game.world = nextWorld;
  if (targetZone === WATER_TEMPLE_ZONE) {
    nextWorld.sanctuaryLit = false;
    nextWorld.signActivated = false;
    nextWorld.signAwakening = null;
    nextWorld.templeGate = createTempleGate(WATER_TEMPLE_INTERIOR.gateCol, 'water-temple-right-gate');
    nextWorld.coliseumGate = createTempleGate(WATER_TEMPLE_INTERIOR.coliseumGateCol, 'water-temple-coliseum-gate');
    nextWorld.coliseumExitGate = createTempleGate(WATER_TEMPLE_INTERIOR.coliseumExitGateCol, 'water-temple-coliseum-exit-gate');
    nextWorld.coliseumPiston = createColiseumPiston();
    nextWorld.coliseumTrial = createColiseumTrial();
    nextWorld.mobs = (nextWorld.mobs ?? []).filter(m => m.testSpawn);
    const pedestal = nextWorld.items.find(entry => entry.kind === 'coliseum-pedestal');
    if (pedestal) Object.assign(pedestal, createColiseumPedestal());
    const helm = nextWorld.items.find(entry => entry.kind === 'piston-helm');
    if (helm) Object.assign(helm, createPistonHelm());
  }
  player.hook = null;
  player.dx = 0;
  player.dy = 0;
  player.climb = null;
  player.cityLift = null;
  player.fallDistance = player.mirageTap = 0;
  player.grounded = false;
  const wasFlying = Boolean(player.flightOrigin);
  player.parrotFlutterReady = false;
  player.parrotFlutterTime = 0;
  player.parrotFlutterUsed = false;
  player.spellDraw = null;
  player.momentum = 0;
  game.attack = null;
  game.bowDraw = null;
  game.projectiles.length = 0;
  if (targetZone === WATER_TEMPLE_ZONE && nextWorld.spawnPoint) {
    player.x = nextWorld.spawnPoint.x;
    player.y = nextWorld.spawnPoint.floorY - player.height;
    player.facing = nextWorld.spawnPoint.facing ?? 1;
  } else if (targetZone === MARBLE_CITY_ZONE) {
    const gate = CITY_EXITS[Number(player.x > (CITY_GATES[0].x + CITY_GATES[1].x) / 2)];
    player.x = gate.x - gate.side * 2 * TILE;
    player.y = gate.y - player.height;
    player.facing = -gate.side;
    player.grounded = true;
  } else if (targetZone === OVERWORLD_ZONE && fromCity) {
    const gate = CITY_GATES[Number(player.x > (CITY_EXITS[0].x + CITY_EXITS[1].x) / 2)];
    Object.assign(player, cityLanding(nextWorld, gate, player.height));
    player.facing = gate.side;
  } else if (targetZone === OVERWORLD_ZONE) {
    const fallbackDoor = nextWorld.templeDoors?.[0];
    const restore = game.overworldReturn ?? (fallbackDoor
      ? { x: fallbackDoor.x, y: fallbackDoor.floor * TILE - player.height, facing: 1 }
      : { x: player.x, y: player.y, facing: player.facing });
    player.x = restore.x;
    player.y = restore.y;
    if (restore.facing) player.facing = restore.facing;
  }
  if (wasFlying) player.flightOrigin = { x: player.x, y: player.y, height: player.height };
  syncMobs(nextWorld, player);
  game.dirty = true;
  return true;
}

export function nearestItem(game) {
  const { player, world } = game;
  // The ship's wheel wins while sailing so E always lets go.
  const helm = raftHelmItem(game);
  if (helm && player.isSailingOnRaft) return helm;
  const maintenance = raftMaintenanceItem(game);
  if (maintenance && (!helm || maintenance.distance <= helm.distance)) return maintenance;
  if (helm && helm.distance <= INTERACTION_RANGE) return helm;
  const gate = cityGateItem(world, player);
  if (gate) return gate;
  const altar = pyramidAltarItem(world, player);
  if (altar) return altar;
  const palace = palaceItem(game);
  if (palace) return palace;
  if (world.zone === MARBLE_CITY_ZONE) {
    const station = cityLiftItem(player);
    if (station || player.cityLift) return station;
    const stage = cityStageItem(world, player);
    if (stage) return stage;
  }
  let result;
  let distance = INTERACTION_RANGE;
  for (const door of world.templeDoors ?? []) {
    const difference = templeDoorDistance(player, door);
    if (difference < distance) {
      distance = difference;
      result = door;
    }
  }
  for (const item of world.items) {
    if (item.treasure && (Math.abs(item.x-player.x) >= distance || tileAt(world,item.tx,item.ty))) continue;
    if (item.kind === 'rune' && item.receipt) continue;
    if (item.kind !== 'merchant' && item.kind !== 'rune' && item.kind !== 'chest' && item.kind !== 'coral-dial' && item.kind !== 'class-statue' && item.kind !== 'leviathan-bell' && item.kind !== 'temple-sign' && item.kind !== 'coliseum-pedestal' && item.kind !== 'piston-helm' && item.kind !== 'telescope') continue;
    if (item.kind === 'coral-dial' && world.harvested.has(CORAL_OPEN_ID)) continue;
    if (item.kind === 'coliseum-pedestal' && world.coliseumTrial && world.coliseumTrial.status !== 'idle') continue;
    if (item.kind === 'piston-helm' && world.coliseumPiston?.status !== 'idle' && world.coliseumPiston?.status !== 'raised') continue;
    if (item.kind === 'telescope' && game.usingTelescope) continue;
    const difference = item.kind === 'rune' ? runeDistance(player,item) : item.kind === 'temple-sign' || item.kind === 'coliseum-pedestal' || item.kind === 'piston-helm' || item.kind === 'telescope' ? templeDoorDistance(player, item) : itemDistance(player, item);
    if (difference < distance) {
      distance = difference;
      result = item;
    }
  }
  for (const rope of world.placedRopes ?? []) {
    const ropeItem = {
      kind: 'placed-rope',
      name: 'Rope',
      prompt: 'Retrieve rope',
      rope,
      x: (rope.tx + 0.5) * TILE,
      y: (rope.top + 0.5) * TILE,
    };
    const difference = itemDistance(player, ropeItem);
    if (difference < distance) {
      distance = difference;
      result = ropeItem;
    }
  }
  for (const mob of world.mobs ?? []) {
    if (mob.kind !== 'mimic' || mob.awakened || mob.health <= 0 || mob.respawn > 0) continue;
    const mimicItem = { id: mob.id, kind: 'mimic', name: 'Chest', mob, x: mob.x, y: mob.y - 8 };
    const difference = itemDistance(player, mimicItem);
    if (difference < distance) {
      distance = difference;
      result = mimicItem;
    }
  }
  const row = player.y + Math.ceil(player.height / 2);
  const left = Math.floor((player.x - distance) / TILE);
  const right = Math.floor((player.x + distance) / TILE);
  const top = Math.floor((row - distance) / TILE);
  const bottom = Math.floor((row + distance) / TILE);
  for (let ty = top; ty <= bottom; ty++) {
    for (let tx = left; tx <= right; tx++) {
      const station = workbenchAt(game, tx, ty) ?? fireplaceAt(game, tx, ty) ?? cauldronAt(game,tx,ty);
      if (!station) continue;
      const difference = itemDistance(player, station);
      if (difference < distance) {
        distance = difference;
        result = station;
      }
    }
  }
  return result;
}

function usesEquippedUpgradeSource(game, recipe, id) {
  return (id === game.progress.snorkel && Object.hasOwn(SNORKELS, recipe.id)) ||
    (id === game.progress.offhand && Object.hasOwn(HOOKS, recipe.id));
}

export function craftMaterialCount(game, recipe, id) {
  return game.inventory.count(id) + Number(usesEquippedUpgradeSource(game, recipe, id));
}

function craftResult(game, recipe, activeStation, quality) {
  if (!recipeKnown(game, recipe)) return null;
  if (recipe.id === STEW.id || recipe.station === CAULDRON.id) {
    if (recipe.id !== STEW.id) return null;
    recipe = stewRecipe(recipe.ingredients);
    if (!recipe) return null;
  }
  const { id, cost, amount = 1, station } = recipe;
  if (station && station !== activeStation) return null;
  if (recipe.requiresSkill && !game.player.skillBonuses?.[recipe.requiresSkill]) return null;
  const materials = Object.entries(cost);
  if (!materials.every(([item, count]) => craftMaterialCount(game, recipe, item) >= count)) return null;
  const after = new Inventory(game.inventory);
  if (id === BREATH_FLASK.id && cost[EMPTY_BREATH_FLASK.id] === 1) {
    for (const slots of [after.hotbar, after.backpack]) {
      const index = slots.findIndex(stack => stack?.id === EMPTY_BREATH_FLASK.id && stack.count === 1);
      if (index < 0) continue;
      for (const [item, count] of materials) if (item !== EMPTY_BREATH_FLASK.id) after.spend(item, count);
      slots[index] = { id, count: 1 };
      return { inventory: after, upgrade: false };
    }
  }
  let upgrade = false;
  for (const [item, count] of materials) {
    const worn = usesEquippedUpgradeSource(game, recipe, item);
    after.spend(item, count - Number(worn));
    upgrade ||= worn;
  }
  return upgrade || after.add(id, amount, { preferHotbar: true, quality, ingredients: recipe.ingredients }) ? { inventory: after, upgrade } : null;
}

export function equipmentCraftStatus(game, recipe) {
  const current = game.player.armor;
  for (let id = current; id; id = ARMOR[id]?.requires) {
    if (id === recipe.id) return current === id ? 'Equipped' : 'Already upgraded';
  }
  if (recipe.requires && current !== recipe.requires) return 'Upgrade required';
  return null;
}

export function canCraftItem(game, recipe, station) {
  if (!recipeKnown(game, recipe)) return false;
  if (recipe.station && recipe.station !== station) return false;
  if (recipe.requiresSkill && !game.player.skillBonuses?.[recipe.requiresSkill]) return false;
  if (!recipe.equipment) return Boolean(craftResult(game, recipe, station));
  return !equipmentCraftStatus(game, recipe) &&
    Object.entries(recipe.cost).every(([id, count]) => game.inventory.count(id) >= count);
}

export function craftItem(game, recipe, station, random = Math.random) {
  if (recipe.equipment) {
    if (!canCraftItem(game, recipe, station)) return false;
    for (const [id, count] of Object.entries(recipe.cost)) game.inventory.spend(id, count);
    game.player.armor = recipe.id;
    game.player.perfectArmor = random() < (game.player.skillBonuses?.perfectArmor ?? 0);
    game.dirty = true;
    playSound(itemCue('craft', game.player.perfectArmor ? 'perfect' : recipe.id));
    return true;
  }
  const perfect = Boolean(ITEMS[recipe.id]?.weapon && game.player.skillBonuses?.perfectWeapon && random() < game.player.skillBonuses.perfectWeapon);
  const result = craftResult(game, recipe, station, perfect ? 'perfect' : undefined);
  if (!result) return false;
  game.inventory = result.inventory;
  if (perfect) game.effects.push({ x: game.player.x, y: game.player.y, color: '#ffe5a2', count: 8, spread: 25, message: 'Perfect Weapon forged! +15% damage.' });
  if (result.upgrade) {
    if (Object.hasOwn(SNORKELS, recipe.id)) setSnorkel(game, recipe.id);
    else if (Object.hasOwn(HOOKS, recipe.id)) game.progress.offhand = recipe.id;
  }
  game.dirty = true;
  playSound(itemCue('craft', perfect ? 'perfect' : recipe.id));
  return true;
}

export function grantItem(game, id, count) {
  if (!Number.isSafeInteger(count) || count < 1) return false;
  if (Object.hasOwn(ARMOR, id)) {
    game.player.armor = id;
    game.player.perfectArmor = false;
  } else if (Object.hasOwn(HOOKS, id) && !game.progress.offhand) {
    game.progress.offhand = id;
    if (count > 1 && !game.inventory.add(id, count - 1, { preferHotbar: true })) return false;
  } else if (!game.inventory.add(id, count, { preferHotbar: true, ingredients: id === STEW.id ? [Object.keys(FOODS)[0]] : undefined })) return false;
  game.dirty = true;
  return true;
}

export function useUtilityItem(game, slot, target) {
  const learned = learnRecipeScroll(game, slot);
  if (learned) return learned;
  const inventory = game.inventory;
  const held = inventory.hotbar[slot]?.id;
  if (held === 'hourglass-of-regret') return rewind(game);
  if (held === HEART_GEMSTONE) {
    if (!restoreLife(game.player)) return { message: "You cannot restore a heart right now." };
    inventory.consume(inventory.hotbar, slot, 1);
    game.dirty = true;
    playSound(itemCue('use', held));
    return { inventoryChanged: true, message: "A heart has been restored." };
  }
  if (held === EMPTY_BREATH_FLASK.id) return { message: 'Refill the empty flask with 1 kelp in Crafting.' };
  if (held === RAFT_LOG.id) return { message: 'Right-click open water to lay a raft log.' };
  if (held === RAFT_HELM.id) return { message: "Right-click a raft log to place the Raft Wheel." };
  if (held === RAFT_ANCHOR.id || held === RAFT_RECLAIMER.id) return { message: 'Right-click an open raft log to install this part.' };
  if (held === PACKED_RAFT.id) return { message: 'Right-click open water to launch the raft.' };
  if (held === RAFT_SAIL.id) return { message: 'Right-click a raft log to hoist the Raft Sail.' };
  if (held === BREATH_FLASK.id) {
    const remaining = breathFlaskCooldown(game);
    if (remaining > 0) return { message: 'Breath Flask recharging: ' + breathFlaskTimeLabel(remaining) };
    const capacity = oxygenCapacity(game);
    if (game.player.oxygen >= capacity) return { message: 'Oxygen is already full.' };
    // Swap the vessel in place, including when every inventory slot is occupied.
    if (inventory.hotbar[slot].count === 1) {
      inventory.hotbar[slot] = { id: EMPTY_BREATH_FLASK.id, count: 1 };
    } else {
      // Preserve legacy/debug overstacked items without losing a vessel.
      const after = new Inventory(inventory);
      after.consume(after.hotbar, slot, 1);
      if (!after.add(EMPTY_BREATH_FLASK.id, 1, { preferHotbar: true })) return { message: 'No room for the empty flask.' };
      game.inventory = after;
    }
    game.player.oxygen = capacity;
    game.breathFlaskReadyAt = game.elapsed + BREATH_FLASK.cooldown;
    game.dirty = true;
    playSound(itemCue('use', held));
    return { inventoryChanged: true, message: 'Breath restored. Refill the empty flask in Crafting.' };
  }
  if (held === SOUL_ITEMS.lesser || held === SOUL_ITEMS.greater) {
    const type = held === SOUL_ITEMS.lesser ? 'lesser' : 'greater';
    const error = absorbSouls(game, type, 1);
    return { inventoryChanged: !error, message: error ?? 'Soul attuned. Open Skill Tree to spend its power.' };
  }
  if (held === 'glowshroom-torch') {
    inventory.consume(inventory.hotbar, slot, 1);
    const duration = beneficial(game.player,90 * (1 + (game.player.skillBonuses?.torchDuration || 0)));
    game.player.glowSeconds = Math.max(game.player.glowSeconds ?? 0, duration);
    game.dirty = true;
    playSound(itemCue('use', held));
    return { inventoryChanged: true, message: 'Glowshroom lit for ' + Math.round(duration) + ' seconds.' };
  }
  if (held !== 'rope-bundle') return null;
  if (game.world.zone === MARBLE_CITY_ZONE) return { message: 'Ropes cannot be placed in the city.' };
  if (!target?.reachable) return { message: 'Aim within reach to place rope.' };
  const { world } = game;
  const { tx } = target;
  let top = target.ty;
  if (!Number.isInteger(tx) || !Number.isInteger(top) ||
      tx < 1 || tx >= COLS - 1 || top < 1) return { message: 'Aim inside the world.' };
  // Extend any overlapping rope chain instead of placing another rope over it.
  const ropes = world.caveClimbs.filter((climb) => climb.tx === tx && climb.kind === 'rope');
  while (true) {
    const bottom = ropes.reduce((end, climb) =>
      climb.top <= top + 6 && climb.bottom > top ? Math.max(end, climb.bottom) : end, top);
    if (bottom === top) break;
    top = bottom;
  }
  if (top + 6 >= ROWS) return { message: 'Not enough world below the rope.' };
  const rope = { tx, top, bottom: top + 6, kind: 'rope', placed: true };
  world.placedRopes.push(rope);
  world.caveClimbs.push(rope);
  inventory.consume(inventory.hotbar, slot, 1);
  game.dirty = true;
  playSound('sfx.items.place.rope-bundle', { position: { x: (tx + .5) * TILE, y: (top + .5) * TILE } });
  return { inventoryChanged: true, message: 'Rope placed.' };
}

/** Retrieves a player-placed rope segment from its start back into inventory. */
export function retrievePlacedRope(game, rope) {
  const { world, player, inventory } = game;
  const placedIndex = world.placedRopes?.indexOf(rope) ?? -1;
  if (placedIndex === -1) return { inventoryChanged: false };
  if (!inventory.add('rope-bundle', 1, { preferHotbar: true })) {
    return { inventoryChanged: false, message: 'Inventory is full.' };
  }
  world.placedRopes.splice(placedIndex, 1);
  const climbIndex = world.caveClimbs?.indexOf(rope) ?? -1;
  if (climbIndex !== -1) world.caveClimbs.splice(climbIndex, 1);
  if (player.climb === rope) player.climb = null;
  game.dirty = true;
  playSound(itemCue('pickup', 'rope-bundle'));
  return { inventoryChanged: true, message: 'Rope retrieved.' };
}

export function targetTile(game, x, y) {
  const tx = Math.floor(x / TILE);
  const ty = Math.floor(y / TILE);
  const { player } = game;
  const reachable = Math.hypot(tx * TILE + 8 - player.x, ty * TILE + 8 - player.y - Math.floor(player.height / 2)) <= 5 * TILE;
  return { tx, ty, x, reachable };
}

export function planTileAction(game, target, build, slot) {
  if (!target?.reachable || game.world.zone === MARBLE_CITY_ZONE) return;
  const { tx, ty } = target;
  if (!isEditableTile(tx, ty) || (!build && cityThreshold(tx, ty, false))) return;
  const { world, player, inventory } = game;
  const before = tileAt(world, tx, ty);
  if (!build) {
    const door = doorAt(world, tx, ty);
    if (door) return { ...door, before: MATERIAL.wood, after: MATERIAL.air, door, item: WOODEN_DOOR.id, amount: 1 };
    const tent = tentAt(world, tx, ty);
    if (tent) return { tx: tent.tx, ty: tent.ty, before: MATERIAL.wood, after: MATERIAL.air, tent, fixtureId: tent.id, item: TENT.id, amount: 1 };
    const trap = caveTrapAt(world, tx, ty);
    if (trap) return { tx, ty, before: MATERIAL.wood, after: MATERIAL.air, trap, amount: 0 };
    const monolith = before === MATERIAL.air && monolithAt(world, tx, ty);
    if (monolith) return { tx, ty, before: MATERIAL.stone, fixtureId: monolith.id, item: 'stone', amount: 4, monolith };
    const tree = before === MATERIAL.air && treeAt(world, tx, ty);
    if (tree) return { tx, ty, before: MATERIAL.wood, fixtureId: tree.id, item: 'wood', amount: Math.round(tree.height / TILE), seedAmount: 1 + Math.floor(Math.random() * 2) };
    const kelp = before === MATERIAL.air && kelpAt(world, target.x ?? (tx + .5) * TILE, ty);
    if (kelp) return { tx, ty, before, fixtureId: kelp.id, item: 'kelp', amount: kelp.amount };
    const gem = before === MATERIAL.air && gemGrowthAt(world, tx, ty);
    if (gem) return { tx, ty, before: gem.material, fixtureId: gem.id, item: gem.gem, amount: gem.amount };
    const item = DROPS[before];
    if (ORE_MATERIALS.has(before) && !hasOpenFace(world, tx, ty, player)) return;
    const aboveTent = tentAt(world, tx, ty - 1);
    const supportedTent = aboveTent && aboveTent.tx === tx && aboveTent.ty === ty - 1 ? aboveTent : null;
    const supportedTree = rootedTreeAt(world, tx, ty);
    const supportedMonolith = rootedMonolithAt(world, tx, ty);
    return item && { tx, ty, before, after: MATERIAL.air, item, amount: 1,
      supportedDoor: doorAt(world, tx, ty - 1), supportedKelp: rootedKelpAt(world, tx, ty), supportedGem: rootedGemGrowthAt(world, tx, ty),
      supportedTree, supportedMonolith, seedAmount: supportedTree ? 1 + Math.floor(Math.random() * 2) : 0, supportedTent };
  }
  const item = inventory.hotbar[slot]?.id;
  if (!buildCellFree(world, tx, ty)) return;
  if (item === TENT.id) {
    if (buildCellFree(world, tx, ty - 1) && tileAt(world, tx, ty + 1) &&
      !waterTileAt(world, tx, ty) && !waterTileAt(world, tx, ty - 1)) {
      return {
        tx, ty, before, after: MATERIAL.air, tentPlace: true, fixtureId: 'tent',
        item, slot, amount: -1, message: 'Spawn point set at tent.',
      };
    }
    return;
  }
  if (item === WOODEN_DOOR.id) {
    if (buildCellFree(world, tx, ty - 1) && tileAt(world, tx, ty + 1)) {
      return { tx, ty, before, after: MATERIAL.door, item, slot, amount: -1 };
    }
    return;
  }
  if (item === TREE_SEED.id) {
    const ground = tileAt(world, tx, ty + 1);
    if (ground === MATERIAL.sand || ground === MATERIAL.soil) {
      return { tx, ty, before, after: MATERIAL.air, plantSeed: ground === MATERIAL.sand ? 'palm' : 'jungle', item, slot, amount: -1 };
    }
    return;
  }
  const block = ITEMS[item]?.block;
  if (!block) return;
  const connected = tileAt(world, tx - 1, ty) || tileAt(world, tx + 1, ty) || tileAt(world, tx, ty - 1) || tileAt(world, tx, ty + 1);
  const overlapsPlayer = tx * TILE < player.x + player.width / 2 &&
    (tx + 1) * TILE > player.x - player.width / 2 &&
    ty * TILE < player.y + player.height && (ty + 1) * TILE > player.y;
  if (connected && !overlapsPlayer) return { tx, ty, before, after: block, item, slot, amount: -1 };
}

export function advanceMining(game, target, current, dt, slot = 0) {
  const action = planTileAction(game, target, false);
  if (!action) return null;
  const { tx, ty } = target;
  const { before } = action;
  const tool = game.inventory.bestPickaxe(slot);
  const tier = ITEMS[tool]?.pickaxe ?? 0;
  const rule = action.trap ? { hand: 1.1, pickaxe: .42 } : action.monolith ? MONOLITH_MINING_RULE : action.item === 'kelp' ? KELP_MINING_RULE : MINING_RULES[before];
  if (tier < (rule.tier ?? 0)) {
    const required = rule.tier === 2 ? 'a Copper pickaxe' : 'a pickaxe';
    return { tool, blocked: rule.name + ' requires ' + required + '.' };
  }
  const fixture = action.door ?? action.fixtureId;
  const same = current?.action && current.tier === tier && fixture === (current.action.door ?? current.action.fixtureId) &&
    (fixture || (current.tx === tx && current.ty === ty && current.material === before));
  const duration = (tier ? rule.pickaxe * (ITEMS[tool].miningTime ?? 1) : rule.hand) *
    (equippedAddon(game, 'hands')?.miningSpeed ? 1 - equippedAddon(game, 'hands').miningSpeed : 1) *
    (1 - (game.player.skillBonuses?.mine ?? 0)) / (1 + runeValue(game.progress.runes,'stone')) *
    (playerInWater(game.world, game.player) ? 4 : 1);
  const previousProgress = same ? current.progress : 0;
  const progress = previousProgress + dt / duration;
  // A strike is one completed impact within the active mining swing. It is
  // derived from accepted progress, so blocked tools and stationary clicks are silent.
  const swings = Math.max(1, Math.round(duration / .42));
  if (Math.floor(previousProgress * swings + .5) < Math.floor(Math.min(progress, 1) * swings + .5)) {
    playSound(terrainItemCue('mine', action, MATERIAL_IDS[before]), {
      position: { x: (tx + .5) * TILE, y: (ty + .5) * TILE }, gain: tier ? 1 : .7,
    });
  }
  return { tx, ty, material: before, duration, progress, action, tier, tool };
}

export function applyTerrain(game, tx, ty, material) {
  // Room tile packets always describe the overworld, even while the
  // receiving player is visiting a separate interior.
  const world = game.worlds?.[OVERWORLD_ZONE] ?? game.world;
  const { player } = game;
  if (material === MATERIAL.door) {
    setDoor(world, tx, ty, true);
    syncMobs(world, player);
    return;
  }
  setDoor(world, tx, ty, false);
  if (material === MATERIAL.air) {
    const supported = doorAt(world, tx, ty - 1);
    if (supported?.ty === ty - 1) setDoor(world, supported.tx, supported.ty, false);
  }
  const harvested = world.harvested.size;
  if (!editTile(world, tx, ty, material)) return;
  if (world.harvested.size !== harvested) game.dirty = true;
  if (game.world === world && material && collides(world, player.x, player.y, player.height)) {
    if (player.downed) return;
    game.player = spawn(game.world, oxygenCapacity(game), player.appearance, player.armor, player.feet);
    game.player.lives = normalizeLives(player.lives);
    game.player.runes = game.progress.runes;
    game.player.addons = game.progress.addons;
    game.player.skillBonuses = skillBonuses(game.classes);
    activateWard(game.player, true);
    game.player.glowSeconds = player.glowSeconds;
    game.attack = null;
    game.dirty = true;
  }
  syncMobs(world, game.player);
}

export function commitTileAction(game, action) {
  if (action.plantSeed) {
    plantSapling(game.world, action.tx, action.ty, action.plantSeed, game.worldTime);
  } else if (action.tentPlace) {
    game.world.tent = { tx: action.tx, ty: action.ty };
  } else if (action.tent) {
    if (action.tent.placed) game.world.tent = null;
    else game.world.harvested.add(ISLAND_TENT_ID);
  } else if (action.fixtureId) {
    game.world.harvested.add(action.fixtureId);
    if (action.monolith && game.player.monolithTether?.id === action.monolith.id) game.player.monolithTether = null;
    if (action.item === 'kelp') scheduleKelpRegrowth(game.world, action.fixtureId, game.elapsed);
  } else {
    if (action.supportedTent) {
      if (action.supportedTent.placed) game.world.tent = null;
      else game.world.harvested.add(ISLAND_TENT_ID);
    }
    if (action.supportedMonolith) {
      game.world.harvested.add(action.supportedMonolith.id);
      if (game.player.monolithTether?.id === action.supportedMonolith.id) game.player.monolithTether = null;
    }
    applyTerrain(game, action.tx, action.ty, action.after);
  }
  awardTileAction(game, action);
}

export function awardTileAction(game, action, removedDoor = Boolean(action.supportedDoor)) {
  const { item, amount, slot, supportedKelp, supportedGem, supportedTree, supportedTent, seedAmount } = action;
  const pickupOptions = { preferHotbar: true };
  if (amount > 0) game.inventory.add(item, foodYield(game.player,item,amount), pickupOptions);
  else if (amount < 0) game.inventory.consume(game.inventory.hotbar, slot, -amount);
  if (amount > 0 && ORE_MATERIALS.has(action.before)) {
    const levels = game.progress?.runes;
    const shock = runeValue(levels,'fault');
    if (shock) strikeStormvein(game,(action.tx+.5)*TILE,(action.ty+.5)*TILE,shock);
    const air = runeValue(levels,'pearl');
    if (air) game.player.oxygen = Math.min(oxygenCapacity(game), game.player.oxygen + air);
    const healing = runeValue(levels,'pulse');
    if (healing && game.player.health > 0) game.player.health = Math.min(MAX_HEALTH,game.player.health+healing);
    const luck = runeValue(levels,'scavenger');
    if (luck && Math.random() < luck && game.inventory.add(item,1,pickupOptions)) {
      game.effects.push({x:(action.tx+.5)*TILE,y:action.ty*TILE,color:'#f3d06e',count:6,spread:25,message:'Prospector’s Luck · extra ore'});
    }
  }
  if (removedDoor) game.inventory.add(WOODEN_DOOR.id, 1, pickupOptions);
  if (supportedKelp) {
    game.inventory.add('kelp', foodYield(game.player,'kelp',supportedKelp.amount), pickupOptions);
    scheduleKelpRegrowth(game.world, supportedKelp.id, game.elapsed);
  }
  if (supportedGem) game.inventory.add(supportedGem.gem, supportedGem.amount, pickupOptions);
  if (supportedTree) game.inventory.add('wood', Math.round(supportedTree.height / TILE), pickupOptions);
  if (seedAmount > 0) game.inventory.add(TREE_SEED.id, seedAmount, pickupOptions);
  if (supportedTent) game.inventory.add(TENT.id, 1, pickupOptions);
  game.dirty = true;
  playSound(terrainItemCue(amount < 0 ? 'place' : 'break', action, MATERIAL_IDS[action.before]), {
    position: { x: (action.tx + .5) * TILE, y: (action.ty + .5) * TILE },
  });
}

export function areaDepth(game) {
  if (game?.zone === MARBLE_CITY_ZONE || game?.world?.zone === MARBLE_CITY_ZONE) return 0;
  if (game?.zone === WATER_TEMPLE_ZONE || game?.world?.zone === WATER_TEMPLE_ZONE) return 0;
  return Math.max(0, Math.floor((game.player.y + 5 - WATER) / TILE));
}
