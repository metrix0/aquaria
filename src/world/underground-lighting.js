import { mineralFaces } from './dungeon-stone.js';
import { runeValue } from '../gameplay/runes.js';
import { DESERT, PYRAMIDS } from "./western-reaches.js";
import { ROOT_GROVE, GATEKEEPER_ARENA } from "./island-cave.js";
import { JUNGLE_BANYAN_HEART, JUNGLE_CAVE } from "./jungle-cave.js";
import { hasBackgroundWall } from "./atmosphere.js";
import { jungleVillageStructures } from "./jungle-village.js";
import { waterTempleBraziers } from "./water-temple.js";
import { WATER_TEMPLE_INTERIOR, WATER_TEMPLE_ZONE, coliseumSymbolLevel, sanctuaryBrazierLevel } from "./water-temple-interior.js";
import {
  activeGemGrowth,
  hasOpenFace,
  hasExposedCaveFloor,
  solidAt,
  tileAt,
  TILE_NEIGHBORS,
  worldTopRow,
} from "../world.js";
import { COLS, ROWS, TILE, WEST_EXTENSION, clamp } from "./generation.js";

const source = 72;
const playerLight = 36;
const playerLightFadeSeconds = 3;
const glowshroomPlayerLight = 68;
const mushroomLight = 46;
const openFalloff = 3;
const colorOpenFalloff = 6;
const rockFalloff = 10;
const colorRockFalloff = 12;
const reach = Math.ceil(source / openFalloff);
const size = reach * 2 + 1;
const NO_COLOR = Object.freeze({ r: 0, g: 0, b: 0, strength: 0 });
const amber = { level: 56, r: 245, g: 166, b: 85 };
const jade = { level: 58, r: 83, g: 216, b: 191 };
const desertLights = [
  [DESERT.wreck-11, 25, amber], [DESERT.wreck+15, 24, amber],
  ...PYRAMIDS.flatMap((x, i) => [
    [x-22, 33, amber], [x+5, 18, amber], [x+21, 33, i ? jade : amber],
    [x-7, 41, i ? jade : amber], [x-30, 48, jade], [x, 49, jade], [x+40, 48, jade],
  ]),
];
const TIDE_STONE_LIGHT = { level: 44, r: 98, g: 184, b: 165 };

const MUSHROOM_LIGHT = Object.freeze({
  level: mushroomLight,
  r: 83,
  g: 185,
  b: 188,
  color: "#53b9bc",
});
const GROVE_SHAFT_LIGHT = Object.freeze({
  level: source,
  r: 155,
  g: 224,
  b: 176,
  color: "#9be0b0",
});
const BANYAN_HEART_LIGHT = Object.freeze({
  level: 58,
  r: 120,
  g: 235,
  b: 168,
  color: "#78eba8",
});
const GLOWSHROOM_TORCH_LIGHT = Object.freeze({
  level: 56,
  r: 107,
  g: 227,
  b: 220,
  color: "#6be3dc",
});

const LAMP_LIGHT = Object.freeze({
  level: 46,
  r: 240,
  g: 178,
  b: 105,
  color: "#f0b269",
  offsetX: -7,
  offsetY: -20,
  radius: TILE * 4.5,
  alpha: 0.22,
});
const JUNGLE_TORCH_LIGHT = Object.freeze({
  level: 48,
  r: 232,
  g: 141,
  b: 58,
  color: "#e88d3a",
  offsetX: 0,
  offsetY: -29,
  radius: TILE * 5,
  alpha: 0.24,
});
const CULT_TORCH_LIGHT = Object.freeze({
  level: 52,
  r: 98,
  g: 217,
  b: 150,
  color: "#62d996",
  offsetX: 0,
  offsetY: -29,
  radius: TILE * 5.5,
  alpha: 0.26,
});
const CULT_IDOL_LIGHT = Object.freeze({
  level: 68,
  r: 110,
  g: 244,
  b: 178,
  color: "#6ef4b2",
  offsetX: 0,
  offsetY: -43,
  radius: TILE * 7.5,
  alpha: 0.32,
});
const JUNGLE_BLOOM_LIGHT = Object.freeze({
  level: 44,
  r: 122,
  g: 226,
  b: 148,
  color: "#7ae294",
  offsetX: 0,
  offsetY: -14,
  radius: TILE * 4.5,
  alpha: 0.24,
});
const TEMPLE_BRAZIER_LIGHT = Object.freeze({
  level: 58,
  r: 104,
  g: 232,
  b: 162,
  color: "#68e8a2",
  offsetX: 0,
  offsetY: -30,
  radius: TILE * 6,
  alpha: 0.28,
});

