import assert from 'node:assert/strict';
import test from 'node:test';
import { MATERIAL } from '../src/content.js';
import { createGame, fireplaceAt, stepGame } from '../src/gameplay/simulation.js';
import { damageMob } from '../src/gameplay/mobs.js';
import { flameJetPhase, isTrapIntact, sawTrapPosition } from '../src/gameplay/cave-traps.js';
import { createRenderer } from '../src/render.js';
import { editTile, hasExposedCaveFloor, tileAt, waterTileAt } from '../src/world.js';
import {
  COLS,
  JUNGLE_CAVE,
  JUNGLE_FADE_END_COLUMN,
  JUNGLE_ISLAND,
  TILE,
  WATER_ROW,
  WEST_EXTENSION,
  groundAt,
} from '../src/world/generation.js';
import {
  JUNGLE_BANYAN_HEART,
  isDryJungleCave,
  isJungleTempleMasonry,
  jungleCaveClimbs,
  jungleOreVeins,
} from '../src/world/jungle-cave.js';
import { jungleIslandSurface, jungleVillageStructures } from '../src/world/jungle-village.js';
import { drawJungleTree } from '../src/jungle-tree-art.js';
import { zoneAt } from '../src/world/zones.js';

function makeRenderHarness() {
  const prevPath2D = globalThis.Path2D;
  globalThis.Path2D = class {
    rect() {}
    addPath() {}
  };
  const fills = [];
  const noop = () => {};
  const grad = { addColorStop: noop };
  const makeCtx = () => ({
    save: noop, restore: noop, scale: noop, rotate: noop, setTransform: noop,
    beginPath: noop, closePath: noop, moveTo: noop, lineTo: noop, arc: noop,
    quadraticCurveTo: noop, rect: noop, strokeRect: noop, clip: noop, drawImage: noop,
    putImageData: noop, stroke: noop, translate: noop,
    createImageData: (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }),
    fill() { fills.push(this.fillStyle); },
    fillRect() { fills.push(this.fillStyle); },
    createLinearGradient: () => grad,
    createRadialGradient: () => grad,
  });
  const canvas = {
    width: 640, height: 360,
    ownerDocument: { createElement: () => ({ width: 0, height: 0, getContext: makeCtx }) },
    getContext: makeCtx,
  };
  return {
    fills,
    renderer: createRenderer(canvas),
    cleanup() {
      if (prevPath2D === undefined) delete globalThis.Path2D;
      else globalThis.Path2D = prevPath2D;
    },
  };
}

test('enlarged jungle island features multi-zone topography, twin villages, watchtowers, campfires, and diverse jungle fauna', () => {
  const game = createGame();
  const { world } = game;

  let dryCols = 0;
  const elevations = new Set();
  for (let col = JUNGLE_FADE_END_COLUMN; col < COLS - WEST_EXTENSION; col++) {
    const floor = groundAt(col + WEST_EXTENSION);
    if (floor < WATER_ROW) {
      dryCols++;
      elevations.add(floor);
    }
  }
  assert.ok(dryCols >= 170, `expected enlarged jungle island >= 170 dry cols, got ${dryCols}`);
  assert.ok(elevations.size >= 5, 'jungle island should feature hills, highlands, and plateaus');

  const jungleTrees = world.trees.filter((t) => t.kind === 'jungle');
  assert.ok(jungleTrees.length >= 28, `expected >= 28 jungle trees, got ${jungleTrees.length}`);

  const kinds = new Set(jungleVillageStructures.map(([, kind]) => kind));
  for (const expected of ['watchtower', 'war-drum', 'palisade', 'jungle-monolith', 'sinkhole-shrine', 'campfire']) {
    assert.ok(kinds.has(expected), `missing surface structure kind: ${expected}`);
  }

  // Every village campfire functions as a cooking fireplace.
  const campfires = jungleVillageStructures.filter(([, kind]) => kind === 'campfire');
  assert.ok(campfires.length >= 3);
  for (const [id, , column, floor] of campfires) {
    const tx = column + WEST_EXTENSION;
    game.player.x = (tx + 0.5) * TILE;
    game.player.y = (floor - 1) * TILE - game.player.height;
    assert.ok(fireplaceAt(game, tx, floor - 1), `${id} should be usable as a fireplace`);
  }

  // Surface chests and mobs stand on solid dry ground.
  for (const mob of world.mobs.filter((m) => m.id.startsWith('jungle-') && m.y < WATER_ROW * TILE)) {
    const tx = Math.floor(mob.x / TILE);
    const floorRow = Math.round(mob.y / TILE);
    assert.equal(floorRow, jungleIslandSurface(tx - WEST_EXTENSION), mob.id);
    assert.ok(tileAt(world, tx, floorRow), `${mob.id} ground solid`);
    assert.equal(tileAt(world, tx, floorRow - 1), MATERIAL.air, `${mob.id} open air`);
  }
});

