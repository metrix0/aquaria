import { drawGemGrowth } from './gem-growth-art.js';
import { createRaftWakePainter } from "./raft-wake-art.js";
import { oceanWave, raftVisualMotion, raftSailRow } from "./raft-motion-art.js";
import { drawRaftWind, drawRaftLeak, drawWindPennant } from "./raft-weather-art.js";
import { sailRaised, raftWindStatus } from "./gameplay/raft-weather.js";
import { drawBoneParasite } from "./bone-parasite-art.js";
import { drawCoralLung, drawCoralLungGlow } from './coral-lung-art.js';
import { coralLungIntact } from './world/coral-lungs.js';
import { ghostHandReach } from './gameplay/enemies/wreck-ghost.js';
import { drawCoralRuin, drawCoralDial } from "./coral-puzzle-art.js";
import { drawOceanLandmark, landmarkPixelPainter } from "./ocean-landmark-art.js";
import { CORAL_OPEN_ID, coralWallColumn, coralWallBounds, coralMarksFor, CORAL_RUIN_RADIUS } from "./world/ocean-layout.js";
import { drawRootGrove } from './root-grove-art.js';
import { drawRootBind, drawRootTrail, rootBindPose } from './root-ring-art.js';
import { drawElementalProjectile, drawElementalImpact, drawFrozenMob } from './elemental-spell-art.js';
import { drawCaveStructure } from "./cave-structure-art.js";
import { JUNGLE_CAVE_STRUCTURE_KINDS, drawJungleBanyanHeart, drawJungleWallGlyphs, jungleStructureBounds } from "./jungle-cave-art.js";
import { drawCannibal, drawJungleVillageStructure, drawMonolithSlowEffect, drawNativeShaman } from "./jungle-village-art.js";
import { isMonolithIntact } from "./gameplay/jungle-monolith.js";
import { drawJungleTree } from "./jungle-tree-art.js";
import { drawGiantSpider, drawJadeSerpent, drawPlayerWebOverlay, drawTempleGuardian, drawTemplePriest, drawTribalBrute } from "./jungle-enemy-art.js";
import { JUNGLE_BANYAN_HEART, JUNGLE_CAVE, JUNGLE_DEEPSTONE_ROW, isDryJungleCave, isInJungleCaveRegion, isJungleTempleMasonry, jungleMossProgress, jungleScriptureProgress } from "./world/jungle-cave.js";
import { jungleVillageStructures } from "./world/jungle-village.js";
import { flameJetPhase, isTrapIntact, sawTrapPosition, swingHead } from "./gameplay/cave-traps.js";
import {
  ISLAND_DEEPSTONE_ROW, ROOT_GROVE, groveMossDistance, groveGroundGrowth, inRootGrove, isGrovePool,
  isDryIslandCave,
  isDungeonMasonry,
} from "./world/island-cave.js";
import { drawCaveEnemy } from "./cave-enemy-art.js";
import { drawCannonballs, drawPirateBlasts, drawPirateCaptain, drawPirateShip, drawPirateSkeleton } from "./pirate-art.js";
import { drawCaveAmbienceMob } from './cave-ambient-art.js';
import { createCharacterRenderer } from "./character.js";
import { MATERIAL, ORE_MATERIALS } from "./content.js";
import { jellyfishShockRadius } from "./gameplay/enemies/jellyfish.js";
import { drawGatekeeper, drawGatekeeperArena, drawGatekeeperGrab } from "./gatekeeper-art.js";
import { drawFalseWarden, drawFalseWardenOverlay } from "./false-warden-art.js";
import { drawFalseScholar } from "./false-scholar-art.js";
import { KRAKEN_MOUTH, KRAKEN_DEATH_DURATION, KRAKEN_GRAB_WINDUP, KRAKEN_TENTACLE_ROOT } from "./gameplay/enemies/kraken.js";
import { INK_CLOUD_DURATION } from "./gameplay/kraken-heart.js";
import { caveEnemySpecs, jungleEnemySpecs, mobSpec } from "./gameplay/mobs.js";
import { playerHeadInWater, playerInWater } from "./gameplay/player.js";
import { createHelmetWreckArt } from "./helmet-wreck-art.js";
import { ITEMS } from "./inventory.js";
import {
  TILE_NEIGHBORS,
  activeTent,
  hasExposedCaveFloor,
  activeGemGrowth,
  hasOpenFace,
  isDoorOpen,
  isTreeStanding,
  tileAt,
  waterTileAt,
  worldCols,
  worldRows,
  worldTopRow,
  worldWaterRow,
} from "./world.js";
import { DOME_ORB_TELEPORT_SECONDS, WATER_TEMPLE_INTERIOR, WATER_TEMPLE_ZONE, templeVictoryLightLevel } from "./world/water-temple-interior.js";
import { drawClassChamber } from "./class-chamber-art.js";
import {
  COLS,
  JUNGLE_FADE_START_COLUMN,
  JUNGLE_ISLAND,
  ROWS,
  TILE,
  WATER,
  WATER_ROW,
  WEST_EXTENSION,
  clamp,
  isDeepstoneAt,
  firstCaveRockVariant,
  undergroundRockVariant,
  undergroundRockBlendAt,
  groundAt,
  noise,
} from "./world/generation.js";
import { createShipwreckArt } from "./shipwreck-art.js";
import { createWaterTempleArt } from "./water-temple-art.js";
import { waterTempleStoneAt, waterTempleFoundationTop } from "./world/water-temple.js";
import { birdFlightAt } from "./world/birds.js";
import { HELMET_WRECK_COLUMN } from "./world/shipwreck.js";
import { createSurfaceLight } from "./world/lighting.js";
import {
  caveStructureLight,
  createUndergroundLight as createCaveLight,
  fireplaceLightSources,
  gemLightSources,
  waterTempleLightSources,
  undergroundAmbientAt,
} from "./world/underground-lighting.js";
import { atmosphereTint, auroraWorldX, auroraBloomWorldX, hasBackgroundWall, nightShadeAlpha } from "./world/atmosphere.js";
import { lightningAt, lightningAnchor, distantThunderAt } from "./lightning.js";
import { visibleMeteors } from "./world/meteors.js";

const woodPalette = ["#85604c", "#bc8b62", "#513a3b", "#e3ae72"];

const palettes = {
  [MATERIAL.sand]: ["#c6a56e", "#e0be84", "#9c7a56", "#f0c88b"],
  [MATERIAL.stone]: ["#2f4858", "#3e5b63", "#263b51", "#6d8884"],
  [MATERIAL.deepstone]: ["#262b45", "#42465f", "#1c2138", "#666987"],
  [MATERIAL.reef]: ["#436b6e", "#608781", "#315563", "#8eb096"],
  [MATERIAL.wood]: woodPalette,
  [MATERIAL.workbench]: woodPalette,
  [MATERIAL.cauldron]: ["#343b43","#6c7880","#232b36","#a4c676"],
  [MATERIAL.fireplace]: ["#414f55", "#627379", "#2b363b", "#f09c46"],
  [MATERIAL.bedrock]: ["#192b3e", "#24374a", "#111d2f", "#35485a"],
  [MATERIAL.copper]: ["#35464d", "#bc7659", "#704d4b", "#efae7c"],
  [MATERIAL.iron]: ["#38484f", "#9baaa4", "#586970", "#dde3c9"],
  [MATERIAL.cobalt]: ["#262e52", "#788ae9", "#434f99", "#bdceff"],
  [MATERIAL.yellowGem]: ["#35464d", "#e7c742", "#8e681d", "#fff4ad"],
  [MATERIAL.orangeGem]: ["#262e52", "#ef873c", "#a74524", "#ffd09a"],
  [MATERIAL.soil]: ["#6f594e", "#8e6b51", "#513f46", "#ab8056"],
};

const firstCaveTilePalettes = {
  slate: ["#293c49", "#4a626a", "#1c2f40", "#7a8d90"],
  gravel: ["#49585a", "#79847c", "#35454c", "#a1aaa0"],
  earth: ["#514b43", "#766356", "#373e41", "#a18a6b"],
};
// Keep the slate variant in foreground rock, but never paint dark slate squares
// on background walls. The remaining wall patches stay close to base stone.
const firstCaveWallPalettes = {
  gravel: [colorPair("#30383c", "#344e3d"), colorPair("#252f35", "#293f32"), colorPair("#424d4e", "#566d4b")],
  earth: [colorPair("#35383a", "#374b3b"), colorPair("#2a2e35", "#2b3d31"), colorPair("#484b4d", "#5e6b4c")],
};
const undergroundTilePalettes = {
  shale: ["#283147", "#455066", "#20283c", "#65768a"],
  strata: ["#2c2d46", "#49495f", "#24243b", "#6a6b84"],
};
const undergroundWallPalettes = {
  shale: ["#282b3c", "#222334", "#3b4050"],
  strata: ["#2b293c", "#252235", "#41394f"],
};
const jungleCaveTilePalettes = {
  loam: ["#4e4234", "#705c44", "#342b23", "#9b845c"],
  mossrock: ["#36493a", "#567052", "#233329", "#7ea06e"],
  ochre: ["#544139", "#785c49", "#372825", "#a37b59"],
};
const jungleCaveWallPalettes = {
  loam: ["#342c24", "#27201b", "#4f4335"],
  mossrock: ["#273b2d", "#1d2d23", "#3b5941"],
  ochre: ["#382a25", "#291e1b", "#544036"],
};
const jungleTempleTilePalette = ["#394639", "#5a6d53", "#232d25", "#a19358"];

function jungleCaveRockVariant(tx, ty) {
  const column = tx - WEST_EXTENSION;
  const coarse = noise(Math.floor(column / 5), Math.floor(ty / 4), 607);
  const fine = noise(column, ty, 613);
  const grain = coarse * 0.72 + fine * 0.28;
  if (grain > 0.64) return "mossrock";
  if (grain < 0.34) return "ochre";
  return "loam";
}

const caveWallFadeDepth = 10;
const firstCaveRows = Array.from({ length: COLS }, (_, x) => {
  const ground = groundAt(x);
  return ground < WATER_ROW ? ground + 1 : ground;
});

const glowCoralBranches = [
  [
    [0, 0],
    [-1, -10],
    [1, -19],
    [-1, -29],
    [2, -40],
    [0, -48],
  ],
  [
    [-1, -8],
    [-10, -13],
    [-14, -22],
    [-13, -30],
  ],
  [
    [-10, -13],
    [-19, -17],
    [-22, -24],
  ],
  [
    [1, -14],
    [10, -19],
    [15, -27],
    [15, -36],
  ],
  [
    [10, -19],
    [21, -22],
    [23, -29],
  ],
  [
    [-1, -27],
    [-8, -33],
    [-9, -41],
  ],
  [
    [1, -36],
    [8, -41],
    [9, -46],
  ],
];

const coralColors = [
  ["#7e4268", "#b0667d", "#da9292"],
  ["#39797e", "#64a394", "#97c7ab"],
  ["#786080", "#a68aa0", "#d3a8a4"],
  ["#74674e", "#a08a61", "#d5ab78"],
];

const fishColors = [
  ["#9c7a56", "#d5ab78", "#f0c88b", "#39797e"],
  ["#315563", "#64a394", "#97c7ab", "#efc27e"],
  ["#7e4268", "#b0667d", "#da9292", "#f0c88b"],
  ["#263b51", "#436b6e", "#8bdfd0", "#f8dca5"],
  ["#6b3c38", "#db7754", "#f6bd81", "#f8e6b2"],
  ["#444974", "#7c8dd4", "#bcc9f4", "#e8d5ff"],
  ["#336354", "#78b87c", "#c6dba0", "#32635d"],
  ["#344e6b", "#8cb8c7", "#e1e9df", "#416d92"],
];

const crabColors = [
  ["#7e4268", "#bc775a", "#df9b6b"],
  ["#85604c", "#c09662", "#e3ae72"],
  ["#513a3b", "#b0667d", "#da9292"],
];

// World tile column (matching HUD x) where the eastern ocean begins fading to jungle green.
export const OCEAN_GREEN_FADE_START_COLUMN = 1970;
export const OCEAN_GREEN_FADE_END_COLUMN = OCEAN_GREEN_FADE_START_COLUMN + 48;
const JUNGLE_FADE_START_X = OCEAN_GREEN_FADE_START_COLUMN * TILE;
const JUNGLE_FADE_END_X = OCEAN_GREEN_FADE_END_COLUMN * TILE;
const OCEAN_BLUE_STOPS = [
  [0, "#307e83"],
  [0.1, "#236a77"],
  [0.24, "#1a4b65"],
  [0.49, "#12364e"],
  [1, "#081927"],
];
const OCEAN_JUNGLE_STOPS = [
  [0, "#2f8a57"],
  [0.1, "#257348"],
  [0.24, "#1b5938"],
  [0.49, "#123e28"],
  [1, "#081e15"],
];
const TINT_BLUE_STOPS = [
  [0, "#183d4e07"],
  [0.36, "#0a30422b"],
  [1, "#06152666"],
];
const TINT_JUNGLE_STOPS = [
  [0, "#184f2c08"],
  [0.36, "#0d3c222e"],
  [1, "#061f1266"],
];

function parseHexColor(hex) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  const a = hex.length >= 9 ? parseInt(hex.slice(7, 9), 16) : 255;
  return [r, g, b, a];
}

function toHexByte(value) {
  return clamp(Math.round(value), 0, 255).toString(16).padStart(2, "0");
}

function colorPair(blueHex, jungleHex) {
  return {
    blueHex,
    jungleHex,
    blue: parseHexColor(blueHex),
    jungle: parseHexColor(jungleHex),
  };
}

function mixPair({ blueHex, jungleHex, blue, jungle }, t) {
  if (t <= 0) return blueHex;
  if (t >= 1) return jungleHex;
  const r = toHexByte(blue[0] + (jungle[0] - blue[0]) * t);
  const g = toHexByte(blue[1] + (jungle[1] - blue[1]) * t);
  const b = toHexByte(blue[2] + (jungle[2] - blue[2]) * t);
  if (blue[3] === 255 && jungle[3] === 255) return `#${r}${g}${b}`;
  const a = toHexByte(blue[3] + (jungle[3] - blue[3]) * t);
  return `#${r}${g}${b}${a}`;
}

// Cache the gradient palettes once; terrain tiles reuse these during rendering.
const ROCK_GRADIENT_STEPS = 48;
const rockGradientPalettes = Array.from({ length: ROCK_GRADIENT_STEPS + 1 }, (_, index) =>
  palettes[MATERIAL.stone].map((hex, part) =>
    mixPair(colorPair(hex, palettes[MATERIAL.deepstone][part]), index / ROCK_GRADIENT_STEPS)));
const rockRimGradient = colorPair("#657a7d", "#6a587d");

function jungleMixAt(worldX) {
  const raw = clamp((worldX - JUNGLE_FADE_START_X) / (JUNGLE_FADE_END_X - JUNGLE_FADE_START_X), 0, 1);
  return raw * raw * (3 - 2 * raw);
}

const BAND_COLOR_PAIRS = [
  colorPair("#2c7180a8", "#297a4ca8"),
  colorPair("#245e72aa", "#20643faa"),
  colorPair("#1b4b62ae", "#174e32ae"),
];
const SUNBEAM_WIDE_PAIR = colorPair("#b0d8ad12", "#b8e39a14");
const SUNBEAM_THIN_PAIR = colorPair("#b2dad015", "#a6db9e16");
const SURFACE_GLOW_BLUE = [[0, "#8ed6c15e"], [1, "#56a5a100"]];
const SURFACE_GLOW_JUNGLE = [[0, "#8fe09b5e"], [1, "#489c6300"]];
const SURFACE_TRIM_PAIR = colorPair("#7cc4b1", "#76c786");
const SURFACE_LINE_MAIN_PAIR = colorPair("#c3e3c7b9", "#c4e8b7b9");
const SURFACE_LINE_FOAM_PAIR = colorPair("#a0d5bc93", "#8fd19693");
const MOTE_DIM_PAIR = colorPair("#a3cfb558", "#9fd49958");
const MOTE_BRIGHT_PAIR = colorPair("#d5e8c7ac", "#d3edc0ac");
const FISH_SILHOUETTE_BRIGHT_PAIR = colorPair("#92bba793", "#85bf8e93");
const FISH_SILHOUETTE_DIM_PAIR = colorPair("#6da3a385", "#5b996f85");
const LEVIATHAN_BODY_PAIR = colorPair("#0b273d", "#0d2b2a");
const LEVIATHAN_BELLY_PAIR = colorPair("#143b57", "#153f3d");
const WET_CAVE_PAIRS = [
  colorPair("#233644", "#203830"),
  colorPair("#1f303d", "#1b3029"),
  colorPair("#304653", "#2c493e"),
];
const ABYSS_CAVE_PAIRS = [
  colorPair("#21253c", "#1b2b27"),
  colorPair("#1d2134", "#162420"),
  colorPair("#313553", "#293e37"),
];

const DAY_SKIES = {
  clear: [[0, "#267799"], [.43, "#69aeba"], [.77, "#b7cfb7"], [1, "#f3cf9c"]],
  sunny: [[0, "#168bb9"], [.43, "#59bfd1"], [.77, "#bbdfc5"], [1, "#ffe6a7"]],
  cloudy: [[0, "#3b5468"], [.43, "#607781"], [.77, "#8d9692"], [1, "#b9b2a1"]],
  rose: [[0, "#544e7c"], [.43, "#ac7b91"], [.77, "#d39a8c"], [1, "#f4ba83"]],
};
const NIGHT_SKIES = {
  moonlit: [[0, "#10182e"], [.6, "#202f4b"], [1, "#455675"]],
  starry: [[0, "#0a142c"], [.6, "#1a3154"], [1, "#354e72"]],
  deep: [[0, "#080d1f"], [.6, "#141e37"], [1, "#283350"]],
  aurora: [[0, "#0b1730"], [.6, "#202c4d"], [1, "#334563"]],
  meteors: [[0, "#0b1833"], [.6, "#202f58"], [1, "#344864"]],
};