function withTorchFlicker(base, structure, time) {
  if (!time) return base;
  const seed = (structure.tx ?? 0) * 1.7 + (structure.floor ?? 0) * 2.3;
  const wave =
    Math.sin(time * 9.5 + seed) * 0.65 +
    Math.sin(time * 17.3 + seed * 1.9) * 0.35;
  return {
    ...base,
    level: Math.max(1, Math.round(base.level + wave * 2.5)),
    radius: base.radius * (1 + wave * 0.05),
    alpha: Math.max(0.05, base.alpha + wave * 0.025),
  };
}

const GEM_LIGHTS = Object.freeze({
  'yellow-gem': { level: 47, r: 255, g: 222, b: 65, offsetX: 0, offsetY: -9, radius: TILE * 3.5, alpha: .32 },
  'orange-gem': { level: 49, r: 255, g: 122, b: 36, offsetX: 0, offsetY: -16, radius: TILE * 3.75, alpha: .34 },
});

export function gemLightSources(world, bounds) {
  const { left = -Infinity, right = Infinity, top = -Infinity, bottom = Infinity } = bounds ?? {};
  return (world.items ?? []).filter(gem => gem.kind === 'gem-growth' &&
    gem.tx >= left && gem.tx <= right && gem.floor >= top && gem.floor <= bottom &&
    activeGemGrowth(world, gem)).map(gem => ({ tx: gem.tx, floor: gem.floor,
      ty: gem.floor - Math.max(1, Math.ceil(gem.height * .55 / TILE)),
      emitter: { ...GEM_LIGHTS[gem.gem], offsetX: gem.x - (gem.tx + .5)*TILE,
        offsetY: -gem.height * .55, radius: GEM_LIGHTS[gem.gem].radius + (gem.width - 1)*TILE*.35 } }));
}

export const FIREPLACE_LIGHT = Object.freeze({
  level: 56,
  r: 244,
  g: 156,
  b: 68,
  color: "#f49c44",
  offsetX: 0,
  offsetY: -8,
  radius: TILE * 6,
  alpha: 0.3,
});

export const WATER_TEMPLE_LIGHT = Object.freeze({
  level: 46,
  r: 78,
  g: 226,
  b: 212,
  color: "#4ee2d4",
  offsetX: 0,
  offsetY: -18,
  radius: TILE * 5,
  alpha: 0.28,
});