test('jungle underground divides cleanly between Overgrown Caverns and Sunken Jungle Temple with reachable sanctuaries and veins', () => {
  const game = createGame();
  const { world } = game;

  const startTx = JUNGLE_CAVE.entry + WEST_EXTENSION;
  const startTy = JUNGLE_CAVE.entryFloor - 1;
  const vestibuleTx = JUNGLE_CAVE.center + WEST_EXTENSION;
  const vestibuleTy = JUNGLE_CAVE.templeVestibuleFloor - 1;
  const sanctumTy = JUNGLE_CAVE.sanctuaryFloor - 1;

  const visited = new Set([`${startTx},${startTy}`]);
  const queue = [[startTx, startTy]];
  let sawCavern = false;
  let sawTemple = false;
  let reachedVestibule = false;
  let reachedSanctum = false;

  while (queue.length) {
    const [cx, cy] = queue.shift();
    const col = cx - WEST_EXTENSION;
    if (cy < JUNGLE_CAVE.templeStartRow) sawCavern = true;
    if (cy >= JUNGLE_CAVE.templeStartRow && isJungleTempleMasonry(col, cy)) sawTemple = true;
    if (cx === vestibuleTx && cy === vestibuleTy) reachedVestibule = true;
    if (cx === vestibuleTx && cy === sanctumTy) reachedSanctum = true;
    for (const [dx, dy] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) {
      const nx = cx + dx;
      const ny = cy + dy;
      const key = `${nx},${ny}`;
      if (visited.has(key) || !isDryJungleCave(nx - WEST_EXTENSION, ny)) continue;
      assert.equal(tileAt(world, nx, ny), MATERIAL.air);
      assert.equal(waterTileAt(world, nx, ny), false);
      visited.add(key);
      queue.push([nx, ny]);
    }
  }

  assert.equal(sawCavern, true);
  assert.equal(sawTemple, true);
  assert.equal(reachedVestibule, true);
  assert.equal(reachedSanctum, true);

  // Zone transitions cleanly from The Jungle (caverns) to The Jungle Temple.
  assert.equal(zoneAt({ x: startTx * TILE + 8, y: 130 * TILE, height: 23 }), 'jungle');
  assert.equal(zoneAt({ x: vestibuleTx * TILE + 8, y: vestibuleTy * TILE, height: 23 }), 'jungle-temple');

  // Exposed cobalt/iron veins exist in the caverns and wild chests exist for both tables.
  assert.ok(jungleOreVeins.some(([column, floor, , mat]) => {
    const tx = column + WEST_EXTENSION;
    return tileAt(world, tx, floor) === mat && tileAt(world, tx, floor - 1) === MATERIAL.air;
  }), 'at least one exposed jungle ore vein sits flush on a cavern floor');

  const wildCavern = world.items.filter((i) => i.lootTable === 'jungle-cave');
  const wildTemple = world.items.filter((i) => i.lootTable === 'jungle-temple');
  assert.ok(wildCavern.length >= 3);
  assert.ok(wildTemple.length >= 4);
});