export function createRenderer(canvas) {
  const ctx = canvas.getContext("2d", { alpha: false });
  const drawCharacter = createCharacterRenderer(ctx);
  const shipwreckArt = createShipwreckArt(canvas, ctx);
  const waterTempleArt = createWaterTempleArt(ctx);
  const helmetWreckArt = createHelmetWreckArt(canvas, ctx);
  const glowCoral = makeGlowCoral();
  const caveLight = createCaveLight();
  const surfaceLight = createSurfaceLight();
  let lastParallaxTime = null;
  let jungleParallaxMix = null;
  let lastParallaxCamX = null;
  const lightCanvas = canvas.ownerDocument.createElement("canvas");
  const lightCtx = lightCanvas.getContext("2d");
  const colorLightCanvas = canvas.ownerDocument.createElement("canvas");
  const colorLightCtx = colorLightCanvas.getContext("2d");
  const tileCanvas = canvas.ownerDocument.createElement("canvas");
  tileCanvas.width = tileCanvas.height = TILE;
  const tileCtx = tileCanvas.getContext("2d");
  const caveWallEdges = TILE_NEIGHBORS.map(([dx, dy], index) => {
    const x = dx > 0 ? TILE : 0;
    const y = dy > 0 ? TILE : 0;
    const fade = tileCtx.createLinearGradient(
      x,
      y,
      x - dx * caveWallFadeDepth,
      y - dy * caveWallFadeDepth,
    );
    fade.addColorStop(0.05, "#000f");
    fade.addColorStop(0.45, "#0005");
    fade.addColorStop(1, "#0000");
    return { dx, dy, fade, bit: 1 << index };
  });
  let lightPixels;
  let colorLightPixels;
  let activeLightningAnchor = null;
  let activeDistantAnchor = null;

  function rect(x, y, w, h, color, context = ctx) {
    context.fillStyle = color;
    context.fillRect(Math.round(x), Math.round(y), w, h);
  }

  function polygon(points, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(Math.round(points[0][0]), Math.round(points[0][1]));
    for (const [x, y] of points.slice(1))
      ctx.lineTo(Math.round(x), Math.round(y));
    ctx.closePath();
    ctx.fill();
  }

  function gradient(x, y, w, h, stops, from = y, to = y + h) {
    if (w <= 0 || h <= 0) return;
    const color = ctx.createLinearGradient(0, from, 0, Math.max(from + 1, to));
    for (const [position, value] of stops) color.addColorStop(position, value);
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  }

  // Bake seamless curtains once, then move them at separate sky depths.
  // No per-column gradients or overlay operations in the animation loop.
  let auroraCurtains;
  function drawAuroraCurtains(camera, time, opacity, reducedMotion) {
    if (!auroraCurtains) {
      const period = 1024;
      const tau = Math.PI * 2;
      auroraCurtains = [
        { color: "94,158,255", depth: .18, base: 4, speed: 3, phase: 0, strength: .26 },
        { color: "255,105,202", depth: .32, base: 22, speed: -5, phase: 2, strength: .76 },
        { color: "26,255,83", depth: .48, base: 84, speed: 7, phase: 4, strength: .9 },
      ].map(layer => {
        const texture = canvas.ownerDocument.createElement("canvas");
        texture.width = period;
        texture.height = 216;
        const paint = texture.getContext("2d");
        for (let x = 0; x < period; x++) {
          const angle = x / period * tau;
          const y = 28 + Math.sin(angle * 2 + layer.phase) * 15
            + Math.sin(angle * 5 - layer.phase) * 7;
          const tail = 82 + Math.sin(angle * 3 + layer.phase) * 16;
          const strength = layer.strength * (.76 + .24 * Math.cos(angle * 4 + layer.phase));
          const fade = paint.createLinearGradient(0, y, 0, y + tail);
          fade.addColorStop(0, "rgba(" + layer.color + ",0)");
          fade.addColorStop(.20, "rgba(" + layer.color + "," + strength + ")");
          fade.addColorStop(.36, "rgba(" + layer.color + "," + strength * .8 + ")");
          fade.addColorStop(1, "rgba(" + layer.color + ",0)");
          paint.fillStyle = fade;
          paint.fillRect(x, y, 1, tail);
        }
        return { ...layer, texture };
      });
    }
    ctx.save();
    // Screen keeps the emitted pink/green light visible on the dark sky;
    // terrain illumination still uses overlay, preserving its texture.
    ctx.globalCompositeOperation = "screen";
    ctx.globalAlpha = opacity;
    ctx.imageSmoothingEnabled = true;
    const motionTime = reducedMotion ? 0 : time;
    for (const layer of auroraCurtains) {
      const offset = auroraWorldX(0, camera.x, layer.depth) + motionTime * layer.speed;
      const period = layer.texture.width;
      const start = -((offset % period + period) % period);
      const y = layer.base - camera.y + Math.sin(motionTime * .075 + layer.phase) * 5;
      for (let x = start; x < camera.width; x += period) {
        ctx.drawImage(layer.texture, x, y);
      }
    }
    ctx.restore();
  }

  function sky(camera, surface, time, { darkness, night, skyProgress, rain, atmosphere, dayAtmosphere, sunIntensity = 1 }, reducedMotion = false) {
    if (surface <= 0) return;
    const { width } = camera;
    const horizontalOffset = camera.x - WEST_EXTENSION * TILE;
    const jungleMix = jungleParallaxMix ?? 0;
    const altitude = Math.sin(Math.PI * skyProgress);
    const twilight = clamp(1 - altitude * 3, 0, 1) * (1 - darkness);
    gradient(
      0,
      0,
      width,
      surface,
      DAY_SKIES[dayAtmosphere] ?? DAY_SKIES.clear,
      -camera.y,
      surface,
    );
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, width, surface);
    ctx.clip();
    if (twilight > 0) {
      ctx.globalAlpha = twilight;
      gradient(
        0,
        0,
        width,
        surface,
        [
          [0, "#37465d"],
          [0.56, "#665e71"],
          [0.82, "#a27568"],
          [1, "#c19175"],
        ],
        -camera.y,
        surface,
      );
    }
    if (darkness > 0) {
      ctx.globalAlpha = darkness;
      gradient(
        0,
        0,
        width,
        surface,
        NIGHT_SKIES[atmosphere] ?? NIGHT_SKIES.moonlit,
        -camera.y,
        surface,
      );
      if (atmosphere === "aurora") {
        // Four world-anchored sky washes in overlay blend mode, behind terrain.
        const colors = [
          ["rgba(116,174,255,.78)", "rgba(116,174,255,0)"], // blue
          ["rgba(255,135,208,.80)", "rgba(255,135,208,0)"], // violet
          ["rgba(107,225,238,.77)", "rgba(107,225,238,0)"], // cyan
          ["rgba(100,255,155,.72)", "rgba(100,255,155,0)"], // soft green
        ];
        const worldStart = auroraWorldX(0, camera.x, .32);
        const spacing = 420;
        const radius = 330;
        const y = 95 - camera.y;
        ctx.save();
        ctx.globalCompositeOperation = "overlay";
        ctx.globalAlpha = darkness * (1 - rain * .7) * .64;
        const first = Math.floor((worldStart - radius) / spacing);
        const last = Math.ceil((worldStart + width + radius) / spacing);
        for (let i = first; i <= last; i++) {
          const x = i * spacing - worldStart;
          const [inner, outer] = colors[((i % colors.length) + colors.length) % colors.length];
          const tint = ctx.createRadialGradient(x, y, 0, x, y, radius);
          tint.addColorStop(0, inner);
          tint.addColorStop(1, outer);
          ctx.fillStyle = tint;
          ctx.fillRect(x - radius, 0, radius * 2, surface);
        }
        ctx.restore();
      }
      const stars = atmosphere === "starry" ? 320
        : atmosphere === "meteors" ? 160
        : atmosphere === "deep" ? 36 : 75;
      for (let i = 0; i < stars; i++) {
        const span = width + 12;
        const offset = noise(i, 312) * span - horizontalOffset * 0.12;
        const x = (((offset % span) + span) % span) - 6;
        const y = noise(i, 313) * (WATER - 35) - camera.y;
        const bright = atmosphere === "starry" && i % 79 === 0;
        const twinkle = atmosphere === "starry"
          ? reducedMotion ? .88
            : .76 + .24 * Math.sin(time * (1 + noise(i, 314) * 1.5) + noise(i, 315) * Math.PI * 2)
          : 1;
        ctx.globalAlpha = darkness * (1 - rain * .65) * (bright ? 1 : .83) * twinkle;
        const size = bright || i % (atmosphere === "starry" ? 29 : 9) === 0 ? 2 : 1;
        rect(x, y, size, size, bright ? "#ffffff" : i % 4 === 0 ? "#eaf4ff" : "#c0d5f0");
      }
      if (atmosphere === "aurora") {
        drawAuroraCurtains(camera, time, darkness * (1 - rain * .7), reducedMotion);
      } else if (atmosphere === "meteors") {
        for (const { x, y, tailX, tailY, alpha, size, brightness } of visibleMeteors(camera, time)) {
          ctx.globalAlpha = darkness * (1 - rain * .7) * alpha * brightness;
          const streak = ctx.createLinearGradient(tailX, tailY, x, y);
          streak.addColorStop(0, "rgba(112,165,240,0)");
          streak.addColorStop(.42, "rgba(135,190,247,.18)");
          streak.addColorStop(.78, "rgba(179,220,255,.55)");
          streak.addColorStop(1, "rgba(224,242,255,.95)");
          const dx = x - tailX, dy = y - tailY;
          const length = Math.hypot(dx, dy);
          const nx = -dy / length, ny = dx / length;
          const half = size * .48;
          // A tapered, transparent tail and a compact bright head.
          polygon([[tailX, tailY], [x + nx * half, y + ny * half],
            [x + dx / length * half, y + dy / length * half],
            [x - nx * half, y - ny * half]], streak);
          if (size > 2.7) {
            const radius = size * 2.4;
            const glow = ctx.createRadialGradient(x, y, 0, x, y, radius);
            glow.addColorStop(0, "rgba(183,221,255,.24)");
            glow.addColorStop(1, "rgba(183,221,255,0)");
            ctx.fillStyle = glow;
            ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
          }
          const head = Math.max(1, Math.round(size));
          rect(x - head / 2, y - head / 3, head, Math.max(1, Math.round(head * .6)), "#f5fbff");
        }
      }
    }

    const bodyX = Math.round(width * (0.86 - 0.72 * skyProgress));
    if (night) {
      const moonY = Math.round(surface + 12 - 159 * altitude);
      ctx.globalAlpha = darkness * (1 - rain * 0.58) * (atmosphere === "deep" ? .25 : 1);
      for (let row = -12; row < 12; row++) {
        const radius = Math.floor(Math.sqrt(144 - row * row));
        rect(
          bodyX - radius,
          moonY + row,
          radius * 2,
          1,
          row < 5 ? "#e1e7d8" : "#c4d2d0",
        );
      }
      rect(bodyX - 6, moonY - 4, 4, 2, "#b3c3c5");
      rect(bodyX + 3, moonY + 3, 4, 3, "#b3c3c5");
    } else {
      const sunY = Math.round(surface + 20 - 178 * altitude);
      ctx.globalAlpha = (1 - rain * 0.66) * (1 - darkness * .85);
      ctx.globalAlpha *= clamp(.65 + sunIntensity * .35, .55, 1.15);
      const glow = ctx.createRadialGradient(bodyX, sunY, 5, bodyX, sunY, 130 * sunIntensity);
      for (const [position, color] of [
        [0, "#ffdea4aa"],
        [0.31, "#ffcb8e36"],
        [1, "#ffca8600"],
      ])
        glow.addColorStop(position, color);
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, width, surface);
      for (let row = -24; row < 24; row += 2) {
        const radius = Math.floor(Math.sqrt(24 * 24 - row * row));
        rect(
          bodyX - radius,
          sunY + row,
          radius * 2,
          2,
          row < 6 ? "#f8dca5" : "#efc692",
        );
      }
    }

    ctx.globalAlpha = (1 - darkness * 0.65) * (atmosphere === "sunny" ? .35 : atmosphere === "cloudy" ? 1.3 : .85);
    for (let i = -2; i < 18; i++) {
      const span = Math.max(960, width + 260);
      const raw =
        i * 81 +
        noise(i, 12) * 240 -
        horizontalOffset * 0.085 +
        time * (i % 2 ? 0.8 : 1.6);
      const x = (((raw % span) + span) % span) - 130;
      const y = 44 + noise(i, 19) * 153 - camera.y;
      const length = 32 + Math.floor(noise(i, 18) * 115);
      rect(x, y, length, 2, "#d5beaa5e");
      rect(x + length * 0.14, y - 3, length * 0.67, 3, "#c9b6a964");
      rect(x + length * 0.24, y - 6, length * 0.43, 3, "#c9b6a93d");
      rect(x + length * 0.28, y + 4, length * 0.79, 1, "#cdb8a631");
    }
    if (jungleMix < 0.99) {
      ctx.save();
      ctx.globalAlpha *= 1 - jungleMix;
      for (let x = -5; x < width + 10; x += 4) {
        const wx = x + horizontalOffset * 0.21;
        const y =
          surface -
          8 -
          Math.pow(
            Math.max(0, Math.sin(wx * 0.0128) * Math.sin(wx * 0.0049 + 1)),
            2,
          ) *
            30;
        rect(x, y, 4, surface - y + 1, "#5f778067");
        const closer =
          surface -
          3 -
          Math.pow(
            Math.max(0, Math.sin(wx * 0.017 + 1) * Math.cos(wx * 0.008 + 1)),
            2,
          ) *
            20;
        rect(x, closer, 4, surface - closer + 1, "#425e6c9c");
      }
      ctx.restore();
    }
    if (jungleMix > 0.01) {
      drawJungleParallax(camera, surface, time, darkness, rain, reducedMotion, jungleMix);
    }
    ctx.restore();
  }

  function drawJungleParallax(camera, surface, time, darkness, rain, reducedMotion, mix) {
    const width = camera.width;
    if (mix <= 0 || surface < -40) return;

    const horizontalOffset = camera.x - WEST_EXTENSION * TILE;
    const horizonY = surface - 72;
    const anim = reducedMotion ? 0 : time;

    ctx.save();
    ctx.globalAlpha = mix * (1 - darkness * 0.62) * (1 - rain * 0.22);

    // 1. Far misty emerald peaks & distant ziggurat silhouettes (slowest parallax: 0.14)
    for (let x = -4; x < width + 8; x += 4) {
      const wx = x + horizontalOffset * 0.14;
      const ridge =
        Math.pow(Math.max(0, Math.sin(wx * 0.0068 + 0.4) * 0.65 + Math.cos(wx * 0.0031 - 0.7) * 0.35), 1.4) * 78 +
        Math.max(0, Math.sin(wx * 0.019) * 18);
      const y = horizonY - (28 + ridge);
      ctx.save();
      ctx.globalAlpha *= 0.78;
      rect(x, y, 4, surface - y + 4, "#274f48");
      rect(x, y, 4, 2, "#3d7366");
      ctx.restore();
    }

    // Distant ancient stepped temple spires peeking above the misty ridge
    const templeSpan = 420;
    const templeShift = horizontalOffset * 0.14;
    const firstTemple = Math.floor((templeShift - 80) / templeSpan);
    const lastTemple = Math.ceil((templeShift + width + 80) / templeSpan);
    for (let i = firstTemple; i <= lastTemple; i++) {
      if (Math.abs(i % 2) !== 1) continue;
      const sx = Math.round(i * templeSpan - templeShift + noise(i, 701) * 90);
      const base = horizonY - 52;
      ctx.save();
      ctx.globalAlpha *= 0.68;
      rect(sx - 18, base - 10, 36, 12, "#23423d");
      rect(sx - 12, base - 18, 24, 9, "#294d46");
      rect(sx - 7, base - 25, 14, 8, "#315b52");
      rect(sx - 3, base - 29, 6, 4, "#3b6b60");
      rect(sx - 1, base - 23, 2, 2, "#7de3a6");
      ctx.restore();
    }

    // 2. Mid-distance dense rainforest canopy & emergent giant banyan crowns (parallax: 0.25)
    for (let x = -4; x < width + 8; x += 4) {
      const wx = x + horizontalOffset * 0.25;
      const domes =
        Math.abs(Math.sin(wx * 0.024 + 0.8)) * 26 +
        Math.abs(Math.cos(wx * 0.052 - 0.3)) * 14 +
        Math.max(0, Math.sin(wx * 0.011)) * 22;
      const y = horizonY - (18 + domes);
      ctx.save();
      ctx.globalAlpha *= 0.88;
      rect(x, y, 4, surface - y + 4, "#1c4230");
      rect(x, y, 4, 3, "#2f6646");
      ctx.restore();
    }

    // Drifting humid jungle mist ribbon between mid and near canopy
    ctx.save();
    const mistSpan = Math.max(800, width + 240);
    for (let i = 0; i < 8; i++) {
      const raw = i * 165 + noise(i, 712) * 80 - horizontalOffset * 0.31 + anim * (i % 2 ? 7 : -5);
      const mx = (((raw % mistSpan) + mistSpan) % mistSpan) - 120;
      const my = horizonY - 22 - noise(i, 713) * 34;
      const mw = 64 + Math.floor(noise(i, 714) * 76);
      ctx.globalAlpha *= (1 - darkness * 0.5) * 0.18;
      rect(mx, my, mw, 5, "#b7e6cc");
      rect(mx + 12, my - 3, mw * 0.65, 3, "#d2f2df");
    }
    ctx.restore();

    // 3. Closer rainforest giant trees, palms & swaying hanging vines (parallax: 0.40)
    const treeSpan = 138;
    const treeShift = horizontalOffset * 0.4;
    const firstTree = Math.floor((treeShift - 60) / treeSpan);
    const lastTree = Math.ceil((treeShift + width + 60) / treeSpan);
    for (let i = firstTree; i <= lastTree; i++) {
      const tx = Math.round(i * treeSpan - treeShift + (noise(i, 720) - 0.5) * 46);
      const h = Math.round(48 + noise(i, 721) * 48);
      const topY = horizonY - h;
      const baseH = Math.max(12, Math.round(surface - topY + 4));
      const palm = Math.abs(i) % 3 === 1;
      ctx.save();
      ctx.globalAlpha *= 0.92;
      if (palm) {
        const lean = (i % 2 ? 1 : -1) * 7;
        for (let step = 0; step < baseH; step += 4) {
          const p = Math.min(1, step / Math.max(1, h));
          const bx = Math.round(tx + lean * p * p);
          rect(bx - 2, topY + step, 4, 4, "#2c241d");
        }
        const crownX = tx + lean;
        const sway = Math.round(Math.sin(anim * 1.6 + i) * 1.5);
        for (const dir of [-1, 1]) {
          polygon([[crownX, topY + 2], [crownX + dir * 18, topY - 4 + sway], [crownX + dir * 24, topY + 3 + sway], [crownX + dir * 10, topY + 5]], "#235337");
          polygon([[crownX, topY + 4], [crownX + dir * 14, topY + 1 + sway], [crownX + dir * 19, topY + 9 + sway], [crownX + dir * 8, topY + 7]], "#183b27");
        }
        rect(crownX - 5, topY - 2, 10, 5, "#36724b");
      } else {
        const trunkW = 6 + (Math.abs(i) % 3) * 2;
        rect(tx - Math.floor(trunkW / 2), topY + 12, trunkW, baseH - 12, "#24211e");
        rect(tx - Math.floor(trunkW / 2), topY + 12, 2, baseH - 12, "#35312c");
        // Layered wide rainforest banyan canopy
        rect(tx - 24, topY + 6, 48, 13, "#143423");
        rect(tx - 19, topY, 38, 12, "#1c4830");
        rect(tx - 13, topY - 4, 26, 7, "#2c6642");
        rect(tx - 8, topY - 6, 16, 3, "#3e8053");
        // Swaying hanging vines
        const vineSway = Math.round(Math.sin(anim * 1.8 + i * 1.7) * 2);
        for (const vxOff of [-15, -6, 9, 17]) {
          const vLen = 10 + Math.floor(noise(i, 730 + vxOff) * 18);
          rect(tx + vxOff, topY + 14, 1, Math.floor(vLen * 0.55), "#26593b");
          rect(tx + vxOff + vineSway, topY + 14 + Math.floor(vLen * 0.55), 1, Math.ceil(vLen * 0.45), "#34724a");
        }
      }
      ctx.restore();
    }
    ctx.restore();
  }

  function surfaceWave(x, time) {
    return Math.round(oceanWave(x, time));
  }

  function skyBird(camera, flight, opacity) {
    if (!flight || opacity <= 0) return;
    const { age, facing, seagull } = flight;
    const x = Math.round(flight.x) - Math.round(camera.x);
    const y = Math.round(flight.y) - Math.round(camera.y);
    if (x < -12 || x > camera.width + 12 || y < -9 || y > camera.height + 9)
      return;

    const pixel = (dx, dy, width, height, color) =>
      rect(x + (facing < 0 ? -dx - width : dx), y + dy, width, height, color);
    const beat = Math.sin(age * (seagull ? 15 : 28));
    const lift =
      seagull && age % 2.7 > 0.9 ? 2 : Math.round(beat * (seagull ? 5 : 3));
    ctx.save();
    ctx.globalAlpha = flight.opacity * opacity;
    if (seagull) {
      pixel(-6, -2 - Math.round(lift / 2), 8, 2, "#a3adab");
      pixel(-9, 0, 5, 2, "#ccd3c9");
      pixel(-6, -1, 11, 3, "#eeead6");
      pixel(2, -3, 5, 3, "#f6efdb");
      pixel(7, -1, 3, 1, "#d8a45b");
      pixel(5, -2, 1, 1, "#293344");
      pixel(-5, -1 + Math.round(lift / 2), 7, 2, "#bbc5bf");
      pixel(-8, -1 + lift, 6, 2, "#9faeaf");
      pixel(-10, -1 + lift, 3, 2, "#354452");
    } else {
      pixel(-6, 0, 4, 1, "#3e333b");
      pixel(-3, -1, 7, 3, "#644b47");
      pixel(2, -2, 3, 2, "#463943");
      pixel(4, 0, 2, 1, "#c6a174");
      pixel(0, 1, 3, 1, "#b78b6e");
      pixel(-4, -1 + Math.round(lift / 2), 5, 2, "#513e46");
      pixel(-5, -1 + lift, 3, 2, "#3e333b");
    }
    ctx.restore();
  }

  function rainSplashes(impacts, camera, time, intensity) {
    const offset = Math.round(camera.x);
    ctx.save();
    ctx.strokeStyle = "#c3e5e9";
    ctx.lineWidth = 1;
    for (const { tx, y, water } of impacts) {
      const interval = 0.58 + noise(tx, 281) * 0.62;
      const elapsed = time + noise(tx, 282) * interval;
      const strike = Math.floor(elapsed / interval);
      const age = elapsed - strike * interval;
      if (age >= 0.36) continue;

      const x = tx * TILE + 4 + Math.floor(noise(tx, strike, 283) * 8);
      const screenX = x - offset;
      if (screenX < -7 || screenX > camera.width + 7) continue;
      const progress = age / 0.36;
      const spread = 1 + progress * (3 + noise(tx, strike, 284) * 3);
      const rise = Math.sin(progress * Math.PI) * 5;
      const surfaceY = water
        ? y + surfaceWave(x - WEST_EXTENSION * TILE, time)
        : y;
      ctx.globalAlpha = intensity * (1 - progress) * 0.88;
      if (water) {
        ctx.beginPath();
        ctx.ellipse(
          screenX,
          surfaceY,
          spread,
          0.8 + progress,
          0,
          0,
          Math.PI * 2,
        );
        ctx.stroke();
      }
      rect(screenX - spread, surfaceY - 1 - rise, 1, 2, "#d0e8eb");
      rect(screenX + spread, surfaceY - 1 - rise * 0.7, 1, 2, "#d0e8eb");
    }
    ctx.restore();
  }

  function rain(
    world,
    camera,
    surface,
    time,
    { rain: intensity, rainSlope: slope },
  ) {
    if (intensity <= 0 || surface <= 0) return;
    const { width } = camera;
    const xOffset = Math.round(camera.x);
    const yOffset = Math.round(camera.y);
    const left = Math.floor(xOffset / TILE);
    const right = Math.min(COLS, Math.ceil((xOffset + width) / TILE));
    const impacts = [];
    const bottom = Math.min(
      ROWS,
      Math.ceil((camera.y + camera.height + 5) / TILE),
    );
    let rainBottom = 0;
    ctx.save();
    ctx.beginPath();
    for (let tx = left; tx < right; tx++) {
      let ty = 0;
      while (
        ty <= bottom &&
        !tileAt(world, tx, ty) &&
        !waterTileAt(world, tx, ty)
      )
        ty++;
      const height = ty * TILE - yOffset;
      if (height <= 0) continue;
      ctx.rect(tx * TILE - xOffset, 0, TILE, height);
      rainBottom = Math.max(rainBottom, height);
      if (height <= camera.height + 5)
        impacts.push({ tx, y: height, water: waterTileAt(world, tx, ty) });
    }
    ctx.clip();
    ctx.globalAlpha = intensity * 0.74;
    ctx.lineWidth = 1;
    ctx.strokeStyle = "#bed9e0";
    ctx.beginPath();
    // Keep the rain pattern in world coordinates so camera motion only changes what is visible.
    const bandWidth = 64;
    const dropsPerBand = 13;
    const fall = WATER + 28;
    const streakHeight = 12;
    const cutoff = Math.min(rainBottom, camera.height) + streakHeight;
    const topShift = (yOffset - streakHeight) * slope;
    const bottomShift = (yOffset + cutoff) * slope;
    const firstBand = Math.floor(
      (xOffset - Math.max(topShift, bottomShift)) / bandWidth,
    );
    const endBand = Math.ceil(
      (xOffset + width - Math.min(topShift, bottomShift)) / bandWidth,
    );
    for (let band = firstBand; band < endBand; band++) {
      for (let drop = 0; drop < dropsPerBand; drop++) {
        const i = band * dropsPerBand + drop;
        const trackX = (band + noise(i, 271)) * bandWidth - xOffset;
        const speed = 140 + noise(i, 272) * 75;
        const phase = (noise(i, 273) * fall + time * speed) % fall;
        const firstY =
          phase + Math.ceil((yOffset - phase) / fall) * fall - yOffset;
        for (let y = firstY; y < cutoff; y += fall) {
          const x = trackX + (y + yOffset) * slope;
          ctx.moveTo(x - streakHeight * slope, y - streakHeight);
          ctx.lineTo(x, y);
        }
      }
    }
    ctx.stroke();
    ctx.restore();
    rainSplashes(impacts, camera, time, intensity);
  }

  function waterClips(world, camera, overview) {
    let water, shore;
    const inTemple = world?.zone === WATER_TEMPLE_ZONE;
    const x = Math.round(camera.x);
    const y = Math.round(camera.y);
    const left = Math.floor(x / TILE);
    const right = Math.min(worldCols(world), Math.ceil((x + camera.width) / TILE));
    const top = Math.max(worldWaterRow(world), Math.floor(y / TILE));
    const bottom = Math.min(worldRows(world), Math.ceil((y + camera.height) / TILE));
    for (let ty = top; ty < bottom; ty++) {
      let tx = left;
      while (tx < right) {
        if (!waterTileAt(world, tx, ty)) {
          // Give exposed background walls the ocean behind their transparent edges.
          if (
            !overview &&
            !inTemple &&
            ty >= firstCaveRows[tx] &&
            TILE_NEIGHBORS.some(
              ([dx, dy]) =>
                outsideCaveWall(tx + dx, ty + dy) &&
                waterTileAt(world, tx + dx, ty + dy),
            ) &&
            !tileAt(world, tx, ty)
          ) {
            shore ??= new Path2D();
            shore.rect(tx * TILE - x, ty * TILE - y, TILE, TILE);
          }
          tx++;
          continue;
        }
        const start = tx++;
        while (tx < right && waterTileAt(world, tx, ty)) tx++;
        water ??= new Path2D();
        water.rect(start * TILE - x, ty * TILE - y, (tx - start) * TILE, TILE);
      }
    }
    const backdrop = shore ? new Path2D(shore) : water;
    if (shore && water) backdrop.addPath(water);
    return { water, shore, backdrop };
  }

  function makeVerticalGradient(stops, from, to) {
    const color = ctx.createLinearGradient(0, from, 0, Math.max(from + 1, to));
    for (const [position, value] of stops) color.addColorStop(position, value);
    return color;
  }

  function horizontalOceanFadeBounds(camera) {
    return {
      fadeLeft: clamp(JUNGLE_FADE_START_X - camera.x, 0, camera.width),
      fadeRight: clamp(JUNGLE_FADE_END_X - camera.x, 0, camera.width),
    };
  }

  function tintWater(camera, surface, clip) {
    if (!clip) return;
    ctx.save();
    ctx.clip(clip);
    const start = Math.max(0, surface);
    const spanY = camera.height - start;
    const { fadeLeft, fadeRight } = horizontalOceanFadeBounds(camera);
    if (fadeLeft > 0) {
      gradient(0, start, fadeLeft, spanY, TINT_BLUE_STOPS, surface, surface + 980);
    }
    if (fadeRight < camera.width) {
      gradient(fadeRight, start, camera.width - fadeRight, spanY, TINT_JUNGLE_STOPS, surface, surface + 980);
    }
    if (fadeRight > fadeLeft && spanY > 0) {
      const blueGrad = makeVerticalGradient(TINT_BLUE_STOPS, surface, surface + 980);
      const jungleGrad = makeVerticalGradient(TINT_JUNGLE_STOPS, surface, surface + 980);
      const step = 4;
      for (let x = fadeLeft; x < fadeRight; x += step) {
        const w = Math.min(step, fadeRight - x);
        const t = jungleMixAt(camera.x + x + w * 0.5);
        ctx.globalAlpha = 1 - t;
        ctx.fillStyle = blueGrad;
        ctx.fillRect(x, start, w, spanY);
        ctx.globalAlpha = t;
        ctx.fillStyle = jungleGrad;
        ctx.fillRect(x, start, w, spanY);
      }
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }

  function ocean(camera, surface, time, conditions, water) {
    const { width, height } = camera;
    if (!water) return;
    ctx.save();
    ctx.clip(water);
    const start = Math.max(0, surface);
    const spanY = height - start;
    const { fadeLeft, fadeRight } = horizontalOceanFadeBounds(camera);
    if (fadeLeft > 0) {
      gradient(0, start, fadeLeft, spanY, OCEAN_BLUE_STOPS, surface, surface + 850);
    }
    if (fadeRight < width) {
      gradient(fadeRight, start, width - fadeRight, spanY, OCEAN_JUNGLE_STOPS, surface, surface + 850);
    }
    if (fadeRight > fadeLeft && spanY > 0) {
      gradient(fadeLeft, start, fadeRight - fadeLeft, spanY, OCEAN_BLUE_STOPS, surface, surface + 850);
      ctx.fillStyle = makeVerticalGradient(OCEAN_JUNGLE_STOPS, surface, surface + 850);
      const step = 4;
      for (let x = fadeLeft; x < fadeRight; x += step) {
        const w = Math.min(step, fadeRight - x);
        ctx.globalAlpha = jungleMixAt(camera.x + x + w * 0.5);
        ctx.fillRect(x, start, w, spanY);
      }
      ctx.globalAlpha = 1;
    }

    const horizontalOffset = camera.x - WEST_EXTENSION * TILE;
    for (let band = 0; band < 3; band++) {
      const parallax = 0.17 + band * 0.17;
      const shift = horizontalOffset * parallax;
      const yShift = surface + 65 + band * 59;
      const pair = BAND_COLOR_PAIRS[band];
      for (let x = 0; x < width; x += 5) {
        const p = x + shift;
        const ridge =
          yShift +
          Math.sin(p * 0.015 + band * 1.5) * (18 + band * 9) +
          Math.sin(p * 0.047) * 10;
        const y = Math.max(0, ridge);
        if (y < height) {
          const color = mixPair(pair, jungleMixAt(camera.x + x + 2.5));
          rect(x, y, 6, height - y, color);
        }
      }

      // Distant parallax spires, coral fans, and swaying kelp silhouettes anchored to each ridge.
      const propSpacing = 128 - band * 22;
      const firstProp = Math.floor((shift - 60) / propSpacing);
      const lastProp = Math.ceil((shift + width + 60) / propSpacing);
      for (let idx = firstProp; idx <= lastProp; idx++) {
        const n = noise(idx, 401 + band * 17);
        if (n < 0.28) continue;
        const px = idx * propSpacing - shift + (n - 0.5) * 44;
        if (px < -40 || px > width + 40) continue;
        const p = px + shift;
        const baseY =
          yShift +
          Math.sin(p * 0.015 + band * 1.5) * (18 + band * 9) +
          Math.sin(p * 0.047) * 10;
        if (baseY < surface + 10 || baseY > height + 60) continue;
        const color = mixPair(pair, jungleMixAt(camera.x + px));
        if (n > 0.72) {
          // Tall swaying parallax kelp stalk
          const stalks = 1 + (Math.floor(n * 10) % 2);
          for (let s = 0; s < stalks; s++) {
            const sx = px + (s - 0.5) * 7;
            const segs = 5 + band * 2;
            const segH = 8 + band * 2;
            for (let k = 0; k < segs; k++) {
              const sway = Math.sin(time * (1.1 + band * 0.25) + idx * 0.9 + k * 0.55 + s) * (k * 1.15);
              const sy = baseY - (k + 1) * segH;
              if (sy <= surface + 4) break;
              rect(sx + sway - 1, sy, 3 + (band === 2 ? 1 : 0), segH + 1, color);
            }
          }
        } else if (n > 0.5) {
          // Organic asymmetric branching coral cluster anchored into the ridge
          const sway = Math.sin(time * 0.7 + idx) * 0.8;
          const dir = idx % 2 ? 1 : -1;
          const h = 11 + band * 4;
          // Short gnarled base trunk
          rect(px - 2, baseY - 5, 4, 24, color);
          // Asymmetric angled branches (left, center-fork, right)
          polygon(
            [
              [px - 2, baseY - 4],
              [px - 9 + sway, baseY - h - 2],
              [px - 6 + sway, baseY - h - 3],
              [px + 1, baseY - 6],
            ],
            color,
          );
          polygon(
            [
              [px - 1, baseY - 5],
              [px + dir * 2 + sway, baseY - h - 6],
              [px + dir * 5 + sway, baseY - h - 5],
              [px + 2, baseY - 5],
            ],
            color,
          );
          polygon(
            [
              [px + 1, baseY - 3],
              [px + 8 + sway, baseY - Math.round(h * 0.75)],
              [px + 10 + sway, baseY - Math.round(h * 0.75) - 2],
              [px + 2, baseY - 1],
            ],
            color,
          );
          // Small secondary coral bud on the side
          rect(px - dir * 5 + sway * 0.5, baseY - Math.round(h * 0.65), 3, 5, color);
        } else {
          // Stepped pixel rock outcropping anchored deep into the ridge
          const w = 18 + band * 6;
          const h = 12 + band * 4;
          rect(px - w / 2, baseY - 2, w, 24, color);
          rect(px - w * 0.36, baseY - Math.round(h * 0.6), Math.round(w * 0.72), Math.round(h * 0.6) + 2, color);
          rect(px - w * 0.2, baseY - h, Math.round(w * 0.4), Math.round(h * 0.45), color);
        }
      }

      // Draw distant gliding stingrays between band 1 and band 2 so foreground ridges pass cleanly in front.
      if (band === 1) {
        for (let m = 0; m < 3; m++) {
          const span = width + 320;
          const dir = m % 2 === 0 ? 1 : -1;
          const mx =
            ((((m * 347 - horizontalOffset * 0.28 + time * 15 * dir) % span) + span) %
              span) -
            160;
          const glidePhase = time * 2.6 + m * 1.9;
          const wing = Math.sin(glidePhase) * 7;
          const wingTip = Math.sin(glidePhase - 0.7) * 9;
          const my = surface + 70 + m * 42 + Math.sin(time * 0.7 + m * 2.1) * 10 - wing * 0.25;
          if (my <= surface + 18 || my >= height) continue;
          const mix = jungleMixAt(camera.x + mx);
          const color = mixPair(BAND_COLOR_PAIRS[2], mix);
          const wingColor = mixPair(FISH_SILHOUETTE_DIM_PAIR, mix);

          // Central disc body + cephalic head lobes (opaque, no transparency bleed)
          polygon(
            [
              [mx + dir * 13, my - 1],
              [mx + dir * 16, my - 3],
              [mx + dir * 6, my - 4],
              [mx - dir * 11, my - 2],
              [mx - dir * 13, my],
              [mx - dir * 11, my + 2],
              [mx + dir * 6, my + 4],
              [mx + dir * 16, my + 3],
              [mx + dir * 13, my + 1],
            ],
            color,
          );
          // Sweeping upper & lower pectoral wings with trailing tip lag
          polygon(
            [
              [mx + dir * 7, my - 3],
              [mx + dir * 1, my - 10 - wing * 0.85],
              [mx - dir * 6, my - 12 - wingTip],
              [mx - dir * 9, my - 2],
            ],
            wingColor,
          );
          polygon(
            [
              [mx + dir * 7, my + 3],
              [mx + dir * 1, my + 10 - wing * 0.85],
              [mx - dir * 6, my + 12 - wingTip],
              [mx - dir * 9, my + 2],
            ],
            color,
          );
          // Connected undulating whip tail
          ctx.save();
          ctx.strokeStyle = color;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(mx - dir * 12, my);
          for (let seg = 1; seg <= 4; seg++) {
            const tx = mx - dir * (12 + seg * 4.5);
            const ty = my + Math.sin(glidePhase - seg * 0.85) * (1.2 + seg * 0.75);
            ctx.lineTo(tx, ty);
          }
          ctx.stroke();
          ctx.restore();
        }
      }
    }
    if (surface > -200) {
      const daylightAlpha =
        1 -
        conditions.darkness * 0.8 -
        conditions.rain * (1 - conditions.darkness) * 0.65;
      ctx.globalAlpha = daylightAlpha;
      for (let i = -2; i < 10; i++) {
        const span = Math.max(width + 190, 900);
        const shift =
          (i * 124 - horizontalOffset * 0.37 + Math.sin(time * 0.5 + i) * 15) %
          span;
        const x = shift + (shift < -170 ? span : 0) - 45;
        const mix = jungleMixAt(camera.x + x);
        const wideGrad = ctx.createLinearGradient(0, surface, 0, surface + 228);
        wideGrad.addColorStop(0, mixPair(SUNBEAM_WIDE_PAIR, mix));
        wideGrad.addColorStop(0.65, mixPair(SUNBEAM_WIDE_PAIR, mix));
        wideGrad.addColorStop(1, "rgba(120, 210, 200, 0)");
        polygon(
          [
            [x, surface],
            [x + 16 + noise(i, 5) * 21, surface],
            [x - 57, surface + 224],
            [x - 112, surface + 210],
          ],
          wideGrad,
        );
        const thinGrad = ctx.createLinearGradient(0, surface, 0, surface + 192);
        thinGrad.addColorStop(0, mixPair(SUNBEAM_THIN_PAIR, mix));
        thinGrad.addColorStop(0.65, mixPair(SUNBEAM_THIN_PAIR, mix));
        thinGrad.addColorStop(1, "rgba(160, 235, 220, 0)");
        polygon(
          [
            [x + 6, surface],
            [x + 13, surface],
            [x - 49, surface + 182],
            [x - 73, surface + 189],
          ],
          thinGrad,
        );
      }
      if (fadeLeft > 0) {
        ctx.globalAlpha = daylightAlpha;
        gradient(0, start, fadeLeft, 33, SURFACE_GLOW_BLUE, surface, surface + 33);
      }
      if (fadeRight < width) {
        ctx.globalAlpha = daylightAlpha;
        gradient(fadeRight, start, width - fadeRight, 33, SURFACE_GLOW_JUNGLE, surface, surface + 33);
      }
      if (fadeRight > fadeLeft) {
        const blueGlow = makeVerticalGradient(SURFACE_GLOW_BLUE, surface, surface + 33);
        const jungleGlow = makeVerticalGradient(SURFACE_GLOW_JUNGLE, surface, surface + 33);
        const step = 4;
        for (let x = fadeLeft; x < fadeRight; x += step) {
          const w = Math.min(step, fadeRight - x);
          const t = jungleMixAt(camera.x + x + w * 0.5);
          ctx.globalAlpha = daylightAlpha * (1 - t);
          ctx.fillStyle = blueGlow;
          ctx.fillRect(x, start, w, 33);
          ctx.globalAlpha = daylightAlpha * t;
          ctx.fillStyle = jungleGlow;
          ctx.fillRect(x, start, w, 33);
        }
      }
      ctx.globalAlpha = daylightAlpha;
      if (fadeRight > fadeLeft) {
        const trim = ctx.createLinearGradient(fadeLeft, 0, fadeRight, 0);
        trim.addColorStop(0, SURFACE_TRIM_PAIR.blueHex);
        trim.addColorStop(1, SURFACE_TRIM_PAIR.jungleHex);
        ctx.fillStyle = trim;
        ctx.fillRect(0, surface + 2, width, 2);
      } else {
        rect(0, surface + 2, width, 2, fadeLeft > 0 ? SURFACE_TRIM_PAIR.blueHex : SURFACE_TRIM_PAIR.jungleHex);
      }
      ctx.globalAlpha = 1;
    }

    // Deep-ocean parallax (>= 15m / surface + 240px down to the abyss):
    // Opaque, subtle deep-water shades so ridges and anchored structures merge seamlessly with zero double-blending.
    const deepTiers = [
      { depth: 440, parallax: 0.22, crest: "#123d54", base: "#0d2e42", rim: "#1a4f69", jungleCrest: "#14403e", jungleBase: "#0f3130", jungleRim: "#1d5451", ruins: true },
      { depth: 780, parallax: 0.34, crest: "#0c2b3e", base: "#081e2e", rim: "#143c54", jungleCrest: "#0e2f2e", jungleBase: "#092121", jungleRim: "#164240", vents: true },
    ];
    for (let t = 0; t < deepTiers.length; t++) {
      const tier = deepTiers[t];
      const yShift = surface + tier.depth;
      if (yShift - 80 > height) continue;
      const shift = horizontalOffset * tier.parallax;
      const ridgeAt = (screenX) => {
        const p = screenX + shift;
        return (
          yShift +
          Math.sin(p * 0.011 + t * 1.9) * 28 +
          Math.sin(p * 0.031 - t) * 12
        );
      };

      // Seamless filled ridge with unclamped vertical depth gradient (never inverts at deep camera.y).
      const centerMix = jungleMixAt(camera.x + width * 0.5);
      const ridgeGrad = ctx.createLinearGradient(0, yShift - 40, 0, yShift + 260);
      ridgeGrad.addColorStop(0, centerMix > 0.5 ? tier.jungleCrest : tier.crest);
      ridgeGrad.addColorStop(1, centerMix > 0.5 ? tier.jungleBase : tier.base);

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(0, height);
      for (let x = 0; x <= width + 6; x += 6) {
        ctx.lineTo(x, ridgeAt(x));
      }
      ctx.lineTo(width + 6, height);
      ctx.closePath();
      ctx.fillStyle = ridgeGrad;
      ctx.fill();
      ctx.restore();

      const propSpacing = 230 - t * 30;
      const firstProp = Math.floor((shift - 120) / propSpacing);
      const lastProp = Math.ceil((shift + width + 120) / propSpacing);
      for (let idx = firstProp; idx <= lastProp; idx++) {
        const n = noise(idx, 811 + t * 29);
        if (n < 0.24) continue;
        const px = idx * propSpacing - shift + (n - 0.5) * 48;
        if (px < -120 || px > width + 120) continue;
        const baseY = ridgeAt(px);
        if (baseY > height + 60) continue;
        const jungle = jungleMixAt(camera.x + px) > 0.5;
        const silhouette = jungle ? tier.jungleCrest : tier.crest;
        const rimColor = jungle ? tier.jungleRim : tier.rim;
        const kind = noise(idx, 947 + t * 31);

        if (kind > 0.8) {
          // Heavily destroyed, split-apart shipwreck half-buried in the ridge
          const dir = idx % 2 ? 1 : -1;
          const baseColor = centerMix > 0.5 ? tier.jungleBase : tier.base;

          // Stern / mid-hull section listing hard into the ridge
          ctx.save();
          ctx.translate(px - dir * 14, baseY + 10);
          ctx.rotate(dir * 0.38);
          ctx.beginPath();
          for (const [hx, hy] of [
            [-32, 24],
            [-35, -14],
            [-20, -17],
            [-14, -9],
            [2, -8],
            [10, -2],
            [4, 6],
            [14, 24],
          ]) {
            if (hx === -32) ctx.moveTo(hx, hy);
            else ctx.lineTo(hx, hy);
          }
          ctx.closePath();
          ctx.fillStyle = silhouette;
          ctx.fill();

          // Gaping hull breach holes & splintered exposed ribs
          ctx.fillStyle = baseColor;
          ctx.fillRect(-16, -6, 10, 6);
          ctx.fillRect(-2, -3, 7, 5);
          ctx.fillStyle = rimColor;
          for (const rx of [-18, -11, -3, 4]) {
            ctx.fillRect(rx, -14, 2, 16);
          }

          // Snapped, jagged main mast stump + crooked hanging yardarm & tattered sail scraps
          ctx.fillStyle = silhouette;
          ctx.fillRect(-10, -34, 3, 28);
          // Jagged snapped tip
          ctx.fillRect(-11, -37, 2, 4);
          ctx.save();
          ctx.translate(-9, -24);
          ctx.rotate(-dir * 0.42);
          ctx.fillRect(-13, -1, 24, 2);
          ctx.fillStyle = rimColor;
          for (const [sx, sw, sh] of [[-11, 4, 14], [-3, 5, 19], [5, 4, 11]]) {
            ctx.beginPath();
            ctx.moveTo(sx, 1);
            ctx.lineTo(sx + sw, 1);
            ctx.lineTo(sx + sw - 2, sh);
            ctx.lineTo(sx + 1, sh - 5);
            ctx.closePath();
            ctx.fill();
          }
          ctx.restore();

          // Fallen upper mast resting diagonally across the broken deck
          ctx.fillStyle = silhouette;
          ctx.beginPath();
          ctx.moveTo(-6, -10);
          ctx.lineTo(20, -22);
          ctx.lineTo(21, -20);
          ctx.lineTo(-5, -8);
          ctx.closePath();
          ctx.fill();

          // Dangling snapped rigging
          ctx.strokeStyle = rimColor;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(-9, -32);
          ctx.lineTo(-24, -12);
          ctx.moveTo(-9, -32);
          ctx.lineTo(8, -16);
          ctx.stroke();
          ctx.restore();

          // Detached bow section tilted the opposite way, half-swallowed by the ridge
          ctx.save();
          ctx.translate(px + dir * 28, baseY + 12);
          ctx.rotate(-dir * 0.44);
          ctx.fillStyle = silhouette;
          ctx.beginPath();
          ctx.moveTo(-14, 22);
          ctx.lineTo(-10, -6);
          ctx.lineTo(-2, -12);
          ctx.lineTo(16, -17);
          ctx.lineTo(20, 22);
          ctx.closePath();
          ctx.fill();
          // Broken bowsprit & splintered plank stubs
          ctx.fillRect(10, -19, 12, 2);
          ctx.fillStyle = rimColor;
          ctx.fillRect(-8, -11, 2, 10);
          ctx.fillRect(-3, -13, 2, 11);
          ctx.restore();
        } else if (kind > 0.62) {
          // Giant curved leviathan skeleton emerging from the ridge
          const dir = idx % 2 ? 1 : -1;
          // Curved spine segments
          for (let v = -5; v <= 5; v++) {
            const vx = px + v * 7;
            const vy = baseY - 10 - Math.cos(v * 0.35) * 9;
            rect(vx - 3, vy, 6, 3, silhouette);
            if (v >= -3 && v <= 2) {
              // Curved rib pairs arcing down into the ridge
              const ribH = 18 - Math.abs(v + 0.5) * 2.5;
              rect(vx - 1, vy + 2, 2, ribH + 10, silhouette);
              rect(vx + 1, vy - 2, 2, 4, rimColor);
            }
          }
          // Detailed skull, jaw, and hollow eye socket
          const sx = px + dir * 38;
          const sy = baseY - 14;
          polygon(
            [
              [sx - dir * 6, sy - 8],
              [sx + dir * 14, sy - 5],
              [sx + dir * 18, sy + 2],
              [sx - dir * 4, sy + 5],
            ],
            silhouette,
          );
          polygon(
            [
              [sx - dir * 2, sy + 6],
              [sx + dir * 15, sy + 4],
              [sx + dir * 12, sy + 9],
              [sx - dir * 4, sy + 9],
            ],
            rimColor,
          );
          rect(sx + dir * 3, sy - 4, 3, 3, "#061624");
        } else if (kind > 0.44 && tier.ruins) {
          // Segmented coral-ruin arch & broken fluted columns (matching ocean-floor ruins)
          const archR = 24 + t * 4;
          const segs = 9;
          for (let s = 0; s < segs; s++) {
            const a = Math.PI + (s / (segs - 1)) * Math.PI;
            const ax = px + Math.cos(a) * archR;
            const ay = baseY - 18 + Math.sin(a) * (archR * 0.95);
            rect(ax - 3, ay - 3, 6, 7, s % 2 ? silhouette : rimColor);
          }
          // Flanking stone piers extending deep into the ridge
          rect(px - archR - 4, baseY - 22, 8, 38, silhouette);
          rect(px + archR - 4, baseY - 22, 8, 38, silhouette);
          // Keystone crown & flanking broken fluted pillar
          rect(px - 5, baseY - 18 - archR - 4, 10, 7, rimColor);
          rect(px - archR - 18, baseY - 30, 7, 46, silhouette);
          rect(px - archR - 20, baseY - 33, 11, 3, rimColor);
          // Swaying kelp draped from the arch
          for (let k = 0; k < 4; k++) {
            const sway = Math.sin(time * 1.2 + idx + k * 0.6) * (k * 1.1);
            rect(px + archR - 2 + sway, baseY - 20 + k * 6, 2, 7, silhouette);
          }
          if (n > 0.72) {
            ctx.save();
            ctx.globalAlpha = 0.24 + Math.sin(time * 1.6 + idx) * 0.1;
            rect(px - 2, baseY - 18 - archR - 1, 4, 3, "#59f0df");
            ctx.restore();
          }
        } else if (kind > 0.44 && tier.vents) {
          // Stepped sunken temple pediment & abyssal hydrothermal chimneys
          if (n > 0.65) {
            for (let step = 0; step < 3; step++) {
              const sw = 54 - step * 14;
              rect(px - sw / 2, baseY - 10 - step * 9, sw, 10 + (step === 0 ? 16 : 0), step % 2 ? rimColor : silhouette);
            }
            rect(px - 22, baseY - 34, 5, 28, silhouette);
            rect(px + 17, baseY - 34, 5, 28, silhouette);
            // Trident crest
            rect(px - 1, baseY - 46, 3, 18, rimColor);
            rect(px - 7, baseY - 42, 2, 10, rimColor);
            rect(px + 6, baseY - 42, 2, 10, rimColor);
            rect(px - 7, baseY - 34, 15, 3, rimColor);
          } else {
            for (let c = -1; c <= 1; c++) {
              const cx = px + c * 11;
              const ch = 22 + (c === 0 ? 12 : 4);
              polygon(
                [
                  [cx - 8, baseY + 16],
                  [cx - 3, baseY - ch],
                  [cx + 3, baseY - ch],
                  [cx + 8, baseY + 16],
                ],
                c === 0 ? silhouette : rimColor,
              );
            }
            ctx.save();
            for (let p = 0; p < 4; p++) {
              const rise = ((time * 18 + p * 12 + idx * 7) % 48);
              ctx.globalAlpha = Math.max(0, 0.28 - rise / 150);
              const wx = px + Math.sin(time * 2 + p + idx) * 5;
              rect(wx - 1, baseY - 34 - rise, 3, 3, "#f59e42");
            }
            ctx.restore();
          }
        } else {
          // Giant branching deep-sea coral & bioluminescent tube-worm cluster grounded on the ridge
          const stalks = 3 + (idx % 2);
          for (let s = 0; s < stalks; s++) {
            const sx = px + (s - 1) * 10;
            const h = 22 + ((s * 7) % 14) + t * 4;
            const sway = Math.sin(time * 1.1 + idx + s) * 2.5;
            rect(sx - 1, baseY - h, 3, h + 16, silhouette);
            if (s % 2 === 0) {
              rect(sx - 6 + sway * 0.5, baseY - h + 7, 6, 2, rimColor);
              rect(sx + 2 + sway * 0.5, baseY - h + 11, 5, 2, rimColor);
            }
            ctx.save();
            ctx.globalAlpha = 0.28 + Math.sin(time * 2.2 + idx + s) * 0.14;
            rect(sx + sway - 2, baseY - h - 3, 4, 4, s % 2 ? "#5ef2e4" : "#8b7cf6");
            ctx.restore();
          }
        }
      }
    }

    // Subtle drifting twilight haze veils to soften depth transitions between 15m and 55m
    if (surface + 240 < height) {
      ctx.save();
      for (let v = 0; v < 4; v++) {
        const vy = surface + 280 + v * 155 + Math.sin(time * 0.4 + v) * 14;
        if (vy + 70 < 0 || vy - 70 > height) continue;
        const veil = ctx.createLinearGradient(0, vy - 55, 0, vy + 55);
        veil.addColorStop(0, "rgba(38, 125, 152, 0)");
        veil.addColorStop(0.5, "rgba(38, 125, 152, 0.055)");
        veil.addColorStop(1, "rgba(38, 125, 152, 0)");
        ctx.fillStyle = veil;
        ctx.fillRect(0, vy - 55, width, 110);
      }
      ctx.restore();
    }

    for (let i = 0; i < 85; i++) {
      const px = noise(i, 141) * (width + 55);
      const py = noise(i, 128) * (height + 40);
      const x =
        ((((px - horizontalOffset * 0.43 + time * (1 + noise(i, 55) * 4)) %
          (width + 55)) +
          width +
          55) %
          (width + 55)) -
        15;
      const y =
        (((py - camera.y * 0.66 - time * (1 + noise(i, 11) * 2)) %
          (height + 40)) +
          height +
          40) %
        (height + 40);
      const color = mixPair(i % 5 ? MOTE_DIM_PAIR : MOTE_BRIGHT_PAIR, jungleMixAt(camera.x + x));
      rect(x, y, 1 + (i % 9 === 0), 1, color);
    }

    // Rising parallax bubble streams from deep ocean vents and reefs.
    ctx.save();
    for (let stream = 0; stream < 8; stream++) {
      const span = width + 160;
      const baseX =
        ((((stream * 137 - horizontalOffset * 0.48) % span) + span) % span) - 80;
      const mix = jungleMixAt(camera.x + baseX);
      const bubbleColor = mixPair(MOTE_BRIGHT_PAIR, mix);
      for (let b = 0; b < 5; b++) {
        const riseSpan = Math.max(240, height + 60);
        const rawY =
          ((noise(stream, 601 + b) * riseSpan - time * (18 + (stream % 3) * 6) - camera.y * 0.52) %
            riseSpan +
            riseSpan) %
          riseSpan;
        const by = surface + 18 + rawY;
        if (by <= surface + 6 || by >= height) continue;
        const bx = baseX + Math.sin(time * 2.2 + b * 1.4 + stream) * 5;
        ctx.globalAlpha = 0.28 + (b % 2) * 0.14;
        const r = b % 3 === 0 ? 3 : 2;
        rect(bx, by, r, r, bubbleColor);
      }
    }
    ctx.restore();

    // Coordinated schools of small fish gliding through the mid-water parallax.
    for (let school = 0; school < 4; school++) {
      const span = width + 260;
      const dir = school % 2 === 0 ? 1 : -1;
      const speed = (16 + school * 4) * dir;
      const leadX =
        ((((school * 211 - horizontalOffset * (0.38 + school * 0.06) + time * speed) %
          span) +
          span) %
          span) -
        130;
      const leadY = surface + 60 + noise(school, 709) * 260 + Math.sin(time * 0.9 + school * 2) * 14;
      if (leadY < surface + 12 || leadY > height + 30) continue;
      const mix = jungleMixAt(camera.x + leadX);
      const color = mixPair(
        school % 2 === 0 ? FISH_SILHOUETTE_BRIGHT_PAIR : FISH_SILHOUETTE_DIM_PAIR,
        mix,
      );
      for (let f = 0; f < 6; f++) {
        const fx = leadX - dir * (f * 11 + (f % 2) * 4);
        const fy = leadY + ((f % 3) - 1) * 7 + Math.sin(time * 2.4 + f * 0.9 + school) * 3;
        if (fy <= surface + 4 || fy >= height) continue;
        rect(fx, fy, 4, 2, color);
        rect(fx - dir * 2, fy - 1, 2, 3, color);
      }
    }

    // Translucent shallow/mid-water jellyfish (< 30m)
    for (let j = 0; j < 5; j++) {
      const span = width + 200;
      const jx =
        ((((j * 179 - horizontalOffset * 0.34 + Math.sin(time * 0.5 + j) * 12) % span) + span) %
          span) -
        100;
      const pulse = Math.sin(time * 1.8 + j * 1.3);
      const travel = 290;
      const cycle = (((j * 73 - time * 6) % travel + travel) % travel) / travel;
      const jy = surface + 90 + cycle * travel - pulse * 3;
      if (jy <= surface + 12 || jy > surface + 480 || jy >= height) continue;
      const fade = Math.min(1, cycle / 0.16, (1 - cycle) / 0.16, clamp((surface + 480 - jy) / 24, 0, 1));
      if (fade <= 0.01) continue;
      const mix = jungleMixAt(camera.x + jx);
      const bellColor = mixPair(FISH_SILHOUETTE_BRIGHT_PAIR, mix);
      const tentColor = mixPair(FISH_SILHOUETTE_DIM_PAIR, mix);
      const bellW = 9 + Math.round(pulse * 1.5);
      ctx.save();
      ctx.globalAlpha = 0.32 * fade;
      rect(jx - bellW / 2, jy - 4, bellW, 4, bellColor);
      rect(jx - bellW / 2 + 2, jy - 6, Math.max(3, bellW - 4), 2, bellColor);
      ctx.globalAlpha = 0.22 * fade;
      for (let t = -1; t <= 1; t++) {
        const sway = Math.sin(time * 2.3 + j + t) * 1.5;
        rect(jx + t * 3 + sway, jy, 1, 8, tentColor);
      }
      ctx.restore();
    }

    // Distant deep-water shark / leviathan silhouettes cruising with sinuous swimming motion
    for (let w = 0; w < 2; w++) {
      const span = width + 520;
      const dir = w === 0 ? 1 : -1;
      const wx =
        ((((w * 461 - horizontalOffset * 0.21 + time * (12 + w * 3) * dir) % span) + span) %
          span) -
        260;
      const swimPhase = time * 2.2 + w * 2.1;
      const wy = surface + 430 + w * 340 + Math.sin(time * 0.55 + w * 2) * 16;
      if (wy < surface + 240 || wy > height + 60 || wy < -40) continue;
      ctx.save();
      ctx.globalAlpha = 0.36;
      const bodyColor = mixPair(LEVIATHAN_BODY_PAIR, jungleMixAt(camera.x + wx));
      const bellyColor = mixPair(LEVIATHAN_BELLY_PAIR, jungleMixAt(camera.x + wx));
      const headBob = Math.sin(swimPhase) * 2;
      const midWave = Math.sin(swimPhase - 0.9) * 3.5;
      const peduncleWave = Math.sin(swimPhase - 1.8) * 6;
      const tailWave = Math.sin(swimPhase - 2.5) * 9;

      // Swept-back pectoral fin (behind/under body)
      polygon(
        [
          [wx + dir * 16, wy + 7 + headBob * 0.5],
          [wx - dir * 2, wy + 22 + midWave * 0.6],
          [wx - dir * 7, wy + 18 + midWave * 0.6],
          [wx + dir * 4, wy + 8 + midWave * 0.5],
        ],
        bellyColor,
      );

      // Sinuous shark silhouette: pointed snout, curved dorsal fin, pelvic fin & crescent caudal tail
      polygon(
        [
          [wx + dir * 48, wy + 1 + headBob],
          [wx + dir * 32, wy - 7 + headBob * 0.6],
          [wx + dir * 14, wy - 11 + midWave * 0.4],
          // Iconic curved dorsal fin
          [wx + dir * 4, wy - 27 + midWave * 0.5],
          [wx - dir * 6, wy - 22 + midWave * 0.5],
          [wx - dir * 5, wy - 10 + midWave * 0.6],
          // Rear trunk & small second dorsal fin
          [wx - dir * 26, wy - 7 + peduncleWave * 0.6],
          [wx - dir * 31, wy - 13 + peduncleWave * 0.8],
          [wx - dir * 35, wy - 5 + peduncleWave * 0.85],
          [wx - dir * 47, wy - 3 + peduncleWave],
          // Crescent forked shark tail
          [wx - dir * 66, wy - 19 + tailWave],
          [wx - dir * 56, wy - 2 + tailWave * 0.8],
          [wx - dir * 63, wy + 13 + tailWave],
          [wx - dir * 46, wy + 4 + peduncleWave],
          // Pelvic fin & streamlined belly
          [wx - dir * 22, wy + 7 + peduncleWave * 0.5],
          [wx - dir * 27, wy + 13 + peduncleWave * 0.6],
          [wx - dir * 15, wy + 9 + midWave * 0.5],
          [wx + dir * 16, wy + 10 + midWave * 0.3],
          [wx + dir * 36, wy + 7 + headBob * 0.7],
        ],
        bodyColor,
      );

      // Subtle lighter underbelly & gill-slit accents
      ctx.globalAlpha = 0.25;
      rect(wx + dir * 20, wy + 1 + headBob * 0.5, 2, 5, bellyColor);
      rect(wx + dir * 24, wy + 1 + headBob * 0.5, 2, 5, bellyColor);
      ctx.restore();
    }

    // Bioluminescent jellyfish (15m-30m only), abyssal creatures (>30m), lantern-fish, and plankton
    const bioColors = ["#5ef2e4", "#a78bfa", "#38bdf8", "#fb7185"];
    ctx.save();
    for (let b = 0; b < 8; b++) {
      const span = width + 220;
      const bx =
        ((((b * 157 - horizontalOffset * (0.33 + (b % 3) * 0.08) + Math.sin(time * 0.6 + b) * 16) %
          span) +
          span) %
          span) -
        110;
      const depthBand = 248 + (b % 3) * 58;
      const pulse = Math.sin(time * 1.9 + b * 1.4);
      const travel = 90;
      const cycle = (((b * 41 - time * 7) % travel + travel) % travel) / travel;
      const by = surface + depthBand + cycle * travel - pulse * 3;
      if (by <= surface + 240 || by > surface + 480 || by >= height + 20 || by < -20) continue;
      const fade = Math.min(1, cycle / 0.2, (1 - cycle) / 0.2, clamp((surface + 480 - by) / 24, 0, 1));
      if (fade <= 0.01) continue;
      const glow = bioColors[b % bioColors.length];
      ctx.globalAlpha = (0.09 + (pulse + 1) * 0.05) * fade;
      const bw = 8 + Math.round(pulse * 1.5);
      rect(bx - bw / 2 - 2, by - 6, bw + 4, 8, glow);
      ctx.globalAlpha = (0.2 + (pulse + 1) * 0.08) * fade;
      rect(bx - bw / 2, by - 4, bw, 4, glow);
      ctx.globalAlpha = (0.16 + (pulse + 1) * 0.06) * fade;
      for (let t = -1; t <= 1; t++) {
        const sway = Math.sin(time * 2.5 + b + t) * 2;
        rect(bx + t * 3 + sway, by, 1, 9, glow);
      }
    }

    // Beyond 30m (> surface + 480): Abyssal angler / lantern-fish with dangling glowing lure
    for (let a = 0; a < 10; a++) {
      const span = width + 280;
      const dir = a % 2 === 0 ? 1 : -1;
      const ax =
        ((((a * 193 - horizontalOffset * (0.36 + (a % 3) * 0.07) + time * (11 + (a % 3) * 3) * dir) %
          span) +
          span) %
          span) -
        140;
      const ay = surface + 505 + noise(a, 881) * 760 + Math.sin(time * 1.2 + a * 1.7) * 8;
      if (ay <= surface + 480 || ay >= height + 20 || ay < -20) continue;
      const lureColor = a % 3 === 0 ? "#fbbf24" : "#5ef2e4";
      const bodyColor = "#0a2235";
      ctx.globalAlpha = 0.55;
      // Hulking body & tail
      rect(ax - 6, ay - 4, 12, 8, bodyColor);
      rect(ax + dir * 4, ay - 3, 4, 6, bodyColor);
      rect(ax - dir * 9, ay - 2, 4, 4, bodyColor);
      rect(ax - dir * 12, ay - 4, 3, 8, bodyColor);
      // Curved esca stalk + pulsing lantern lure ahead of mouth
      rect(ax + dir * 5, ay - 7, 2, 4, bodyColor);
      rect(ax + dir * 7, ay - 8, 4, 1, bodyColor);
      const bob = Math.sin(time * 2.8 + a) * 1.5;
      ctx.globalAlpha = 0.25 + (Math.sin(time * 3.2 + a) + 1) * 0.15;
      rect(ax + dir * 10 - 2, ay - 6 + bob - 2, 6, 6, lureColor);
      ctx.globalAlpha = 0.75;
      rect(ax + dir * 10, ay - 6 + bob, 2, 2, lureColor);
    }

    // Beyond 30m (> surface + 480): Undulating abyssal gulper eels with glowing tail tips
    for (let e = 0; e < 5; e++) {
      const span = width + 320;
      const dir = e % 2 === 0 ? 1 : -1;
      const ex =
        ((((e * 263 - horizontalOffset * 0.3 + time * (16 + e * 2) * dir) % span) + span) %
          span) -
        160;
      const ey = surface + 540 + e * 145 + Math.sin(time * 0.8 + e) * 12;
      if (ey <= surface + 480 || ey >= height + 20 || ey < -20) continue;
      ctx.globalAlpha = 0.45;
      for (let s = 0; s < 8; s++) {
        const sx = ex - dir * s * 5;
        const sy = ey + Math.sin(time * 3.4 - s * 0.7 + e) * 3;
        const size = s === 0 ? 4 : s < 4 ? 3 : 2;
        rect(sx, sy, size, size, "#091e30");
        if (s === 7) {
          ctx.globalAlpha = 0.65;
          rect(sx, sy, 2, 2, e % 2 ? "#a78bfa" : "#38bdf8");
          ctx.globalAlpha = 0.45;
        }
      }
    }

    // Beyond 30m (> surface + 480): Big abyssal squids gliding with trailing tentacles
    for (let sq = 0; sq < 4; sq++) {
      const span = width + 420;
      const dir = sq % 2 === 0 ? 1 : -1;
      const sqx =
        ((((sq * 317 - horizontalOffset * 0.25 + time * (10 + sq * 2) * dir) % span) + span) %
          span) -
        210;
      const sqy = surface + 530 + sq * 190 + Math.sin(time * 0.7 + sq * 1.9) * 14;
      if (sqy <= surface + 480 || sqy >= height + 40 || sqy < -40) continue;
      const bodyColor = "#091e30";
      ctx.globalAlpha = 0.42;
      // Spear-shaped rear mantle fin & torpedo mantle
      polygon(
        [
          [sqx + dir * 24, sqy],
          [sqx + dir * 10, sqy - 9],
          [sqx + dir * 4, sqy - 5],
          [sqx - dir * 18, sqy - 6],
          [sqx - dir * 18, sqy + 6],
          [sqx + dir * 4, sqy + 5],
          [sqx + dir * 10, sqy + 9],
        ],
        bodyColor,
      );
      // Trailing undulating arms & two long feeding tentacles
      for (let arm = -2; arm <= 2; arm++) {
        const longArm = Math.abs(arm) === 1;
        const segs = longArm ? 7 : 5;
        for (let s = 0; s < segs; s++) {
          const wave = Math.sin(time * 2.6 + sq + arm * 0.9 - s * 0.6) * (1.2 + s * 0.5);
          const ax = sqx - dir * (20 + s * 5);
          const ay = sqy + arm * 2.2 + wave;
          rect(ax, ay, 5, s < 3 ? 2 : 1, bodyColor);
        }
      }
      // Faint bioluminescent eye & mantle spots
      ctx.globalAlpha = 0.55 + Math.sin(time * 2.2 + sq) * 0.15;
      const spotColor = sq % 2 === 0 ? "#a78bfa" : "#5ef2e4";
      rect(sqx - dir * 14, sqy - 3, 2, 2, spotColor);
      rect(sqx + dir * 2, sqy - 1, 2, 2, spotColor);
    }

    for (let l = 0; l < 18; l++) {
      const span = width + 240;
      const dir = l % 2 === 0 ? 1 : -1;
      const lx =
        ((((l * 131 - horizontalOffset * 0.45 + time * (15 + (l % 4) * 3) * dir) % span) + span) %
          span) -
        120;
      const ly = surface + 265 + noise(l, 907) * 920 + Math.sin(time * 1.7 + l) * 6;
      if (ly <= surface + 240 || ly >= height + 10 || ly < -10) continue;
      const glow = bioColors[(l + 1) % bioColors.length];
      ctx.globalAlpha = 0.35;
      rect(lx, ly, 5, 2, "#0d293e");
      rect(lx - dir * 2, ly - 1, 2, 4, "#0d293e");
      ctx.globalAlpha = 0.55 + Math.sin(time * 3.1 + l) * 0.25;
      rect(lx + dir * 5, ly - 1, 2, 2, glow);
    }

    for (let p = 0; p < 48; p++) {
      const span = width + 80;
      const px =
        ((((noise(p, 953) * span - horizontalOffset * 0.48 + Math.sin(time * 0.8 + p) * 14) % span) +
          span) %
          span) -
        40;
      const py = surface + 250 + noise(p, 967) * 1050 + Math.cos(time * 0.9 + p) * 10;
      if (py <= surface + 240 || py >= height || py < 0) continue;
      ctx.globalAlpha = 0.22 + (Math.sin(time * 2.4 + p * 0.7) + 1) * 0.2;
      rect(px, py, p % 4 === 0 ? 2 : 1, p % 4 === 0 ? 2 : 1, bioColors[p % bioColors.length]);
    }
    ctx.restore();

    for (let i = 0; i < 27; i++) {
      const span = width + 180;
      const x =
        ((((i * 73 - horizontalOffset * 0.55 + time * (i % 2 ? 14 : -11)) %
          span) +
          span) %
          span) -
        90;
      const y =
        surface + 35 + noise(i, 12) * 410 + Math.sin(time * 1.9 + i) * 2;
      if (y < 0 || y > height) continue;
      const size = i % 5 === 0 ? 1.4 : 0.8;
      const direction = i % 2 ? 1 : -1;
      const color = mixPair(
        i % 5 === 0 ? FISH_SILHOUETTE_BRIGHT_PAIR : FISH_SILHOUETTE_DIM_PAIR,
        jungleMixAt(camera.x + x),
      );
      rect(x, y, 5 * size, 2, color);
      rect(x + 1, y - 1, 3 * size, 4, color);
      rect(x - direction * 2, y - 1, 2 * size, 4, color);
    }
    ctx.restore();
  }

  // The two-tile beach cap used to end in a perfectly rectangular color
  // change. Blend only the sand/substrate interface, not the lighting or
  // the actual tile materials. Cache the small pixel masks by neighbor layout.
  const beachEdgeMasks = new Map();
  function blendBeachEdge(world, tx, ty, material) {
    const depth = ty - groundAt(tx);
    const isSubstrate = (m) => m === MATERIAL.soil || m === MATERIAL.stone;
    if (depth < 0 || depth > 3 || (material !== MATERIAL.sand && !isSubstrate(material))) return;
    const neighbors = [];
    let hasBlend = false;
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const nx = tx + dx, ny = ty + dy;
        const other = tileAt(world, nx, ny);
        const otherDepth = ny - groundAt(nx);
        const blend = otherDepth >= 0 && otherDepth <= 3 &&
          ((material === MATERIAL.sand && isSubstrate(other)) ||
           (isSubstrate(material) && other === MATERIAL.sand));
        neighbors.push(blend ? other : 0);
        hasBlend ||= blend;
      }
    }
    if (!hasBlend) return;
    const key = neighbors.join(',');
    let mask = beachEdgeMasks.get(key);
    if (!mask) {
      mask = canvas.ownerDocument.createElement("canvas");
      mask.width = mask.height = TILE;
      const maskCtx = mask.getContext("2d");
      if (!maskCtx?.createImageData || !maskCtx?.putImageData) return;
      const pixels = maskCtx.createImageData(TILE, TILE);
      const rgb = neighbors.map((m) => m ? palettes[m][0].slice(1).match(/../g).map((v) => parseInt(v, 16)) : null);
      for (let y = 0; y < TILE; y++) {
        for (let x = 0; x < TILE; x++) {
          // Bilinear weights between tile centers; only the neighboring
          // material contributes. Centers retain the original tile artwork.
          const dx = x < TILE / 2 ? -1 : 1;
          const dy = y < TILE / 2 ? -1 : 1;
          const wx = Math.abs(x + .5 - TILE / 2) / TILE;
          const wy = Math.abs(y + .5 - TILE / 2) / TILE;
          const samples = [[4 + dx, wx * (1 - wy)], [4 + dy * 3, wy * (1 - wx)], [4 + dx + dy * 3, wx * wy]];
          let weight = 0, r = 0, g = 0, b = 0;
          for (const [index, w] of samples) {
            if (!rgb[index]) continue;
            weight += w;
            r += rgb[index][0] * w;
            g += rgb[index][1] * w;
            b += rgb[index][2] * w;
          }
          if (!weight) continue;
          const i = (y * TILE + x) * 4;
          pixels.data[i] = r / weight;
          pixels.data[i + 1] = g / weight;
          pixels.data[i + 2] = b / weight;
          pixels.data[i + 3] = weight * 255;
        }
      }
      maskCtx.putImageData(pixels, 0, 0);
      if (beachEdgeMasks.size >= 256) beachEdgeMasks.clear();
      beachEdgeMasks.set(key, mask);
    }
    ctx.drawImage(mask, tx * TILE, ty * TILE);
  }

  function drawTile(world, tx, ty, material, oreOpacity, overview, time = 0) {
    const x = tx * TILE;
    const y = ty * TILE;
    if (material === MATERIAL.cauldron) {
      rect(x+2,y+6,12,8,"#252c36"); rect(x+3,y+7,10,6,"#59656e");
      rect(x+1,y+5,14,3,"#252c36");rect(x+3,y+5,10,1,"#b0cf83");
      rect(x+4,y+14,2,2,"#252c36");rect(x+10,y+14,2,2,"#252c36");
      return;
    }
    if (material === MATERIAL.fireplace) {
      rect(x + 1, y + 12, 14, 4, "#2b363b");
      rect(x + 2, y + 11, 12, 3, "#414f55");
      rect(x + 3, y + 11, 10, 1, "#627379");
      rect(x + 3, y + 9, 10, 2, "#4d3324");
      rect(x + 4, y + 8, 8, 2, "#734b34");
      const flicker = Math.round(Math.sin(time * 13 + x) * 1.5);
      rect(x + 4, y + 4 - Math.max(0, flicker), 8, 6 + Math.max(0, flicker), "#d95c48");
      rect(x + 5, y + 2 + Math.min(0, flicker), 6, 7, "#f09c46");
      rect(x + 6, y + 5, 4, 4, "#ffe17d");
      return;
    }
    if (material === MATERIAL.workbench) {
      const [wood, rim, shadow, highlight] = woodPalette;
      rect(x + 2, y + 7, 3, 9, shadow);
      rect(x + 11, y + 7, 3, 9, shadow);
      rect(x + 3, y + 8, 1, 7, rim);
      rect(x + 12, y + 8, 1, 7, rim);
      rect(x + 4, y + 11, 8, 2, wood);
      rect(x, y + 3, 16, 6, shadow);
      rect(x + 1, y + 4, 14, 3, rim);
      rect(x + 2, y + 4, 12, 1, highlight);
      rect(x + 2, y + 7, 12, 1, wood);
      return;
    }
    const ore = ORE_MATERIALS.has(material);
    const rock = ore
      ? isDeepstoneAt(tx, ty)
        ? MATERIAL.deepstone
        : MATERIAL.stone
      : material;
    const seed = tx - WEST_EXTENSION;
    const jungleTempleBlock =
      !ore &&
      material !== MATERIAL.wood &&
      material !== MATERIAL.sand &&
      isJungleTempleMasonry(seed, ty);
    const jungleCavernBlock =
      !jungleTempleBlock &&
      material === MATERIAL.stone &&
      isInJungleCaveRegion(seed, ty);
    const rockBlend = jungleTempleBlock || jungleCavernBlock ? null : undergroundRockBlendAt(tx, ty);
    const mixedRock = rockBlend !== null && (rock === MATERIAL.stone || rock === MATERIAL.deepstone);
    const texture = material === MATERIAL.stone && !jungleTempleBlock && !jungleCavernBlock && !(rockBlend > 0)
      ? firstCaveRockVariant(tx, ty) : null;
    const deepTexture = material === MATERIAL.deepstone && !jungleTempleBlock && rockBlend === 1
      ? undergroundRockVariant(tx, ty) : null;
    const jungleTexture = jungleCavernBlock ? jungleCaveRockVariant(tx, ty) : null;
    const palette = jungleTempleBlock
      ? jungleTempleTilePalette
      : jungleTexture
        ? jungleCaveTilePalettes[jungleTexture]
        : firstCaveTilePalettes[texture] ?? undergroundTilePalettes[deepTexture] ??
          (mixedRock
            ? rockGradientPalettes[Math.round(clamp(rockBlend + (rock === MATERIAL.deepstone ? .035 : -.035), 0, 1) * ROCK_GRADIENT_STEPS)]
            : palettes[rock]);
    const [base, light, dark, bright] = palette;
    if (overview) {
      rect(x, y, TILE, TILE, oreOpacity > 0.5 ? palettes[material][1] : base);
      return;
    }
    const variation = noise(seed, ty, 9);
    const top = !tileAt(world, tx, ty - 1);
    const left = !tileAt(world, tx - 1, ty);
    const right = !tileAt(world, tx + 1, ty);
    rect(x, y, TILE, TILE, base);
    if (material === MATERIAL.wood) {
      rect(x, y + 1, 16, 1, light);
      rect(x, y + 5, 16, 1, dark);
      rect(x, y + 11, 16, 2, dark);
      rect(x + 3, y + 3, 8, 1, bright);
      rect(x + 11, y + 8, 2, 3, dark);
      return;
    }
    if (jungleTempleBlock) {
      const courseOffset = ty % 2 ? 4 : 11;
      rect(x, y + 14, TILE, 2, dark);
      rect(x + courseOffset, y, 2, 15, dark);
      rect(x + courseOffset + 2, y + 1, 1, 11, light);
      if (variation > 0.62) rect(x + 2, y + 4, 8, 2, light);
      if (variation > 0.84) rect(x + 4, y + 8, 6, 2, bright);
    } else {
      for (let i = 0; i < 5; i++) {
        const sx = 1 + Math.floor(noise(seed, ty, i * 2 + 31) * 12);
        const sy = 2 + Math.floor(noise(seed, ty, i * 2 + 32) * 12);
        rect(
          x + sx,
          y + sy,
          1 + Math.floor(noise(seed, ty, i + 51) * 3),
          i % 3 ? 1 : 2,
          i % 2 ? light : dark,
        );
      }
      if (jungleTexture === "loam" || jungleTexture === "ochre") {
        for (let i = 0; i < 3; i++) {
          const px = 1 + Math.floor(noise(seed, ty, 311 + i) * 7);
          const py = 3 + i * 4 + Math.floor(noise(seed, ty, 321 + i) * 2);
          rect(x + px, y + py, 6 + (i % 3), 1, i === 1 ? light : dark);
        }
      } else if (jungleTexture === "mossrock" && variation > 0.4) {
        rect(x + 2, y + 4, 9, 2, light);
        rect(x + 5, y + 9, 7, 2, dark);
      }
    }
    if (texture === "gravel") {
      for (let i = 0; i < 6; i++) {
        const px = 1 + Math.floor(noise(seed, ty, 151 + i) * 12);
        const py = 2 + Math.floor(noise(seed, ty, 171 + i) * 11);
        rect(x + px, y + py + 1, 3, 2, dark);
        rect(x + px, y + py, 2, 1, i % 3 ? light : bright);
      }
    } else if (texture === "earth") {
      for (let i = 0; i < 3; i++) {
        const px = 1 + Math.floor(noise(seed, ty, 191 + i) * 7);
        const py = 3 + i * 4 + Math.floor(noise(seed, ty, 201 + i) * 2);
        rect(x + px, y + py, 5 + i % 3, 1, i === 1 ? light : dark);
      }
    } else if (texture === "slate") {
      rect(x + 1, y + 5 + Math.floor(variation * 4), 11, 1, dark);
      rect(x + 4, y + 6 + Math.floor(variation * 4), 8, 1, light);
    } else if (deepTexture === "strata" && variation > 0.3) {
      // Thin, subdued deep-rock layers; the ore glints remain much brighter.
      rect(x + 1, y + 5 + Math.floor(variation * 4), 9, 1, dark);
      rect(x + 6, y + 6 + Math.floor(variation * 4), 5, 1, light);
    } else if (deepTexture === "shale" && variation > 0.65) {
      rect(x + 3, y + 4, 6, 1, dark);
      rect(x + 6, y + 5, 5, 1, light);
    }
    if (variation < 0.29 && material !== MATERIAL.sand) {
      const h = 3 + Math.floor(variation * 25);
      rect(x + 2, y + h, 9, 1, dark);
      rect(x + 7, y + h + 1, 6, 1, dark);
    }
    if (top) {
      rect(x, y, 16, 2, light);
      rect(
        x + Math.floor(variation * 6),
        y,
        5 + Math.floor(variation * 5),
        1,
        bright,
      );
    }
    if (left) rect(x, y + 2, 1, 14, light);
    if (right) rect(x + 14, y + 2, 2, 14, dark);
    if (rock === MATERIAL.stone || rock === MATERIAL.deepstone) {
      const dryAbove = top && isDryIslandCave(seed, ty - 1);
      const dryBelow = isDryIslandCave(seed, ty + 1);
      if (dryAbove || dryBelow) {
        const rim = mixedRock ? mixPair(rockRimGradient, rockBlend) : rock === MATERIAL.deepstone ? "#6a587d" : "#657a7d";
        const width = 5 + Math.floor(variation * 11);
        const offset = variation < 0.5 ? 0 : TILE - width;
        if (dryAbove) {
          rect(x + offset, y, width, 1, rim);
          rect(x + offset + 2, y + 2, width - 3, 2, light);
        }
        if (dryBelow) {
          rect(x + offset, y + 14, width, 2, light);
          rect(x + offset + 1, y + 15, width - 2, 1, rim);
        }
      }
    }
    blendBeachEdge(world, tx, ty, material);
    if (oreOpacity > 0) {
      const [, mineral, shadow, glint] = palettes[material];
      ctx.globalAlpha = oreOpacity;
      if (material === MATERIAL.yellowGem || material === MATERIAL.orangeGem) {
        const yellow = material === MATERIAL.yellowGem;
        const offset = Math.floor(noise(seed, ty, 171) * 3);
        const px = x + 2 + offset, py = y + 2;
        if (yellow) {
          polygon([[px, py + 5], [px + 4, py], [px + 9, py + 2], [px + 11, py + 7],
            [px + 6, py + 11], [px + 2, py + 10]], shadow);
          polygon([[px + 1, py + 5], [px + 4, py + 1], [px + 8, py + 3],
            [px + 9, py + 7], [px + 5, py + 9]], mineral);
          polygon([[px + 1, py + 5], [px + 4, py + 1], [px + 5, py + 5]], glint);
          rect(x + 2, y + 12, 2, 2, mineral);
        } else {
          for (const [dx, dy, h] of [[0, 4, 8], [4, 0, 12], [8, 5, 7]]) {
            const cx = px + dx - 1, cy = py + dy;
            polygon([[cx, cy + 3], [cx + 2, cy], [cx + 4, cy + 3],
              [cx + 4, cy + h], [cx, cy + h]], shadow);
            polygon([[cx, cy + 3], [cx + 2, cy], [cx + 2, cy + h - 1],
              [cx, cy + h - 1]], mineral);
            rect(cx + 1, cy + 3, 1, Math.max(2, h - 5), glint);
          }
        }
      } else for (let i = 0; i < 3; i++) {
        const px = x + 2 + i * 4;
        const py = y + 3 + Math.floor(noise(seed, ty, 85 + i) * 8);
        const size = i === 1 ? 5 : 4;
        polygon(
          [
            [px, py + 2],
            [px + 2, py],
            [px + size, py + 1],
            [px + size - 1, py + 4],
            [px + 1, py + 5],
          ],
          mineral,
        );
        rect(px + 2, py + 1, size - 2, 1, glint);
        rect(px + 1, py + 4, size - 2, 1, shadow);
      }
      ctx.globalAlpha = 1;
    }
  }

  function coral(x, y, seed) {
    const [shade, mid, tip] =
      coralColors[Math.floor(noise(seed, 2) * coralColors.length)];
    const tall = 8 + Math.floor(noise(seed, 3) * 23);
    rect(x - 4, y - 2, 10, 2, shade);
    rect(x - 1, y - tall, 3, tall, mid);
    rect(x + 1, y - tall + 1, 1, tall - 1, shade);
    rect(x - 1, y - tall - 2, 3, 2, tip);
    for (let i = 0; i < 4; i++) {
      const direction = i % 2 ? 1 : -1;
      const by = y - 5 - Math.floor((i / 5) * tall);
      const width = 3 + Math.floor(noise(seed, i + 4) * 5);
      const height = 3 + Math.floor(noise(seed, i + 9) * 7);
      const bx = direction < 0 ? x - width : x + 1;
      rect(bx, by, width + 1, 2, mid);
      rect(
        bx + (direction > 0 ? width - 1 : 0),
        by - height,
        2,
        height + 1,
        mid,
      );
      rect(bx + (direction > 0 ? width - 1 : 0), by - height, 2, 1, tip);
    }
  }

  function makeGlowCoral() {
    const sprite = canvas.ownerDocument.createElement("canvas");
    sprite.width = 84;
    sprite.height = 84;
    const art = sprite.getContext("2d");
    const glow = art.createRadialGradient(42, 36, 5, 42, 36, 41);
    glow.addColorStop(0, "#46f9ba55");
    glow.addColorStop(0.53, "#2cdfa82d");
    glow.addColorStop(1, "#2cdfa800");
    art.fillStyle = glow;
    art.fillRect(0, 0, sprite.width, sprite.height);
    art.translate(42, 62);
    rect(-8, -3, 16, 3, "#285c5d", art);
    art.lineJoin = "bevel";

    for (const [width, color, offset] of [
      [6, "#245e61", 0],
      [4, "#39af90", 0],
      [1, "#9cf4c8", -1],
    ]) {
      art.lineWidth = width;
      art.strokeStyle = color;
      for (const branch of glowCoralBranches) {
        art.beginPath();
        art.moveTo(branch[0][0] + offset, branch[0][1]);
        for (const [x, y] of branch.slice(1)) art.lineTo(x + offset, y);
        art.stroke();
      }
    }
    for (const branch of glowCoralBranches) {
      const [x, y] = branch.at(-1);
      rect(x - 3, y - 2, 7, 4, "#5bdfae", art);
      rect(x - 2, y - 3, 4, 3, "#d4ffcb", art);
    }
    return sprite;
  }

  function drawGlowCoral(x, y, mirrored) {
    ctx.save();
    ctx.translate(x, y);
    if (mirrored) ctx.scale(-1, 1);
    ctx.drawImage(glowCoral, -42, -62);
    ctx.restore();
  }

  function palm(tree) {
    for (const [i, strip] of tree.trunk.entries()) {
      rect(
        strip.x,
        strip.y,
        strip.width,
        2,
        i % 4 === 0 ? "#7f5b4a" : "#9d7557",
      );
      rect(strip.x, strip.y, 2, 2, "#cca177");
    }
    const topX = tree.x + tree.direction * 14;
    const topY = tree.y - tree.height + 1;
    const paths = [
      [-31, -5, -13],
      [-28, 11, -4],
      [-19, -15, -18],
      [14, -17, -18],
      [31, -5, -11],
      [32, 13, -2],
      [9, 18, 1],
    ];
    for (const [dx, dy, arc] of paths) {
      for (let i = 0; i < 12; i++) {
        const t = i / 12;
        const px = topX + dx * t;
        const py = topY + dy * t + Math.sin(Math.PI * t) * arc * 0.63;
        rect(px, py, 5 - t * 3, 5 - t * 3, i % 3 ? "#315e52" : "#50795a");
        if (i < 9)
          rect(px + (dx > 0 ? 1 : -1), py + 3, 3, 4 - t * 2, "#294d4a");
      }
    }
    rect(topX - 3, topY, 6, 4, "#745747");
  }

  function jungleTree(tree, time, reducedMotion) {
    drawJungleTree(rect, polygon, tree, time, reducedMotion);
  }

  function outsideCaveWall(tx, ty) {
    return ty < firstCaveRows[tx];
  }

  const groveWallColors = [
    colorPair("#2b343a", "#304b3a"),
    colorPair("#232d35", "#263d31"),
    colorPair("#3a474b", "#526b48"),
  ];
  const undergroundWallGradient = [
    colorPair("#2b343a", "#27253a"),
    colorPair("#232d35", "#211e32"),
    colorPair("#3a474b", "#3a334d"),
  ];

  function caveWall(world, tx, ty, overview, time = 0) {
    const x = tx * TILE;
    const y = ty * TILE;
    const detail = noise(tx, ty, 91);
    const wet = waterTileAt(world, tx, ty);
    const abyss = ty >= 113;
    const jungleMix = wet ? jungleMixAt(x + TILE * 0.5) : 0;
    const palette = (abyss ? ABYSS_CAVE_PAIRS : WET_CAVE_PAIRS).map((pair) => mixPair(pair, jungleMix));
    const column = tx - WEST_EXTENSION;
    const jungleCave = !wet && isDryJungleCave(column, ty);
    const underground = !wet && !jungleCave && ty >= ISLAND_DEEPSTONE_ROW;
    const caveRock = !wet && !jungleCave && !underground
      ? firstCaveRockVariant(tx, ty) : null;
    const undergroundBlend = !wet && !jungleCave ? undergroundRockBlendAt(tx, ty) : null;
    const deepTexture = underground && undergroundBlend === 1
      ? undergroundRockVariant(tx, ty) : null;
    const masonry = underground && isDungeonMasonry(column, ty);
    const jungleMoss = jungleCave ? jungleMossProgress(ty) : 0;
    const jungleScripture = jungleCave ? jungleScriptureProgress(ty) : 0;
    const jungleDeep = jungleCave && ty >= JUNGLE_DEEPSTONE_ROW;
    const jungleTemple = jungleCave && isJungleTempleMasonry(column, ty);
    const jungleWallVariant = jungleCave && !jungleTemple ? jungleCaveRockVariant(tx, ty) : null;
    const pool = wet && isGrovePool(column, ty);
    const moss = !underground && !jungleCave && (!wet || pool) && ty > 36
      ? Math.max(0, 1 - groveMossDistance(column, ty) / ROOT_GROVE.wallMossReach) : 0;
    // Broad patches follow the stone grain. Their coverage falls away before the foreground moss does.
    const patch = noise(Math.floor(column / 4), Math.floor(ty / 3), 119) * .7 + detail * .3;
    const tint = moss * (moss > .66 || patch < moss ** 1.5 ? 1 : .18);
    const [base, shadow, grain] = wet && !pool
      ? palette
      : masonry
        ? ["#342941", "#261e34", "#4b3c59"]
        : jungleTemple
          ? ["#29382e", "#1a251f", "#4b664f"]
        : undergroundBlend !== null && undergroundBlend > 0
          ? (undergroundWallPalettes[deepTexture] ??
            undergroundWallGradient.map((colors) => mixPair(colors, undergroundBlend)))
          : underground
            ? ["#27253a", "#211e32", "#3a334d"]
            : jungleCave
            ? (jungleDeep
                ? (detail < 0.45 ? ["#1e342d", "#152520", "#345644"] : ["#233130", "#182324", "#374d49"])
                : jungleCaveWallPalettes[jungleWallVariant])
            : (firstCaveWallPalettes[caveRock] ?? groveWallColors).map((colors) => mixPair(colors, tint));
    if (overview) {
      rect(x, y, TILE, TILE, base);
      return;
    }
    let exposedEdges = 0;
    for (const { dx, dy, bit } of caveWallEdges) {
      const neighborX = tx + dx;
      const neighborY = ty + dy;
      // Air below the surface can still have a cave wall behind it.
      if (
        outsideCaveWall(neighborX, neighborY) &&
        !tileAt(world, neighborX, neighborY)
      )
        exposedEdges |= bit;
    }
    const context = exposedEdges ? tileCtx : ctx;
    const tileX = exposedEdges ? 0 : x;
    const tileY = exposedEdges ? 0 : y;
    rect(tileX, tileY, TILE, TILE, base, context);
    if (masonry || jungleTemple) {
      // Broken courses have wide blocks and uneven joints; temple bricks add bronze frieze accents.
      const stagger = ty % 2 ? 6 : 13;
      rect(tileX, tileY + 14, TILE, 2, shadow, context);
      if ((tx + ty) % 2 === 0) {
        rect(tileX + stagger, tileY, 2, 15, shadow, context);
        rect(tileX + stagger + 2, tileY + 1, 1, 9, grain, context);
      }
      rect(
        tileX + Math.floor(detail * 7),
        tileY + 2,
        5 + Math.floor(detail * 5),
        2,
        jungleTemple && detail > 0.7 ? "#6e6540" : grain,
        context,
      );
      if (detail > 0.77) {
        rect(tileX + 7, tileY + 6, 7, 3, shadow, context);
        rect(tileX + 11, tileY + 9, 3, 2, shadow, context);
      }
    } else if (wet) {
      rect(tileX + Math.floor(detail * 8), tileY + 3, 6, 1, grain, context);
      rect(
        tileX + 2,
        tileY + 10 + Math.floor(detail * 3),
        9,
        2,
        shadow,
        context,
      );
    } else {
      // Background geology is deliberately muted: it should not compete with ore.
      const firstCaveBackdrop = caveRock !== null;
      context.save();
      if (firstCaveBackdrop) context.globalAlpha *= 0.55;
      const band =
        Math.sin(tx * 0.47 + ty * 0.51) + Math.sin(tx * 0.15 - ty * 0.27);
      const seam = 5 + Math.round(band * 2);
      if (band > (firstCaveBackdrop ? 0.15 : -0.5)) {
        rect(tileX, tileY + seam, 7 + Math.floor(detail * 8),
          firstCaveBackdrop ? 1 : 3, shadow, context);
        rect(tileX + 3, tileY + seam - 1, 4 + Math.floor(detail * 6),
          1, grain, context);
      }
      if (detail > (firstCaveBackdrop ? 0.74 : 0.47)) {
        const fleck = Math.floor(detail * 12);
        rect(tileX + fleck, tileY + 10, firstCaveBackdrop ? 3 : 5,
          firstCaveBackdrop ? 1 : 3, shadow, context);
        rect(tileX + fleck + 2, tileY + 9, 3, 1, grain, context);
      }
      if (caveRock === "gravel") {
        for (let i = 0; i < 3; i++) {
          const px = 2 + Math.floor(noise(tx, ty, 251 + i) * 10);
          const py = 2 + Math.floor(noise(tx, ty, 261 + i) * 11);
          rect(tileX + px, tileY + py + 1, 2, 1, shadow, context);
          rect(tileX + px, tileY + py, 2, 1, grain, context);
        }
      } else if (caveRock === "earth") {
        rect(tileX + 2, tileY + 3 + Math.floor(detail * 3), 8, 1, shadow, context);
        rect(tileX + 5, tileY + 11, 6, 1, grain, context);
      } else if (deepTexture === "strata" && detail > 0.3) {
        rect(tileX + 2, tileY + 4 + Math.floor(detail * 4), 10, 1, shadow, context);
        rect(tileX + 7, tileY + 10, 5, 1, grain, context);
      } else if (deepTexture === "shale" && detail > 0.55) {
        rect(tileX + 3, tileY + 6, 7, 1, shadow, context);
      } else if (jungleCave && !jungleTemple && detail > 0.58) {
        rect(tileX + 3 + Math.floor(detail * 6), tileY + 1, 2, 12, shadow, context);
        rect(tileX + 4 + Math.floor(detail * 6), tileY + 2, 1, 9, "#486e46", context);
      }
      context.restore();
    }
    if (exposedEdges) {
      tileCtx.globalCompositeOperation = "destination-out";
      for (const { fade, bit } of caveWallEdges) {
        if (!(exposedEdges & bit)) continue;
        tileCtx.fillStyle = fade;
        tileCtx.fillRect(0, 0, TILE, TILE);
      }
      tileCtx.globalCompositeOperation = "source-over";
      ctx.drawImage(tileCanvas, x, y);
    }

    if (jungleCave && ty >= JUNGLE_CAVE.scriptureStartRow && !masonry && !exposedEdges &&
        noise(Math.floor(tx / 2), ty, 313) < 0.11 && noise(tx, ty, 319) < 0.72) {
      drawJungleWallGlyphs(rect, x, y, tx, ty, 0.36 + jungleScripture * 0.34, overview ? 0 : time);
    }

    if (!masonry && !jungleTemple && detail > 0.69 && tileAt(world, tx, ty - 1)) {
      const width = 3 + Math.floor(noise(tx, ty, 93) * 10);
      const variation = noise(tx, ty, 94);
      const length = 4 + Math.floor(variation ** 2 * (tileAt(world, tx, ty + 1) ? 11 : 36));
      polygon(
        [
          [x + 2, y],
          [x + 2 + width, y],
          [x + 2 + width * .62, y + length],
        ],
        shadow,
      );
      polygon(
        [
          [x + 2, y],
          [x + 2 + width * .34, y],
          [x + 2 + width * .62, y + length],
        ],
        grain,
      );
    }
    if (!wet && !underground && detail < .085 && !inRootGrove(tx - WEST_EXTENSION, ty) &&
        tileAt(world, tx, ty - 1) && tileAt(world, tx + 1, ty)) {
      polygon([[x+1,y+1],[x+15,y+1],[x+15,y+14],[x+12,y+8],[x+7,y+7]], '#a4aeb36c');
      polygon([[x+2,y+1],[x+12,y+5],[x+15,y+12],[x+14,y+5]], '#d4ddd7ad');
    }
    if (detail < 0.72 || !tileAt(world, tx, ty + 1)) return;
    const floor = y + TILE;
    if ((wet && abyss) || (underground && !masonry && detail > 0.94)) {
      polygon(
        [
          [x + 2, floor],
          [x + 5, floor - 8],
          [x + 8, floor],
          [x + 10, floor - 13],
          [x + 14, floor],
        ],
        "#55568e",
      );
      polygon(
        [
          [x + 8, floor],
          [x + 10, floor - 13],
          [x + 11, floor - 6],
        ],
        "#96a5db",
      );
      rect(x + 4, floor - 6, 1, 3, "#a7b2e5");
    } else if (wet) {
      polygon(
        [
          [x + 7, floor],
          [x + 2, floor - 7],
          [x + 4, floor - 11],
          [x + 8, floor - 8],
          [x + 12, floor - 12],
          [x + 15, floor - 8],
          [x + 10, floor],
        ],
        "#406e71",
      );
      rect(x + 3, floor - 9, 2, 2, "#86c4b0");
      rect(x + 11, floor - 10, 2, 3, "#86c4b0");
    } else if (!underground && detail > 0.985) {
      rect(x + 4, floor - 5, 2, 5, "#a98465");
      rect(x + 9, floor - 3, 2, 3, "#a98465");
      rect(x + 2, floor - 7, 6, 3, "#b97658");
      rect(x + 8, floor - 5, 5, 3, "#d7a172");
      rect(x + 4, floor - 7, 2, 1, "#e4ad78");
    }
  }

  function airVent({ x, y }, time) {
    rect(x - 8, y - 4, 16, 4, "#243840");
    rect(x - 5, y - 10, 10, 6, "#395a63");
    rect(x - 7, y - 12, 14, 3, "#64aa9f");
    rect(x - 4, y - 12, 8, 1, "#a4d5b9");
    for (let i = 0; i < 8; i++) {
      const rise = (time * (14 + (i % 3) * 2) + i * 6) % 43;
      const offset = Math.sin(rise * 0.17 + i) * (2 + rise * 0.14);
      const size = (i % 3) + 2;
      rect(x + offset, y - 14 - rise, size, size / 2, "#ade8cc");
      rect(x + offset + size - 1, y - 13 - rise, 1, size / 2, "#61bcae");
    }
  }

  function tileBounds(world, camera) {
    const top = Math.max(worldTopRow(world), Math.floor(camera.y / TILE) - 1);
    return {
      left: Math.max(0, Math.floor(camera.x / TILE) - 1),
      right: Math.min(worldCols(world), Math.ceil((camera.x + camera.width) / TILE) + 1),
      top,
      bottom: Math.max(top, Math.min(worldRows(world), Math.ceil((camera.y + camera.height) / TILE) + 1)),
    };
  }

  function oreOpacityAt(world, player, tx, ty) {
    if (surfaceLight.at(tx, ty) === 1 && hasOpenFace(world, tx, ty, player))
      return 1;
    return clamp((caveLight.at(tx, ty) - 0.1) / 0.45, 0, 1);
  }

  const lightOverlayChannel = (channel) => Math.round(128 + channel / 2);

  function shadeUnderground(world, player, { left, right, top, bottom }, overview, darkness = 0) {
    const width = right - left;
    const height = bottom - top;
    if (width <= 0 || height <= 0) return;
    if (
      !lightPixels ||
      lightPixels.width !== width ||
      lightPixels.height !== height
    ) {
      lightCanvas.width = width;
      lightCanvas.height = height;
      lightPixels = lightCtx.createImageData(width, height);
      colorLightCanvas.width = width;
      colorLightCanvas.height = height;
      colorLightPixels = colorLightCtx.createImageData(width, height);
      const { data } = lightPixels;
      for (let i = 0; i < data.length; i += 4) {
        data[i] = 7;
        data[i + 1] = 12;
        data[i + 2] = 22;
      }
    }
    for (let x = left; x < right; x++) {
      let pixel = (x - left) * 4;
      for (let y = top; y < bottom; y++, pixel += width * 4) {
        const naturalLight = (world?.zone === WATER_TEMPLE_ZONE ? 0 : surfaceLight.at(x, y)) * (hasBackgroundWall(x, y) ? .22 : 1) * (tileAt(world, x, y) ? 1 - clamp(darkness, 0, 1) * .68 : 1);
        const light = Math.max(naturalLight, caveLight.at(x, y));
        let ambient = 0;
        if (light < 1)
          ambient = overview
            ? tileAt(world, x, y)
              ? 0
              : 0.34
            : undergroundAmbientAt(world, player, x, y);
        // Exposed temple foundations are carved underwater architecture, not unlit cave rock.
        if (world?.zone !== WATER_TEMPLE_ZONE && waterTempleStoneAt(x - WEST_EXTENSION, y)) {
          const depth = y - waterTempleFoundationTop(x - WEST_EXTENSION);
          if (depth < 12) ambient = Math.max(ambient, .63 - depth * .025);
        }
        if (world?.zone === WATER_TEMPLE_ZONE) {
          const inDomeCols = x >= WATER_TEMPLE_INTERIOR.pistonRoomStartCol &&
            x < WATER_TEMPLE_INTERIOR.pistonRoomStartCol + WATER_TEMPLE_INTERIOR.pistonRoomCols;
          if ((!inDomeCols && y < WATER_TEMPLE_INTERIOR.lowerRowOffset) || (inDomeCols && y <= WATER_TEMPLE_INTERIOR.upperFloorRow + 1)) {
            ambient = 1;
          } else if (inDomeCols && y <= WATER_TEMPLE_INTERIOR.lowerFloorRow) {
            const center = WATER_TEMPLE_INTERIOR.pistonLeftCol + WATER_TEMPLE_INTERIOR.pistonWidthTiles * 0.5;
            const radial = clamp(1 - Math.max(0, Math.abs(x + 0.5 - center) - 3) / 9, 0, 1);
            const depthFrac = (y - WATER_TEMPLE_INTERIOR.upperFloorRow) / (WATER_TEMPLE_INTERIOR.lowerFloorRow - WATER_TEMPLE_INTERIOR.upperFloorRow);
            ambient = Math.max(ambient, (0.72 - depthFrac * 0.34) * radial);
          } else if (!tileAt(world, x, y)) {
            ambient = .08 + .82 * templeVictoryLightLevel(world);
          }
        }
        const color = caveLight.colorAt(x, y);
        lightPixels.data[pixel + 3] = (1 - light) * (1 - ambient) * 218;
        // Pale overlay colors brighten every channel without painting over texture.
        colorLightPixels.data[pixel] = lightOverlayChannel(color.r);
        colorLightPixels.data[pixel + 1] = lightOverlayChannel(color.g);
        colorLightPixels.data[pixel + 2] = lightOverlayChannel(color.b);
        colorLightPixels.data[pixel + 3] = Math.round(color.strength * 135);
      }
    }
    lightCtx.putImageData(lightPixels, 0, 0);
    colorLightCtx.putImageData(colorLightPixels, 0, 0);
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(
      lightCanvas,
      left * TILE,
      top * TILE,
      width * TILE,
      height * TILE,
    );
    ctx.globalCompositeOperation = "overlay";
    ctx.drawImage(
      colorLightCanvas,
      left * TILE,
      top * TILE,
      width * TILE,
      height * TILE,
    );
    ctx.restore();
  }

  function drawCaveStructureLights(world, { left, right, top, bottom }, time, overview, reducedMotion) {
    const lightTime = overview || reducedMotion ? 0 : time;
    const structures = world.caveStructures ?? [];
    const fireplaces = fireplaceLightSources(world, lightTime);
    const braziers = waterTempleLightSources(world, lightTime);
    const gems = gemLightSources(world, {left:left-8,right:right+8,top:top-8,bottom:bottom+8});
    if (!structures.length && !fireplaces.length && !braziers.length && !gems.length) return;
    const margin = 8;
    const drawStructureGlow = (tx, floor, emitter) => {
      if (
        tx < left - margin ||
        tx >= right + margin ||
        floor < top - margin ||
        floor > bottom + margin
      ) {
        return;
      }
      const cx = (tx + 0.5) * TILE + emitter.offsetX;
      const cy = floor * TILE + emitter.offsetY;
      const flicker = overview || reducedMotion
        ? 1
        : 0.94 + Math.sin(time * 8.3 + tx * 1.7 + floor * 0.9) * 0.06;
      const radius = emitter.radius * flicker;
      const inBfsGrid =
        caveLight.colorAt(tx, Math.max(0, floor - 2)).strength > 0 ||
        caveLight.colorAt(tx, Math.max(0, floor - 1)).strength > 0;
      const reachTiles = Math.ceil(radius / TILE);
      ctx.save();
      ctx.beginPath();
      for (let sx = tx - reachTiles; sx <= tx + reachTiles; sx++) {
        if (sx < 0 || sx >= worldCols(world)) continue;
        for (let sy = floor - reachTiles - 2; sy <= floor + reachTiles - 1; sy++) {
          if (sy < 0 || sy >= worldRows(world)) continue;
          if (tileAt(world, sx, sy) && !hasOpenFace(world, sx, sy)) continue;
          if (inBfsGrid && caveLight.colorAt(sx, sy).strength <= 0) continue;
          ctx.rect(sx * TILE, sy * TILE, TILE, TILE);
        }
      }
      ctx.clip();
      const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, radius);
      glow.addColorStop(0, `rgba(${lightOverlayChannel(emitter.r)}, ${lightOverlayChannel(emitter.g)}, ${lightOverlayChannel(emitter.b)}, ${(emitter.alpha * flicker).toFixed(3)})`);
      glow.addColorStop(0.35, `rgba(${lightOverlayChannel(emitter.r)}, ${lightOverlayChannel(emitter.g)}, ${lightOverlayChannel(emitter.b)}, ${(emitter.alpha * 0.45 * flicker).toFixed(3)})`);
      glow.addColorStop(1, `rgba(${lightOverlayChannel(emitter.r)}, ${lightOverlayChannel(emitter.g)}, ${lightOverlayChannel(emitter.b)}, 0)`);
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };
    ctx.save();
    ctx.globalCompositeOperation = "overlay";
    for (const structure of structures) {
      const emitter = caveStructureLight(structure, lightTime);
      if (!emitter || !hasExposedCaveFloor(world, structure)) continue;
      drawStructureGlow(structure.tx, structure.floor, emitter);
    }
    for (const fire of fireplaces) {
      drawStructureGlow(fire.tx, fire.floor, fire.emitter);
    }
    for (const brazier of [...braziers, ...gems]) {
      drawStructureGlow(brazier.tx, brazier.floor, brazier.emitter);
    }
    ctx.restore();
  }

  function fillAtmosphereBand(left, width, fadeTop, fadeBottom, height, r, g, b, alpha) {
    if (alpha <= 0 || fadeBottom <= 0) return;
    if (fadeTop >= height) {
      ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${alpha})`;
      ctx.fillRect(left, 0, width, height);
      return;
    }
    if (fadeTop > 0) {
      ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${alpha})`;
      ctx.fillRect(left, 0, width, fadeTop);
    }
    const start = Math.max(0, fadeTop);
    const end = Math.min(height, fadeBottom);
    if (end > start) {
      const grad = ctx.createLinearGradient(0, fadeTop, 0, fadeBottom);
      grad.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${alpha})`);
      grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
      ctx.fillStyle = grad;
      ctx.fillRect(left, start, width, end - start);
    }
  }

  // Keep the existing vertical fade, but join adjacent stepped bands across a
  // narrow shoulder instead of cutting the shadow at the tile boundary.
  function fillAtmosphereSeam(left, width, startTop, endTop, height, r, g, b, alpha) {
    if (alpha <= 0 || width <= 0) return;
    const fade = TILE * 2;
    const end = Math.min(height, Math.max(startTop, endTop) + fade);
    if (end <= 0) return;
    // Use the exact same solid color as the neighboring flat bands above
    // the fade. Canvas gradients can quantize even their constant stops
    // differently from solid fills, leaving stripes all the way into the sky.
    const scaleY = canvas.height / height;
    const solidEnd = Math.min(height, Math.max(0, Math.floor(Math.min(startTop, endTop) * scaleY) / scaleY));
    if (solidEnd > 0) {
      ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${alpha})`;
      ctx.fillRect(left, 0, width, solidEnd);
    }
    if (solidEnd >= end) return;
    const slope = (endTop - startTop) / width;
    const dy = fade / (1 + slope * slope);
    const grad = ctx.createLinearGradient(left, startTop, left - slope * dy, startTop + dy);
    grad.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${alpha})`);
    grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
    ctx.fillStyle = grad;
    ctx.fillRect(left, solidEnd, width, end - solidEnd);
  }

  function shadeAtmosphere(camera, conditions, time, flash = 0) {
    // Release the entire scene from its storm grade and darkness during a flash.
    const gradeStrength = 1 - clamp(flash, 0, 1) * .46;
    if (gradeStrength <= 0) return;
    const first = Math.floor(camera.x / TILE);
    const last = Math.ceil((camera.x + camera.width) / TILE);
    const nightAlpha = nightShadeAlpha(conditions) * gradeStrength;
    const scaleX = canvas.width / camera.width;
    const snapX = (x) => Math.round(x * scaleX) / scaleX;
    // Grade open sky, surface terrain, and water while fading out at the underground wall boundary
    // so deep caves and caveStructureLight stay consistent across day, night, storm, and thunder.
    const fadeAt = (tx) => {
      const ground = groundAt(clamp(tx, 0, COLS - 1));
      return Math.round((ground + (ground < WATER_ROW ? 1 : 0)) * TILE - camera.y);
    };
    ctx.save();
    for (let tx = first; tx <= last; tx++) {
      const fadeTop = fadeAt(tx);
      const fadeBottom = fadeTop + TILE * 2;
      const westTop = (fadeAt(tx - 1) + fadeTop) / 2;
      const eastTop = (fadeAt(tx + 1) + fadeTop) / 2;
      if (Math.max(westTop, fadeTop, eastTop) + TILE * 2 <= 0) continue;
      const left = snapX(Math.round(tx * TILE - camera.x));
      const right = snapX(Math.round((tx + 1) * TILE - camera.x));
      const width = right - left;
      if (width <= 0) continue;
      const tint = atmosphereTint(conditions, jungleMixAt((tx + .5) * TILE), time);
      const band = (r, g, b, alpha) => {
        const shoulder = Math.min(4, width / 2);
        // Adjacent fills must share device-pixel boundaries at fractional zoom.
        const west = westTop === fadeTop ? 0 : snapX(left + shoulder) - left;
        const east = eastTop === fadeTop ? 0 : right - snapX(right - shoulder);
        if (west) fillAtmosphereSeam(left, west, westTop, fadeTop, camera.height, r, g, b, alpha);
        if (width > west + east) fillAtmosphereBand(left + west, width - west - east, fadeTop, fadeBottom, camera.height, r, g, b, alpha);
        if (east) fillAtmosphereSeam(left + width - east, east, fadeTop, eastTop, camera.height, r, g, b, alpha);
      };
      if (tint.alpha > 0) {
        ctx.globalCompositeOperation = "overlay";
        band(tint.r, tint.g, tint.b, tint.alpha * gradeStrength);
      }
      if (nightAlpha > 0) {
        ctx.globalCompositeOperation = "source-over";
        band(4, 8, 21, nightAlpha);
      }
    }
    ctx.restore();
  }


  // Sparkles belong to the sky layer, before ocean, terrain and characters:
  // they must never be painted over solid blocks or foreground scenery.
  function starlight(camera, surface, time, conditions, reducedMotion) {
    if (conditions.atmosphere !== "starry" || conditions.darkness <= 0 || surface <= 0) return;
    const { width, height } = camera;
    const span = width + 12;
    const horizontalOffset = camera.x - WEST_EXTENSION * TILE;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, width, Math.min(surface, height));
    ctx.clip();
    ctx.globalCompositeOperation = "screen";
    for (let i = 0; i < 320; i += 79) {
      const offset = noise(i, 312) * span - horizontalOffset * .12;
      const x = (((offset % span) + span) % span) - 6;
      const y = noise(i, 313) * (WATER - 35) - camera.y;
      if (y < -14 || y > Math.min(surface, height) + 14) continue;
      const pulse = reducedMotion ? .83
        : .72 + .28 * Math.sin(time * (1 + noise(i, 314) * 1.5) + noise(i, 315) * Math.PI * 2);
      ctx.globalAlpha = conditions.darkness * (1 - conditions.rain * .65) * pulse;
      const large = i % 158 === 0;
      const radius = large ? 6 : 4;
      const halo = ctx.createRadialGradient(x, y, 0, x, y, radius);
      halo.addColorStop(0, "#ffffffbd");
      halo.addColorStop(.24, "#d4eaff65");
      halo.addColorStop(1, "#9bbfff00");
      ctx.fillStyle = halo;
      ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
      const arm = large ? 2 : 1;
      rect(x - arm, y, arm * 2 + 1, 1, "#e4f2ff");
      rect(x, y - arm, 1, arm * 2 + 1, "#e4f2ff");
      rect(x, y, 1, 1, "#ffffff");
    }
    ctx.restore();
  }

  // Aurora illumination is composited after night shading, reaching nearby
  // surface terrain and the player without brightening deep underground caves.
  function auroraLight(camera, surface, time, conditions) {
    if (conditions.atmosphere !== "aurora" || conditions.darkness <= 0 || surface < -60) return;
    const { width, height } = camera;
    const reach = Math.min(height, surface + 135);
    if (reach <= 0) return;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, width, reach);
    ctx.clip();
    ctx.globalCompositeOperation = "overlay";
    ctx.globalAlpha = conditions.darkness * (1 - conditions.rain * .7)
      * (.70 + Math.sin(time * .07) * .06);
    const colors = [
      ["rgba(170,215,255,.48)", "rgba(170,215,255,.15)", "rgba(170,215,255,0)"],
      ["rgba(255,158,224,.48)", "rgba(255,158,224,.15)", "rgba(255,158,224,0)"],
      ["rgba(170,245,245,.48)", "rgba(170,245,245,.15)", "rgba(170,245,245,0)"],
      ["rgba(145,255,176,.48)", "rgba(145,255,176,.15)", "rgba(145,255,176,0)"],
    ];
    const worldStart = auroraWorldX(0, camera.x, .32);
    const spacing = 420;
    const radius = Math.min(260, WATER + 135 - 95 - 1);
    const y = 95 - camera.y;
    const first = Math.floor((worldStart - radius - 24) / spacing);
    const last = Math.ceil((worldStart + width + radius + 24) / spacing);
    for (let i = first; i <= last; i++) {
      const x = auroraBloomWorldX(i, time) - worldStart;
      const left = Math.max(0, x - radius);
      const right = Math.min(width, x + radius);
      if (right <= left) continue;
      const [inner, middle, outer] = colors[((i % colors.length) + colors.length) % colors.length];
      const bloom = ctx.createRadialGradient(x, y, 0, x, y, radius);
      bloom.addColorStop(0, inner);
      bloom.addColorStop(.46, middle);
      bloom.addColorStop(1, outer);
      ctx.fillStyle = bloom;
      ctx.fillRect(left, 0, right - left, reach);
    }
    ctx.restore();
  }

  // Clip post-darkness lightning to the actual sky silhouette. This keeps
  // the bolt brilliant without painting through islands, players or sea.
  function clipStormSky(camera) {
    const left = Math.floor(camera.x / TILE) - 1;
    const right = Math.ceil((camera.x + camera.width) / TILE) + 1;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(camera.width, 0);
    for (let tx = right; tx >= left; tx--) {
      const y = clamp(Math.min(WATER, groundAt(tx) * TILE) - camera.y, 0, camera.height);
      ctx.lineTo((tx + 1) * TILE - camera.x, y);
      ctx.lineTo(tx * TILE - camera.x, y);
    }
    ctx.closePath();
    ctx.clip();
  }

  // Distant sheet lightning: an independent, dim blue flash with no bolt.
  function drawDistantThunder(camera, distant, anchor) {
    if (!distant?.flash || !anchor || WATER - camera.y < 60) return;
    const x = anchor.worldX - camera.x;
    const y = clamp(anchor.worldTop + 40 - camera.y, 0, camera.height);
    const radius = Math.max(170, Math.min(440, camera.width * .53));
    ctx.save();
    clipStormSky(camera);
    ctx.globalCompositeOperation = "screen";
    const glow = ctx.createRadialGradient(x, y, 0, x, y, radius);
    glow.addColorStop(0, "rgba(193,219,255,.67)");
    glow.addColorStop(.34, "rgba(143,177,228,.37)");
    glow.addColorStop(1, "rgba(103,135,192,0)");
    ctx.globalAlpha = distant.flash;
    ctx.fillStyle = glow;
    ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
    ctx.restore();
  }

  // Draws the brief pre-impact static charge on the surface spot targeted by storm lightning.
  function drawStormStrikeTelegraph(camera, stormStrike, time, reducedMotion) {
    if (!stormStrike?.surfaceStrike || stormStrike.resolved) return;
    const x = stormStrike.targetX - camera.x;
    const y = stormStrike.surfaceY - camera.y;
    if (x < -64 || x > camera.width + 64 || y < -64 || y > camera.height + 64) return;
    const p = clamp(stormStrike.warningProgress ?? 0, 0, 1);
    const flicker = reducedMotion ? 1 : 0.72 + 0.28 * Math.sin(time * 42);
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    const radius = 16 + p * 14;
    const glow = ctx.createRadialGradient(x, y, 0, x, y, radius);
    glow.addColorStop(0, "rgba(255, 240, 145, 0.85)");
    glow.addColorStop(0.45, "rgba(96, 200, 255, 0.45)");
    glow.addColorStop(1, "rgba(56, 189, 248, 0)");
    ctx.globalAlpha = (0.35 + p * 0.65) * flicker;
    ctx.fillStyle = glow;
    ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);

    ctx.strokeStyle = p > 0.65 ? "rgba(255, 242, 160, 0.65)" : "rgba(125, 211, 252, 0.5)";
    ctx.lineWidth = 1 + p * 0.8;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    const steps = 6;
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const sway = reducedMotion || i === steps ? 0 : Math.sin(time * 36 + i * 2.3) * (3 + (1 - t) * 4);
      ctx.lineTo(x + sway, y * t);
    }
    ctx.stroke();

    const arcCount = 4;
    for (let i = 0; i < arcCount; i++) {
      const angle = (reducedMotion ? 0 : time * 10) + (i * Math.PI * 2) / arcCount;
      const sx = x + Math.cos(angle) * (6 + p * 10);
      const sy = y - 2 - Math.abs(Math.sin(angle * 1.4)) * (6 + p * 10);
      ctx.fillStyle = i % 2 ? "#ffe44d" : "#7dd3fc";
      ctx.fillRect(Math.round(sx) - 1, Math.round(sy) - 1, 2, 2);
    }
    ctx.restore();
  }

  // Visible strokes are rendered AFTER night grading but masked to open sky.
  // Their anchor remains in world coordinates even when the camera moves.
  function drawStormLightning(camera, strike, anchor, seed) {
    if (!strike?.flash || !anchor || (!anchor.surfaceStrike && WATER - camera.y < 60)) return;
    const x = anchor.worldX - camera.x;
    const top = anchor.worldTop - camera.y;
    const bottom = anchor.worldBottom - camera.y;
    if (bottom - top < 45) return;
    ctx.save();
    if (anchor.surfaceStrike) {
      ctx.beginPath();
      ctx.rect(0, 0, camera.width, clamp(bottom + 2, 0, camera.height));
      ctx.clip();
    } else {
      clipStormSky(camera);
    }
    ctx.globalCompositeOperation = "screen";
    const centerY = anchor.surfaceStrike ? clamp(bottom - 12, 0, camera.height) : clamp((top + bottom) * .5, 0, camera.height);
    const radius = Math.max(115, Math.min(270, camera.width * .32));
    const glow = ctx.createRadialGradient(x, centerY, 0, x, centerY, radius);
    glow.addColorStop(0, "rgba(225,242,255,.79)");
    glow.addColorStop(.28, "rgba(145,192,245,.35)");
    glow.addColorStop(1, "rgba(99,158,225,0)");
    ctx.globalAlpha = strike.flash * (.7 + strike.distance * .22);
    ctx.fillStyle = glow;
    ctx.fillRect(x - radius, centerY - radius, radius * 2, radius * 2);

    if (strike.bolt > 0) {
      const points = [];
      const drift = (noise(strike.event, 864, seed) - .5) * (anchor.surfaceStrike ? 18 : 35);
      for (let i = 0; i <= 12; i++) {
        const t = i / 12;
        const jag = (noise(strike.event * 47 + i, 865, seed) - .5) * 26;
        // Surface strikes snap cleanly onto the target coordinate at impact (t = 1).
        const offsetX = anchor.surfaceStrike ? drift * (1 - t) : drift * t;
        points.push([x + offsetX + jag * Math.sin(Math.PI * t),
          top + (bottom - top) * t]);
      }
      const trace = (path, width, color, blur) => {
        ctx.beginPath();
        ctx.moveTo(...path[0]);
        for (let i = 1; i < path.length; i++) ctx.lineTo(...path[i]);
        ctx.lineWidth = width;
        ctx.strokeStyle = color;
        ctx.shadowColor = "#9dcfff";
        ctx.shadowBlur = blur;
        ctx.stroke();
      };
      ctx.lineJoin = "round";
      ctx.lineCap = "round";
      ctx.globalAlpha = strike.bolt * (.85 + strike.distance * .15);
      trace(points, 10, "rgba(98,164,240,.29)", 20);
      trace(points, 4.4, "rgba(167,216,255,.9)", 11);
      trace(points, 2, "#ffffff", 5);
      for (const [start, direction] of [[3, -1], [6, 1], [9, -1]]) {
        const fork = [points[start]];
        for (let i = 1; i <= 3; i++) {
          const p = points[start + i];
          fork.push([p[0] + direction * i *
            (6 + noise(strike.event + start + i, 866, seed) * 7), p[1] - i * 3]);
        }
        trace(fork, 2.1, "rgba(173,214,255,.72)", 6);
        trace(fork, 1, "#e9f6ff", 3);
      }
      if (anchor.surfaceStrike) {
        const impactRadius = 30;
        const impact = ctx.createRadialGradient(x, bottom, 0, x, bottom, impactRadius);
        impact.addColorStop(0, "rgba(255, 250, 195, 0.95)");
        impact.addColorStop(0.45, "rgba(125, 211, 252, 0.55)");
        impact.addColorStop(1, "rgba(56, 189, 248, 0)");
        ctx.fillStyle = impact;
        ctx.fillRect(x - impactRadius, bottom - impactRadius, impactRadius * 2, impactRadius * 2);
      }
    }
    ctx.restore();
  }

  // Large overlapping reef lobes, eroded shelves, dark crevices and living tips.
  // All texture is deterministic in world space, not a repeating tile sprite.
  function drawLivingReefTile(x, y, overview) {
    const px = x * TILE, py = y * TILE;
    const [west, east] = coralWallBounds(y);
    const column = x - WEST_EXTENSION;
    const edge = Math.min(column - west, east - column);
    const band = Math.sin(x * .49 + y * .29) + Math.sin(x * .21 - y * .43);
    const palettes = [
      ["#422b45", "#68405c", "#995a78", "#d18d9d"],
      ["#293e4b", "#395d66", "#628c88", "#a4c2a1"],
      ["#443449", "#71536b", "#a7809b", "#e0b2b4"],
      ["#4c3b43", "#79534e", "#ad8066", "#dfb58a"],
    ];
    const [dark, base, mid, tip] = palettes[Math.min(3, Math.floor((band + 2) * .94))];
    const fold = Math.sin(x * .92 + Math.sin(y * .22) * 2.5 + y * .19);
    rect(px, py, TILE, TILE, fold < -.66 ? dark : base);
    if (overview) {
      if (edge <= 1 || fold > .64) rect(px, py, TILE, TILE, mid);
      return;
    }
    // Irregular relief bands follow the reef's growth direction across tile boundaries.
    for (let j = 0; j < 4; j++) {
      const wy = y * TILE + j * 4;
      const ridge = Math.sin(x * .9 + Math.sin(wy * .017) * 2.5 + wy * .012);
      const shift = Math.round(noise(x, y * 4 + j, 517) * 5);
      if (ridge > -.24) {
        rect(px + shift - 3, py + j * 4, 16 - shift, 3, mid);
        if (ridge > .66) rect(px + shift, py + j * 4, 7, 1, tip);
      } else if (ridge < -.68) {
        rect(px + shift, py + j * 4 + 1, 13 - shift, 2, dark);
      }
    }
    const seed = noise(x, y, 519);
    // Pitted, porous limestone texture and tiny polyps.
    for (let i = 0; i < 3; i++) {
      const dx = Math.floor(noise(x, y, 530 + i) * 13);
      const dy = Math.floor(noise(x, y, 540 + i) * 13);
      rect(px + dx, py + dy, 2, 2, i === 0 ? tip : dark);
    }
    if (edge <= 1 && seed > .28) {
      const dir = column - west < east - column ? -1 : 1;
      // Fan-like coral clusters jut out along both rugged silhouettes.
      const rootX = px + (dir < 0 ? 4 : 12);
      const rootY = py + 13;
      const reach = 6 + Math.floor(seed * 12);
      for (let i = 0; i < 3; i++) {
        const span = reach - i * 3;
        const bx = rootX + dir * span;
        const by = rootY - 4 - i * 5;
        rect(Math.min(rootX, bx), by, span + 2, 3, mid);
        rect(bx, by - 4, 3, 6, mid);
        rect(bx, by - 5, 3, 2, tip);
      }
      rect(rootX, rootY - 17, 4, 18, mid);
    } else if (seed > .89 && fold > .2) {
      // Scattered living branches break up the older coral skeleton.
      coral(px + 8, py + 15, x * 197 + y);
    }
  }

  function terrain(world, player, camera, time, bounds, openChestId, overview, chests, elapsed, reducedMotion) {
    const { left, right, top, bottom } = bounds;
    const inTemple = world?.zone === WATER_TEMPLE_ZONE;
    if (!inTemple) shipwreckArt.backdrop(world, bounds);
    if (!inTemple) waterTempleArt.backdrop(world, bounds, time, overview);
    if (!inTemple) helmetWreckArt(bounds);
    for (let x = left; x < right; x++) {
      for (let y = top; y < bottom; y++) {
        const material = tileAt(world, x, y);
        const ore = ORE_MATERIALS.has(material);
        if (!inTemple && !world.harvested.has(CORAL_OPEN_ID) &&
            coralWallColumn(x - WEST_EXTENSION, y) && y < groundAt(x)) {
          drawLivingReefTile(x, y, overview);
          continue;
        }
        if (!inTemple && material === MATERIAL.stone && waterTempleArt.masonry(world, x, y, material, overview)) continue;
        if (inTemple && material === MATERIAL.stone) {
          const inTower = x >= WATER_TEMPLE_INTERIOR.pistonRoomStartCol &&
            x < WATER_TEMPLE_INTERIOR.pistonRoomStartCol + WATER_TEMPLE_INTERIOR.pistonRoomCols;
          if (!inTower && y < WATER_TEMPLE_INTERIOR.lowerRowOffset) continue;
          if (inTower) {
            if (y < WATER_TEMPLE_INTERIOR.upperFloorRow) continue;
            if (y <= WATER_TEMPLE_INTERIOR.lowerRowOffset + 2 && waterTempleArt.pistonMasonry(world, x, y, overview)) continue;
          }
        }
        if (overview && material && !ore && material !== MATERIAL.workbench && material !== MATERIAL.fireplace && material !== MATERIAL.cauldron) {
          // At this scale each tile is only a few pixels wide. Paint continuous rock in one pass.
          const start = y;
          while (y + 1 < bottom && tileAt(world, x, y + 1) === material &&
            (inTemple || world.harvested.has(CORAL_OPEN_ID) ||
              !coralWallColumn(x - WEST_EXTENSION, y + 1) || y + 1 >= groundAt(x))) y++;
          rect(
            x * TILE,
            start * TILE,
            TILE,
            (y - start + 1) * TILE,
            palettes[material][0],
          );
          continue;
        }
        const oreOpacity = ore ? oreOpacityAt(world, player, x, y) : 0;
        if (material) {
          if (overview || (!shipwreckArt.timber(world, x, y, material)))
            drawTile(world, x, y, material, oreOpacity, overview, time);
          if (ore && !overview && (player.addons?.chest === 'prospectors-brooch' || (player.skillBonuses?.ore ?? 0) > 0) &&
              Math.hypot(x + .5 - player.x / TILE,
                y + .5 - (player.y + player.height / 2) / TILE) <= Math.max(player.addons?.chest === 'prospectors-brooch' ? 12 : 0, player.skillBonuses?.ore ?? 0)) {
            const pulse = 0.4 + Math.sin(time * 2 + x * .7 + y * .6) * .15;
            ctx.save();
            ctx.globalAlpha = pulse;
            const glint = material === MATERIAL.copper ? '#ffcf89'
              : material === MATERIAL.iron ? '#c4f1f4'
              : material === MATERIAL.cobalt ? '#b2c5ff' : palettes[material][3];
            rect(x * TILE + 5, y * TILE + 5, 4, 2, glint);
            rect(x * TILE + 7, y * TILE + 3, 1, 6, glint);
            ctx.restore();
          }
          const column = x - WEST_EXTENSION;
          if (!inTemple && y > 36 && y < ISLAND_DEEPSTONE_ROW && Math.abs(column - ROOT_GROVE.column) < ROOT_GROVE.mossReach &&
              TILE_NEIGHBORS.some(([dx, dy]) => isDryIslandCave(column + dx, y + dy) && !tileAt(world, x + dx, y + dy))) {
            const moss = groveGroundGrowth(column, y);
            if (moss > .06 && noise(column, y, 173) < moss) {
              rect(x * TILE, y * TILE, TILE, TILE, moss > .77 ? '#5ea55483' : moss > .55 ? '#5d954b51' : '#5f7d402e');
            }
          } else if (!inTemple && y >= JUNGLE_CAVE.mossStartRow &&
              TILE_NEIGHBORS.some(([dx, dy]) => isDryJungleCave(column + dx, y + dy) && !tileAt(world, x + dx, y + dy))) {
            const moss = jungleMossProgress(y);
            if (y >= JUNGLE_CAVE.templeStartRow && isJungleTempleMasonry(column, y)) {
              rect(x * TILE, y * TILE, TILE, 2, '#5a6f5959');
              rect(x * TILE, y * TILE + TILE - 2, TILE, 2, '#1f2b2466');
            }
            if (noise(column, y, 277) < 0.22 + moss * 0.65) {
              rect(x * TILE, y * TILE, TILE, TILE, moss > .55 ? '#4d8a4966' : '#53824642');
            }
          }
        } else if (!inTemple && y >= firstCaveRows[x]) caveWall(world, x, y, overview, time);
      }
    }

    for (const { tx, top: start, bottom: end, kind } of world.caveClimbs ?? []) {
      if (tx < left || tx >= right || start >= bottom || end < top) continue;
      const x = (tx + .5) * TILE;
      for (let row = Math.max(top, start); row <= Math.min(end, bottom - 1); row++) {
        if (tileAt(world, tx, row)) continue;
        const y = row * TILE;
        if (kind === 'ladder') {
          rect(x - 5, y, 2, TILE, '#987457');
          rect(x + 4, y, 2, TILE, '#987457');
          rect(x - 5, y + 4, 11, 2, '#bc9467');
          rect(x - 5, y + 12, 11, 2, '#bc9467');
        } else {
          rect(x - 1, y, 3, TILE, '#8c6c53');
          rect(x - 1, y + 2, 2, 2, '#d0ad7b');
          rect(x, y + 10, 2, 2, '#b59368');
        }
        if (row === start && !(kind === 'rope' && world.caveClimbs.some((climb) =>
          climb.kind === 'rope' && climb.tx === tx && climb.top < start && climb.bottom === start))) {
          // Anchor the line to the adjacent solid ledge, not to thin air.
          const leftLedge = tileAt(world, tx - 1, row) || tileAt(world, tx - 1, row + 1);
          const rightLedge = tileAt(world, tx + 1, row) || tileAt(world, tx + 1, row + 1);
          const anchorX = leftLedge ? x - TILE : rightLedge ? x - 1 : x - 8;
          rect(anchorX, y, leftLedge || rightLedge ? TILE + 2 : 16, 3, '#a17b58');
        }
      }
    }
    const treeX = (WEST_EXTENSION + ROOT_GROVE.column + .5) * TILE;
    const treeY = ROOT_GROVE.floor * TILE;
    const treeTile = WEST_EXTENSION + ROOT_GROVE.column;
    if (treeX + 235 > camera.x && treeX - 235 < camera.x + camera.width &&
        treeY + 115 >= camera.y && treeY - 375 < camera.y + camera.height) {
      ctx.save();
      ctx.beginPath();
      for (let tx = Math.max(left, treeTile - 15); tx < Math.min(right, treeTile + 16); tx++) {
        for (let row = Math.max(top, ROOT_GROVE.floor - 24); row < Math.min(bottom, ROOT_GROVE.floor + 8); row++) {
          if (!tileAt(world, tx, row)) ctx.rect(tx * TILE, row * TILE, TILE, TILE);
        }
      }
      ctx.clip();
      drawRootGrove(rect, polygon, noise, treeX, treeY, time);
      ctx.restore();
    }

    const banyanTile = WEST_EXTENSION + JUNGLE_BANYAN_HEART.column;
    const banyanX = (banyanTile + 0.5) * TILE;
    const banyanY = JUNGLE_BANYAN_HEART.floor * TILE;
    if (banyanX + 220 > camera.x && banyanX - 220 < camera.x + camera.width &&
        banyanY + 80 >= camera.y && banyanY - 340 < camera.y + camera.height) {
      ctx.save();
      ctx.beginPath();
      for (let tx = Math.max(left, banyanTile - 18); tx < Math.min(right, banyanTile + 19); tx++) {
        for (let row = Math.max(top, JUNGLE_BANYAN_HEART.floor - 27); row < Math.min(bottom, JUNGLE_BANYAN_HEART.floor + 6); row++) {
          if (!tileAt(world, tx, row)) ctx.rect(tx * TILE, row * TILE, TILE, TILE);
        }
      }
      ctx.clip();
      drawJungleBanyanHeart(rect, polygon, noise, banyanX, banyanY, time);
      ctx.restore();
    }

    const river = ROOT_GROVE.floor - 1;
    if (river >= top && river < bottom) {
      const y = river * TILE;
      for (let tx = Math.max(left, WEST_EXTENSION + ROOT_GROVE.riverWest);
        tx < Math.min(right, WEST_EXTENSION + ROOT_GROVE.riverEast + 1); tx++) {
        if (!waterTileAt(world, tx, river)) continue;
        const x = tx * TILE;
        rect(x, y, TILE, TILE, '#3c656b68');
        rect(x, y, TILE, 1, '#7eaa98');
        if (!overview) {
          const drift = Math.round(Math.sin(time * 1.2 + tx * .8) * 2);
          rect(x + drift + 3, y + 4 + tx % 5, 4 + tx % 5, 1, '#9bb7af59');
        }
      }
    }

    for (let tx = Math.max(left, treeTile - ROOT_GROVE.mossReach);
      tx < Math.min(right, treeTile + ROOT_GROVE.mossReach); tx++) {
      const column = tx - WEST_EXTENSION;
      for (let row = Math.max(top, 36); row < Math.min(bottom, ISLAND_DEEPSTONE_ROW); row++) {
        if (!isDryIslandCave(column, row - 1) || tileAt(world, tx, row - 1) || !tileAt(world, tx, row)) continue;
        const density = groveGroundGrowth(column, row);
        const lush = inRootGrove(column, row);
        if (density <= 0 || (!lush && noise(column, row, 141) > density ** 1.6)) continue;
        const x = tx * TILE;
        const y = row * TILE;
        rect(x, y, TILE, lush ? 4 : density > .6 ? 3 : 1, lush ? '#6da04e' : density > .45 ? '#547845' : '#455641');
        const blades = overview ? 2 : lush ? 9 : 5;
        for (let i = 0; i < blades; i++) {
          const bx = x + (i + .4) * TILE / blades;
          const reach = 1 + Math.round((4 + noise(tx, row, i + 91) * (lush ? 32 : 17)) * density);
          const near = Math.hypot(player.x - bx, player.y + player.height - y);
          const motion = Math.sin(time * 1.6 + bx * .13) * 2 * density +
            Math.max(0, 1 - near / 28) * Math.max(-8, Math.min(8, player.dx * .09));
          polygon([[bx - 1, y], [bx + 1, y], [bx + motion, y - reach]],
            (lush ? ['#83ac48', '#a4bf58', '#47794a', '#658e43'] : ['#638b4c', '#82a25b', '#456a42'])[i % (lush ? 4 : 3)]);
        }
      }
    }

    for (let tx = Math.max(left, WEST_EXTENSION + JUNGLE_CAVE.center - JUNGLE_CAVE.halfSpan - 4);
      tx < Math.min(right, WEST_EXTENSION + JUNGLE_CAVE.center + JUNGLE_CAVE.halfSpan + 4); tx++) {
      const column = tx - WEST_EXTENSION;
      for (let row = Math.max(top, JUNGLE_CAVE.mossStartRow); row < Math.min(bottom, JUNGLE_CAVE.sanctuaryFloor + 4); row++) {
        const density = 0.36 + 0.64 * jungleMossProgress(row);
        if (!tileAt(world, tx, row)) continue;
        if (isDryJungleCave(column, row - 1) && !tileAt(world, tx, row - 1) && noise(column, row, 241) < 0.28 + density * 0.58) {
          const x = tx * TILE;
          const y = row * TILE;
          rect(x, y, TILE, density > .55 ? 3 : 2, density > .55 ? '#548847' : '#3d693e');
          const tufts = overview ? 2 : density > .5 ? 6 : 4;
          for (let i = 0; i < tufts; i++) {
            const bx = x + (i + .5) * TILE / tufts;
            const reach = 2 + Math.round((4 + noise(tx, row, i + 211) * 11) * density);
            polygon([[bx - 1, y], [bx + 1, y], [bx, y - reach]],
              ['#4f8347', '#6da154', '#39633c'][i % 3]);
          }
        }
        if (isDryJungleCave(column, row + 1) && !tileAt(world, tx, row + 1) && noise(column, row, 257) < 0.2 + density * 0.52) {
          const x = tx * TILE;
          const y = (row + 1) * TILE;
          const tendrils = overview ? 1 : 3;
          for (let i = 0; i < tendrils; i++) {
            const bx = x + 3 + i * 5;
            const drop = 4 + Math.round((5 + noise(tx, row, i + 269) * 15) * density);
            const sway = overview ? 0 : Math.round(Math.sin(time * 1.4 + bx * 0.11 + i) * 1.3);
            rect(bx + sway, y, 2, drop, i % 2 ? '#3e7242' : '#588c4b');
          }
        }
      }
    }

    if (!inTemple) shipwreckArt.fittings(world, bounds);
    // Scan beyond the viewport edge so tall colonies and their halos never pop in.
    for (let x = Math.max(0, left - 2); !inTemple && x < Math.min(COLS, right + 2); x++) {
      const y = groundAt(x);
      if (
        y < top - 2 ||
        y > bottom + 4 ||
        !tileAt(world, x, y) ||
        tileAt(world, x, y - 1)
      )
        continue;
      const column = x - WEST_EXTENSION;
      const seed = noise(column, 44);
      const jungle = column >= JUNGLE_FADE_START_COLUMN;
      const fromChest = column - HELMET_WRECK_COLUMN;
      const inJungleLake =
        Math.abs(column - JUNGLE_ISLAND.center) <= JUNGLE_ISLAND.halfWidth - 10 &&
        y >= WATER_ROW + 1 &&
        y <= 21;
      if (fromChest === -2 || fromChest === 3) {
        drawGlowCoral((x + 0.5) * TILE, y * TILE, fromChest < 0);
      } else if (inJungleLake) {
        // Underwater pond reeds & floating lily pads for inland jungle lakes.
        const sway = overview ? 0 : Math.round(Math.sin(time * 1.5 + column * 0.8) * 1.2);
        if (seed > 0.32) {
          const reedH = 10 + Math.floor(noise(column, 9) * 12);
          rect(x * TILE + 4 + sway, y * TILE - reedH, 2, reedH, "#2d6a47");
          rect(x * TILE + 10 + sway, y * TILE - Math.max(6, reedH - 4), 2, Math.max(6, reedH - 4), "#438a55");
        }
        if (seed > 0.48 && waterTileAt(world, x, WATER_ROW)) {
          const padY = WATER_ROW * TILE;
          rect(x * TILE + 2, padY - 1, 11, 3, "#1e4a35");
          rect(x * TILE + 3, padY - 2, 9, 2, "#438a55");
          rect(x * TILE + 5, padY - 2, 4, 1, "#68b064");
          if (seed > 0.78) {
            rect(x * TILE + 6, padY - 4, 3, 2, seed > 0.88 ? "#e8899e" : "#f0c88b");
          }
        }
      } else if (
        y >= WATER_ROW + 4 &&
        Math.abs(fromChest) > 10 &&
        noise(column, 184) > 0.995
      ) {
        drawGlowCoral((x + 0.5) * TILE, y * TILE, seed > 0.5);
      } else if (y >= WATER_ROW + 1 && seed > 0.79 && Math.abs(fromChest) > 5) {
        coral(x * TILE + 4 + seed * 8, y * TILE, column);
      } else if (y < WATER_ROW - 1 && seed > (jungle ? 0.2 : 0.6)) {
        for (let i = 0; i < 4; i++) {
          const bx = x * TILE + 2 + i * 3;
          const h = (jungle ? 4 : 2) + Math.floor(noise(column, i, 8) * (jungle ? 6 : 3));
          rect(bx, y * TILE - h, 1, h, jungle ? (i % 2 ? "#2f6b47" : "#488f57") : (i % 2 ? "#667654" : "#87915f"));
        }
        if (jungle && Math.abs(column - JUNGLE_ISLAND.center) > 22 && seed > 0.45) {
          // Wild rainforest fern clumps & broad undergrowth outside the village clearing.
          const fx = x * TILE + 7;
          const fy = y * TILE;
          rect(fx - 5, fy - 4, 10, 2, "#1e4a35");
          rect(fx - 4, fy - 7, 8, 3, "#2d6a47");
          rect(fx - 6, fy - 6, 3, 2, "#438a55");
          rect(fx + 3, fy - 6, 3, 2, "#438a55");
          rect(fx - 2, fy - 9, 4, 2, "#68b064");
        }
        if (jungle && seed > 0.72) {
          rect(x * TILE + 6, y * TILE - 7, 2, 2, seed > 0.86 ? "#e57866" : "#f0c88b");
        }
      }
    }
    for (const tree of world.trees) {
      const margin = tree.kind === "jungle" ? 7 : 4;
      if (
        tree.tx >= left - margin &&
        tree.tx <= right + margin &&
        isTreeStanding(world, tree)
      )
        if (tree.kind === "jungle") jungleTree(tree, time, reducedMotion);
        else palm(tree);
    }
    for (const sapling of world.saplings ?? []) {
      if (sapling.tx < left - 2 || sapling.tx > right + 2) continue;
      const sx = sapling.tx * TILE + TILE / 2;
      const sy = (sapling.ty + 1) * TILE;
      rect(sx - 1, sy - 6, 2, 6, sapling.kind === "jungle" ? "#4e7a48" : "#6c8a50");
      rect(sx - 4, sy - 7, 3, 2, "#74b85e");
      rect(sx + 1, sy - 8, 3, 2, "#86cc6a");
    }

    const tent = activeTent(world);
    if (tent) {
      const shelterX = tent.tx * TILE;
      const shelterY = (tent.ty + 1) * TILE;
      polygon(
        [
          [shelterX - 13, shelterY],
          [shelterX + 8, shelterY - 28],
          [shelterX + 25, shelterY],
          [shelterX + 13, shelterY - 1],
        ],
        "#536e69",
      );
      polygon(
        [
          [shelterX - 13, shelterY],
          [shelterX + 8, shelterY - 28],
          [shelterX + 5, shelterY],
          [shelterX - 4, shelterY],
        ],
        "#7d9690",
      );
      polygon(
        [
          [shelterX + 6, shelterY],
          [shelterX + 10, shelterY - 17],
          [shelterX + 18, shelterY],
        ],
        "#243a42",
      );
      rect(shelterX + 7, shelterY - 30, 2, 3, "#8d6c52");
    }

    for (const [id, kind, column, floor] of jungleVillageStructures) {
      const tx = column + WEST_EXTENSION;
      if (tx < left - 6 || tx > right + 6 || !tileAt(world, tx, floor)) continue;
      if (kind === 'jungle-monolith' && !isMonolithIntact(world, id, column, floor)) continue;
      drawJungleVillageStructure(rect, polygon, kind, (tx + 0.5) * TILE, floor * TILE, time);
    }

    for (const lung of world.coralLungs ?? []) {
      if (lung.x < camera.x - 56 || lung.x > camera.x + camera.width + 56 ||
          lung.y < camera.y - 12 || lung.y > camera.y + camera.height + 112) continue;
      if (!coralLungIntact(lung, (x, y) => waterTileAt(world, Math.floor(x / TILE), Math.floor(y / TILE)),
          (x, y) => Boolean(tileAt(world, Math.floor(x / TILE), Math.floor(y / TILE))))) continue;
      drawCoralLung(ctx, rect, polygon, lung, elapsed, reducedMotion || overview);
    }

    for (const vent of world.vents) {
      if (
        vent.x >= camera.x - TILE &&
        vent.x <= camera.x + camera.width + TILE &&
        vent.y >= camera.y &&
        vent.y <= camera.y + camera.height + 60
      )
        airVent(vent, time);
    }

    for (const structure of world.caveStructures) {
      const { tx, floor, kind } = structure;
      const jungleBounds = JUNGLE_CAVE_STRUCTURE_KINDS.has(kind) ? jungleStructureBounds(kind) : null;
      const side = jungleBounds ? jungleBounds.side : kind === "headframe" ? 5 : 2;
      const height = jungleBounds ? jungleBounds.height : kind === "headframe" ? 8 : 4;
      const under = jungleBounds ? jungleBounds.under : kind === "headframe" ? 12 : 1;
      if (
        tx < left - side - 1 ||
        tx >= right + side + 1 ||
        floor + under <= top ||
        floor > bottom + height
      )
        continue;
      if (!hasExposedCaveFloor(world, structure)) continue;
      const postFeet = kind === "headframe" ? [-4, 4].map((offset) => {
        let depth = 0;
        while (depth < under && !tileAt(world, tx + offset, floor + depth)) depth++;
        return depth * TILE;
      }) : undefined;
      ctx.save();
      ctx.beginPath();
      for (let sx = tx - side; sx <= tx + side; sx++) {
        for (let sy = floor - height; sy <= floor + under; sy++) {
          if (!tileAt(world, sx, sy))
            ctx.rect(sx * TILE, sy * TILE, TILE, TILE);
        }
      }
      ctx.clip();
      drawCaveStructure(
        rect,
        polygon,
        postFeet ? { ...structure, postFeet } : structure,
        (tx + 0.5) * TILE,
        floor * TILE,
        overview ? 0 : time,
      );
      ctx.restore();
    }

    for (const mushroom of world.caveMushrooms) {
      const { tx, floor } = mushroom;
      if (
        tx < left ||
        tx >= right ||
        floor <= top ||
        floor > bottom ||
        !hasExposedCaveFloor(world, mushroom)
      )
        continue;
      const x = (tx + 0.5) * TILE;
      const y = floor * TILE;
      rect(x - 2, y - 8, 3, 8, "#48787a");
      rect(x - 4, y - 11, 7, 2, "#97dced");
      rect(x - 6, y - 9, 11, 2, "#53b9bc");
      rect(x - 5, y - 7, 9, 1, "#b5f6de");
      rect(x + 4, y - 4, 2, 4, "#48787a");
      rect(x + 3, y - 5, 5, 2, "#97dced");
      rect(x - 3, y - 10, 2, 1, "#e2ffee");
    }

    for (const item of world.items) {
      if (item.kind !== "chest" && world.harvested.has(item.id)) continue;
      const margin = item.kind === 'ocean-landmark' ? item.radius : item.kind === 'coral-ruin' ? CORAL_RUIN_RADIUS : item.kind === 'coral-dial' ? 144 : item.kind === 'gem-growth' ? 48 : 24;
      if (item.x < camera.x - margin || item.x > camera.x + camera.width + margin)
        continue;
      const { x, y } = item;
      if (item.kind === "gem-growth") {
        if (item.floor < top || item.floor > bottom + 3 || !activeGemGrowth(world, item)) continue;
        drawGemGrowth(polygon, rect, item, TILE);
      } else if (item.kind === "kelp") {
        for (let leaf = 0; leaf < 3; leaf++) {
          const stemHeight =
            17 + Math.floor(noise(Math.round(x), leaf, 19) * 14);
          for (let j = 0; j < stemHeight; j += 2) {
            const sway =
              Math.sin(time * 1.25 + j * 0.14 + x * 0.07 + leaf) * j * 0.16;
            const sx = x + (leaf - 1) * j * 0.24 + sway;
            rect(sx, y + 12 - j, 2, 2, leaf % 2 ? "#72a78a" : "#4f947b");
            if (j % 6 === 0 && j > 3) rect(sx - 2, y + 11 - j, 5, 2, "#8fb39a");
          }
        }
      } else if (item.kind === "ocean-landmark") {
        if (item.bottomY >= camera.y - 20 && item.topY <= camera.y + camera.height + 20) {
          // Rasterize in physical pixels: fractional camera zoom and landmark scale
          // must not introduce hairline gaps between polygon rows or seabed strips.
          const painter = landmarkPixelPainter(ctx, ctx.getTransform());
          ctx.save();
          ctx.setTransform(1, 0, 0, 1, 0, 0);
          try { drawOceanLandmark(painter, item, time); }
          finally { ctx.restore(); }
        }
      } else if (item.kind === "coral-ruin") {
        drawCoralRuin(rect, item);
      } else if (item.kind === "coral-dial") {
        drawCoralDial(rect, item, coralMarksFor(world)[item.slot], world.harvested.has(CORAL_OPEN_ID));
      } else if (item.kind === "chest") {
        const empty = Boolean(chests?.get(item.id)?.every((slot) => !slot));
        drawChest(x, y, item.id === openChestId || empty);
      }
    }
  }

  function drawChest(x, y, open) {
    const frame = "#332c30";
    const iron = "#716f65";
    const edge = "#b5aa87";
    if (open) {
      rect(x - 10, y - 11, 20, 11, frame);
      rect(x - 8, y - 9, 16, 8, "#744c3a");
      rect(x - 8, y - 9, 16, 2, "#b38051");
      rect(x - 6, y - 8, 12, 6, "#392a2b");
      rect(x - 11, y - 3, 22, 4, "#2c262b");
      rect(x - 10, y - 3, 20, 1, "#bb8656");
    } else {
      rect(x - 9, y - 8, 18, 2, frame);
      rect(x - 11, y - 6, 22, 7, frame);
      rect(x - 9, y - 6, 18, 5, "#ac7649");
      rect(x - 8, y - 6, 16, 2, "#d0a06a");
      rect(x - 8, y - 2, 16, 1, "#81513d");
      rect(x - 8, y - 6, 2, 5, iron);
      rect(x + 6, y - 6, 2, 5, iron);
    }
    rect(x - 11, y, 22, 8, frame);
    rect(x - 9, y + 1, 18, 6, "#935c3e");
    rect(x - 9, y + 1, 18, 2, "#b27b4c");
    rect(x - 9, y + 5, 18, 1, "#784532");
    for (const band of [-8, 6]) {
      rect(x + band, y + 1, 2, 6, iron);
      rect(x + band, y + 2, 1, 1, edge);
    }
    rect(x - 2, y - 1, 4, 5, "#bc8b56");
    rect(x - 1, y, 2, 1, "#edd09a");
    rect(x, y + 2, 1, 1, frame);
  }

  function arrows(projectiles, camera) {
    for (const arrow of projectiles ?? []) {
      const margin=arrow.spellFx ? Math.max(arrow.radius+32,Math.abs((arrow.endX??arrow.x)-arrow.x),Math.abs((arrow.endY??arrow.y)-arrow.y),80) : 40;
      if (arrow.x < camera.x - margin || arrow.x > camera.x + camera.width + margin)
        continue;
      if (arrow.y < camera.y - margin || arrow.y > camera.y + camera.height + margin)
        continue;
      ctx.save();
      ctx.translate(Math.round(arrow.x), Math.round(arrow.y));
      if (arrow.spellFx) {
        drawElementalImpact(ctx,rect,polygon,arrow);
        ctx.restore();continue;
      }
      ctx.rotate(Math.atan2(arrow.dy, arrow.dx));
      if (arrow.spell) {
        drawElementalProjectile(ctx,rect,polygon,arrow);
        ctx.restore();continue;
      }
      rect(-6, -1, 10, 2, arrow.extra ? "#55b88c" : "#85604c");
      rect(-5, -1, 8, 1, arrow.extra ? "#b8ffe0" : "#d29c65");
      if (arrow.extra) rect(-14, -1, 7, 1, "#9affcc88");
      const poisoned = (arrow.poisonDuration ?? 0) > 0;
      rect(-7, -2, 3, 1, arrow.extra ? "#9affcc" : poisoned ? "#9be667" : "#bed8ba");
      rect(-7, 1, 3, 1, arrow.extra ? "#6be0ad" : poisoned ? "#59ab46" : "#7ebcb0");
      polygon(
        [
          [3, -3],
          [8, 0],
          [3, 3],
        ],
        arrow.extra ? "#5ad69e" : poisoned ? "#3f8c30" : "#6e888a",
      );
      polygon(
        [
          [4, -2],
          [7, 0],
          [4, 1],
        ],
        arrow.extra ? "#e8fff4" : poisoned ? "#9be667" : "#d9e1cf",
      );
      ctx.restore();
    }
  }

  function caveTraps(world, camera, elapsed) {
    for (const trap of world.caveTraps) {
      const x = (trap.tx + 0.5) * TILE;
      const y = (trap.ty + 1) * TILE;
      const spanMargin = trap.kind === "saw" ? (trap.span ?? 5) * TILE + 60 : 60;
      if (
        x < camera.x - spanMargin ||
        x > camera.x + camera.width + spanMargin ||
        y < camera.y - 72 ||
        y > camera.y + camera.height + 72 ||
        !isTrapIntact(world, trap)
      )
        continue;
      if (trap.kind === "swing") {
        const floor = y + 2 * TILE;
        for (const support of [-48, 45]) {
          rect(x + support, y - 16, 4, floor - y + 16, "#5e4e64");
          rect(x + support - 2, floor - 3, 8, 3, "#817287");
        }
        rect(x - 48, y - 16, 97, 4, "#70607b");
        const head = swingHead(trap, elapsed);
        rect(head.anchorX - 7, head.anchorY - 3, 14, 5, "#76617b");
        rect(head.anchorX - 3, head.anchorY - 1, 6, 4, "#b0907e");
        for (let link = 1; link < 11; link++) {
          const t = link / 11;
          rect(
            head.anchorX + (head.x - head.anchorX) * t - 1,
            head.anchorY + (head.y - head.anchorY) * t - 2,
            3,
            4,
            link % 2 ? "#a5979b" : "#5c505d",
          );
        }
        rect(head.x - 5, head.y - 5, 10, 10, "#847482");
        for (const side of [-1, 1]) {
          polygon(
            [
              [head.x, head.y + side * 9],
              [head.x - 3, head.y + side * 4],
              [head.x + 3, head.y + side * 4],
            ],
            "#c2a5a2",
          );
          polygon(
            [
              [head.x + side * 9, head.y],
              [head.x + side * 4, head.y - 3],
              [head.x + side * 4, head.y + 3],
            ],
            "#c2a5a2",
          );
        }
      } else if (trap.kind === "false-ground") {
        const shaking = trap.state === "cracking";
        const jitter = shaking ? Math.round(Math.sin(elapsed * 60)) : 0;
        const leftX = trap.tx * TILE + jitter;
        const topY = trap.ty * TILE;
        if (shaking) {
          rect(leftX + 2, topY + 1, 6, 2, "#151b18");
          rect(leftX + 8, topY + 6, 6, 2, "#151b18");
          rect(leftX + 3, topY + 11, 9, 2, "#1c2420");
          rect(leftX + 6, topY, 3, 14, "#74867c");
        } else {
          rect(leftX + 3, topY + 4, 4, 1, "rgba(15, 22, 18, 0.36)");
          rect(leftX + 9, topY + 9, 4, 1, "rgba(15, 22, 18, 0.32)");
        }
      } else if (trap.kind === "dart") {
        const dir = trap.dir ?? 1;
        const leftX = trap.tx * TILE;
        const topY = trap.ty * TILE;
        const firing = trap.state === "springing";
        rect(leftX + 1, topY + 2, TILE - 2, TILE - 4, "#24302b");
        rect(leftX + 2, topY + 3, TILE - 4, TILE - 6, "#3b4f46");
        const eyeX = dir > 0 ? leftX + TILE - 5 : leftX + 2;
        rect(eyeX, topY + 4, 3, 2, firing ? "#8bffa5" : "#4ca372");
        rect(dir > 0 ? leftX + TILE - 4 : leftX + 1, topY + 7, 3, 3, "#111815");
        rect(leftX + 4, topY + 11, 8, 2, "#b89249");
      } else if (trap.kind === "spear-drop") {
        const topY = trap.ty * TILE;
        let openRows = 0;
        for (let r = 0; r < 4; r++) {
          if (tileAt(world, trap.tx, trap.ty + r) !== MATERIAL.air) break;
          openRows++;
        }
        const maxDrop = openRows * TILE;
        rect(x - 6, topY, 12, 3, "#2b3935");
        rect(x - 5, topY, 10, 2, "#b89249");
        const drop = trap.state === "extended" ? Math.max(12, maxDrop - 4)
          : trap.state === "springing" ? Math.round(Math.sin(elapsed * 45) * 1.5) + 8
          : 4;
        if (drop > 2) {
          rect(x - 1, topY + 2, 2, drop - 5, "#876f3b");
          polygon([[x - 3, topY + drop - 6], [x + 3, topY + drop - 6], [x, topY + drop]], "#d6dfd8");
          rect(x - 1, topY + drop - 5, 2, 3, "#6ee6a8");
        }
      } else if (trap.kind === "flame-jet") {
        const jet = flameJetPhase(trap, elapsed);
        rect(x - 7, y - 4, 14, 4, "#232e2a");
        rect(x - 6, y - 4, 12, 2, "#b89249");
        rect(x - 4, y - 5, 8, 2, "#141a18");
        if (jet.mode === "telegraph") {
          const spark = Math.round(Math.sin(elapsed * 26 + x) * 2);
          rect(x - 3, y - 8, 6, 3, "#4cd17f");
          rect(x + spark - 1, y - 12, 2, 3, "#c4ff9e");
        } else if (jet.mode === "burning") {
          let reach = 0;
          for (let r = 0; r < 4; r++) {
            if (tileAt(world, trap.tx, trap.ty - r) !== MATERIAL.air) break;
            reach = (r + 1) * TILE;
          }
          const h = Math.min(jet.height, reach);
          if (h > 4) {
            const flicker = Math.round(Math.sin(elapsed * 22 + x) * 2);
            rect(x - 7, y - h, 14, h - 2, "#32a86855");
            polygon([[x - 6, y - 3], [x - 3, y - h + flicker], [x, y - h - 4], [x + 3, y - h - flicker], [x + 6, y - 3]], "#42c77b");
            polygon([[x - 3, y - 3], [x, y - Math.round(h * 0.85)], [x + 3, y - 3]], "#c6ffad");
          }
        } else {
          rect(x - 2, y - 5, 4, 1, "#3d8759");
        }
      } else if (trap.kind === "saw") {
        const pos = sawTrapPosition(trap, elapsed);
        const trackW = pos.endX - pos.startX;
        rect(pos.startX + 2, pos.trackY - 3, trackW - 4, 3, "#1d2623");
        rect(pos.startX + 4, pos.trackY - 2, trackW - 8, 1, "#6e6540");
        ctx.save();
        ctx.translate(Math.round(pos.x), Math.round(pos.y));
        ctx.rotate(elapsed * 12);
        for (let i = 0; i < 4; i++) {
          ctx.rotate(Math.PI / 4);
          rect(-9, -2, 18, 4, "#9cb0a8");
        }
        ctx.restore();
        rect(pos.x - 5, pos.y - 5, 10, 10, "#384a45");
        rect(pos.x - 2, pos.y - 2, 4, 4, "#74f0a8");
      } else if (trap.kind === "spike") {
        rect(x - 7, y - 2, 14, 2, "#2f383b");
        const rise = trap.state === "extended" ? 15 : trap.state === "springing" ? 6 : 2;
        for (const offset of [-4, 0, 4]) {
          const tip = offset === 0 ? rise : Math.max(2, rise - 2);
          polygon([[x + offset - 2, y - 1], [x + offset, y - tip], [x + offset + 2, y - 1]], "#6f7b7e");
          polygon([[x + offset, y - 1], [x + offset, y - tip], [x + offset + 1, y - 1]], "#cfd6d0");
        }
      } else {
        const color = trap.state === "springing" ? "#ed9e6d" : "#9c8b8b";
        rect(x - 10, y - 3, 20, 3, "#514252");
        rect(x - 5, y - 4, 10, 1, "#b09184");
        for (const side of [-1, 1]) {
          const tip = x + side * (trap.state === "spent" ? 2 : 9);
          polygon(
            [
              [x, y - 2],
              [tip, y - 8],
              [tip + side, y - 5],
              [x + side * 6, y - 1],
            ],
            color,
          );
        }
      }
    }
  }

  // Lashed-log raft, anything built on it, its ship's wheel and the wake it leaves.
  const drawRaftWake = createRaftWakePainter();
  function drawRaft(raft, world, camera, time, elapsed, reducedMotion, wind, conditions) {
    if (!raft) return;
    const left = raft.x + Math.min(...raft.cells.map((cell) => cell.c)) * TILE;
    const right = raft.x + (Math.max(...raft.cells.map((cell) => cell.c)) + 1) * TILE;
    const top = raft.y + Math.min(...raft.cells.map((cell) => cell.r)) * TILE - TILE;
    if (right < camera.x - 380 || left > camera.x + camera.width + 380 || top > camera.y + camera.height || raft.y + TILE + 24 < camera.y) return;
    const deck = raft.cells.filter(cell => cell.deck);
    if (deck.length) {
      const waterLeft = raft.x + Math.min(...deck.map(cell => cell.c)) * TILE;
      const waterRight = raft.x + (Math.max(...deck.map(cell => cell.c)) + 1) * TILE;
      const waterColumns = new Map();
      const row = Math.floor(raft.waterY / TILE);
      drawRaftWake(ctx, raft, waterLeft, waterRight, elapsed ?? time, reducedMotion, x => {
        const column = Math.floor(x / TILE);
        if (!waterColumns.has(column)) waterColumns.set(column, waterTileAt(world, column, row));
        return waterColumns.get(column);
      });
    }
    const center = deck.length ? raft.x + (Math.min(...deck.map(cell => cell.c)) + Math.max(...deck.map(cell => cell.c)) + 1) * TILE / 2 : (left + right) / 2;
    const span = Math.max(TILE, right - left);
    const motion = raftVisualMotion({ span, phaseX: center - WEST_EXTENSION * TILE, time, vx: raft.vx, prevailingWind: wind, conditions, reducedMotion });
    // Keep water/wake in world space; only the visible raft assembly rocks.
    ctx.save();
    ctx.globalAlpha *= 0.4;
    rect(left + 1, raft.waterY, right - left - 2, 3, "#1d3d4a");
    ctx.restore();
    ctx.save();
    ctx.translate(center, raft.y + motion.lift);
    ctx.rotate(motion.angle);
    ctx.translate(-center, -raft.y);
    for (const cell of raft.cells) {
      const x = Math.round(raft.x + cell.c * TILE);
      const y = Math.round(raft.y + cell.r * TILE);
      if (cell.deck) {
        // Deck log with bark grain and rope lashings.
        rect(x, y, TILE, TILE - 4, "#4a3022");
        rect(x, y + 1, TILE, TILE - 6, "#7a5236");
        rect(x, y + 1, TILE, 2, "#a77850");
        rect(x + 3, y + 6, 6, 1, "#5d3d2a");
        rect(x + 9, y + 9, 5, 1, "#5d3d2a");
        rect(x + 1, y, 2, TILE - 4, "#d8c08f");
        rect(x + 1, y + 3, 2, 1, "#a58b5f");
        rect(x, y + TILE - 4, TILE, 4, "#3b261b");
      } else {
        const colors = palettes[cell.m] ?? woodPalette;
        rect(x, y, TILE, TILE, colors[2]);
        rect(x + 1, y + 1, TILE - 2, TILE - 2, colors[0]);
        rect(x + 1, y + 1, TILE - 2, 2, colors[1]);
        rect(x + 1, y + 3, 2, TILE - 5, colors[1]);
        rect(x + TILE - 3, y + 3, 2, TILE - 4, colors[2]);
      }
    }
    // Tint only the submerged hull, with a horizontal waterline even as it rocks.
    if (deck.length) {
      ctx.save();
      ctx.beginPath();
      for (const cell of deck) ctx.rect(Math.round(raft.x + cell.c * TILE), Math.round(raft.y + cell.r * TILE), TILE, TILE);
      ctx.clip();
      ctx.translate(center, raft.y);
      ctx.rotate(-motion.angle);
      ctx.translate(-center, -raft.y - motion.lift);
      ctx.fillStyle = "rgba(38, 104, 132, 0.5)";
      ctx.fillRect(left - 3, raft.waterY, right - left + 6, TILE + 4);
      rect(left - 3, raft.waterY, right - left + 6, 1, "#9fd6dd");
      ctx.restore();
    }
    for (const c of raft.leaks ?? []) drawRaftLeak(ctx, raft, c, time, reducedMotion);
    if (raft.sail) {
      const sx = Math.round(raft.x + (raft.sail.c + 0.5) * TILE);
      const sy = Math.round(raft.y);
      // Tall lashed timber mast and yardarm
      rect(sx - 2, sy - 36, 4, 36, "#4a3022");
      rect(sx - 1, sy - 36, 2, 36, "#7a5236");
      rect(sx - 10, sy - 33, 20, 2, "#8f6241");
      rect(sx - 2, sy - 38, 4, 2, "#c6a05c");
      drawWindPennant(ctx, sx, sy - 38, wind, raftWindStatus(raft), time, reducedMotion);
      if (!sailRaised(raft)) {
        // Furled canvas wrapped around the lowered yardarm.
        rect(sx - 10, sy - 12, 20, 2, "#8f6241");
        rect(sx - 9, sy - 10, 18, 6, "#c7b693");
        rect(sx - 8, sy - 10, 16, 3, "#f6efe0");
        for (const dx of [-6, 5]) rect(sx + dx, sy - 11, 2, 8, "#92744e");
      } else {
        // A fixed yardarm and flexible cloth, with creases following the same deformation.
        const rows = Array.from({ length: 9 }, (_, i) => raftSailRow(motion, i / 8));
        const point = (row, u) => [sx + row.offset + row.halfWidth * u, sy - 31 + row.y];
        const panel = (u0, u1, color) => polygon([
          ...rows.map(row => point(row, u0)),
          ...rows.slice().reverse().map(row => point(row, u1)),
        ], color);
        panel(-1, 1, "#c7b693");
        panel(-0.84, 0.84, "#e7dcc4");
        panel(-0.55, 0.53, "#f6efe0");
        const seam = rows[4];
        const seamLeft = point(seam, -0.87);
        const seamRight = point(seam, 0.87);
        ctx.strokeStyle = "#c7b693";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(...seamLeft);
        ctx.quadraticCurveTo(sx + seam.offset, seamLeft[1] + Math.abs(motion.wind) * 0.8, ...seamRight);
        ctx.stroke();
      }
    }
    if (raft.anchor) {
      const x = Math.round(raft.x + (raft.anchor.c + 0.5) * TILE), y = Math.round(raft.y);
      rect(x - 6, y - 3, 12, 3, "#4a3022");
      rect(x - 4, y - 11, 8, 8, "#607982");
      rect(x - 3, y - 10, 6, 2, "#d7e0cf");
      rect(x - 1, y - 13, 2, 10, "#35434b");
      if (raft.anchor.lowered) {
        for (let i = 0; i < 8; i++) {
          rect(x + 4, y + i * 4 - 3, 2, 3, "#607982");
          rect(x + 5, y + i * 4 - 2, 1, 2, "#9aafb0");
        }
      }
      const ay = y + (raft.anchor.lowered ? 30 : -5);
      const ax = x + (raft.anchor.lowered ? 5 : 0);
      rect(ax - 1, ay - 5, 2, 11, "#9aafb0");
      rect(ax - 4, ay - 2, 8, 2, "#d7e0cf");
      polygon([[ax - 7, ay], [ax - 4, ay + 3], [ax, ay + 5], [ax + 4, ay + 3], [ax + 7, ay], [ax + 5, ay + 6], [ax, ay + 8], [ax - 5, ay + 6]], "#607982");
    }
    if (raft.reclaimer) {
      const x = Math.round(raft.x + (raft.reclaimer.c + 0.5) * TILE), y = Math.round(raft.y);
      rect(x - 6, y - 4, 12, 4, "#4a3022");
      rect(x - 5, y - 13, 10, 9, "#35434b");
      rect(x - 4, y - 12, 8, 7, "#9aafb0");
      rect(x - 3, y - 11, 6, 2, "#d7e0cf");
      rect(x - 2, y - 10, 4, 4, "#385d86");
      rect(x - 1, y - 9, 2, 2, "#92e8db");
      rect(x - 6, y - 15, 3, 3, "#c6a05c");
      rect(x + 3, y - 15, 3, 3, "#c6a05c");
    }
    if (raft.helm) {
      const hx = Math.round(raft.x + (raft.helm.c + 0.5) * TILE);
      const hy = Math.round(raft.y - 10);
      rect(hx - 2, hy, 4, 10, "#4a3022");
      rect(hx - 1, hy, 2, 10, "#7a5236");
      const spin = raft.wheel ?? 0;
      ctx.save();
      ctx.strokeStyle = "#4a3022";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(hx, hy, 7, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = "#a77850";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(hx, hy, 7, 0, Math.PI * 2);
      ctx.stroke();
      for (let s = 0; s < 8; s++) {
        const a = spin + (s / 8) * Math.PI * 2;
        ctx.strokeStyle = "#7a5236";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(hx, hy);
        ctx.lineTo(hx + Math.cos(a) * 10, hy + Math.sin(a) * 10);
        ctx.stroke();
        rect(hx + Math.cos(a) * 10 - 1, hy + Math.sin(a) * 10 - 1, 2, 2, "#c6a05c");
      }
      ctx.restore();
      rect(hx - 2, hy - 2, 4, 4, "#c6a05c");
    }
    ctx.restore();
  }

  // Ink burst from the Heart of the Kraken: a fast-spreading cloud that fades out.
  function drawInkCloud(cloud) {
    if (!cloud) return;
    const life = clamp(cloud.age / INK_CLOUD_DURATION, 0, 1);
    const grow = 1 - Math.pow(1 - Math.min(1, life / 0.3), 3);
    const fade = life < 0.5 ? 1 : 1 - (life - 0.5) / 0.5;
    ctx.save();
    ctx.globalAlpha = 0.8 * fade;
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2 + i * 0.37;
      const d = cloud.radius * grow * (0.2 + ((i * 53) % 10) / 13);
      const r = cloud.radius * (0.16 + (i % 4) * 0.05) * (0.4 + grow * 0.7);
      ctx.fillStyle = i % 3 === 0 ? "#2a1838" : "#140d1f";
      ctx.beginPath();
      ctx.arc(cloud.x + Math.cos(a) * d, cloud.y + Math.sin(a) * d * 0.8, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 0.7 * fade * (1 - grow * 0.6);
    ctx.strokeStyle = "#8bdfd0";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cloud.x, cloud.y, Math.max(4, cloud.radius * grow), 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Coils and snapping beak drawn over the player while the Kraken devours them.
  function drawKrakenCapture(world, player) {
    for (const mob of world.mobs ?? []) {
      const grab = mob.kind === "kraken" ? mob.devour : null;
      if (!grab?.phase || grab.phase === "lash") continue;
      const px = Math.round(player.x);
      const py = Math.round(player.y + player.height / 2);
      const squeeze = grab.phase === "wrap" ? grab.progress : 1;
      const turn = grab.phase === "pull" ? grab.progress : grab.phase === "bite" ? 1 : 0;
      for (let c = 0; c < 3; c++) {
        const cy = py - 9 + c * 8;
        const w = Math.round(22 - squeeze * 6);
        const shift = Math.round(Math.sin(turn * 7 + c * 1.3) * 2);
        const left = px - Math.floor(w / 2) + shift;
        rect(left - 1, cy - 3, w + 2, 6, "#2d1429");
        rect(left, cy - 2, w, 4, c % 2 ? "#7e4268" : "#491f3d");
        rect(left, cy - 2, w - 3, 1, "#b0667d");
        rect(left + 2, cy + 1, 2, 1, "#da9292");
        rect(left + w - 5, cy + 1, 2, 1, "#da9292");
      }
      if (grab.phase === "bite") {
        const gap = Math.round((1 - Math.min(1, grab.progress * 1.7)) * 16);
        polygon([[px - 20, py - 2 - gap], [px + 2, py - 22 - gap], [px + 20, py - 6 - gap], [px + 4, py - 4 - gap]], "#140e1c");
        polygon([[px - 16, py - 3 - gap], [px + 2, py - 18 - gap], [px + 15, py - 7 - gap], [px + 3, py - 5 - gap]], "#e0bda3");
        polygon([[px - 20, py + 2 + gap], [px + 4, py + 4 + gap], [px + 18, py + 16 + gap], [px - 2, py + 18 + gap]], "#140e1c");
        polygon([[px - 16, py + 3 + gap], [px + 3, py + 5 + gap], [px + 13, py + 14 + gap], [px - 2, py + 15 + gap]], "#a87375");
      }
    }
  }

  function drawRootWave(wave, player) {
    if (!wave?.length) return;
    ctx.save();
    ctx.globalAlpha *= wave.finished ? wave.fade : 1;
    drawRootTrail(polygon, wave, player);
    ctx.restore();
  }

  function drawHook(hook, player) {
    if (!hook) return;
    const ox = Math.round(player.x);
    const oy = Math.round(player.y + player.height * 0.5);
    const hx = Math.round(hook.x);
    const hy = Math.round(hook.y);
    const dx = hx - ox;
    const dy = hy - oy;
    const dist = Math.hypot(dx, dy);
    const angle = Math.atan2(dy, dx) || hook.angle || 0;
    const [shade, shine, chainLight = shade, chainDark = '#23313d', hub = '#374a57'] =
      hook.colors ?? ['#5f7880', '#9cb4b6', '#a77850', '#634330', '#384a52'];
    const step = 4;
    const count = Math.floor(dist / step);
    for (let i = 1; i < count; i++) {
      const t = i / Math.max(1, count);
      const lx = Math.round(ox + dx * t);
      const ly = Math.round(oy + dy * t);
      rect(lx - 1, ly - 1, 2, 2, i % 2 ? chainDark : chainLight);
      if (i % 2 === 0) rect(lx - 1, ly - 1, 1, 1, shine);
    }
    ctx.save();
    ctx.translate(hx, hy);
    ctx.rotate(angle);
    rect(-4, -1, 7, 2, hub);
    rect(-3, -1, 5, 1, shade);
    rect(-1, -4, 3, 2, shade);
    rect(1, -5, 3, 2, shine);
    rect(-1, 2, 3, 2, shade);
    rect(1, 3, 3, 2, shine);
    rect(2, -1, 4, 2, shine);
    ctx.restore();
  }

function drawFalseChampionHealthBar(ctx, rect, polygon, mob, spec, time, reducedMotion) {
  const barWidth = 44;
  const barX = -Math.floor(barWidth / 2);
  const barY = -(spec.height + 14);
  const ratio = clamp((mob.health ?? 0) / Math.max(1, mob.maxHealth ?? 1), 0, 1);
  const fillW = Math.ceil(barWidth * ratio);
  const pulse = reducedMotion ? 0 : Math.sin(time * 4.5) * 0.15;

  const themes = {
    'false-warden': { trim: '#9e703f', rim: '#d1a05f', fill: '#c85a48', sheen: '#e8ae88', crest: '#ffe7cf' },
    'false-wayfarer': { trim: '#537a65', rim: '#8fb89d', fill: '#4ea86d', sheen: '#b4dda1', crest: '#ebffe3' },
    'false-scholar': { trim: '#7c5aa6', rim: '#d6af6e', fill: '#8b5cf6', sheen: '#ceaff2', crest: '#ffffff' },
  };
  const theme = themes[mob.kind] ?? themes['false-warden'];

  // Subtle corrupted purple backing glow behind the boss bar
  ctx.save();
  ctx.globalAlpha = 0.28 + pulse * 0.3;
  rect(barX - 4, barY - 2, barWidth + 8, 9, '#5b21b6');
  ctx.restore();

  // Ornate dark border and inner purple-void track
  rect(barX - 2, barY - 2, barWidth + 4, 8, '#0f0a1a');
  rect(barX - 1, barY - 1, barWidth + 2, 6, theme.trim);
  rect(barX, barY, barWidth, 4, '#241038');

  // Health fill + top highlight + hurt flash
  if (fillW > 0) {
    rect(barX, barY, fillW, 4, mob.hurt > 0 ? '#f3e8ff' : theme.fill);
    rect(barX, barY, fillW, 1, mob.hurt > 0 ? '#ffffff' : theme.sheen);
    // Corrupted purple spark at the active edge
    if (fillW < barWidth) {
      rect(barX + fillW - 1, barY - 1, 2, 6, '#c084fc');
    }
  }

  // Quarter-segment ticks across the bar
  for (let q = 1; q <= 3; q++) {
    const tx = barX + Math.round((barWidth * q) / 4);
    rect(tx, barY, 1, 4, '#140b24');
  }

  // Class-specific end-caps and left crest emblem
  const cx = barX - 6;
  const cy = barY + 2;
  if (mob.kind === 'false-warden') {
    // Battlement iron fortress caps + hexagonal ward shield crest
    rect(barX - 3, barY - 3, 3, 2, theme.rim);
    rect(barX + barWidth, barY - 3, 3, 2, theme.rim);
    rect(barX + barWidth, barY - 1, 2, 6, theme.rim);
    polygon([[cx, cy - 6], [cx + 5, cy - 3], [cx + 5, cy + 3], [cx, cy + 6], [cx - 5, cy + 3], [cx - 5, cy - 3]], '#140b24');
    polygon([[cx, cy - 5], [cx + 4, cy - 2], [cx + 4, cy + 2], [cx, cy + 5], [cx - 4, cy + 2], [cx - 4, cy - 2]], theme.rim);
    rect(cx - 1, cy - 3, 2, 6, theme.crest);
    rect(cx - 3, cy - 1, 6, 2, theme.crest);
  } else if (mob.kind === 'false-wayfarer') {
    // Winged silver-emerald fletching & right arrowhead tip
    polygon([[barX + barWidth + 1, cy - 3], [barX + barWidth + 6, cy], [barX + barWidth + 1, cy + 3]], theme.rim);
    polygon([[cx, cy - 6], [cx + 4, cy], [cx, cy + 6], [cx - 5, cy]], '#140b24');
    polygon([[cx - 1, cy - 5], [cx - 4, cy], [cx - 1, cy + 5], [cx - 2, cy]], theme.sheen);
    rect(cx - 1, cy - 4, 1, 8, '#9cb89f');
    rect(cx - 2, cy, 6, 1, theme.crest);
    rect(cx + 2, cy - 1, 2, 3, theme.sheen);
  } else {
    // Arcane gold crystal finial & floating 4-point star crest
    const bob = reducedMotion ? 0 : Math.round(Math.sin(time * 3.8) * 1);
    polygon([[barX + barWidth + 1, cy - 3], [barX + barWidth + 5, cy], [barX + barWidth + 1, cy + 3]], theme.rim);
    polygon([[cx, cy - 6 + bob], [cx + 2, cy - 2 + bob], [cx + 6, cy + bob], [cx + 2, cy + 2 + bob], [cx, cy + 6 + bob], [cx - 2, cy + 2 + bob], [cx - 6, cy + bob], [cx - 2, cy - 2 + bob]], '#140b24');
    polygon([[cx, cy - 5 + bob], [cx + 1.5, cy - 1.5 + bob], [cx + 5, cy + bob], [cx + 1.5, cy + 1.5 + bob], [cx, cy + 5 + bob], [cx - 1.5, cy + 1.5 + bob], [cx - 5, cy + bob], [cx - 1.5, cy - 1.5 + bob]], theme.sheen);
    rect(cx, cy + bob, 1, 1, theme.crest);
  }
}

function drawFalseChampionSpiralAura(ctx, spec, time, phase, auraFade, reducedMotion, frontPass) {
  const anim = reducedMotion ? 0 : time;
  const baseY = 2;
  const rise = spec.height + 18;
  const baseR = spec.width * 0.62 + 8;
  ctx.save();
  // Two intertwined helical strands of dark purple mist/smoke rising in a spiral
  const strands = 2;
  const steps = 22;
  for (let s = 0; s < strands; s++) {
    const strandOffset = s * Math.PI + phase;
    for (let i = 0; i < steps; i++) {
      const t = i / (steps - 1);
      const angle = t * Math.PI * 3.1 - anim * 3.8 + strandOffset;
      const depth = Math.cos(angle);
      if (frontPass ? depth < 0 : depth >= 0) continue;
      const taper = 1 - t * 0.42;
      const radius = baseR * taper + Math.sin(anim * 2.4 + t * 5 + s) * 2.2;
      const sx = Math.sin(angle) * radius;
      const sy = baseY - t * rise;
      const fade = Math.sin(t * Math.PI) * (0.65 + 0.35 * Math.abs(depth)) * auraFade;
      const puffR = (4.2 + (1 - t) * 4.5 + Math.sin(t * 8 - anim * 4 + s) * 1.1);
      ctx.globalAlpha = 0.42 * fade;
      ctx.fillStyle = "#240d3d";
      ctx.beginPath();
      ctx.arc(sx, sy, puffR + 1.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 0.46 * fade;
      ctx.fillStyle = "#5b21b6";
      ctx.beginPath();
      ctx.arc(sx - 0.5, sy - 0.5, puffR * 0.72, 0, Math.PI * 2);
      ctx.fill();
      if (i % 3 === 0) {
        ctx.globalAlpha = 0.34 * fade;
        ctx.fillStyle = "#a855f7";
        ctx.beginPath();
        ctx.arc(sx, sy - 1, puffR * 0.38, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  if (frontPass && !reducedMotion) {
    // Rising dark-violet mist motes shedding off the spiral
    for (let i = 0; i < 6; i++) {
      const p = (time * 0.65 + i * 0.167 + phase * 0.1) % 1;
      const angle = p * Math.PI * 3.1 - time * 3.8 + i * 1.05;
      const mx = Math.sin(angle) * (baseR * (1 - p * 0.35) + 3);
      const my = baseY - p * (rise + 8);
      ctx.globalAlpha = (1 - p) * 0.58 * auraFade;
      ctx.fillStyle = i % 2 ? "#c084fc" : "#6d28d9";
      ctx.fillRect(Math.round(mx), Math.round(my), 2, 2);
    }
  }
  ctx.restore();
}

  function mobs(world, camera, time, targetMob, player, reducedMotion) {
    for (const mob of world.mobs ?? []) {
      if (mob.kind === "gatekeeper") { drawGatekeeper(ctx, mob, camera, time); continue; }
      const caveEnemy = Boolean(caveEnemySpecs[mob.kind] || jungleEnemySpecs[mob.kind]);
      const falseChampion = mob.kind === "false-warden" || mob.kind === "false-wayfarer" || mob.kind === "false-scholar";
      const dyingKraken = mob.kind === "kraken" && (mob.deathTime ?? 0) > 0;
      const dyingFalse = falseChampion && mob.dying;
      if (!dyingKraken && !dyingFalse && (mob.health <= 0 || mob.respawn > 0)) continue;
      const marginX = mob.kind === "ghost" && mob.resident ? 100 : mob.kind === "kraken" ? 480 : mob.kind === "worm" || mob.kind === "cave-frog" ? 150 : mob.kind === "false-warden" ? 240 : mob.kind === "greatsword" || mob.kind === "temple-guardian" || mob.kind === "temple-priest" || mob.kind === "giant-spider" ? 64 : 32;
      const marginY = mob.kind === "ghost" && mob.resident ? 100 : mob.kind === "kraken" ? 2000 : mob.kind === "worm" || mob.kind === "cave-frog" ? 150 : mob.kind === "false-warden" || mob.kind === "temple-guardian" || mob.kind === "temple-priest" || mob.kind === "giant-spider" ? 64 : 32;
      if (mob.x < camera.x - marginX || mob.x > camera.x + camera.width + marginX) continue;
      if (mob.y < camera.y - marginY || mob.y > camera.y + camera.height + marginY)
        continue;
      ctx.save();
      ctx.translate(Math.round(mob.x), Math.round(mob.y));
      const frozen = mob.rooted > 0 && mob.frostRoot;
      const roots = mob.rooted > 0 && !frozen ? rootBindPose(mob, mobSpec(mob), reducedMotion) : null;
      if (roots) drawRootBind(polygon, roots, false);
      if (frozen) drawFrozenMob(rect,polygon,mobSpec(mob),mob,false);
      ctx.save();
      if (roots) ctx.scale(1 - roots.grip * .17, 1);
      const falseSpec = falseChampion ? mobSpec(mob) : null;
      const dissolveProgress = dyingFalse ? clamp((mob.dissolveTime ?? 0) / (mob.dissolveDuration || 1.25), 0, 1) : 0;
      const auraFade = dyingFalse ? 1 - dissolveProgress * 0.85 : 1;
      if (falseChampion && falseSpec) {
        drawFalseChampionSpiralAura(ctx, falseSpec, time, mob.phase ?? 0, auraFade, reducedMotion, false);
      }
      if (dyingFalse && falseSpec) {
        const shakeX = reducedMotion ? 0 : Math.sin(time * 78) * 2.6 * (1 - dissolveProgress * 0.35);
        const shakeY = reducedMotion ? 0 : Math.cos(time * 64) * 1.2;
        ctx.translate(shakeX, shakeY);
        const tilt = -(mob.facing || 1) * (0.28 + 0.14 * Math.sin(dissolveProgress * Math.PI));
        ctx.rotate(tilt);
        const topY = -(falseSpec.height + 18);
        const totalH = falseSpec.height + 24;
        const cutY = topY + totalH * dissolveProgress;
        ctx.beginPath();
        ctx.rect(-52, cutY, 104, totalH - totalH * dissolveProgress + 12);
        ctx.clip();
      }
      if (mob.hurt > 0 && Math.floor(mob.hurt * 18) % 2 === 0)
        ctx.globalAlpha = 0.6;
      if ((mob.poison ?? 0) > 0 && mob.kind !== "kraken" && "filter" in ctx) {
        ctx.filter = "sepia(1) hue-rotate(68deg) saturate(2.6) brightness(0.95)";
      } else if ((mob.blind ?? 0) > 0 && "filter" in ctx) {
        ctx.filter = "brightness(0.5) saturate(0.55)";
      } else if (falseChampion && "filter" in ctx) {
        ctx.filter = "saturate(0.32) contrast(1.08) brightness(0.92)";
      }

      if (mob.kind === 'ambient-ant' || mob.kind === 'ambient-spider' || mob.kind === 'ambient-bat' || mob.kind === 'blood-bat') {
        drawCaveAmbienceMob(ctx, mob, time, reducedMotion);
      } else if (mob.kind === "pirate-skeleton") {
        drawPirateSkeleton(ctx, mob, time);
      } else if (mob.kind === "pirate-captain") {
        drawPirateCaptain(ctx, mob, time, reducedMotion);
      } else if (mob.kind === "ghost") {
        const ghostScale = mob.resident ? 1.45 : 1;
        if (mob.resident && mob.ghostAttack === "hand") {
          const reach = ghostHandReach(mob.ghostTimer);
          ctx.save();
          ctx.rotate(Math.atan2(mob.ghostAimY, mob.ghostAimX));
          // A stretched spectral wrist and oversized claw, not a targeting marker.
          polygon([[7,-5],[reach-7,-7],[reach-2,0],[reach-7,7],[7,4]], "#82d8d66a");
          polygon([[reach-12,-7],[reach-5,-10],[reach+4,-9],[reach+9,-5],[reach+8,5],[reach+2,10],[reach-7,7]], "#65b5be");
          rect(reach-6,-6,12,12,"#a5e6df");
          rect(reach-4,-5,9,8,"#d1f7e7");
          rect(reach+3,-11,9,3,"#b8efe3");
          rect(reach+5,-6,12,3,"#b8efe3");
          rect(reach+6,-1,13,3,"#b8efe3");
          rect(reach+4,4,10,3,"#a5e6df");
          rect(reach+12,-9,2,3,"#e8fff2");
          rect(reach+15,-4,2,3,"#e8fff2");
          rect(reach+17,1,2,3,"#e8fff2");
          rect(reach-3,6,4,5,"#a5e6df");
          ctx.restore();
        }
        ctx.scale(mob.facing * ghostScale, ghostScale);
        ctx.globalAlpha *= .86;
        const drift = Math.round(Math.sin(time * 4 + mob.phase) * 3);
        const tail = [
          [-7, -3],
          [-4, 6],
          [-10, 12 + drift],
          [-3, 11],
          [1, 5],
          [6, 1],
          [6, -5],
        ];
        polygon(
          [
            [-9, -8],
            [-4, -14],
            [5, -14],
            [10, -7],
            [8, 4],
            [-2, 15],
            [-12, 15],
          ],
          "#67b8c035",
        );
        polygon(tail, "#64adb3");
        polygon(
          [
            [-6, 1],
            [-2, 5],
            [-9, 12 + drift],
            [-5, 11],
            [3, 5],
            [6, 0],
          ],
          "#97ded1",
        );
        rect(-5, -10, 9, 13, "#9ce0d5");
        rect(-3, -12, 7, 3, "#ccf2df");
        rect(4, -8, 3, 6, "#d5f9e7");
        rect(0, -7, 2, 3, "#96334e");
        rect(4, -7, 2, 3, "#96334e");
        rect(0, -8, 2, 1, "#f37a88");
        rect(4, -8, 2, 1, "#f37a88");
        rect(2, -2, 3, 1, "#6b3d5c");
        rect(-10, 1, 2, 1, "#afeee1");
        rect(-12, 6 + drift, 1, 1, "#a6e9df");
        if (mob.resident) {
          polygon(
            [
              [-9, -9],
              [-6, -12],
              [-4, -16],
              [4, -16],
              [7, -11],
              [10, -10],
              [6, -8],
              [-5, -8],
            ],
            "#416b79",
          );
          rect(-6, -10, 12, 1, "#b3ede0");
        }
      } else if (mob.kind === "worm") {
        // Faint burrowing silhouette through lit rock, full vivid body across open cave walls.
        ctx.save();
        ctx.globalAlpha *= 0.24;
        drawCaveEnemy(ctx, rect, polygon, mob, time);
        ctx.restore();

        const segs = mob.segments?.length ? mob.segments : [mob];
        let minX = mob.x;
        let maxX = mob.x;
        let minY = mob.y;
        let maxY = mob.y;
        for (const seg of segs) {
          if (seg.x < minX) minX = seg.x;
          if (seg.x > maxX) maxX = seg.x;
          if (seg.y < minY) minY = seg.y;
          if (seg.y > maxY) maxY = seg.y;
        }
        const leftTx = Math.floor((minX - 18) / TILE);
        const rightTx = Math.floor((maxX + 18) / TILE);
        const topTy = Math.floor((minY - 18) / TILE);
        const bottomTy = Math.floor((maxY + 18) / TILE);
        ctx.save();
        ctx.beginPath();
        for (let sx = leftTx; sx <= rightTx; sx++) {
          for (let sy = topTy; sy <= bottomTy; sy++) {
            if (!tileAt(world, sx, sy)) {
              ctx.rect(sx * TILE - Math.round(mob.x), sy * TILE - Math.round(mob.y), TILE, TILE);
            }
          }
        }
        ctx.clip();
        drawCaveEnemy(ctx, rect, polygon, mob, time);
        ctx.restore();
      } else if (mob.kind === "giant-spider") {
        // Faint wall-burrowing silhouette through rock, crisp body across open caverns.
        ctx.save();
        ctx.globalAlpha *= 0.24;
        drawGiantSpider(ctx, rect, polygon, mob, time);
        ctx.restore();

        const leftTx = Math.floor((mob.x - 20) / TILE);
        const rightTx = Math.floor((mob.x + 20) / TILE);
        const topTy = Math.floor((mob.y - 20) / TILE);
        const bottomTy = Math.floor((mob.y + 20) / TILE);
        ctx.save();
        ctx.beginPath();
        for (let sx = leftTx; sx <= rightTx; sx++) {
          for (let sy = topTy; sy <= bottomTy; sy++) {
            if (!tileAt(world, sx, sy)) {
              ctx.rect(sx * TILE - Math.round(mob.x), sy * TILE - Math.round(mob.y), TILE, TILE);
            }
          }
        }
        ctx.clip();
        drawGiantSpider(ctx, rect, polygon, mob, time);
        ctx.restore();
      } else if (mob.kind === "cannibal-spear" || mob.kind === "cannibal-bow") {
        drawCannibal(ctx, rect, polygon, mob, time);
      } else if (mob.kind === "shaman") {
        drawNativeShaman(ctx, rect, polygon, mob, time);
      } else if (mob.kind === "tribal-brute") {
        drawTribalBrute(ctx, rect, polygon, mob, time);
      } else if (mob.kind === "jade-serpent") {
        drawJadeSerpent(ctx, rect, polygon, mob, time);
      } else if (mob.kind === "temple-guardian") {
        drawTempleGuardian(ctx, rect, polygon, mob, time);
      } else if (mob.kind === "temple-priest") {
        drawTemplePriest(ctx, rect, polygon, mob, time);
      } else if (mob.kind === "lionfish") {
        const charging = (mob.windup ?? 0) > 0;
        const flash = charging && Math.floor(time * 16) % 2 === 0;
        const puff = charging ? 3 : 0;
        const bob = charging ? 0 : Math.round(Math.sin(time * 3.4 + mob.phase) * 1);
        ctx.scale(mob.facing, 1);
        if (charging) {
          ctx.save();
          ctx.globalAlpha *= 0.38 + Math.abs(Math.sin(time * 18)) * 0.28;
          const haloColor = flash ? "#ff3b6b" : "#b84cff";
          for (let r = 0; r < 12; r++) {
            const a = (r / 12) * Math.PI * 2 + time * 4;
            const d = 12 + puff + (r % 2) * 2;
            rect(Math.cos(a) * d - 1, Math.sin(a) * d - 1 + bob, 3, 3, haloColor);
          }
          ctx.restore();
        }
        const dark = flash ? "#9c1942" : "#5e1830";
        const red = flash ? "#ff426b" : "#c73c4a";
        const cream = flash ? "#f2b8ff" : "#f0dec2";
        const tip = charging ? (flash ? "#ffe375" : "#d96bff") : "#b552e6";
        // Fanning dorsal & pectoral spine plumes
        for (let s = -2; s <= 2; s++) {
          const spreadX = s * (3 + puff * 0.6);
          const dorsalTop = -11 - puff + Math.abs(s);
          polygon([[s * 2, -2 + bob], [spreadX - 1, dorsalTop + bob], [spreadX + 1, dorsalTop + bob]], s % 2 ? cream : red);
          rect(spreadX, dorsalTop - 1 + bob, 2, 2, tip);
          const pectoralBot = 9 + puff - Math.abs(s);
          polygon([[s * 2, 2 + bob], [spreadX - 2, pectoralBot + bob], [spreadX + 1, pectoralBot + bob]], s % 2 ? dark : cream);
          rect(spreadX - 1, pectoralBot + bob, 2, 2, tip);
        }
        // Tail fin
        const wag = Math.round(Math.sin(time * 6 + mob.phase) * 1.4);
        polygon([[-7, -2 + bob], [-12, -5 + wag + bob], [-11, 0 + bob], [-12, 5 + wag + bob], [-7, 2 + bob]], "#8f2744");
        rect(-12, -3 + wag + bob, 2, 2, cream);
        rect(-12, 2 + wag + bob, 2, 2, cream);
        // Striped oval body
        rect(-7, -4 + bob, 14, 8 + puff * 0.5, dark);
        rect(-6, -3 + bob, 12, 6, red);
        rect(-5, -3 + bob, 2, 6, cream);
        rect(-1, -3 + bob, 2, 6, cream);
        rect(3, -3 + bob, 2, 6, cream);
        rect(-3, -3 + bob, 2, 6, "#2c1125");
        rect(1, -3 + bob, 2, 6, "#2c1125");
        // Snout & eye
        rect(5, -2 + bob, 4, 4, red);
        rect(4, -2 + bob, 2, 2, "#ffe066");
        rect(5, -2 + bob, 1, 2, "#191528");
      } else if (mob.kind === "pufferfish") {
        const state = mob.pufferState ?? "idle";
        const scale = mob.inflateScale ?? 1;
        const jitter = state === "windup" ? Math.round(Math.sin(time * 28) * 0.7) : 0;
        const bob = state === "idle" ? Math.round(Math.sin(time * 3.1 + mob.phase) * 1) : 0;
        const wag = Math.round(Math.sin(time * (state === "deflating" ? 16 : 6.5) + mob.phase) * 1.4);
        ctx.scale(mob.facing, 1);
        ctx.translate(jitter, bob);
        // Radiating sharp spines when inflated
        if (scale > 1.35) {
          const spineCount = 12;
          const innerR = 5.2 * scale;
          const outerR = 7.4 * scale;
          for (let i = 0; i < spineCount; i++) {
            const a = (i / spineCount) * Math.PI * 2;
            const c = Math.cos(a);
            const s = Math.sin(a);
            const pX = -s * 1.4;
            const pY = c * 1.4;
            polygon(
              [
                [c * innerR + pX, s * innerR + pY],
                [c * outerR, s * outerR],
                [c * innerR - pX, s * innerR - pY],
              ],
              "#e8d79b",
            );
            rect(c * outerR - 1, s * outerR - 1, 2, 2, "#9bd959");
          }
        }
        ctx.save();
        ctx.scale(scale, scale);
        // Tail fin
        polygon([[-5, -1], [-9, -3 + wag], [-8, 0], [-9, 3 + wag], [-5, 1]], "#8a6128");
        rect(-8, -2 + wag, 2, 1, "#e8cd82");
        rect(-8, 1 + wag, 2, 1, "#e8cd82");
        // Rounded spotted body
        rect(-5, -4, 10, 8, "#8a6128");
        rect(-4, -3, 8, 6, "#c99c4c");
        rect(-4, 0, 8, 3, "#f2e2b8");
        rect(4, -2, 2, 4, "#c99c4c");
        rect(4, 0, 2, 2, "#f2e2b8");
        // Spots & top fin
        rect(-3, -3, 2, 1, "#5c3f18");
        rect(0, -2, 2, 1, "#5c3f18");
        rect(-2, -1, 1, 1, "#5c3f18");
        rect(-1, -5, 3, 1, "#8a6128");
        // Pectoral fin
        rect(-2, Math.trunc(wag * 0.4), 3, 2, "#e8cd82");
        if (state === "windup") {
          // Widened startled eye & inhaling mouth
          rect(1, -3, 4, 4, "#fffdf0");
          rect(3, -2, 1, 2, "#192b3e");
          rect(5, 0, 2, 2, "#5c3f18");
          rect(8 + Math.round(Math.sin(time * 22)), 0, 1, 1, "#a8e6ff");
        } else if (state === "inflated") {
          rect(1, -2, 3, 3, "#fffdf0");
          rect(2, -1, 1, 2, "#192b3e");
          rect(5, 0, 1, 1, "#5c3f18");
        } else if (state === "deflating") {
          rect(1, -1, 3, 1, "#192b3e");
          rect(5, -1, 2, 2, "#7ec8e3");
          rect(7, -1, 4, 2, "#a8e6ff");
        } else {
          rect(2, -2, 2, 2, "#fffdf0");
          rect(3, -2, 1, 1, "#192b3e");
        }
        ctx.restore();
      } else if (mob.kind === "false-warden") {
        drawFalseWarden(ctx, rect, polygon, mob, time, { skipOverlay: true });
      } else if (mob.kind === "false-scholar") {
        drawFalseScholar(ctx, rect, polygon, mob, time);
      } else if (caveEnemy) {
        drawCaveEnemy(ctx, rect, polygon, mob, time);
      } else if (mob.kind === "mermaid") {
        ctx.scale(-mob.facing, 1);
        const bob = reducedMotion ? 0 : Math.round(Math.sin(time * (mob.flee > 0 ? 5 : 2) + mob.phase) * 2);
        const sy = bob;
        const hair = mob.id === "mermaid-abyss" ? "#513d82" : mob.id === "mermaid-surface" ? "#dba365" : "#b55377";
        rect(-6, sy-13, 12, 13, "#29283e");
        rect(-5, sy-12, 10, 11, hair);
        rect(-3, sy-10, 6, 7, "#e4b4a0");
        rect(-2, sy-7, 1, 1, "#332d49"); rect(+2, sy-7, 1, 1, "#332d49");
        rect(-4, sy-3, 8, 6, "#8c65a0");
        rect(-6, sy-1, 2, 5, "#e4b4a0"); rect(+4, sy-1, 2, 5, "#e4b4a0");
        rect(-4, sy+3, 9, 7, "#286d75"); rect(-3, sy+4, 7, 5, "#61c5b0");
        rect(-1, sy+10, 7, 4, "#4b9c9d"); rect(+4, sy+13, 7, 2, "#80d7c0");
        rect(+8, sy+10, 3, 6, "#80d7c0");
      } else if (mob.kind === "fish") {
        const [dark, mid, light, stripe] =
          mob.enemyType?.colors ?? fishColors[mob.variant % fishColors.length];
        if (mob.enemyType) ctx.globalAlpha = clamp(mob.remainingLife / 2, 0, 1);
        const swish = Math.round(
          Math.sin(time * (mob.flee > 0 ? 14 : 7.5) + mob.phase) * 1.4,
        );
        const fishScale = mob.schoolId && !mob.enemyType ? (mob.fishScale ?? 1) : 1;
        ctx.scale(mob.facing * fishScale, fishScale);
        ctx.rotate(clamp(mob.dy * 0.003, -0.22, 0.22) * mob.facing);
        rect(-7, -3 + swish, 2, 2, dark);
        rect(-7, 1 + swish, 2, 2, dark);
        rect(-5, -1 + Math.trunc(swish * 0.5), 2, 3, mid);
        rect(-2, -4, 4, 1, dark);
        rect(-1, -3, 4, 1, light);
        rect(-1, 3, 3, 1, dark);
        rect(-3, -2, 8, 5, mid);
        rect(4, -1, 2, 3, mid);
        rect(-2, -2, 6, 1, light);
        if (mob.fishPattern === 1) {
          rect(-2, -2, 1, 5, stripe);
          rect(1, -2, 1, 5, dark);
        } else if (mob.fishPattern === 2) {
          rect(-2, 0, 1, 1, stripe);
          rect(0, 1, 1, 1, stripe);
          rect(2, 0, 1, 1, stripe);
        } else if (mob.fishPattern === 3) {
          rect(-3, -1, 2, 2, stripe);
          rect(-6, -1 + Math.trunc(swish * .5), 2, 2, light);
        } else rect(-2, 0, 5, 1, stripe);
        rect(-1, 1, 5, 1, light);
        rect(3, -1, 2, 2, "#f1f3e5");
        rect(4, -1, 1, 1, "#192b3e");
        if (mob.enemyType) rect(4, 1, 3, 1, dark);
      } else if (mob.kind === "crab") {
        const [dark, mid, light] = crabColors[mob.variant % crabColors.length];
        const moving = Math.abs(mob.dx) > 2;
        const step = moving
          ? Math.round(Math.sin(time * (mob.flee > 0 ? 22 : 15) + mob.phase))
          : 0;
        const bob = moving ? Math.abs(step) : 0;
        const pinch = Math.sin(time * 2.8 + mob.phase) > 0.65 ? 1 : 0;
        rect(-6, -3 + step, 2, 2, dark);
        rect(-7, -2 - step, 1, 2, dark);
        rect(-5, -2 - step, 1, 2, dark);
        rect(4, -3 - step, 2, 2, dark);
        rect(6, -2 + step, 1, 2, dark);
        rect(4, -2 + step, 1, 2, dark);
        rect(-6 * mob.facing - 1, -6 - bob, 2, 2, mid);
        rect(-7 * mob.facing - 1, -7 - bob + pinch, 2, 1, light);
        rect(5 * mob.facing - 1, -6 - bob, 3, 2, mid);
        rect(6 * mob.facing - 1, -8 - bob + pinch, 2, 2, light);
        rect(-4, -5 - bob, 8, 3, dark);
        rect(-3, -6 - bob, 6, 4, mid);
        rect(-2, -6 - bob, 4, 1, light);
        rect(-3, -2 - bob, 6, 1, "#d8aa6e");
        rect(-2, -8 - bob, 1, 2, "#192b3e");
        rect(1, -8 - bob, 1, 2, "#192b3e");
        rect(-2, -8 - bob, 1, 1, "#f1f3e5");
        rect(1, -8 - bob, 1, 1, "#f1f3e5");
      } else if (mob.kind === "jellyfish") {
        const pulse = Math.round(Math.sin(time * 3.1 + mob.phase));
        const charging = (mob.windup ?? 0) > 0;
        const shocking = (mob.shock ?? 0) > 0;
        if (shocking) {
          const radius = jellyfishShockRadius(mob.shock);
          const pixelBolt = (x0, y0, x1, y1, color, coreColor) => {
            const dx = x1 - x0;
            const dy = y1 - y0;
            const steps = Math.max(2, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / 2));
            for (let s = 0; s <= steps; s++) {
              const bx = Math.round(x0 + (dx * s) / steps);
              const by = Math.round(y0 + (dy * s) / steps);
              rect(bx - 1, by - 1, 2, 2, color);
              if (coreColor && s % 2 === 0) rect(bx, by, 1, 1, coreColor);
            }
          };

          ctx.save();
          ctx.globalAlpha *= 0.24;
          for (let i = 0; i < 16; i++) {
            const a = (i / 16) * Math.PI * 2 + time * 6;
            const d = radius * (0.28 + ((i * 37) % 10) * 0.06);
            rect(Math.round(Math.cos(a) * d) - 2, Math.round(Math.sin(a) * d) - 2, 4, 4, i % 2 ? "#38bdf8" : "#ffe44d");
          }
          ctx.restore();

          const ringSteps = 32;
          for (let i = 0; i < ringSteps; i++) {
            const angle = (i / ringSteps) * Math.PI * 2 + time * 4;
            const jitter = Math.round(Math.sin(i * 4.7 + time * 36) * 2);
            const px = Math.round(Math.cos(angle) * (radius + jitter));
            const py = Math.round(Math.sin(angle) * (radius + jitter));
            rect(px - 1, py - 1, 2, 2, i % 2 ? "#38bdf8" : "#ffe44d");
            if (i % 4 === 0) rect(px, py, 1, 1, i % 8 === 0 ? "#fff4a3" : "#7dd3fc");
          }

          const bolts = 8;
          for (let b = 0; b < bolts; b++) {
            const baseAngle = (b / bolts) * Math.PI * 2 + Math.floor(time * 22) * 0.45 + mob.phase;
            const cos = Math.cos(baseAngle);
            const sin = Math.sin(baseAngle);
            const perpX = -sin;
            const perpY = cos;
            const isBlue = b % 2 === 1;
            const color = isBlue ? "#38bdf8" : "#ffe44d";
            const core = isBlue ? "#7dd3fc" : "#fff4a3";
            let prevX = Math.round(cos * 5);
            let prevY = Math.round(sin * 5);
            const segments = 4;
            for (let s = 1; s <= segments; s++) {
              const dist = 5 + ((radius - 5) * s) / segments;
              const zig = s === segments ? 0 : Math.round(Math.sin(time * 48 + b * 2.3 + s * 3.1) * 5);
              const nextX = Math.round(cos * dist + perpX * zig);
              const nextY = Math.round(sin * dist + perpY * zig);
              pixelBolt(prevX, prevY, nextX, nextY, color, core);
              prevX = nextX;
              prevY = nextY;
            }
          }
        } else if (charging) {
          for (let s = 0; s < 6; s++) {
            const a = (s / 6) * Math.PI * 2 + time * 12;
            const r = 9 + (Math.sin(time * 32 + s) + 1) * 2.5;
            rect(Math.cos(a) * r - 1, Math.sin(a) * r - 1, 2, 2, s % 2 ? "#38bdf8" : "#ffe44d");
          }
        }
        for (let i = 0; i < 4; i++) {
          const baseX = -5 + i * 3;
          const length = 9 + (i % 2) * 3;
          for (let j = 0; j < length; j += 2) {
            const sway = Math.round(
              Math.sin(time * 3.8 + mob.phase + j * 0.42 + i) * 1.6,
            );
            rect(
              baseX + sway,
              2 + j,
              1,
              2,
              charging && (i + j) % 2
                ? (i + j) % 2 ? "#38bdf8" : "#ffe44d"
                : (i + j) % 2
                  ? "#a68aa0"
                  : "#d3a8a4",
            );
          }
        }
        rect(-4, -8, 8, 2, charging || shocking ? (Math.floor(time * 18) % 2 ? "#ffe44d" : "#38bdf8") : "#d3a8a4");
        rect(
          -6 - Math.max(0, pulse),
          -6,
          12 + Math.max(0, pulse) * 2,
          4,
          charging ? "#d3a8a4" : "#a68aa0",
        );
        rect(-7 - pulse, -2, 14 + pulse * 2, 3, "#786080");
        rect(
          -3,
          -5,
          6,
          3,
          charging && Math.floor(time * 16) % 2 ? "#ffe44d" : "#f2c9a0",
        );
        rect(-4, -6, 4, 1, "#f8dca5");
        rect(-6, 1, 3, 1, "#d3a8a4");
        rect(-1, 1, 3, 1, "#d3a8a4");
        rect(4, 1, 3, 1, "#d3a8a4");
        if (charging) {
          for (let i = 0; i < 4; i++) {
            const spark = time * 18 + i * 1.6;
            rect(
              Math.cos(spark) * 10,
              Math.sin(spark) * 8 - 2,
              2,
              2,
              i % 2 ? "#f8dca5" : "#8bdfd0",
            );
          }
        }
      } else if (mob.kind === "bone-parasite") {
        drawBoneParasite(ctx,rect,polygon,mob,time,reducedMotion);
      } else if (mob.kind === "squid") {
        ctx.scale(mob.facing, 1);
        ctx.rotate(clamp(mob.dy * 0.0035, -0.25, 0.25) * mob.facing);
        const pulse = Math.sin(time * 5.4 + mob.phase);
        const charging = (mob.windup ?? 0) > 0;
        const red = Boolean(mob.krakenMinion);
        const dark = red ? "#87232c" : "#7e4268";
        const mid = red ? "#c4343c" : "#b0667d";
        const light = red ? "#ea6863" : "#da9292";
        const stripe = red ? "#ffd18a" : "#f0c88b";
        for (let i = 0; i < 4; i++) {
          const ty = -4 + i * 2;
          const len = i === 1 || i === 2 ? 9 : 7;
          for (let j = 0; j < len; j += 2) {
            const wave = Math.round(
              Math.sin(time * 6.2 + mob.phase + j * 0.5 + i) *
                (1 - pulse * 0.35),
            );
            rect(-4 - j, ty + wave, 2, 1, i % 2 ? mid : light);
          }
        }
        polygon(
          [
            [4, -3],
            [8, -7],
            [10, -2],
          ],
          dark,
        );
        polygon(
          [
            [4, 3],
            [8, 7],
            [10, 2],
          ],
          dark,
        );
        rect(-3, -4, 11, 8, dark);
        rect(-2, -3, 10, 5, mid);
        rect(7, -2, 4, 4, mid);
        rect(10, -1, 2, 2, light);
        rect(0, -3, 6, 1, light);
        rect(3, -1, 2, 1, stripe);
        rect(-2, -2, 2, 2, "#f1f3e5");
        rect(-2, -1, 1, 1, "#192b3e");
        if (charging) {
          rect(11, -2, 4, 4, mid);
          rect(12, -1, 2, 2, "#f8dca5");
        }
      } else if (mob.kind === "shark") {
        ctx.scale(mob.facing * 1.3, 1.3);
        ctx.rotate(clamp(mob.dy * 0.0022, -0.18, 0.18) * mob.facing);
        const dashing = (mob.dash ?? 0) > 0;
        const lunging = dashing || (mob.windup ?? 0) > 0;
        const swish = Math.round(
          Math.sin(time * (dashing ? 16 : 6.4) + mob.phase) * 2,
        );
        if (dashing) {
          rect(-23, -3, 6, 1, "#a1d9cb");
          rect(-26, 1, 8, 1, "#a1d9cb");
        }
        polygon(
          [
            [-2, -4],
            [2, -10],
            [5, -4],
          ],
          "#263b51",
        );
        rect(1, -8, 2, 4, "#3e5b63");
        rect(-13, -2 + Math.trunc(swish * 0.5), 4, 4, "#2f4858");
        polygon(
          [
            [-13, -1 + swish],
            [-19, -7 + swish],
            [-15, swish],
          ],
          "#263b51",
        );
        polygon(
          [
            [-13, 1 + swish],
            [-18, 6 + swish],
            [-15, 1 + swish],
          ],
          "#3e5b63",
        );
        rect(-9, -4, 20, 5, "#2f4858");
        rect(11, -3, 4, 3, "#2f4858");
        rect(-6, -4, 16, 1, "#6d8884");
        rect(-7, 1, 18, 3, "#a5bfb9");
        if (lunging) {
          rect(8, 0, 6, 2, "#111d2f");
          rect(8, 2, 5, 2, "#a5bfb9");
          rect(9, 0, 1, 1, "#f1f3e5");
          rect(11, 0, 1, 1, "#f1f3e5");
          rect(10, 1, 1, 1, "#f1f3e5");
          rect(12, 1, 1, 1, "#f1f3e5");
        } else {
          rect(8, 1, 5, 1, "#192b3e");
          rect(9, 1, 1, 1, "#f1f3e5");
          rect(11, 1, 1, 1, "#f1f3e5");
        }
        rect(9, -2, 2, 2, "#111d2f");
        rect(10, -2, 1, 1, lunging ? "#ff9b80" : "#efc27e");
        rect(4, -2, 1, 3, "#192b3e");
        rect(6, -2, 1, 3, "#192b3e");
        polygon(
          [
            [1, 2],
            [-3, 7],
            [4, 3],
          ],
          "#263b51",
        );
      } else if (mob.kind === "pink-dolphin") {
        ctx.scale(mob.facing, 1);
        const dashing = (mob.dash ?? 0) > 0;
        const airborne = Boolean(mob.airborne);
        const windup = (mob.windup ?? 0) > 0;
        const pitch = airborne
          ? clamp(Math.atan2(mob.dy ?? 0, Math.max(45, Math.abs(mob.dx ?? 60))) * 0.75, -0.78, 0.78)
          : clamp((mob.dy ?? 0) * 0.0028, -0.25, 0.25);
        ctx.rotate(pitch);
        const fluke = Math.round(
          Math.sin(time * (dashing || airborne ? 18 : 7.5) + (mob.phase ?? 0)) * 2,
        );
        if (dashing || airborne) {
          rect(-22, -3, 6, 1, "#ffd8e7");
          rect(-25, 1, 8, 1, "#a1d9cb");
        }
        // Horizontal crescent tail fluke & slender peduncle
        rect(-14, -1 + Math.trunc(fluke * 0.4), 5, 3, "#c96b8e");
        polygon(
          [[-14, -1 + fluke], [-20, -6 + fluke], [-16, fluke]],
          "#b85c7e",
        );
        polygon(
          [[-14, 1 + fluke], [-19, 6 + fluke], [-16, 1 + fluke]],
          "#df7ea2",
        );
        // Low rounded Amazon river dolphin dorsal ridge
        polygon(
          [[-4, -4], [-1, -8], [3, -4]],
          "#c96b8e",
        );
        // Arched pink body, pale rose belly & bulbous melon forehead
        rect(-9, -4, 17, 6, "#eb8cae");
        rect(-7, -5, 14, 2, "#c96b8e");
        rect(-6, 1, 14, 3, "#f9cddc");
        rect(6, -5, 6, 6, "#eb8cae");
        rect(7, -5, 4, 2, "#f5adc7");
        // Slender river dolphin rostrum (snout)
        rect(11, -1, 7, 2, windup ? "#f5adc7" : "#eb8cae");
        rect(12, 0, 5, 1, "#f9cddc");
        // Curved pectoral flipper & glossy dark eye
        polygon([[0, 1], [-4, 6], [3, 3]], "#c96b8e");
        rect(8, -2, 2, 2, "#192b3e");
        rect(9, -2, 1, 1, "#fff5f9");
      } else if (mob.kind === "kraken" && dyingKraken) {
        const progress = clamp(1 - mob.deathTime / KRAKEN_DEATH_DURATION, 0, 1);
        const headY = -44;
        ctx.scale(1.8, 1.8);
        if (progress < 0.42) {
          // Stage 1: violent trembling, inward gravitational suction, and glowing fissures as head collapses.
          const collapse = progress / 0.42;
          const scale = Math.max(0.14, 1 - collapse * 0.82);
          const jx = Math.round(Math.sin(time * 70) * (2 + collapse * 5));
          const jy = Math.round(Math.cos(time * 58) * (1 + collapse * 4));
          for (let s = 0; s < 14; s++) {
            const a = (s / 14) * Math.PI * 2 + collapse * 3.2;
            const r = (1 - collapse) * (68 + (s % 3) * 18);
            rect(Math.round(Math.cos(a) * r) - 2, Math.round(headY + Math.sin(a) * r) - 2, 4, 4, s % 2 ? "#da9292" : "#8bdfd0");
          }
          ctx.save();
          ctx.translate(jx, headY + jy);
          ctx.scale(scale, scale);
          ctx.translate(0, -headY);
          polygon([[-32, -38], [-22, -96], [2, -118], [34, -114], [48, -74], [44, 24], [-40, 28]], "#192b3e");
          rect(-28, -90, 68, 56, "#491f3d");
          rect(-18, -110, 52, 24, "#491f3d");
          rect(-22, -88, 56, 52, "#7e4268");
          rect(-42, -40, 82, 64, "#2d1429");
          rect(-38, -36, 74, 56, "#491f3d");
          rect(-34, -32, 64, 48, "#7e4268");
          rect(-32, -18, 16, 14, "#111d2f");
          rect(-30, -16, 12, 10, "#ff9b80");
          rect(-28, -14, 8, 6, "#f8dca5");
          // Glowing fracture cracks slicing inward across the imploding skull.
          for (let c = 0; c < 5; c++) {
            const cy = -88 + c * 22;
            rect(-28 + (c % 2) * 10, cy, Math.round(24 + collapse * 36), 3, c % 2 ? "#f8dca5" : "#8bdfd0");
          }
          ctx.restore();
        } else {
          // Stage 2: singularity flash, shockwave rings, and scattering pixel debris.
          const burst = (progress - 0.42) / 0.58;
          if (burst < 0.28) {
            const coreR = Math.max(2, Math.round((1 - burst / 0.28) * 18));
            ctx.fillStyle = "#2d1429";
            ctx.beginPath();
            ctx.arc(0, headY, coreR, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = "#8bdfd0";
            ctx.beginPath();
            ctx.arc(0, headY, Math.max(1, Math.round(coreR * 0.55)), 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.save();
          ctx.globalAlpha *= Math.max(0, 1 - burst);
          const ringR = Math.round(8 + burst * 145);
          ctx.strokeStyle = "#8bdfd0";
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(0, headY, ringR, 0, Math.PI * 2);
          ctx.stroke();
          ctx.strokeStyle = "#f8dca5";
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(0, headY, Math.max(2, Math.round(ringR * 0.68)), 0, Math.PI * 2);
          ctx.stroke();
          for (let d = 0; d < 18; d++) {
            const a = (d / 18) * Math.PI * 2 + 0.3;
            const dist = Math.round(burst * (45 + (d % 4) * 28));
            const px = Math.round(Math.cos(a) * dist);
            const py = Math.round(headY + Math.sin(a) * dist);
            const sz = Math.max(2, Math.round((1 - burst) * 6));
            rect(px - 2, py - 2, sz, sz, d % 3 === 0 ? "#da9292" : d % 3 === 1 ? "#7e4268" : "#f8dca5");
          }
          ctx.restore();
        }
      } else if (mob.kind === "kraken") {
        const rage = (mob.windup ?? 0) > 0 || (mob.actionTime ?? 0) > 0;
        const breathe = Math.round(Math.sin(time * 2.1) * 2);
        // Sample one or more quadratic curves into a single centerline.
        const curvePoints = (curves) => {
          const pts = [];
          for (const [x0, y0, cx, cy, x1, y1] of curves) {
            const steps = Math.max(6, Math.ceil((Math.hypot(cx - x0, cy - y0) + Math.hypot(x1 - cx, y1 - cy)) / 4));
            for (let i = pts.length ? 1 : 0; i <= steps; i++) {
              const t = i / steps;
              const mt = 1 - t;
              pts.push({ x: mt * mt * x0 + 2 * mt * t * cx + t * t * x1, y: mt * mt * y0 + 2 * mt * t * cy + t * t * y1 });
            }
          }
          return pts;
        };
        const traceBand = (outer, inner) => {
          ctx.beginPath();
          ctx.moveTo(outer[0][0], outer[0][1]);
          for (let i = 1; i < outer.length; i++) ctx.lineTo(outer[i][0], outer[i][1]);
          for (let i = inner.length - 1; i >= 0; i--) ctx.lineTo(inner[i][0], inner[i][1]);
          ctx.closePath();
        };
        // One continuous, tapering tentacle: outline, shaded underside, lit ridge, suckers and a rounded tip.
        const drawTentacle = (pts, s0, s1, cup = "#da9292") => {
          const n = pts.length;
          if (n < 2) return;
          const normals = [];
          let up = 0;
          for (let i = 0; i < n; i++) {
            const a = pts[Math.max(0, i - 1)];
            const c = pts[Math.min(n - 1, i + 1)];
            const len = Math.hypot(c.x - a.x, c.y - a.y) || 1;
            normals.push([-(c.y - a.y) / len, (c.x - a.x) / len]);
            up += normals[i][1];
          }
          const lit = up > 0 ? -1 : 1;
          const width = (i) => Math.max(1.2, (s0 + (s1 - s0) * (i / (n - 1))) / 2);
          const edge = (k) => pts.map((p, i) => [p.x + normals[i][0] * width(i) * k * lit, p.y + normals[i][1] * width(i) * k * lit]);
          const tip = pts[n - 1];
          ctx.save();
          ctx.lineJoin = "round";
          ctx.lineCap = "round";
          traceBand(edge(1), edge(-1));
          ctx.fillStyle = "#491f3d";
          ctx.fill();
          ctx.strokeStyle = "#2d1429";
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(tip.x, tip.y, width(n - 1) + 0.5, 0, Math.PI * 2);
          ctx.fill();
          traceBand(edge(0.92), edge(-0.3));
          ctx.fillStyle = "#7e4268";
          ctx.fill();
          traceBand(edge(0.78), edge(0.3));
          ctx.fillStyle = "#b0667d";
          ctx.fill();
          if (cup) {
            for (let i = 3; i < n - 2; i += 3) {
              const w = width(i);
              const r = w * 0.3;
              if (r < 0.9) break;
              const sx = pts[i].x - normals[i][0] * w * 0.58 * lit;
              const sy = pts[i].y - normals[i][1] * w * 0.58 * lit;
              ctx.fillStyle = cup;
              ctx.beginPath();
              ctx.arc(sx, sy, r, 0, Math.PI * 2);
              ctx.fill();
              if (r >= 1.6) {
                ctx.fillStyle = "#491f3d";
                ctx.beginPath();
                ctx.arc(sx, sy, r * 0.45, 0, Math.PI * 2);
                ctx.fill();
              }
            }
          }
          ctx.restore();
        };
        const pixelTentacle = (x0, y0, cx, cy, x1, y1, s0, s1, dark, mid, cup) =>
          drawTentacle(curvePoints([[x0, y0, cx, cy, x1, y1]]), s0, s1, cup);
        const whipTentacle = (x0, y0, x1, y1, whipPhase, swingDir, s0, s1) => {
          const dx = x1 - x0;
          const dy = y1 - y0;
          const len = Math.hypot(dx, dy) || 1;
          const nx = -dy / len;
          const ny = dx / len;
          const swingAmp = Math.cos(whipPhase * Math.PI) * 44 * swingDir;
          const waveAmp = Math.sin(whipPhase * Math.PI) * 22 * swingDir;
          const steps = Math.max(8, Math.ceil(len / 4));
          const pts = [];
          for (let i = 0; i <= steps; i++) {
            const t = i / steps;
            const swing = swingAmp * Math.sin(t * Math.PI * 0.72);
            const wave = Math.sin(t * Math.PI * 2.4 - whipPhase * Math.PI * 4) * waveAmp * (1 - t * 0.2);
            pts.push({ x: x0 + dx * t + nx * (swing + wave), y: y0 + dy * t + ny * (swing + wave) });
          }
          drawTentacle(pts, s0, s1);
          const tip = pts[pts.length - 1];
          ctx.fillStyle = "#b0667d";
          ctx.beginPath();
          ctx.arc(tip.x, tip.y, 4, 0, Math.PI * 2);
          ctx.fill();
          rect(tip.x - 2, tip.y - 2, 4, 4, "#f0c88b");
        };

        const enraged = Boolean(mob.enraged);
        const glow = enraged ? "#ff6b7a" : "#8bdfd0";

        // Dark ink haze that the Kraken lurks in.
        const haze = ctx.createRadialGradient(0, -70, 20, 0, -70, 250);
        haze.addColorStop(0, enraged ? "rgba(60, 10, 24, 0.42)" : "rgba(16, 8, 26, 0.4)");
        haze.addColorStop(1, "rgba(16, 8, 26, 0)");
        ctx.fillStyle = haze;
        ctx.fillRect(-250, -320, 500, 500);

        // Each arm unfurls from the skirt and curls back on its own current; rage makes them writhe.
        // Arms trail behind the body while it swims, so movement reads through the whole silhouette.
        const dragX = -clamp(mob.roamVx ?? 0, -80, 80) * 0.45;
        const dragY = -clamp(mob.roamVy ?? 0, -80, 80) * 0.35;
        for (let i = 0; i < 8; i++) {
          const side = i % 2 ? 1 : -1;
          const row = Math.floor(i / 2);
          const wave = Math.sin(time * (enraged ? 1.5 : .85) + i * 1.7);
          const curl = Math.sin(time * (enraged ? 2.1 : 1.15) + i * 2.3);
          const lag = 0.6 + row * 0.15;
          const elbowX = side * (82 + row * 33) + dragX * lag;
          const elbowY = 140 - row * 46 + wave * 14 + dragY * lag;
          const tipX = elbowX + side * (30 + wave * 16) + dragX * 0.5;
          const tipY = elbowY - 54 - row * 9 + curl * 10 + dragY * 0.5;
          drawTentacle(curvePoints([
            [side * 20, 24, side * (36 + row * 18), elbowY + 66, elbowX, elbowY],
            [elbowX, elbowY, tipX + side * (24 + curl * 10), tipY + 8, tipX, tipY],
          ]), 32 - row * 3, 3);
          // Bioluminescent lures pulse at every arm tip.
          ctx.save();
          ctx.globalAlpha *= 0.45 + 0.4 * Math.sin(time * 2.2 + i * 0.9);
          rect(Math.round(tipX) - 3, Math.round(tipY) - 3, 6, 6, glow);
          ctx.restore();
        }
        if (mob.devour) {
          // The capture tentacle lashes from the beak, then reels the player back in.
          const grab = mob.devour;
          const tx = Math.round(player.x - mob.x);
          const ty = Math.round(player.y + player.height / 2 - mob.y);
          const reach = grab.phase === "lash" ? 1 - Math.pow(1 - (grab.progress ?? 0), 3) : 1;
          const tipX = Math.round(KRAKEN_MOUTH.x + (tx - KRAKEN_MOUTH.x) * reach);
          const tipY = Math.round(KRAKEN_MOUTH.y + (ty - KRAKEN_MOUTH.y) * reach);
          const sag = Math.min(90, Math.hypot(tipX - KRAKEN_MOUTH.x, tipY - KRAKEN_MOUTH.y) * 0.25);
          pixelTentacle(KRAKEN_MOUTH.x, KRAKEN_MOUTH.y, (KRAKEN_MOUTH.x + tipX) / 2, Math.max(KRAKEN_MOUTH.y, tipY) + sag,
            tipX, tipY, 24, 9, "#491f3d", "#7e4268", "#da9292");
          if (grab.phase === "lash") {
            rect(tipX - 5, tipY - 5, 10, 10, "#2d1429");
            rect(tipX - 4, tipY - 4, 8, 8, "#da9292");
          }
        }

        // Attack tentacles always grow from the head, so they never float free of the body.
        const reach = mob.tentacleReach ?? 0;
        const ox = KRAKEN_TENTACLE_ROOT.x;
        const oy = KRAKEN_TENTACLE_ROOT.y;
        const winding = (mob.windup ?? 0) > 0 && (mob.attackMode === "tackle" || mob.attackMode === "grab");
        if (winding && mob.aim) {
          // Telegraph: a dashed strike line and a closing reticle on the locked target.
          const charge = clamp(1 - mob.windup / (mob.windupTotal || 0.52), 0, 1);
          const ax = Math.round(mob.aim.x - mob.x);
          const ay = Math.round(mob.aim.y - mob.y);
          const hot = mob.attackMode === "grab" ? "#ff6b6b" : "#ffb36b";
          ctx.save();
          ctx.globalAlpha *= 0.3 + charge * 0.6;
          ctx.strokeStyle = hot;
          ctx.lineWidth = 2;
          ctx.setLineDash?.([6, 5]);
          ctx.beginPath();
          ctx.moveTo(ox, oy);
          ctx.lineTo(ax, ay);
          ctx.stroke();
          ctx.setLineDash?.([]);
          const ring = 26 - charge * 14;
          ctx.beginPath();
          ctx.arc(ax, ay, ring, 0, Math.PI * 2);
          ctx.stroke();
          for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            rect(ax + dx * (ring + 2) - 1, ay + dy * (ring + 2) - 1, 3, 3, hot);
          }
          ctx.restore();
        }
        if (mob.attackMode === "tackle" && (mob.windup ?? 0) > 0) {
          const coil = Math.min(1, 1 - mob.windup / (mob.windupTotal || 0.52));
          for (const dir of [-1, 1]) {
            pixelTentacle(ox, oy + dir * 8, ox - 28, oy + dir * (28 + Math.round(coil * 14)), ox - 44, oy + dir * (12 + Math.round(coil * 10)), 10, 5, "#491f3d", "#7e4268", "#da9292");
          }
        } else if (mob.attackMode === "grab" && (mob.windup ?? 0) > 0) {
          // The grabbing arm rears back, curling tighter as the strike charges.
          const coil = Math.min(1, 1 - mob.windup / (mob.windupTotal || KRAKEN_GRAB_WINDUP));
          pixelTentacle(ox, oy, ox - 30, oy - 30 - coil * 16, ox - 18 + coil * 10, oy - 52 - coil * 12, 12, 5, "#491f3d", "#7e4268", "#da9292");
        } else if (reach > 0 && mob.tentacleTarget) {
          const tx = Math.round(ox + (mob.tentacleTarget.x - mob.x - ox) * reach);
          const ty = Math.round(oy + (mob.tentacleTarget.y - mob.y - oy) * reach);
          if (mob.attackMode === "tackle") {
            const whipPhase = mob.tacklePhase ?? (1 - (mob.actionTime ?? 0) / 0.6);
            whipTentacle(ox, oy - 10, tx, ty - 4, whipPhase, -1, 10, 4);
            whipTentacle(ox, oy + 10, tx, ty + 4, whipPhase, 1, 10, 4);
          } else if (mob.attackMode === "grab") {
            const midX = Math.round((ox + tx) * 0.5);
            const midY = Math.round(oy + (ty - oy) * 0.5 - 14);
            pixelTentacle(ox, oy, midX, midY, tx, ty, 12, 6, "#491f3d", "#7e4268", "#da9292");
            if (mob.grabbing) {
              // The tip wraps the player; a pulsing ring marks it as the spot to strike.
              ctx.save();
              ctx.lineCap = "round";
              ctx.strokeStyle = "#2d1429";
              ctx.lineWidth = 7;
              ctx.beginPath();
              ctx.arc(tx, ty, 11, -2.6, 2.2);
              ctx.stroke();
              ctx.strokeStyle = "#7e4268";
              ctx.lineWidth = 4;
              ctx.beginPath();
              ctx.arc(tx, ty, 11, -2.6, 2.2);
              ctx.stroke();
              const pulse = 0.5 + 0.5 * Math.sin(time * 9);
              ctx.globalAlpha *= 0.45 + pulse * 0.5;
              ctx.strokeStyle = "#f8dca5";
              ctx.lineWidth = 2;
              ctx.beginPath();
              ctx.arc(tx, ty, 18 + pulse * 4, 0, Math.PI * 2);
              ctx.stroke();
              ctx.restore();
            } else {
              ctx.fillStyle = "#da9292";
              ctx.beginPath();
              ctx.arc(tx, ty, 4, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        }

        // Windup telegraph: a hot pulse where the attacking arm gathers.
        if ((mob.windup ?? 0) > 0 && (mob.attackMode === "tackle" || mob.attackMode === "grab")) {
          const charge = 1 - mob.windup / (mob.windupTotal || 0.52);
          ctx.save();
          ctx.globalAlpha *= 0.35 + charge * 0.6;
          ctx.strokeStyle = "#ff9b80";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(-6, 4, 10 + (1 - charge) * 26, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }

        // Larger pixel-art Kraken mantle & head matching Aquaria cephalopod style.
        const devourPhase = mob.devour?.phase;
        const jaw = devourPhase === "pull" ? Math.round((mob.devour.progress ?? 0) * 7)
          : devourPhase === "bite" ? Math.round((1 - (mob.devour.progress ?? 0)) * 8)
          : devourPhase ? 2 : rage ? 2 : 0;
        const finFlap = Math.round(Math.sin(time * (enraged ? 3.2 : 1.6)) * 4);
        // Lean into the swim and squeeze the mantle when jetting backwards.
        const swim = clamp((mob.roamVx ?? 0) / 70, -1, 1);
        const jet = Math.max(0, swim);
        ctx.save();
        ctx.rotate(swim * 0.07);
        ctx.scale(1.8 * (1 - jet * 0.05), 1.8 * (1 + jet * 0.06));
        if ((mob.poison ?? 0) > 0 && "filter" in ctx) {
          ctx.filter = "sepia(1) hue-rotate(68deg) saturate(2.6) brightness(0.95)";
        }
        // Rippling mantle fins behind the head.
        polygon([[34, -112 + breathe], [62, -128 + breathe - finFlap], [70, -100 + breathe + finFlap], [46, -90 + breathe]], "#2d1429");
        polygon([[36, -108 + breathe], [58, -121 + breathe - finFlap], [63, -101 + breathe + finFlap], [46, -94 + breathe]], "#491f3d");
        polygon([[-20, -98 + breathe], [-46, -112 + breathe + finFlap], [-50, -86 + breathe - finFlap], [-26, -80 + breathe]], "#2d1429");
        polygon([[-22, -95 + breathe], [-42, -105 + breathe + finFlap], [-45, -88 + breathe - finFlap], [-26, -84 + breathe]], "#491f3d");
        // Mantle: a swept-back dome, shaded from a light source above and to the left.
        const b = breathe;
        polygon([[-36, -30], [-38, -62 + b], [-30, -92 + b], [-12, -116 + b], [14, -126 + b], [40, -120 + b],
          [56, -98 + b], [58, -68 + b], [50, -42], [40, -28]], "#2d1429");
        polygon([[-33, -32], [-35, -62 + b], [-27, -90 + b], [-10, -112 + b], [14, -122 + b], [38, -116 + b],
          [53, -96 + b], [55, -68 + b], [47, -44], [38, -31]], "#491f3d");
        polygon([[-30, -36], [-31, -62 + b], [-24, -88 + b], [-8, -108 + b], [13, -117 + b], [33, -112 + b],
          [44, -94 + b], [44, -70 + b], [34, -50], [16, -38]], "#7e4268");
        polygon([[-24, -52 + b], [-25, -76 + b], [-17, -96 + b], [-2, -108 + b], [14, -111 + b], [4, -98 + b],
          [-8, -82 + b], [-14, -62 + b]], "#b0667d");
        polygon([[-30, -66 + b], [-27, -88 + b], [-12, -110 + b], [12, -120 + b], [8, -116 + b], [-10, -106 + b],
          [-24, -86 + b], [-27, -66 + b]], "#da9292");
        // Mottled skin and the folds where mantle meets head.
        polygon([[18, -96 + b], [28, -100 + b], [32, -90 + b], [22, -86 + b]], "#5d2a4b");
        polygon([[30, -74 + b], [40, -78 + b], [42, -66 + b], [32, -64 + b]], "#5d2a4b");
        polygon([[6, -60 + b], [16, -64 + b], [18, -56 + b], [8, -54 + b]], "#5d2a4b");
        polygon([[-30, -40], [0, -46 + b], [30, -44 + b], [46, -40], [30, -36], [0, -40]], "#2d1429");
        // Head: a heavy, rounded skull below the mantle.
        polygon([[-46, -38], [-48, -12], [-42, 12], [-26, 28], [12, 30], [34, 22], [44, -2], [42, -32], [20, -40], [-20, -40]], "#2d1429");
        polygon([[-43, -35], [-45, -12], [-39, 10], [-24, 25], [12, 27], [32, 19], [41, -2], [39, -30], [18, -37], [-20, -37]], "#491f3d");
        polygon([[-40, -32], [-41, -12], [-35, 6], [-20, 18], [10, 20], [28, 12], [34, -6], [32, -28], [14, -33], [-20, -34]], "#7e4268");
        polygon([[-20, -6], [-14, -28], [8, -30], [24, -22], [26, -6], [14, 8], [-6, 10]], "#b0667d");
        polygon([[-38, -30], [-20, -34], [14, -33], [10, -30], [-18, -31], [-36, -27]], "#da9292");
        // Siphon jutting from the side of the head.
        polygon([[28, 0], [46, -8], [52, 2], [34, 10]], "#2d1429");
        polygon([[31, 1], [45, -5], [49, 2], [35, 7]], "#7e4268");
        polygon([[45, -5], [50, -7], [53, 1], [49, 2]], "#140e1c");
        // Heavy brow that hoods the eye.
        polygon([[-42, -28], [-26, -32], [-8, -26], [-12, -21], [-28, -25], [-40, -22]], "#351c36");
        const eyeDx = (player?.x ?? mob.x - 100) - (mob.x - 24);
        const eyeDy = (player ? player.y + 11 : mob.y - 11) - (mob.y - 11);
        const eyeDist = Math.hypot(eyeDx, eyeDy) || 1;
        const lookX = Math.round(clamp((eyeDx / eyeDist) * 2.4, -2, 2));
        const lookY = Math.round(clamp((eyeDy / eyeDist) * 2.2, -2, 2));
        rect(-36, -24, 24, 6, "#2d1429");
        rect(-34, -22, 20, 3, "#491f3d");
        rect(-32, -18, 16, 14, "#111d2f");
        rect(-30, -16, 12, 10, rage ? "#ff9b80" : "#f1f3e5");
        rect(-28 + lookX, -14 + lookY, 8, 6, rage ? "#f8dca5" : "#efc27e");
        rect(-27 + lookX, -13 + lookY, 5, 4, "#192b3e");
        rect(-25 + lookX, -14 + lookY, 2, 2, "#f1f3e5");
        // Serrated mantle ridges and a hooked, ivory-edged beak.
        for (let i = 0; i < 6; i++) {
          const y = -102 + i * 13 + breathe;
          const x = 32 + Math.min(i, 3) * 3;
          polygon([[x - 6,y + 9],[x + 14,y - 12],[x + 7,y + 12],[x,y + 18]], "#351c36");
          polygon([[x,y + 8],[x + 14,y - 12],[x + 4,y + 9]], "#b0667d");
        }
        polygon([[-48,7],[-34,2],[-18,7],[-20,19 + jaw],[-37,25 + jaw],[-47,17 + jaw]], "#140e1c");
        if (jaw > 0) polygon([[-46,9],[-22,9],[-24,14 + jaw],[-44,16 + jaw]], "#0b0710");
        polygon([[-48,7],[-34,2],[-23,6],[-37,9],[-41,16]], "#e0bda3");
        polygon([[-44,24 + jaw],[-32,16 + jaw],[-22,13 + jaw],[-27,22 + jaw]], "#a87375");
        if ("filter" in ctx) ctx.filter = "none";
        // Glowing photophores along the mantle; they burn red once the Kraken is enraged.
        const spots = [[-4, -96], [12, -104], [28, -100], [-14, -76], [36, -86], [6, -80], [24, -70], [-20, -54], [38, -56], [10, 2], [-30, 0], [20, -14]];
        for (let s = 0; s < spots.length; s++) {
          ctx.save();
          ctx.globalAlpha *= 0.4 + 0.45 * Math.max(0, Math.sin(time * (enraged ? 4.4 : 2.1) + s * 1.3));
          rect(spots[s][0], spots[s][1] + breathe, 3, 3, glow);
          ctx.restore();
        }
        if (enraged) {
          // Throbbing veins and a burning eye halo.
          ctx.save();
          ctx.globalAlpha *= 0.5 + 0.35 * Math.sin(time * 6);
          for (let v = 0; v < 4; v++) {
            const vx = -10 + v * 12;
            rect(vx, -96 + breathe + (v % 2) * 6, 2, 10, "#e0516a");
            rect(vx + 2, -86 + breathe + (v % 2) * 6, 2, 8, "#e0516a");
            rect(vx, -78 + breathe + (v % 2) * 6, 2, 8, "#e0516a");
          }
          rect(-36, -22, 24, 2, "#ff6b6b");
          rect(-36, -4, 24, 2, "#ff6b6b");
          rect(-36, -22, 2, 20, "#ff6b6b");
          rect(-14, -22, 2, 20, "#ff6b6b");
          ctx.restore();
        }
        // Slow, heavy blink while idle.
        if (!rage && !devourPhase && time % 5.3 < 0.16) {
          rect(-32, -18, 16, 14, "#7e4268");
          rect(-32, -12, 16, 2, "#2d1429");
        }
        if (mob.hurt > 0) {
          ctx.save();
          ctx.globalAlpha *= Math.min(0.45, mob.hurt * 1.4);
          polygon([[-28, -34], [-18, -108 + breathe], [30, -112 + breathe], [42, -74 + breathe], [38, 18], [-36, 22]], "#f8e8ea");
          ctx.restore();
        }
        ctx.restore();
        // Bubbles escaping the beak.
        for (let b = 0; b < 5; b++) {
          const rise = (time * (enraged ? 0.9 : 0.55) + b * 0.21) % 1;
          const bx = Math.round(KRAKEN_MOUTH.x - 6 + Math.sin(rise * 9 + b) * 5);
          const by = Math.round(KRAKEN_MOUTH.y - rise * 130);
          ctx.save();
          ctx.globalAlpha *= 0.7 * (1 - rise);
          rect(bx - 1, by - 1, 3 + (b % 2), 3 + (b % 2), "#cfe9f2");
          ctx.restore();
        }
        if ((mob.sonarTime ?? 0) > 0) {
          const elapsed = 1.2 - mob.sonarTime;
          const headY = -58 + breathe;
          ctx.save();
          for (let r = 0; r < 3; r++) {
            const ringPhase = (elapsed - r * 0.22) / 0.72;
            if (ringPhase <= 0 || ringPhase >= 1) continue;
            const radius = Math.round(18 + ringPhase * 150);
            ctx.globalAlpha = Math.sin(ringPhase * Math.PI) * 0.9;
            ctx.strokeStyle = r % 2 === 0 ? "#8bdfd0" : "#f8dca5";
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.arc(0, headY, radius, 0, Math.PI * 2);
            ctx.stroke();
            ctx.strokeStyle = "#da9292";
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.arc(0, headY, Math.max(4, radius - 3), 0, Math.PI * 2);
            ctx.stroke();
            for (let p = 0; p < 8; p++) {
              const a = (p / 8) * Math.PI * 2 + ringPhase * 1.2;
              rect(Math.cos(a) * radius - 1, headY + Math.sin(a) * radius - 1, 2, 2, "#f1f3e5");
            }
          }
          ctx.restore();
        }
      }
      ctx.restore();

      if (falseChampion && falseSpec) {
        drawFalseChampionSpiralAura(ctx, falseSpec, time, mob.phase ?? 0, auraFade, reducedMotion, true);
      }
      if (mob.kind === "false-warden" && !mob.dying) {
        drawFalseWardenOverlay(ctx, rect, polygon, mob, time);
      }
      if (dyingFalse && falseSpec) {
        const topY = -(falseSpec.height + 18);
        const totalH = falseSpec.height + 24;
        const cutY = topY + totalH * dissolveProgress;
        ctx.save();
        ctx.globalAlpha = 0.85 * (1 - dissolveProgress * 0.5);
        ctx.fillStyle = "#c084fc";
        ctx.fillRect(-falseSpec.width * 0.55, Math.round(cutY) - 1, falseSpec.width * 1.1, 2);
        if (!reducedMotion) {
          for (let i = 0; i < 6; i++) {
            const p = (time * 2.2 + i * 0.17) % 1;
            const px = Math.sin(i * 2.3 + time * 5) * (falseSpec.width * 0.55);
            const py = cutY - p * 16;
            ctx.globalAlpha = (1 - p) * 0.8;
            ctx.fillStyle = i % 2 ? "#e9d5ff" : "#a855f7";
            ctx.fillRect(Math.round(px), Math.round(py), 2, 2);
          }
        }
        ctx.restore();
      }
      if (roots) drawRootBind(polygon, roots, true);
      if (frozen) drawFrozenMob(rect,polygon,mobSpec(mob),mob,true);
      const barY = mob.kind === "kraken"
        ? -226
        : mob.kind === "bone-parasite" ? -20
        : mob.kind === "worm" || mob.kind === "lionfish"
          ? -16
          : mob.kind === "giant-spider"
            ? -18
          : mob.kind === "pufferfish"
            ? Math.round(-12 * (mob.inflateScale ?? 1)) - 4
            : mob.kind === "ghost" || mob.kind === "mermaid"
              ? (mob.kind === "ghost" && mob.resident ? -30 : -21)
              : caveEnemy
                ? mob.kind === "spider"
                  ? -15
                  : mob.kind === "cave-frog" || mob.kind === "mimic"
                    ? -24
                    : -31
                : mob.kind === "crab" || mob.kind === "jellyfish"
                  ? -13
                  : mob.kind === "shark" || mob.kind === "pink-dolphin"
                    ? -18
                    : mob.schoolId ? Math.round(-10 * (mob.fishScale ?? 1)) : -10;
      const showHealthBar = Boolean(
        !dyingKraken &&
        !falseChampion &&
        !(mob.kind === "mimic" && !mob.awakened) &&
        mob.maxHealth &&
        !mob.dying && (mob.health < mob.maxHealth || mob.hurt > 0 || mob === targetMob),
      );
      if (falseChampion && !mob.dying && falseSpec && mob.maxHealth) {
        drawFalseChampionHealthBar(ctx, rect, polygon, mob, falseSpec, time, reducedMotion);
      }
      if (showHealthBar) {
        const barWidth = mob.kind === "kraken" ? 64 : mob.maxHealth >= 7 ? 20 : mob.maxHealth >= 4 ? 14 : 10;
        const barX = -Math.floor(barWidth / 2);
        const ghost = mob.kind === "ghost";
        const hostile = Boolean(
          ghost ||
          caveEnemy ||
          mob.enemyType ||
          mob.kind === "jellyfish" ||
          mob.kind === "bone-parasite" ||
          mob.kind === "squid" ||
          mob.kind === "shark" ||
          mob.kind === "pink-dolphin" ||
          mob.kind === "lionfish" ||
          mob.kind === "pufferfish" ||
          mob.kind === "kraken",
        );
        rect(barX - 1, barY - 1, barWidth + 2, 4, "#111d2f");
        rect(barX, barY, barWidth, 2, "#283c44");
        rect(
          barX,
          barY,
          Math.ceil(barWidth * (mob.health / mob.maxHealth)),
          2,
          hostile ? "#e57866" : "#efc27e",
        );
      }
      if (!dyingKraken && (mob.poison ?? 0) > 0) {
        const bob = reducedMotion ? 0 : Math.round(Math.sin(time * 5 + (mob.phase ?? 0)) * 1);
        const iy = barY - (showHealthBar ? 7 : 3) + bob;
        // Poison droplet icon above enemy head
        rect(-2, iy - 3, 5, 5, "#264d1c");
        rect(-1, iy - 4, 3, 1, "#264d1c");
        rect(-1, iy - 2, 3, 3, "#66cc4b");
        rect(0, iy - 3, 1, 1, "#b8ff9c");
        rect(-1, iy - 2, 1, 1, "#b8ff9c");
        rect(-3, iy - 5 + (bob ? 0 : -1), 1, 1, "#a8f078");
        rect(3, iy - 4, 1, 1, "#79d956");
      }
      if (!dyingKraken && (mob.blind ?? 0) > 0) {
        // Ink blot with a shut eye: the foe has lost track of the player.
        const bob = reducedMotion ? 0 : Math.round(Math.sin(time * 4 + (mob.phase ?? 0)));
        const iy = barY - (showHealthBar ? 7 : 3) - ((mob.poison ?? 0) > 0 ? 9 : 0) + bob;
        rect(-6, iy - 3, 13, 6, "#140d1f");
        rect(-4, iy - 5, 9, 2, "#140d1f");
        rect(-4, iy - 1, 9, 1, "#8bdfd0");
        rect(-5, iy + 3, 2, 3 + (bob ? 0 : 1), "#2a1838");
        rect(3, iy + 3, 2, 2, "#2a1838");
      }

      ctx.restore();
    }
  }

  function projectiles(world, camera, time) {
    arrows(
      world.projectiles.filter((entry) => entry.kind === "cave-arrow"),
      camera,
    );
    for (const bubble of world.projectiles) {
      if (bubble.kind === "cave-arrow") continue;
      const margin = bubble.kind === "neurotoxin-cloud" ? 32 : 16;
      if (bubble.x < camera.x - margin || bubble.x > camera.x + camera.width + margin)
        continue;
      if (bubble.y < camera.y - margin || bubble.y > camera.y + camera.height + margin)
        continue;
      if (bubble.kind === "lionfish-spine") {
        ctx.save();
        ctx.translate(Math.round(bubble.x), Math.round(bubble.y));
        ctx.rotate(bubble.angle ?? 0);
        rect(-5, -1, 10, 2, "#3a142d");
        rect(-4, -1, 3, 2, "#c73c4a");
        rect(-1, -1, 2, 2, "#f0dec2");
        rect(1, -1, 3, 2, "#c85cff");
        rect(4, 0, 2, 1, "#f4b8ff");
        ctx.restore();
        continue;
      }
      if (bubble.kind === "neurotoxin-cloud") {
        const lifeFrac = clamp(bubble.life / (bubble.maxLife || 4.5), 0, 1);
        const expand = Math.min(1, 0.4 + ((bubble.maxLife - bubble.life) / 0.25) * 0.6);
        const r = bubble.radius * expand;
        const fade = lifeFrac < 0.22 ? lifeFrac / 0.22 : 1;
        ctx.save();
        ctx.globalAlpha *= 0.62 * fade;
        // Billowing toxic hazard puffs around the embedded spine
        for (let p = 0; p < 7; p++) {
          const a = p * 0.9 + time * 1.1 + (bubble.phase ?? 0);
          const dist = p === 0 ? 0 : r * (0.34 + (p % 2) * 0.26);
          const px = Math.round(bubble.x + Math.cos(a) * dist);
          const py = Math.round(bubble.y + Math.sin(a) * dist);
          const pr = Math.round(r * (p === 0 ? 0.52 : 0.36));
          rect(px - pr, py - pr, pr * 2, pr * 2, p % 3 === 0 ? "#8538ba" : p % 2 ? "#62267d" : "#9bd959");
        }
        // Embedded lionfish needle pinned into the wall/rock
        ctx.globalAlpha = fade;
        ctx.translate(Math.round(bubble.anchorX ?? bubble.x), Math.round(bubble.anchorY ?? bubble.y));
        ctx.rotate(bubble.angle ?? 0);
        rect(-7, -1, 7, 2, "#3a142d");
        rect(-6, -1, 3, 2, "#f0dec2");
        rect(-3, -1, 3, 2, "#c85cff");
        ctx.restore();
        continue;
      }
      if (bubble.kind === "scholar-bolt") {
        const x = Math.round(bubble.x);
        const y = Math.round(bubble.y);
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(bubble.angle ?? Math.atan2(bubble.dy ?? 0, bubble.dx ?? 1));
        ctx.globalAlpha *= 0.32;
        rect(-10, -4, 16, 8, "#7f4ec9");
        ctx.globalAlpha = 1;
        polygon([[-8, 0], [0, -4], [9, 0], [0, 4]], "#ceaff2");
        polygon([[-4, 0], [1, -2], [7, 0], [1, 2]], "#f6ebff");
        rect(-9, -1, 4, 2, "#d6af6e");
        ctx.restore();
        continue;
      }
      if (bubble.kind === "scholar-orb") {
        const x = Math.round(bubble.x);
        const y = Math.round(bubble.y);
        const pulse = Math.round(Math.sin(time * 14 + x * 0.1) * 1);
        ctx.save();
        ctx.globalAlpha *= 0.34;
        rect(x - 6 - pulse, y - 6 - pulse, 12 + pulse * 2, 12 + pulse * 2, "#965fe0");
        ctx.globalAlpha = 1;
        polygon([[x, y - 5], [x + 5, y], [x, y + 5], [x - 5, y]], "#ceaff2");
        rect(x - 2, y - 2, 4, 4, "#f6ebff");
        rect(x - 4, y - 4, 2, 2, "#d6af6e");
        rect(x + 2, y + 2, 2, 2, "#d6af6e");
        ctx.restore();
        continue;
      }
      if (bubble.kind === "shaman-skull") {
        const x = Math.round(bubble.x);
        const y = Math.round(bubble.y);
        const chomp = Math.round(Math.abs(Math.sin(time * 24 + x * 0.1)) * 3);
        const flicker = Math.round(Math.sin(time * 18 + y * 0.2) * 1.5);
        ctx.save();
        // Green mystical flame aura & flickering wisps around the skull
        rect(x - 8, y - 9 - Math.max(0, flicker), 16, 17 + Math.max(0, flicker), "#39b86440");
        polygon([[x - 6, y - 4], [x - 2, y - 12 - Math.abs(flicker)], [x + 2, y - 11], [x + 6, y - 4]], "#46d973");
        polygon([[x - 4, y - 4], [x, y - 10 - Math.abs(flicker)], [x + 4, y - 4]], "#a8ff9f");
        rect(x - 7 - (bubble.facing > 0 ? 3 : -1), y - 3 + flicker, 4, 4, "#46d973");
        // Pale skull cranium
        rect(x - 5, y - 5, 10, 7, "#b5ab92");
        rect(x - 4, y - 6, 8, 7, "#ece3c8");
        rect(x - 3, y - 3, 2, 2, "#17211d");
        rect(x + 1, y - 3, 2, 2, "#17211d");
        rect(x - 2, y - 3, 1, 1, "#8eff94");
        rect(x + 2, y - 3, 1, 1, "#8eff94");
        // Hinged cackling jawbone bobbing up & down
        rect(x - 3, y + 1 + chomp, 6, 3, "#d4cbb0");
        rect(x - 2, y + 1 + chomp, 1, 1, "#2a2024");
        rect(x, y + 1 + chomp, 1, 1, "#2a2024");
        rect(x + 2, y + 1 + chomp, 1, 1, "#2a2024");
        ctx.restore();
        continue;
      }
      if (bubble.kind === "spider-web") {
        const x = Math.round(bubble.x);
        const y = Math.round(bubble.y);
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(time * 9 + (bubble.angle ?? 0));
        rect(-6, -1, 12, 2, "#edf5e9");
        rect(-1, -6, 2, 12, "#edf5e9");
        rect(-4, -4, 8, 8, "#c7dec144");
        polygon([[-5, -5], [-4, -5], [5, 4], [4, 5]], "#dcebd7");
        polygon([[5, -5], [4, -5], [-5, 4], [-4, 5]], "#dcebd7");
        rect(-2, -2, 4, 4, "#ffffff");
        ctx.restore();
        continue;
      }
      if (bubble.kind === "temple-dart") {
        ctx.save();
        ctx.translate(Math.round(bubble.x), Math.round(bubble.y));
        ctx.rotate(Math.atan2(bubble.dy ?? 0, bubble.dx ?? 1));
        rect(-6, -1, 10, 2, "#593b26");
        rect(-7, -2, 3, 1, "#d95c48");
        rect(-7, 1, 3, 1, "#d95c48");
        polygon([[3, -2], [8, 0], [3, 2]], "#6de079");
        rect(5, -1, 2, 2, "#d8ffbd");
        ctx.restore();
        continue;
      }
      if (bubble.kind === "temple-bolt") {
        ctx.save();
        ctx.translate(Math.round(bubble.x), Math.round(bubble.y));
        ctx.rotate(Math.atan2(bubble.dy ?? 0, bubble.dx ?? 1));
        rect(-8, -3, 14, 6, "#42c77b44");
        polygon([[-7, 0], [0, -3], [8, 0], [0, 3]], "#6ef4b2");
        polygon([[-3, 0], [1, -1], [6, 0], [1, 1]], "#ebfff4");
        ctx.restore();
        continue;
      }
      if (bubble.kind === "temple-orb") {
        const x = Math.round(bubble.x);
        const y = Math.round(bubble.y);
        const pulse = Math.round(Math.sin(time * 14 + x * 0.1));
        ctx.save();
        rect(x - 6 - pulse, y - 6 - pulse, 12 + pulse * 2, 12 + pulse * 2, "#39b87448");
        polygon([[x, y - 5], [x + 5, y], [x, y + 5], [x - 5, y]], "#6ef4b2");
        rect(x - 2, y - 2, 4, 4, "#f0fff4");
        ctx.restore();
        continue;
      }
      if (bubble.kind === "temple-wave") {
        const x = Math.round(bubble.x);
        const y = Math.round(bubble.y);
        const dir = Math.sign(bubble.dx ?? 1) || 1;
        ctx.save();
        rect(x - 8, y - 14, 16, 14, "#42c77b38");
        polygon([[x - 7 * dir, y], [x - 2 * dir, y - 14], [x + 6 * dir, y - 8], [x + 8 * dir, y]], "#5ce69a");
        polygon([[x - 4 * dir, y], [x, y - 11], [x + 5 * dir, y]], "#d2ffe0");
        ctx.restore();
        continue;
      }
      if (bubble.kind === "venom") {
        ctx.save();
        ctx.globalAlpha = Math.min(1, bubble.life * 2);
        rect(bubble.x - 7, bubble.y - 1, 14, 2, "#687745");
        rect(bubble.x - 4, bubble.y - 2, 9, 1, "#b2cc79");
        ctx.restore();
        continue;
      }
      const r = bubble.radius;
      const x = Math.round(bubble.x);
      const y = Math.round(bubble.y);
      rect(x - r - 1, y - r, r * 2 + 2, r * 2, "#040508");
      rect(x - r, y - r - 1, r * 2, r * 2 + 2, "#040508");
      rect(x - r, y - r, r * 2, r * 2, bubble.color);
      rect(x - r + 1, y - r + 1, Math.max(2, r), Math.max(2, r), "#1e232e");
      rect(x - r + 1, y - r + 1, 1, 1, "#4b5263");
    }
  }

  function doors(world, player, camera) {
    const [wood, light, dark, brass] = palettes[MATERIAL.wood];
    for (const door of world.doors.values()) {
      const x = door.tx * TILE;
      const y = (door.ty - 1) * TILE;
      const height = 2 * TILE;
      if (
        x + TILE < camera.x ||
        x > camera.x + camera.width ||
        y + height < camera.y ||
        y > camera.y + camera.height
      )
        continue;
      const open = isDoorOpen(door, player.x, player.y, player.height);
      rect(x, y, TILE, 2, dark);
      rect(x, y + 2, 2, height - 2, dark);
      rect(x + TILE - 2, y + 2, 2, height - 2, dark);
      rect(x + 1, y, TILE - 2, 1, light);
      rect(x + 2, y + 2, open ? 3 : TILE - 4, height - 2, wood);
      rect(x + 2, y + 3, 1, height - 4, light);
      if (!open) {
        rect(x + 6, y + 3, 1, height - 4, dark);
        rect(x + 10, y + 3, 1, height - 4, light);
        rect(x + 2, y + 8, TILE - 4, 2, dark);
        rect(x + 2, y + 23, TILE - 4, 2, dark);
        rect(x + 11, y + 16, 2, 2, brass);
      }
    }
  }

  function surfaceLine(world, camera, y, time) {
    const xOffset = Math.round(camera.x);
    const waterRow = worldWaterRow(world);
    for (let x = 0; x < camera.width; ) {
      const tx = Math.floor((x + xOffset) / TILE);
      const width = Math.min(3, (tx + 1) * TILE - (x + xOffset));
      if (waterTileAt(world, tx, waterRow)) {
        const phase = x + xOffset - WEST_EXTENSION * TILE;
        const dy = surfaceWave(phase, time);
        const mix = jungleMixAt(x + xOffset + width * 0.5);
        rect(x, y + dy, width, 1, mixPair(SURFACE_LINE_MAIN_PAIR, mix));
        if (noise(Math.floor(phase / 5), 9) > 0.68)
          rect(x, y + dy + 4, width, 1, mixPair(SURFACE_LINE_FOAM_PAIR, mix));
      }
      x += width;
    }
  }

  function drawInkSplat(cx, cy, baseR, splat) {
    const step = Math.max(2, Math.round(baseR / 13));
    const snap = (v) => Math.round(v / step) * step;
    const ox = snap(cx);
    const oy = snap(cy);
    const maxCells = Math.ceil((baseR * 1.35) / step);

    ctx.beginPath();
    // Pixel-stepped organic star-splatter body.
    for (let gy = -maxCells; gy <= maxCells; gy++) {
      for (let gx = -maxCells; gx <= maxCells; gx++) {
        const px = gx * step;
        const py = gy * step;
        const dist = Math.hypot(px, py);
        const ang = Math.atan2(py, px) - splat.angle;
        const lobe =
          0.62 +
          0.26 * Math.sin(ang * 5 + noise(1, splat.seed) * 6) +
          0.18 * Math.cos(ang * 3 - noise(2, splat.seed) * 6) +
          0.12 * (noise(gx + 20, gy + 20, splat.seed) - 0.5);
        if (dist <= baseR * lobe) {
          ctx.rect(ox + px, oy + py, step, step);
        }
      }
    }

    // Pixel-stepped radiating splatter streaks and flung droplets.
    for (let k = 0; k < 6; k++) {
      const ang = splat.angle + k * 1.05 + noise(k, splat.seed + 7) * 0.6;
      const cos = Math.cos(ang);
      const sin = Math.sin(ang);
      const start = baseR * 0.5;
      const len = baseR * (1.25 + noise(k + 10, splat.seed) * 0.9);
      for (let d = start; d <= len; d += step) {
        const sx = ox + snap(cos * d);
        const sy = oy + snap(sin * d);
        const w = d < start + (len - start) * 0.45 ? step * 2 : step;
        ctx.rect(sx, sy, w, w);
      }
      const dropDist = len + baseR * (0.24 + noise(k + 17, splat.seed) * 0.28);
      const dropS = noise(k + 21, splat.seed) > 0.5 ? step * 2 : step;
      ctx.rect(ox + snap(cos * dropDist), oy + snap(sin * dropDist), dropS, dropS);
    }

    // Pixel-stepped vertical ink drips.
    const age = Math.max(0, (splat.duration ?? 7) - splat.time);
    for (let d = 0; d < 3; d++) {
      const dripX = ox + snap((noise(d, splat.seed + 23) - 0.5) * baseR * 1.0);
      const dripTop = oy + snap(baseR * (0.28 + noise(d + 5, splat.seed) * 0.2));
      const dripLen = snap(
        baseR * (0.55 + noise(d + 9, splat.seed) * 0.6) + Math.min(age, 3) * baseR * 0.16,
      );
      for (let y = 0; y < dripLen; y += step) {
        ctx.rect(dripX, dripTop + y, step, step);
      }
      ctx.rect(dripX - Math.floor(step / 2), dripTop + dripLen, step * 2, step * 2);
    }

    ctx.fill();

    // Wet-ink pixel sheen highlights matching the squid ink bubbles (drawn without outer shadow).
    ctx.save();
    ctx.shadowColor = "transparent";
    const sheenX = ox - snap(baseR * 0.3);
    const sheenY = oy - snap(baseR * 0.3);
    ctx.fillStyle = "#1e232e";
    ctx.fillRect(sheenX, sheenY, step * 3, step);
    ctx.fillRect(sheenX, sheenY + step, step, step * 2);
    ctx.fillStyle = "#4b5263";
    ctx.fillRect(sheenX, sheenY, step, step);
    ctx.restore();
  }

  function inkOverlay(camera, player) {
    const splats = player?.inkSplats;
    if (!splats?.length) return;
    const span = Math.min(camera.width, camera.height);
    ctx.save();
    ctx.shadowColor = "rgba(0, 0, 0, 0.75)";
    ctx.shadowBlur = Math.max(6, Math.round(canvas.height * 0.018));
    ctx.shadowOffsetX = Math.max(2, Math.round(canvas.height * 0.006));
    ctx.shadowOffsetY = Math.max(3, Math.round(canvas.height * 0.008));
    for (const splat of splats) {
      const fade = Math.min(1, splat.time / 2);
      if (fade <= 0) continue;
      ctx.globalAlpha = fade * 0.95;
      ctx.fillStyle = splat.color ?? "#040508";
      drawInkSplat(
        splat.nx * camera.width,
        splat.ny * camera.height,
        span * 0.18 * (splat.scale ?? 1),
        splat,
      );
    }
    ctx.restore();
  }

  function blindnessOverlay(camera, player) {
    const remaining = player?.blindness ?? 0;
    if (!(remaining > 0) || player?.flightOrigin) return;
    const px = player.x - camera.x;
    const py = player.y + player.height / 2 - camera.y;
    const fade = Math.min(1, remaining / 0.6);
    const shade = ctx.createRadialGradient(px, py, 24, px, py, 68);
    shade.addColorStop(0, "rgba(0, 0, 0, 0)");
    shade.addColorStop(0.55, "rgba(0, 0, 0, 0.6)");
    shade.addColorStop(0.85, "rgba(0, 0, 0, 0.95)");
    shade.addColorStop(1, "rgba(0, 0, 0, 1)");
    ctx.save();
    ctx.globalAlpha = fade;
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, camera.width, camera.height);
    ctx.restore();
  }

  function breathBubble({ x, y, bubbleRadius: r, life }) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, life * 4);
    rect(x - r + 1, y - r, r * 2 - 1, 1, "#a5dae5");
    rect(x - r, y - r + 1, 1, r * 2 - 1, "#a5dae5");
    rect(x - r + 1, y + r, r * 2 - 1, 1, "#5191a6");
    rect(x + r, y - r + 1, 1, r * 2 - 1, "#5191a6");
    rect(x - r + 1, y - r + 1, 1, 1, "#e4ffff");
    ctx.restore();
  }

  function drowningVignette({ width, height }, strength) {
    if (strength <= 0) return;
    ctx.save();
    ctx.scale(width, height);
    const shade = ctx.createRadialGradient(0.5, 0.5, 0.25, 0.5, 0.5, 0.71);
    shade.addColorStop(0, "#0208140c");
    shade.addColorStop(0.6, "#02081440");
    shade.addColorStop(1, "#02081480");
    ctx.globalAlpha = strength;
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, 1, 1);
    ctx.restore();
  }

  function draw({
    world,
    player,
    snorkel,
    ring,
    camera,
    time,
    elapsed,
    aim,
    mining,
    miningSwing,
    held,
    attack,
    hasArrow,
    playerArrows,
    rootWave,
    inkCloud = null,
    hook,
    targetMob,
    particles,
    reducedMotion,
    conditions,
    worldTime,
    weatherSeed,
    stormStrike = world?.stormStrike ?? null,
    caveShadowsHidden,
    activeClass = null,
    chests,
    openChestId,
    drowning = 0,
    shake = { x: 0, y: 0 },
    peers = [],
  }) {
    // Remote characters are supplied as a one-shot iterator; multiple draw passes reuse them.
    peers = Array.from(peers);
    const inTemple = world?.zone === WATER_TEMPLE_ZONE;
    const dt = lastParallaxTime === null ? 0 : Math.min(0.1, Math.max(0, time - lastParallaxTime));
    lastParallaxTime = time;
    const camCenterCol = (camera.x + camera.width * 0.5) / TILE - WEST_EXTENSION;
    const inJungleBiome = !inTemple && Math.abs(camCenterCol - JUNGLE_ISLAND.center) <= JUNGLE_ISLAND.halfWidth + 8;
    const targetJungleMix = inJungleBiome ? 1 : 0;
    if (jungleParallaxMix === null || reducedMotion || lastParallaxCamX === null || Math.abs(camera.x - lastParallaxCamX) > 480) {
      jungleParallaxMix = targetJungleMix;
    } else if (dt > 0) {
      const step = dt * 2.6;
      jungleParallaxMix += Math.sign(targetJungleMix - jungleParallaxMix) * Math.min(Math.abs(targetJungleMix - jungleParallaxMix), step);
    }
    lastParallaxCamX = camera.x;
    const scale = canvas.width / camera.width;
    const overview = scale <= 0.25;
    ctx.setTransform(scale, 0, 0, canvas.height / camera.height, 0, 0);
    const surface = (inTemple ? worldWaterRow(world) * TILE : WATER) - Math.round(camera.y);
    const { water, shore, backdrop } = waterClips(world, camera, overview);
    const bounds = tileBounds(world, camera);
    caveLight.update(world, player, bounds, overview || reducedMotion ? 0 : time, elapsed);
    surfaceLight.update(world, player, bounds);
    rect(-32, -32, camera.width + 64, camera.height + 64, inTemple ? "#0d1d26" : "#101f33");
    ctx.save();
    ctx.translate(shake.x, shake.y);
    const lightning = inTemple ? null : lightningAt(worldTime, weatherSeed, conditions, reducedMotion);
    const distantThunder = inTemple ? null : distantThunderAt(worldTime, weatherSeed, conditions, reducedMotion);
    const domeStartX = WATER_TEMPLE_INTERIOR.pistonRoomStartCol * TILE;
    const domeEndX = (WATER_TEMPLE_INTERIOR.pistonRoomStartCol + WATER_TEMPLE_INTERIOR.pistonRoomCols) * TILE;
    const domeFloorY = WATER_TEMPLE_INTERIOR.upperFloorRow * TILE;
    const lowerCeilY = WATER_TEMPLE_INTERIOR.lowerRowOffset * TILE;
    const showingGlassDome = inTemple &&
      camera.x + camera.width > domeStartX - camera.width &&
      camera.x < domeEndX + camera.width &&
      camera.y < lowerCeilY;
    if (!inTemple || showingGlassDome) {
      const skySurface = inTemple ? (domeFloorY - 16) - Math.round(camera.y) : surface;
      if (showingGlassDome) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(-32, -32, camera.width + 64, Math.max(0, lowerCeilY - Math.round(camera.y) + 32));
        ctx.clip();
      }
      sky(camera, skySurface, time, conditions, reducedMotion);
      // Keep star halos behind every world layer so they cannot shine through blocks.
      starlight(camera, skySurface, time, conditions, reducedMotion);
      if (lightning || distantThunder) {
        const characters = [player, ...peers];
        if (lightning) {
          activeLightningAnchor = stormStrike?.surfaceStrike && stormStrike.event === lightning.event
            ? {
                event: lightning.event,
                worldX: stormStrike.targetX,
                worldTop: Math.min(camera.y - 8, stormStrike.surfaceY - Math.max(220, camera.height)),
                worldBottom: stormStrike.surfaceY,
                surfaceStrike: true,
              }
            : lightningAnchor(
                lightning, weatherSeed, camera, activeLightningAnchor, characters,
              );
        }
        if (distantThunder) {
          activeDistantAnchor = lightningAnchor(
            { event: distantThunder.event + 100000 }, weatherSeed, camera, activeDistantAnchor, characters,
          );
        }
      }
      if (
        !reducedMotion &&
        skySurface > 0 &&
        !conditions.night &&
        conditions.rain < 1
      ) {
        skyBird(
          camera,
          birdFlightAt(worldTime, weatherSeed),
          (1 - conditions.darkness) * (1 - conditions.rain),
        );
      }
      if (inTemple) {
        const horizonPath = typeof Path2D !== "undefined" ? new Path2D() : null;
        if (horizonPath) {
          horizonPath.rect(0, Math.max(0, skySurface), camera.width, Math.max(1, camera.height - skySurface));
          ocean(camera, skySurface, time, conditions, horizonPath);
        }
        if (skySurface > -5 && skySurface < camera.height + 5) {
          surfaceLine(world, camera, skySurface, time);
        }
        ctx.restore();
      } else {
        ocean(camera, surface, time, conditions, backdrop);
      }
    }
    tintWater(camera, surface, inTemple ? water : shore);
    if (surface > -5 && surface < camera.height + 5)
      surfaceLine(world, camera, surface, time);

    ctx.save();
    ctx.translate(-Math.round(camera.x), -Math.round(camera.y));
    if (inTemple) drawClassChamber(ctx, world, bounds, time, activeClass, reducedMotion);
    terrain(world, player, camera, time, bounds, openChestId, overview, chests, elapsed, reducedMotion);
    if (!inTemple) drawGatekeeperArena(ctx, world, camera, time);
    doors(world, player, camera);
    caveTraps(world, camera, elapsed);
    drawRootWave(rootWave, player);
    drawHook(hook, player);
    if (!inTemple) {
      const rafts = world.rafts ?? [];
      const visibleRafts = rafts.filter(raft => Math.abs(raft.wind ?? 0) > 0.005 &&
        raft.x > camera.x - 250 && raft.x < camera.x + camera.width + 250 &&
        raft.waterY >= camera.y - 20 && raft.waterY <= camera.y + camera.height + 145);
      const visibleRaft = visibleRafts.find(raft => raft.id === player.raftId) ??
        visibleRafts.sort((a, b) => Math.abs(a.x - player.x) - Math.abs(b.x - player.x))[0];
      if (visibleRaft && !overview) drawRaftWind(ctx, camera, visibleRaft.waterY, visibleRaft.wind, time, reducedMotion,
        x => waterTileAt(world, Math.floor(x / TILE), Math.floor(visibleRaft.waterY / TILE)));
      for (const raft of rafts) drawRaft(raft, world, camera, time, elapsed, reducedMotion, raft.wind ?? 0, conditions);
    }
    if (!inTemple) drawPirateShip(ctx, world.pirates?.ship, time, reducedMotion);
    mobs(world, camera, time, targetMob, player, reducedMotion);
    if (!inTemple) drawGatekeeperGrab(ctx, world, player);
    projectiles(world, camera, time);
    drawCannonballs(ctx, world.pirates?.cannonballs, time);
    drawPirateBlasts(ctx, world.pirates?.blasts, reducedMotion);
    arrows(playerArrows, camera);
    for (const bit of particles) {
      if (!bit.bubbleRadius) rect(bit.x, bit.y, 2, 2, bit.color ?? palettes[bit.material][1]);
    }
    for (const remote of peers) {
      if (
        remote.x < camera.x - 16 ||
        remote.x > camera.x + camera.width + 16 ||
        remote.y < camera.y - 25 ||
        remote.y > camera.y + camera.height + 25
      )
        continue;
      drawCharacter(remote, remote.appearance, {
        snorkel: playerHeadInWater(world, remote) ? remote.snorkel : null,
        held: remote.heldTome,
        time,
        reducedMotion,
        swimming: playerInWater(world, remote),
      });
      polygon(
        [
          [remote.x, remote.y - 9],
          [remote.x + 3, remote.y - 6],
          [remote.x, remote.y - 3],
          [remote.x - 3, remote.y - 6],
        ],
        "#a6eee0",
      );
    }
    for (const remote of peers) if (remote.catching) {
      ctx.save();ctx.strokeStyle='#b4dda1';ctx.lineWidth=1;ctx.beginPath();ctx.arc(remote.x,remote.y+remote.height/2,14,0,Math.PI*2);ctx.stroke();ctx.restore();
    }
    for (const protector of [...peers, player]) {
      if (!(protector.aegisTime > 0)) continue;
      const x = protector.x + protector.aegisFacing * TILE;
      ctx.save();
      ctx.strokeStyle = '#a6e8e7bb'; ctx.fillStyle = '#77d5d735'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(x, protector.y + 10, 5, 3 * TILE, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.restore();
    }
    if (player.bracing || player.rushTime > 0) {
      const x = player.x + player.facing * 9;
      rect(x - 3, player.y + 3, 6, 15, player.braceTime >= 1.5 || player.rushTime > 0 ? '#f3d39a' : '#997e5b');
    }
    if (player.cryTime > 0) {
      ctx.save(); ctx.strokeStyle = '#f3d39a99'; ctx.beginPath(); ctx.arc(player.x, player.y + 8, (1 - player.cryTime / .8) * 12 * TILE, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
    }
    for (const caster of [player, ...(world.mobs ?? [])]) {
      if (caster !== player && (caster.health <= 0 || caster.respawn > 0)) continue;
      if (caster.hyperBeamTime > 0 && caster.hyperBeam) {
        const beam = caster.hyperBeam;
        ctx.save();
        ctx.globalAlpha = Math.min(1, caster.hyperBeamTime / .22);
        for (const [width, color] of [[30, '#9a65e044'], [15, '#c2a0ffaa'], [5, '#e6d5ff'], [2, '#fffaff']]) {
          ctx.strokeStyle = color;
          ctx.lineWidth = width;
          ctx.beginPath();
          ctx.moveTo(beam.x, beam.y);
          ctx.lineTo(beam.endX, beam.endY);
          ctx.stroke();
        }
        ctx.restore();
      }
      if (caster.feastSelecting) {
        const choice = Math.floor((caster.feastCycle || 0) / .45) % 3;
        const headY = caster === player ? Math.round(caster.y) : Math.round(caster.y - (mobSpec(caster)?.height ?? 48));
        const x = Math.round(caster.x), y = headY - 13;
        rect(x - 8, y - 8, 16, 16, '#172a36');
        rect(x - 7, y - 7, 14, 14, '#b8a77b');
        if (choice === 0) {
          rect(x - 4, y - 5, 4, 7, '#397b4b'); rect(x, y - 3, 4, 6, '#63a85c'); rect(x - 1, y + 1, 2, 5, '#2f704c');
        } else if (choice === 1) {
          rect(x - 4, y - 1, 8, 5, '#eee1bc'); rect(x - 2, y - 4, 4, 9, '#fff2cc'); rect(x, y - 6, 1, 3, '#94ae71');
        } else {
          rect(x - 2, y - 3, 5, 7, '#d67d35'); rect(x - 1, y + 3, 2, 3, '#d67d35'); rect(x - 2, y - 6, 5, 3, '#6eae66');
        }
      }
      if (caster.feastPulse) {
        const radius = caster === player ? 6 * TILE : (1.5 - caster.feastPulse.remaining) / 1.5 * 3.5 * TILE + 12;
        ctx.save();
        ctx.strokeStyle = '#b4dda1aa';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(caster.feastPulse.x, caster.feastPulse.y, radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }
    for (const caster of [player, ...(world.mobs ?? [])]) {
      if (caster !== player && (caster.health <= 0 || caster.respawn > 0)) continue;
      if (caster.beamTime > 0 && caster.horizonBeam) {
        const beam = caster.horizonBeam;
        ctx.save(); ctx.globalAlpha = Math.min(1, caster.beamTime / .18);
        for (const [width, color] of [[22, '#b4dda144'], [8, '#b4dda1aa'], [2, '#f5ffe2']]) {
          ctx.strokeStyle = color; ctx.lineWidth = width; ctx.beginPath(); ctx.moveTo(beam.x, beam.y); ctx.lineTo(beam.endX, beam.endY); ctx.stroke();
        }
        ctx.restore();
      }
      if (caster !== player && (caster.counterTime > 0 || caster.counterFlash > 0)) {
        const spec = mobSpec(caster);
        const cy = caster.y + (spec?.centerY ?? -24);
        ctx.save();
        ctx.strokeStyle = '#e5bb85';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(caster.x, cy, caster.counterFlash > 0 ? 68 * (1 - caster.counterFlash / .45) : 22, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }
    if (player.counterTime>0 || player.catching || player.counterFlash>0 || player.catchFlash>0) {
      ctx.save();ctx.strokeStyle=player.counterTime>0?'#e5bb85':'#b4dda1';ctx.lineWidth=2;
      ctx.beginPath();ctx.arc(player.x,player.y+player.height/2,player.counterFlash>0?64*(1-player.counterFlash/.45):14,0,Math.PI*2);ctx.stroke();ctx.restore();
    }
    if (attack?.charging) {
      if (attack.kind !== 'morningstar' && attack.drawProgress>=1) {
        const x=player.x+Math.cos(attack.angle)*16,y=player.y+player.height/2+Math.sin(attack.angle)*16;
        ctx.save();ctx.strokeStyle=attack.extra?'#9affcc':'#fff2a7';ctx.lineWidth=attack.extra?2:1;ctx.beginPath();ctx.arc(x,y,attack.extra?7:4,0,Math.PI*2);ctx.stroke();ctx.restore();
      }
      rect(player.x-10,player.y-10,20,2,'#293943');
      rect(player.x-10,player.y-10,Math.round(20*attack.drawProgress),2,attack.extra?'#9affcc':'#fff2a7');
    }
    for (const mob of world.mobs) if (mob.scholarConfused>0 && mob.health>0 && mob.x>camera.x-20 && mob.x<camera.x+camera.width+20 && mob.y>camera.y-20 && mob.y<camera.y+camera.height+20) {
      const spec=mobSpec(mob);if(!spec)continue;
      const y=mob.y+spec.centerY-spec.height/2-6;
      for(let i=0;i<3;i++) {const a=time*4+i*2.094;rect(mob.x+Math.cos(a)*7,y+Math.sin(a)*2,2,2,'#b2e97b');}
    }
    if (player.markedTime > 0 && player.health > 0) {
      const y = player.y - 6;
      rect(player.x - 3, y, 7, 1, '#c5ed99');
      rect(player.x, y - 3, 1, 7, '#c5ed99');
    }
    for (const mob of world.mobs) if (mob.markedTime>0 && mob.health>0 && mob.x>camera.x-20 && mob.x<camera.x+camera.width+20 && mob.y>camera.y-20 && mob.y<camera.y+camera.height+20) {
      const spec=mobSpec(mob);if(!spec)continue;
      const y=mob.y+spec.centerY-spec.height/2-6;
      rect(mob.x-3,y,7,1,'#c5ed99');rect(mob.x,y-3,1,7,'#c5ed99');
    }
    const domeTeleport = world.domeTeleport;
    const teleportProgress = domeTeleport ? Math.max(0, Math.min(1, domeTeleport.elapsed / DOME_ORB_TELEPORT_SECONDS)) : 0;
    if (domeTeleport) {
      const px = Math.round(player.x);
      const beamTop = Math.round(player.y - 36 - teleportProgress * 26);
      const beamBottom = Math.round(Math.max(player.y + player.height + 10, domeTeleport.startY + player.height));
      const beamHalf = 9 + Math.round(teleportProgress * 5);
      ctx.save();
      ctx.globalAlpha = 0.16 + teleportProgress * 0.24;
      rect(px - beamHalf, beamTop, beamHalf * 2, beamBottom - beamTop, '#7af5eb');
      ctx.globalAlpha = 0.22 + teleportProgress * 0.26;
      rect(px - 4, beamTop + 4, 8, beamBottom - beamTop - 4, '#d8fffb');
      ctx.restore();
    }
    drawCharacter(player, player.appearance, {
      snorkel: playerHeadInWater(world, player) ? snorkel : null,
      ring,
      time,
      miningSwing,
      held,
      attack,
      hasArrow,
      reducedMotion,
      swimming: playerInWater(world, player),
    });
    if (domeTeleport) {
      const px = Math.round(player.x);
      const py = Math.round(player.y + player.height * 0.55);
      ctx.save();
      for (let i = 0; i < 3; i++) {
        const phase = ((reducedMotion ? 0.3 : time * 1.9) + i * 0.33) % 1;
        const ry = Math.round(player.y + player.height - phase * (player.height + 16));
        const rx = 11 + Math.round(Math.sin(phase * Math.PI) * 5);
        ctx.globalAlpha = (1 - Math.abs(phase - 0.5) * 1.4) * (0.45 + teleportProgress * 0.45);
        rect(px - rx, ry, rx * 2, 1, i === 1 ? '#e5c887' : '#8ef7ea');
      }
      if (!reducedMotion) {
        for (let i = 0; i < 4; i++) {
          const angle = time * 4.8 + i * Math.PI * 0.5;
          const sx = Math.round(px + Math.cos(angle) * 13);
          const sy = Math.round(py + Math.sin(angle) * 6 - i * 2);
          ctx.globalAlpha = 0.75;
          rect(sx - 1, sy - 1, 2, 2, i % 2 === 0 ? '#ffffff' : '#7af5eb');
        }
      }
      if (teleportProgress > 0.65) {
        const burst = (teleportProgress - 0.65) / 0.35;
        ctx.globalAlpha = burst * 0.72;
        ctx.fillStyle = '#d8fffb';
        ctx.beginPath();
        ctx.arc(px, py, 12 + burst * 28, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
    if (!inTemple) drawKrakenCapture(world, player);
    drawInkCloud(inkCloud);
    for (const actor of [...peers, player]) {
      const emoji = actor.emoji;
      if (!emoji?.symbol || !(emoji.timer > 0)) continue;
      const progress = 1 - Math.min(1, emoji.timer / (emoji.duration || 2.6));
      const rise = reducedMotion ? 0 : Math.round(progress * 6);
      const bx = Math.round(actor.x);
      const by = Math.round(actor.y - 14 - rise);
      ctx.save();
      ctx.globalAlpha = Math.min(1, emoji.timer / 0.45);
      rect(bx - 7, by - 7, 14, 13, '#10212b');
      rect(bx - 6, by - 6, 12, 11, '#f3f7ee');
      rect(bx - 2, by + 6, 4, 2, '#10212b');
      rect(bx - 1, by + 5, 2, 2, '#f3f7ee');
      if (typeof ctx.fillText === 'function') {
        ctx.font = '10px "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(emoji.symbol, bx, by);
      }
      ctx.restore();
    }
    if ((player.confused ?? 0) > 0) {
      if (player.confusedStyle === "stars") {
        for (let i = 0; i < 4; i++) {
          const angle = (reducedMotion ? 0 : time * 5.2) + (i * Math.PI * 2) / 4;
          const sx = Math.round(player.x + Math.cos(angle) * 9);
          const sy = Math.round(player.y - 7 + Math.sin(angle) * 3.5);
          rect(sx - 2, sy, 5, 1, "#ffe875");
          rect(sx, sy - 2, 1, 5, "#ffe875");
          rect(sx, sy, 1, 1, "#fffbe0");
        }
      } else {
        for (let i = 0; i < 3; i++) {
          const angle = (reducedMotion ? 0 : time * 4.5) + (i * Math.PI * 2) / 3;
          const sx = Math.round(player.x + Math.cos(angle) * 8);
          const sy = Math.round(player.y - 6 + Math.sin(angle) * 3);
          rect(sx - 1, sy - 1, 3, 3, i % 2 ? "#7df594" : "#d8f5a8");
        }
      }
    }
    if ((player.bleed ?? 0) > 0) {
      for (let i = 0; i < 3; i++) {
        const cycle = reducedMotion ? i * 0.3 : (time * 1.9 + i * 0.37) % 1;
        const bx = Math.round(player.x + (i - 1) * 4 + Math.sin(i * 2.1) * 1.5);
        const by = Math.round(player.y + 8 + cycle * 14);
        rect(bx, by, 2, 2, "#9c1b29");
        rect(bx, by, 1, 1, "#e34a58");
      }
    }
    if ((player.neurotoxin ?? 0) > 0) {
      for (let i = 0; i < 3; i++) {
        const a = (reducedMotion ? 0 : time * 2.4) + (i * Math.PI * 2) / 3;
        const nx = Math.round(player.x + Math.cos(a) * 8);
        const ny = Math.round(player.y + 8 + Math.sin(a * 1.5) * 6);
        rect(nx - 1, ny - 1, 3, 3, i % 2 ? "#b054eb" : "#9bd959");
      }
    }
    for (const bit of particles) {
      if (bit.bubbleRadius) breathBubble(bit);
    }
    if (!caveShadowsHidden || inTemple) shadeUnderground(world, player, bounds, overview, conditions.darkness);
    ctx.restore();

    if (!inTemple) {
      rain(world, camera, surface, time, conditions);
      shadeAtmosphere(camera, conditions, time,
        (lightning?.flash ?? 0) + (distantThunder?.flash ?? 0) * .3);
      auroraLight(camera, surface, time, conditions);
      drawDistantThunder(camera, distantThunder, activeDistantAnchor);
      drawStormStrikeTelegraph(camera, stormStrike, time, reducedMotion);
      drawStormLightning(camera, lightning, activeLightningAnchor, weatherSeed);
    }

    ctx.save();
    ctx.translate(-Math.round(camera.x), -Math.round(camera.y));
    drawCaveStructureLights(world, bounds, time, overview, reducedMotion);
    if (!overview) for (const lung of world.coralLungs ?? []) {
      if (lung.x < camera.x - 48 || lung.x > camera.x + camera.width + 48 ||
          lung.y < camera.y - 16 || lung.y > camera.y + camera.height + 76) continue;
      if (!coralLungIntact(lung, (x, y) => waterTileAt(world, Math.floor(x / TILE), Math.floor(y / TILE)),
          (x, y) => Boolean(tileAt(world, Math.floor(x / TILE), Math.floor(y / TILE))))) continue;
      drawCoralLungGlow(ctx, lung, elapsed, reducedMotion);
    }
    if (!overview && !inTemple) drawMonolithSlowEffect(ctx, player, time, reducedMotion);
    if (!overview) drawPlayerWebOverlay(ctx, player, time, reducedMotion);
    if (aim?.reachable && (mining || !ITEMS[held]?.weapon)) {
      ctx.strokeStyle = "#f4d4a5ad";
      ctx.lineWidth = Math.max(1, 0.75 / scale);
      ctx.strokeRect(
        aim.tx * TILE + 0.5,
        aim.ty * TILE + 0.5,
        TILE - 1,
        TILE - 1,
      );
    }
    if (mining) {
      const x = mining.tx * TILE + 2;
      const y = (mining.ty + 1) * TILE - 5;
      const width = TILE - 4;
      rect(x - 1, y - 1, width + 2, 4, "#1b2733");
      rect(x, y, Math.ceil(width * mining.progress), 2, "#f4d4a5");
    }
    ctx.restore();

    tintWater(camera, surface, water);
    inkOverlay(camera, player);
    blindnessOverlay(camera, player);
    if ((player.confused ?? 0) > 0) {
      ctx.save();
      ctx.globalAlpha = player.confusedStyle === "stars"
        ? Math.min(0.08, player.confused * 0.025)
        : Math.min(0.14, player.confused * 0.04);
      rect(0, 0, camera.width, camera.height, player.confusedStyle === "stars" ? "#f7d06b" : "#4fd979");
      ctx.restore();
    }
    if ((player.bleed ?? 0) > 0) {
      ctx.save();
      ctx.globalAlpha = 0.08 + (reducedMotion ? 0 : Math.abs(Math.sin(time * 4)) * 0.06);
      rect(0, 0, camera.width, camera.height, "#b92534");
      ctx.restore();
    }
    ctx.restore();
    drowningVignette(camera, drowning);
    // The answering howl sweeps in from the eastern edge in three pressure fronts.
    if (world.belfryEcho > 0) {
      const t=5-world.belfryEcho;
      ctx.save();
      for(let i=0;i<3;i++) {
        const p=(t-1.15-i*.48)/2.1;
        if(p<0||p>1) continue;
        const x=camera.width*(1.3-p*1.65);
        ctx.globalAlpha=Math.sin(p*Math.PI)*.28;
        ctx.strokeStyle='#a1dbdb';ctx.lineWidth=2.5;
        ctx.beginPath();ctx.ellipse(x,camera.height*.48,Math.max(8,camera.width*.11),camera.height*.85,0,0,Math.PI*2);ctx.stroke();
      }
      const glow=Math.max(0,1-Math.abs(t-1.8)/1.3);
      const gradient=ctx.createLinearGradient(camera.width*.48,0,camera.width,0);
      gradient.addColorStop(0,'#0a263800');gradient.addColorStop(1,'#67b1bf');
      ctx.globalAlpha=glow*.25;ctx.fillStyle=gradient;ctx.fillRect(0,0,camera.width,camera.height);
      ctx.restore();
    }
  }

  return { draw };
}