/** Enumerate aqua brazier lights illuminating the sunken Water Temple sanctuary and big door. */
export function waterTempleLightSources(world, time = 0) {
  if (!world) return [];
  const sources = [];
  const braziers = world.zone === 'water-temple' ? (world.braziers ?? []) : waterTempleBraziers.map(b => ({ ...b, tx: b.column + WEST_EXTENSION }));
  for (const { tx, floor, main } of braziers) {
    const ty = floor - 1;
    if (!tileAt(world, tx, floor) || tileAt(world, tx, ty)) continue;
    const intensity = world.zone === 'water-temple' ? sanctuaryBrazierLevel(world, tx) : 1;
    if (intensity <= 0) continue;
    const raw = main ? WATER_TEMPLE_LIGHT : { ...WATER_TEMPLE_LIGHT, level: 34, radius: TILE * 3.5, alpha: 0.22 };
    const base = { ...raw, level: Math.max(1, Math.round(raw.level * intensity)), radius: raw.radius * intensity, alpha: raw.alpha * intensity };
    sources.push({
      tx,
      ty,
      floor,
      emitter: time ? withTorchFlicker(base, { tx, floor }, time * 0.5) : base,
    });
  }
  if (world.zone === 'water-temple') {
    const colCenter = WATER_TEMPLE_INTERIOR.coliseumStartCol + Math.floor(WATER_TEMPLE_INTERIOR.coliseumCols / 2);
    const symbolRow = WATER_TEMPLE_INTERIOR.lowerRowOffset + 7;
    const emblemLights = [
      { id: 'warden', tx: colCenter - 12, r: 232, g: 174, b: 136, color: '#e8ae88' },
      { id: 'wayfarer', tx: colCenter, r: 180, g: 221, b: 161, color: '#b4dda1' },
      { id: 'scholar', tx: colCenter + 12, r: 206, g: 175, b: 242, color: '#ceaff2' },
    ];
    // A champion carries the light of its own crest between the braziers.
    for (const mob of world.mobs ?? []) {
      if (!(mob.health > 0) || mob.respawn > 0 || !mob.kind?.startsWith('false-')) continue;
      const emblem = emblemLights.find(light => mob.kind === 'false-' + light.id);
      if (!emblem) continue;
      const tx = Math.floor(mob.x / TILE);
      const ty = Math.floor((mob.y - 26) / TILE);
      const charging = mob.windup > 0 || mob.leaping;
      sources.push({ tx, ty, floor: ty + 1, emitter: {
        r: emblem.r, g: emblem.g, b: emblem.b, color: emblem.color,
        offsetX: mob.x - (tx + .5) * TILE, offsetY: mob.y - 26 - (ty + 1) * TILE,
        level: charging ? 60 : 45, radius: TILE * 4, alpha: charging ? .26 : .15,
      } });
    }
    for (const emblem of emblemLights) {
      const intensity = coliseumSymbolLevel(world, emblem.id);
      if (intensity <= 0) continue;
      const base = {
        level: Math.max(1, Math.round(WATER_TEMPLE_LIGHT.level * intensity)),
        r: emblem.r,
        g: emblem.g,
        b: emblem.b,
        color: emblem.color,
        offsetX: 0,
        offsetY: 12,
        radius: WATER_TEMPLE_LIGHT.radius * intensity,
        alpha: 0.3 * intensity,
      };
      sources.push({
        tx: emblem.tx,
        ty: symbolRow,
        floor: symbolRow + 1,
        emitter: time ? withTorchFlicker(base, { tx: emblem.tx, floor: symbolRow + 1 }, time * 0.5) : base,
      });
    }
  }
  return sources;
}

// Actual terrain-propagated light, not a screen-space aura.
export function gatekeeperLightSources(world) {
  if (!world || (world.zone && world.zone !== 'overworld')) return [];
  const lights=[];
  const add=(x,y,level,hot=false)=>{
    lights.push({tx:Math.floor(x/TILE),ty:Math.floor(y/TILE),emitter:{
      level,r:255,g:hot?124:185,b:hot?55:105
    }});
  };
  const floor=GATEKEEPER_ARENA.floor*TILE;
  for(const [i,c] of [48,56,79,88].entries())
    add((c+WEST_EXTENSION+.5)*TILE,floor-[132,192,174,111][i]*.52,world.gatekeeperDefeated?30:49);
  for(const mob of world.mobs??[]) {
    if(mob.kind!=='gatekeeper'||mob.health<=0||!mob.awakened)continue;
    const hot=!!mob.gateEnraged;
    add(mob.x,mob.y-84,hot?72:65,hot);
    add(mob.x,mob.y-124,hot?56:45,hot);
    for(const side of [-1,1])add(mob.x+side*43,mob.y-90,hot?56:45,hot);
  }
  return lights;
}