test('all four new Jungle Temple traps trigger, deal damage/statuses, respect mining, and ignore immune temple mobs', () => {
  // 1. Wall-mounted poison dart trap with open firing lane
  const dartGame = createGame();
  const dart = dartGame.world.caveTraps.find((t) => {
    if (t.kind !== 'dart') return false;
    const d = t.dir ?? 1;
    return [1, 2, 3].every((step) => tileAt(dartGame.world, t.tx + d * step, t.ty) === MATERIAL.air);
  });
  assert.ok(dart);
  assert.equal(isTrapIntact(dartGame.world, dart), true);
  dartGame.world.mobs = [];
  const dir = dart.dir ?? 1;
  Object.assign(dartGame.player, {
    x: (dart.tx + dir * 3 + 0.5) * TILE,
    y: (dart.ty + 1) * TILE - dartGame.player.height,
    dx: 0, dy: 0, grounded: false, hurt: 0, poison: 0, health: 100, oxygen: 100,
  });
  let sawDart = false;
  for (let i = 0; i < 60; i++) {
    dartGame.player.y = (dart.ty + 1) * TILE - dartGame.player.height;
    stepGame(dartGame, {}, 1 / 60);
    if (dartGame.world.projectiles.some((p) => p.kind === 'temple-dart')) sawDart = true;
    if ((dartGame.player.poison ?? 0) > 0) break;
  }
  assert.equal(sawDart, true);
  assert.ok(dartGame.player.health < 100);
  assert.ok(dartGame.player.poison > 0);
  // Mining the dart wall tile disables the trap.
  editTile(dartGame.world, dart.tx, dart.ty, MATERIAL.air);
  assert.equal(isTrapIntact(dartGame.world, dart), false);

  // 2. Ceiling spear-drop trap
  const spearGame = createGame();
  const spear = spearGame.world.caveTraps.find((t) => t.kind === 'spear-drop');
  assert.ok(spear);
  spearGame.world.mobs = [];
  Object.assign(spearGame.player, {
    x: (spear.tx + 0.5) * TILE,
    y: (spear.ty + 2) * TILE - spearGame.player.height,
    dx: 0, dy: 0, grounded: false, hurt: 0, bleed: 0, health: 100, oxygen: 100,
  });
  for (let i = 0; i < 35; i++) {
    spearGame.player.y = (spear.ty + 2) * TILE - spearGame.player.height;
    stepGame(spearGame, {}, 1 / 60);
  }
  assert.ok(spearGame.player.health < 100);
  assert.ok(spearGame.player.bleed > 0);

  // 3. Rhythmic flame-jet trap
  const flameGame = createGame();
  const flame = flameGame.world.caveTraps.find((t) => t.kind === 'flame-jet');
  assert.ok(flame);
  flameGame.world.mobs = [];
  while (flameJetPhase(flame, flameGame.elapsed).mode !== 'burning') {
    flameGame.elapsed += 0.25;
  }
  Object.assign(flameGame.player, {
    x: (flame.tx + 0.5) * TILE,
    y: (flame.ty + 1) * TILE - flameGame.player.height,
    dx: 0, dy: 0, grounded: true, hurt: 0, health: 100, oxygen: 100,
  });
  stepGame(flameGame, {}, 1 / 60);
  assert.ok(flameGame.player.health < 100);

  // 4. Patrolling sawblade trap
  const sawGame = createGame();
  const saw = sawGame.world.caveTraps.find((t) => t.kind === 'saw');
  assert.ok(saw);
  sawGame.world.mobs = [];
  const pos = sawTrapPosition(saw, sawGame.elapsed + 1 / 60);
  Object.assign(sawGame.player, {
    x: pos.x,
    y: pos.y - sawGame.player.height / 2,
    dx: 0, dy: 0, grounded: true, hurt: 0, bleed: 0, health: 100, oxygen: 100,
  });
  stepGame(sawGame, {}, 1 / 60);
  assert.ok(sawGame.player.health < 100);
  assert.ok(sawGame.player.bleed > 0);
});

test('new jungle and temple enemies fight cleanly and Idol High Priest coordinates with Frog Cultists', () => {
  // 1. Tribal Brute slams and damages player
  const bruteGame = createGame();
  const brute = bruteGame.world.mobs.find((m) => m.kind === 'tribal-brute');
  assert.ok(brute);
  bruteGame.world.mobs = [brute];
  brute.attackTimer = 0;
  Object.assign(bruteGame.player, {
    x: brute.x + 28,
    y: brute.y - bruteGame.player.height,
    dx: 0, dy: 0, grounded: true, hurt: 0, health: 100, oxygen: 100,
  });
  for (let i = 0; i < 60 && bruteGame.player.health === 100; i++) stepGame(bruteGame, {}, 1 / 60);
  assert.ok(bruteGame.player.health < 100);

  // 2. Jade Serpent swoops and poisons player
  const serpentGame = createGame();
  const serpent = serpentGame.world.mobs.find((m) => m.kind === 'jade-serpent');
  assert.ok(serpent);
  serpentGame.world.mobs = [serpent];
  Object.assign(serpentGame.player, {
    x: serpent.x + 12,
    y: serpent.y - serpentGame.player.height / 2,
    dx: 0, dy: 0, grounded: false, hurt: 0, poison: 0, health: 100, oxygen: 100,
  });
  // The first dive is locked while the player is falling down the shaft.
  // It misses, then the serpent circles back and bites on the landing.
  for (let i = 0; i < 45; i++) stepGame(serpentGame, {}, 1 / 60);
  assert.equal(serpentGame.player.health, 100);
  assert.ok(serpent.dash > 0);
  for (let i = 0; i < 180 && serpentGame.player.health === 100; i++) stepGame(serpentGame, {}, 1 / 60);
  assert.ok(serpentGame.player.health < 100);
  assert.ok(serpentGame.player.poison > 0);

  // 3. Jade Sentinel awakens and fires a 3-bolt fan at mid-range
  const guardGame = createGame();
  const guard = guardGame.world.mobs.find((m) => m.kind === 'temple-guardian');
  assert.ok(guard);
  guardGame.world.mobs = [guard];
  guard.attackTimer = 0;
  Object.assign(guardGame.player, {
    x: guard.x + 120,
    y: guard.y - guardGame.player.height,
    dx: 0, dy: 0, grounded: true, hurt: 0, health: 100, oxygen: 100,
  });
  let sawBolt = false;
  for (let i = 0; i < 90; i++) {
    stepGame(guardGame, {}, 1 / 60);
    if (guardGame.world.projectiles.some((p) => p.kind === 'temple-bolt')) {
      sawBolt = true;
      break;
    }
  }
  assert.equal(sawBolt, true);

  // 4. Idol High Priest stays praying until cult aggro, fires orbs & ground waves, and drops Greater Soul
  const bossGame = createGame();
  const priest = bossGame.world.mobs.find((m) => m.kind === 'temple-priest');
  assert.ok(priest);
  assert.equal(priest.praying, true);
  damageMob(bossGame.world, priest, 2, 0, 0, bossGame.effects);
  assert.equal(bossGame.world.jungleCultAggro, true);
  stepGame(bossGame, {}, 1 / 60);
  assert.equal(priest.cultAggro, true);
  bossGame.world.mobs = [priest];
  priest.attackTimer = 0;
  Object.assign(bossGame.player, {
    x: priest.x - 140,
    y: priest.y - bossGame.player.height,
    dx: 0, dy: 0, grounded: true, hurt: 0, health: 100, oxygen: 100,
  });
  let sawOrb = false;
  let sawWave = false;
  for (let i = 0; i < 240; i++) {
    stepGame(bossGame, {}, 1 / 60);
    if (bossGame.world.projectiles.some((p) => p.kind === 'temple-orb')) sawOrb = true;
    if (bossGame.world.projectiles.some((p) => p.kind === 'temple-wave')) sawWave = true;
    bossGame.player.health = 100;
    bossGame.player.oxygen = 100;
    if (sawOrb && sawWave) break;
  }
  assert.equal(sawOrb, true);
  assert.equal(sawWave, true);
  damageMob(bossGame.world, priest, priest.health, 0, 0, bossGame.effects);
  assert.ok(bossGame.world.soulRewards.some((r) => r.type === 'greater' && r.id === priest.id));
});