/** Describe emitted cave light color and halo metadata for a cave structure. */
export function caveStructureLight(structure, time = 0) {
  if (!structure) return null;
  if (structure.kind === "lamp") return LAMP_LIGHT;
  if (structure.kind === "native-torch") {
    const base =
      (structure.floor ?? 0) >= JUNGLE_CAVE.templeStartRow
        ? CULT_TORCH_LIGHT
        : JUNGLE_TORCH_LIGHT;
    return withTorchFlicker(base, structure, time);
  }
  if (structure.kind === "jungle-bloom") return JUNGLE_BLOOM_LIGHT;
  if (structure.kind === "temple-brazier") return withTorchFlicker(TEMPLE_BRAZIER_LIGHT, structure, time);
  if (structure.kind === "cult-idol") return CULT_IDOL_LIGHT;
  return null;
}

/** Enumerate flickering warm firelight emitters for placed fireplaces and village campfires. */
export function fireplaceLightSources(world, time = 0) {
  if (!world) return [];
  const sources = [];
  for (const fire of world.fireplaces?.values() ?? []) {
    sources.push({ ...fire, emitter: withTorchFlicker(FIREPLACE_LIGHT, fire, time) });
  }
  for (const [, kind, column, floor] of jungleVillageStructures) {
    if (kind !== "campfire") continue;
    const tx = column + WEST_EXTENSION;
    const ty = floor - 1;
    if (!tileAt(world, tx, floor) || tileAt(world, tx, ty)) continue;
    sources.push({
      tx,
      ty,
      floor,
      emitter: withTorchFlicker(FIREPLACE_LIGHT, { tx, floor }, time),
    });
  }
  return sources;
}

export function caveAmbientAt(world, player, tx, ty) {
  if (!solidAt(world, tx, ty, player)) return 0.34;
  return hasOpenFace(world, tx, ty, player) ? 0.19 : 0;
}

/** Subterranean ambient visibility that deepens smoothly below upper cave tiers. */
export function undergroundAmbientAt(world, player, tx, ty) {
  const base = caveAmbientAt(world, player, tx, ty);
  if (base <= 0) return 0;
  const depthFactor = clamp((ty - 60) / 180, 0, 1);
  return base * (1 - depthFactor * 0.55);
}