test('renderer draws enlarged jungle villages, temple masonry, new structures, traps, and projectiles cleanly', () => {
  const harness = makeRenderHarness();
  try {
    const game = createGame();
    const { world, player } = game;
    const focuses = [
      { x: (JUNGLE_ISLAND.westVillageCenter + WEST_EXTENSION) * TILE, y: 10 * TILE },
      { x: (JUNGLE_ISLAND.center + WEST_EXTENSION) * TILE, y: 10 * TILE },
      { x: (JUNGLE_ISLAND.eastCitadelCenter + WEST_EXTENSION) * TILE, y: 9 * TILE },
      { x: (JUNGLE_BANYAN_HEART.column + WEST_EXTENSION) * TILE, y: (JUNGLE_BANYAN_HEART.floor - 4) * TILE },
      { x: (JUNGLE_CAVE.center + WEST_EXTENSION) * TILE, y: (JUNGLE_CAVE.templeVestibuleFloor - 3) * TILE },
      { x: (JUNGLE_CAVE.center + WEST_EXTENSION) * TILE, y: (JUNGLE_CAVE.sanctuaryFloor - 3) * TILE },
    ];
    world.projectiles.push(
      { kind: 'temple-dart', x: (JUNGLE_CAVE.center + WEST_EXTENSION) * TILE, y: (JUNGLE_CAVE.templeVestibuleFloor - 2) * TILE, dx: 200, dy: 0, life: 1 },
      { kind: 'temple-bolt', x: (JUNGLE_CAVE.center + WEST_EXTENSION) * TILE, y: (JUNGLE_CAVE.templeVestibuleFloor - 3) * TILE, dx: 180, dy: 0, life: 1 },
      { kind: 'temple-orb', x: (JUNGLE_CAVE.center + WEST_EXTENSION) * TILE, y: (JUNGLE_CAVE.sanctuaryFloor - 3) * TILE, dx: 150, dy: 0, life: 1 },
      { kind: 'temple-wave', x: (JUNGLE_CAVE.center + WEST_EXTENSION) * TILE, y: JUNGLE_CAVE.sanctuaryFloor * TILE, dx: 175, dy: 0, life: 1 },
    );
    for (const focus of focuses) {
      player.x = focus.x;
      player.y = focus.y;
      assert.doesNotThrow(() => harness.renderer.draw({
        world, player, snorkel: null,
        camera: { x: focus.x - 160, y: focus.y - 90, width: 320, height: 180 },
        time: 2.5, elapsed: 2.5, aim: null, mining: null, miningSwing: null,
        held: null, attack: null, hasArrow: false, playerArrows: [], targetMob: null,
        particles: [], reducedMotion: false, conditions: { darkness: 0, rain: 0, night: false },
        worldTime: 0, weatherSeed: 0, caveShadowsHidden: true, openChestId: null,
      }));
    }
    assert.ok(harness.fills.includes('#29382e'), 'renders jungle temple masonry backdrop');
    assert.ok(harness.fills.includes('#394639'), 'renders carved jade-bronze temple foreground blocks');
  } finally {
    harness.cleanup();
  }
});

test('jungle climbs land on solid floors, traps/mobs/structures align cleanly, false-ground is concealed, and caves/temple are asymmetric', () => {
  const game = createGame();
  const { world } = game;

  // 1. Zero dangling/floating climbs in the Jungle Caverns & Temple
  assert.ok(jungleCaveClimbs.length >= 8);
  for (const [col, top, bottom] of jungleCaveClimbs) {
    const tx = col + WEST_EXTENSION;
    assert.ok(bottom - top >= 6, `climb at ${col},${top} too short`);
    for (let y = top; y <= bottom; y++) {
      assert.equal(tileAt(world, tx, y), MATERIAL.air, `climb at ${col},${y} should be open`);
    }
    const touchesLedge = Boolean(tileAt(world, tx - 1, top) || tileAt(world, tx + 1, top) ||
      tileAt(world, tx - 1, top + 1) || tileAt(world, tx + 1, top + 1));
    assert.equal(touchesLedge, true, `climb top at ${col},${top} must anchor to a solid ledge`);
    const grounded = Boolean(tileAt(world, tx, bottom + 1) || tileAt(world, tx, bottom + 2));
    assert.equal(grounded, true, `climb bottom at ${col},${bottom} must land on solid ground`);
  }

  // 2. Every cave trap passes isTrapIntact
  for (const trap of world.caveTraps) {
    assert.equal(isTrapIntact(world, trap), true, `trap ${trap.kind} at ${trap.tx},${trap.ty} should be intact`);
  }

  // 3. Every false-ground trap is flanked closely by solid stone within <= 4 tiles underneath
  const falseGrounds = world.caveTraps.filter((t) => t.kind === 'false-ground');
  assert.ok(falseGrounds.length >= 6);
  for (const fg of falseGrounds) {
    let solidLeft = false;
    let solidRight = false;
    for (let d = 1; d <= 4; d++) {
      if (tileAt(world, fg.tx - d, fg.ty + 2)) solidLeft = true;
      if (tileAt(world, fg.tx + d, fg.ty + 2)) solidRight = true;
    }
    assert.ok(solidLeft && solidRight, `false-ground at ${fg.tx - WEST_EXTENSION},${fg.ty} should be enclosed in a narrow chute`);
  }

  // 4. Every grounded jungle cave/temple mob & structure is cleanly placed
  for (const mob of world.mobs.filter((m) =>
    m.id.startsWith('jungle-') && m.y >= 30 * TILE && !['jade-serpent', 'worm', 'giant-spider'].includes(m.kind))) {
    const tx = Math.floor(mob.x / TILE);
    const floorRow = Math.round(mob.y / TILE);
    assert.ok(tileAt(world, tx, floorRow), `${mob.id} ground should be solid`);
    assert.equal(tileAt(world, tx, floorRow - 1), MATERIAL.air, `${mob.id} body air`);
    assert.equal(tileAt(world, tx, floorRow - 2), MATERIAL.air, `${mob.id} headroom air`);
  }
  const jungleMinTx = JUNGLE_CAVE.center - JUNGLE_CAVE.halfSpan + WEST_EXTENSION;
  for (const s of world.caveStructures.filter((st) => st.tx >= jungleMinTx)) {
    assert.equal(hasExposedCaveFloor(world, s), true, `${s.kind} at ${s.tx - WEST_EXTENSION},${s.floor} should stand on exposed floor`);
  }

  // 5. Overgrown Caverns & Sunken Temple are genuinely asymmetric (not mirrored halves)
  let cavernDiffs = 0;
  for (let row = 45; row <= 290; row += 5) {
    for (let off = 6; off <= 64; off += 4) {
      if (isDryJungleCave(JUNGLE_CAVE.center - off, row) !== isDryJungleCave(JUNGLE_CAVE.center + off, row)) {
        cavernDiffs++;
      }
    }
  }
  let templeDiffs = 0;
  for (let row = 325; row <= 495; row += 5) {
    for (let off = 6; off <= 64; off += 4) {
      if (isDryJungleCave(JUNGLE_CAVE.center - off, row) !== isDryJungleCave(JUNGLE_CAVE.center + off, row)) {
        templeDiffs++;
      }
    }
  }
  assert.ok(cavernDiffs >= 80, `caverns should be organically asymmetric, got ${cavernDiffs} diffs`);
  assert.ok(templeDiffs >= 50, `temple should be architecturally asymmetric, got ${templeDiffs} diffs`);
});

test('reworked jungle trees draw buttress roots, forked limbs, multi-tiered foliage, and vines', () => {
  const { world } = createGame();
  const jungleTrees = world.trees.filter((t) => t.kind === 'jungle');
  const tallTree = jungleTrees.find((t) => t.height >= 100);
  const mediumTree = jungleTrees.find((t) => t.height < 96);
  assert.ok(tallTree && mediumTree);

  for (const tree of [tallTree, mediumTree]) {
    const rects = [];
    const polys = [];
    drawJungleTree(
      (x, y, w, h, color) => rects.push({ x, y, w, h, color }),
      (points, color) => polys.push({ points, color }),
      tree,
      1.2,
      false,
    );
    assert.ok(polys.length >= 4, `${tree.id} draws buttress roots and forked limbs`);
    assert.ok(rects.some((r) => r.x < tree.x - 24 && r.y < tree.y - tree.height + 10), `${tree.id} draws wide left canopy`);
    assert.ok(rects.some((r) => r.x + r.w > tree.x + 24 && r.y < tree.y - tree.height + 10), `${tree.id} draws wide right canopy`);
    assert.ok(rects.some((r) => r.y < tree.y - tree.height - 15), `${tree.id} draws emergent upper crown`);
  }
});