/** Dedicated cave and underground BFS lightmap tracking both brightness and RGB color. */
export function createUndergroundLight() {
  let width = size;
  let height = size;
  let levels = new Uint8Array(size * size);
  let cells = new Uint8Array(levels.length);
  let queued = new Uint8Array(levels.length);
  let colorLevels = new Uint8Array(levels.length);
  let colorR = new Float32Array(levels.length);
  let colorG = new Float32Array(levels.length);
  let colorB = new Float32Array(levels.length);
  let colorWeight = new Float32Array(levels.length);
  let emitterLevels = new Uint8Array(levels.length);
  let emitterStamp = new Uint16Array(levels.length);
  let emitterInBfs = new Uint8Array(levels.length);
  const colorQueue = [];
  const colorBfs = [];
  const queue = [];
  const colorReach = Math.ceil(source / colorOpenFalloff);
  let stamp = 0;
  let left = 0;
  let top = 0;
  let viewport;
  let shelterProgress = 0;
  let lastShelterTime = null;
  let shelterWorld = null;

  function ensureCapacity(area) {
    if (area <= levels.length) return;
    levels = new Uint8Array(area);
    cells = new Uint8Array(area);
    queued = new Uint8Array(area);
    colorLevels = new Uint8Array(area);
    colorR = new Float32Array(area);
    colorG = new Float32Array(area);
    colorB = new Float32Array(area);
    colorWeight = new Float32Array(area);
    emitterLevels = new Uint8Array(area);
    emitterStamp = new Uint16Array(area);
    emitterInBfs = new Uint8Array(area);
    stamp = 0;
  }

  function isSolid(world, player, index) {
    if (!cells[index]) {
      const tx = left + (index % width);
      const ty = top + Math.floor(index / width);
      cells[index] = solidAt(world, tx, ty, player) ? 2 : 1;
    }
    return cells[index] === 2;
  }

  function lightCell(index, level) {
    if (level <= levels[index]) return;
    levels[index] = level;
    if (!queued[index]) {
      queue.push(index);
      queued[index] = 1;
    }
  }

  // A four-way light path needs at least this many steps to reach the view.
  function stepsToView(x, y) {
    if (!viewport) return 0;
    return Math.max(0, viewport.left - x, x - viewport.right + 1) +
      Math.max(0, viewport.top - y, y - viewport.bottom + 1);
  }

  function propagateColoredLight(
    world,
    player,
    startIndex,
    emitter,
    allowFromOrigin = false,
  ) {
    // Keep the original color margin for the glow masks sampled just offscreen.
    if (viewport) {
      const x = left + startIndex % width, y = top + Math.floor(startIndex / width);
      if (x < viewport.left - colorReach || x >= viewport.right + colorReach ||
          y < viewport.top - colorReach || y >= viewport.bottom + colorReach) return;
    }
    stamp += 1;
    if (stamp >= 65535) {
      emitterStamp.fill(0);
      stamp = 1;
    }
    colorQueue.length = 0;
    colorBfs.length = 0;
    emitterStamp[startIndex] = stamp;
    emitterLevels[startIndex] = emitter.level;
    emitterInBfs[startIndex] = 1;
    colorQueue.push(startIndex);
    colorBfs.push(startIndex);

    for (let head = 0; head < colorBfs.length; head++) {
      const index = colorBfs[head];
      emitterInBfs[index] = 0;
      const level = emitterLevels[index];
      if (level <= colorOpenFalloff) continue;
      const fromRock = isSolid(world, player, index);
      const x = index % width;
      const y = Math.floor(index / width);
      for (const [dx, dy] of TILE_NEIGHBORS) {
        if (x + dx < 0 || x + dx >= width || y + dy < 0 || y + dy >= height)
          continue;
        const neighbor = index + dy * width + dx;
        const intoRock = isSolid(world, player, neighbor);
        if ((head > 0 || !allowFromOrigin) && fromRock && !intoRock) continue;
        const next = level - (intoRock ? colorRockFalloff : colorOpenFalloff);
        if (next <= 0) continue;
        if (emitterStamp[neighbor] !== stamp) {
          emitterStamp[neighbor] = stamp;
          emitterLevels[neighbor] = next;
          emitterInBfs[neighbor] = 1;
          colorQueue.push(neighbor);
          colorBfs.push(neighbor);
        } else if (next > emitterLevels[neighbor]) {
          emitterLevels[neighbor] = next;
          if (!emitterInBfs[neighbor]) {
            emitterInBfs[neighbor] = 1;
            colorBfs.push(neighbor);
          }
        }
      }
    }

    for (const index of colorQueue) {
      const level = emitterLevels[index];
      if (level > colorLevels[index]) colorLevels[index] = level;
      const weight = level * level;
      colorR[index] += emitter.r * weight;
      colorG[index] += emitter.g * weight;
      colorB[index] += emitter.b * weight;
      colorWeight[index] += weight;
    }
  }

  function update(world, player, bounds = null, time = 0, elapsed = null) {
    const px = player.x / TILE;
    const py = (player.y + player.height / 2) / TILE;
    const playerTx = Math.floor(px);
    const playerTy = Math.floor(py);
    const playerFalloff = player.glowSeconds > 0 ? 2 : openFalloff;
    viewport = bounds;
    if (bounds) {
      // Brightness travels farther than color, especially with a glowshroom.
      const margin = Math.ceil(source / playerFalloff);
      left = Math.max(0, bounds.left - margin);
      top = Math.max(worldTopRow(world), bounds.top - margin);
      const right = Math.min(COLS, bounds.right + margin);
      const bottom = Math.min(ROWS, bounds.bottom + margin);
      width = Math.max(1, right - left);
      height = Math.max(1, bottom - top);
    } else {
      left = playerTx - reach;
      top = playerTy - reach;
      width = size;
      height = size;
    }
    const area = width * height;
    ensureCapacity(area);
    const centerX = playerTx - left;
    const centerY = playerTy - top;
    levels.fill(0, 0, area);
    cells.fill(0, 0, area);
    colorLevels.fill(0, 0, area);
    colorR.fill(0, 0, area);
    colorG.fill(0, 0, area);
    colorB.fill(0, 0, area);
    colorWeight.fill(0, 0, area);
    queue.length = 0;
    const offsetX = px - playerTx - 0.5;
    const offsetY = py - playerTy - 0.5;
    const dx = offsetX < 0 ? -1 : 1;
    const dy = offsetY < 0 ? -1 : 1;
    // Only the player's light fades; environmental emitters stay unchanged.
    // The temple has its own coordinate system. Overworld ground heights
    // would leave the lower sanctuary dark even with an active glowshroom.
    const inShelter = world.zone === WATER_TEMPLE_ZONE
      ? playerTy > WATER_TEMPLE_INTERIOR.upperFloorRow + 1
      : hasBackgroundWall(playerTx, playerTy) || solidAt(world, playerTx, playerTy - 1, player);
    if (elapsed === null || lastShelterTime === null || shelterWorld !== world || elapsed < lastShelterTime) {
      shelterProgress = Number(inShelter);
    } else {
      const step = (elapsed - lastShelterTime) / playerLightFadeSeconds;
      shelterProgress = clamp(shelterProgress + (inShelter ? step : -step), 0, 1);
    }
    lastShelterTime = elapsed;
    shelterWorld = world;
    const playerSource = Math.round(
      Math.max(player.glowSeconds > 0 ? glowshroomPlayerLight : playerLight, playerLight+runeValue(player.runes,'glimmer')) * shelterProgress,
    );
    const seed = (x, y) => {
      const sx = centerX + x;
      const sy = centerY + y;
      if (sx < 0 || sy < 0 || sx >= width || sy >= height) return;
      lightCell(
        sy * width + sx,
        playerSource -
          Math.round(
            playerFalloff * (Math.abs(offsetX - x) + Math.abs(offsetY - y)),
          ),
      );
    };
    if (playerSource > 0 && centerX >= 0 && centerX < width && centerY >= 0 && centerY < height) {
      const center = centerY * width + centerX;
      seed(0, 0);
      const openX =
        centerX + dx >= 0 &&
        centerX + dx < width &&
        !isSolid(world, player, center + dx);
      const openY =
        centerY + dy >= 0 &&
        centerY + dy < height &&
        !isSolid(world, player, center + dy * width);
      if (openX) seed(dx, 0);
      if (openY) seed(0, dy);
      if (
        (openX || openY) &&
        centerX + dx >= 0 &&
        centerX + dx < width &&
        centerY + dy >= 0 &&
        centerY + dy < height &&
        !isSolid(world, player, center + dx + dy * width)
      ) {
        seed(dx, dy);
      }
      if (player.glowSeconds > 0 && !isSolid(world, player, center)) {
        const level = Math.round(GLOWSHROOM_TORCH_LIGHT.level * shelterProgress);
        if (level > 0) propagateColoredLight(world, player, center, { ...GLOWSHROOM_TORCH_LIGHT, level });
      }
    }

    for (const mushroom of world.caveMushrooms) {
      const x = mushroom.tx - left;
      const y = mushroom.floor - 1 - top;
      if (
        x < 0 ||
        y < 0 ||
        x >= width ||
        y >= height ||
        !hasExposedCaveFloor(world, mushroom)
      )
        continue;
      const startIndex = y * width + x;
      lightCell(startIndex, mushroomLight);
      if (!isSolid(world, player, startIndex)) {
        propagateColoredLight(world, player, startIndex, MUSHROOM_LIGHT);
      }
    }

    for (const gem of gemLightSources(world, { left, right: left + width - 1, top, bottom: top + height })) {
      const x = gem.tx - left, y = gem.ty - top;
      if (y < 0 || y >= height) continue;
      const index = y * width + x;
      lightCell(index, gem.emitter.level);
      propagateColoredLight(world, player, index, gem.emitter);
    }

    for (const rune of world.runes?.values() ?? []) {
      if (rune.receipt) continue;
      const x = Math.floor(rune.x / TILE) - left;
      const y = Math.floor((rune.y - rune.height + 25) / TILE) - top;
      if (x < 0 || x >= width || y < 0 || y >= height) continue;
      const index = y * width + x;
      if (isSolid(world, player, index)) continue;
      lightCell(index, TIDE_STONE_LIGHT.level);
      propagateColoredLight(world, player, index, TIDE_STONE_LIGHT);
    }

    for (const lamp of world.caveStructures ?? []) {
      const x = lamp.tx - left;
      let y = lamp.floor - 2 - top;
      if (x < 0 || x >= width || y < -1 || y >= height) continue;
      const emitter = caveStructureLight(lamp, time);
      if (!emitter || !hasExposedCaveFloor(world, lamp)) continue;
      if (y < 0 || y >= height || isSolid(world, player, y * width + x)) {
        const lower = lamp.floor - 1 - top;
        if (
          lower < 0 ||
          lower >= height ||
          isSolid(world, player, lower * width + x)
        )
          continue;
        y = lower;
      }
      const startIndex = y * width + x;
      lightCell(startIndex, emitter.level);
      propagateColoredLight(world, player, startIndex, emitter);
    }

    for (const fire of fireplaceLightSources(world, time)) {
      const x = fire.tx - left;
      const y = fire.ty - top;
      if (x < 0 || x >= width || y < 0 || y >= height) continue;
      const startIndex = y * width + x;
      lightCell(startIndex, fire.emitter.level);
      for (const [dx, dy] of TILE_NEIGHBORS) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || nx >= width || ny < 0 || ny >= height) continue;
        const neighbor = ny * width + nx;
        if (!isSolid(world, player, neighbor)) {
          lightCell(neighbor, fire.emitter.level - playerFalloff);
        }
      }
      propagateColoredLight(world, player, startIndex, fire.emitter, true);
    }

    for (const brazier of [...waterTempleLightSources(world, time), ...gatekeeperLightSources(world)]) {
      const x = brazier.tx - left;
      const y = brazier.ty - top;
      if (x < 0 || x >= width || y < 0 || y >= height || isSolid(world, player, y * width + x)) continue;
      const startIndex = y * width + x;
      lightCell(startIndex, brazier.emitter.level);
      propagateColoredLight(world, player, startIndex, brazier.emitter);
    }

    if (!world.grid && left < WEST_EXTENSION + 184 && left + width > WEST_EXTENSION - 32 &&
        top < 625 && top + height > 439) {
      const mineralLight = (tx, ty, level) => {
        const x = tx - left, y = ty - top;
        if (x < 0 || y < 0 || x >= width || y >= height) return;
        const i = y * width + x;
        if (isSolid(world, player, i)) return;
        lightCell(i, level);
        propagateColoredLight(world, player, i, { ...GEM_LIGHTS['orange-gem'], level });
      };
      // The larger fans light their recess and the stone lip beneath.
      // Keep the approach's small cracks dim and respect placed blocks.
      for (const [column, row, level] of mineralFaces) {
        mineralLight(WEST_EXTENSION + column, row, level + Math.max(0, Math.round((level - 30) * .55)));
      }
      if (top + height > 590) {
        for (const mob of world.mobs ?? []) {
          if (mob.kind !== 'geode-maw' || !(mob.health > 0)) continue;
          mineralLight(Math.floor(mob.x / TILE), Math.floor(mob.y / TILE) - 2,
            mob.windup > 0 ? 58 : mob.mawHot ? 52 : mob.awakened ? 46 : 38);
        }
      }
    }

    if (!world.grid && left <= WEST_EXTENSION + DESERT.east && top < 67) {
      for (const [column, row, emitter] of desertLights) {
        const x = column + WEST_EXTENSION - left, y = row - top;
        if (x < 0 || x >= width || y < 0 || y >= height) continue;
        const index = y * width + x;
        if (isSolid(world, player, index)) continue;
        lightCell(index, emitter.level);
        propagateColoredLight(world, player, index, emitter);
      }
    }

    for (const [dx, rise] of [
      [-11, 6],
      [-7, 13],
      [-3, 4],
      [0, 19],
      [4, 10],
      [9, 15],
      [12, 4],
    ]) {
      const x = ROOT_GROVE.column + WEST_EXTENSION + dx - left;
      const y = ROOT_GROVE.floor - rise - top;
      if (
        x < 0 ||
        y < 0 ||
        x >= width ||
        y >= height ||
        isSolid(world, player, y * width + x)
      )
        continue;
      const startIndex = y * width + x;
      lightCell(startIndex, source);
      propagateColoredLight(world, player, startIndex, GROVE_SHAFT_LIGHT);
    }

    for (const [dx, rise] of [
      [-6, 10],
      [0, 18],
      [6, 12],
      [2, 5],
    ]) {
      const x = JUNGLE_BANYAN_HEART.column + WEST_EXTENSION + dx - left;
      const y = JUNGLE_BANYAN_HEART.floor - rise - top;
      if (
        x < 0 ||
        y < 0 ||
        x >= width ||
        y >= height ||
        isSolid(world, player, y * width + x)
      )
        continue;
      const startIndex = y * width + x;
      lightCell(startIndex, BANYAN_HEART_LIGHT.level);
      propagateColoredLight(world, player, startIndex, BANYAN_HEART_LIGHT);
    }

    for (let start = 0; start < queue.length; start++) {
      const index = queue[start];
      queued[index] = 0;
      const level = levels[index];
      if (level <= playerFalloff) continue;
      const x = index % width;
      const y = Math.floor(index / width);
      if (stepsToView(left + x, top + y) * playerFalloff >= level) continue;
      const fromRock = isSolid(world, player, index);
      for (const [dx, dy] of TILE_NEIGHBORS) {
        if (x + dx < 0 || x + dx >= width || y + dy < 0 || y + dy >= height)
          continue;
        const neighbor = index + dy * width + dx;
        const intoRock = isSolid(world, player, neighbor);
        // Rock carries a soft glow without lighting a disconnected chamber on its far side.
        if (!fromRock || intoRock)
          lightCell(neighbor, level - (intoRock ? rockFalloff : playerFalloff));
      }
    }
  }

  function at(tx, ty) {
    const x = tx - left;
    const y = ty - top;
    if (x < 0 || x >= width || y < 0 || y >= height) return 0;
    const level = levels[y * width + x] / source;
    return level * level * (3 - 2 * level);
  }

  function colorAt(tx, ty) {
    const x = tx - left;
    const y = ty - top;
    if (x < 0 || x >= width || y < 0 || y >= height) return NO_COLOR;
    const index = y * width + x;
    const weight = colorWeight[index];
    if (!weight) return NO_COLOR;
    const level = colorLevels[index] / source;
    return {
      r: Math.round(colorR[index] / weight),
      g: Math.round(colorG[index] / weight),
      b: Math.round(colorB[index] / weight),
      strength: level * level * (3 - 2 * level),
    };
  }

  function resetShelter() {
    lastShelterTime = null;
  }

  return { update, at, colorAt, resetShelter };
}
