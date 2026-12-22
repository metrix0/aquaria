import { TILE } from './world/generation.js';
import { JUNGLE_CAVE } from './world/jungle-cave.js';
import { drawPennant, drawSeal } from './relic-art.js';

export const JUNGLE_CAVE_STRUCTURE_KINDS = new Set([
  'native-torch',
  'bones',
  'scripture',
  'temple-column',
  'tentacle-statue',
  'cult-idol',
  'jungle-bloom',
  'temple-brazier',
  'temple-arch',
  'serpent-relief',
]);

export function jungleStructureBounds(kind) {
  if (kind === 'temple-arch') return { side: 4, height: 7, under: 1 };
  if (kind === 'cult-idol') return { side: 3, height: 6, under: 1 };
  if (kind === 'tentacle-statue' || kind === 'temple-column') return { side: 2, height: 6, under: 1 };
  if (kind === 'serpent-relief') return { side: 2, height: 5, under: 1 };
  if (kind === 'scripture' || kind === 'temple-brazier') return { side: 2, height: 4, under: 1 };
  return { side: 2, height: 3, under: 1 };
}

export function drawJungleWallGlyphs(rect, x, y, tx, ty, level, time = 0) {
  const variant = ((tx * 37 + ty * 73) & 7);
  const ink = level > 0.65 ? '#59826d' : '#4a5d58';
  const dim = '#253132';
  const glow = level > 0.72 && ((tx + ty) % 3 === 0);
  // Deterministic cryptic strokes: dots, hooks, tridents, rings (non-linguistic alien symbols)
  if (variant === 0) {
    rect(x + 3, y + 3, 9, 2, dim);
    rect(x + 3, y + 3, 9, 1, ink);
    rect(x + 7, y + 5, 2, 7, ink);
    rect(x + 4, y + 9, 8, 1, ink);
    rect(x + 6, y + 12, 4, 2, glow ? '#5cc494' : ink);
  } else if (variant === 1) {
    rect(x + 3, y + 4, 10, 8, dim);
    rect(x + 3, y + 4, 10, 1, ink);
    rect(x + 3, y + 11, 10, 1, ink);
    rect(x + 6, y + 7, 4, 2, glow ? '#67d4a0' : ink);
  } else if (variant === 2) {
    rect(x + 4, y + 2, 2, 11, ink);
    rect(x + 10, y + 4, 2, 9, ink);
    rect(x + 4, y + 6, 8, 2, ink);
    rect(x + 2, y + 12, 4, 1, ink);
  } else if (variant === 3) {
    rect(x + 5, y + 3, 6, 2, ink);
    rect(x + 3, y + 5, 2, 4, ink);
    rect(x + 11, y + 5, 2, 4, ink);
    rect(x + 7, y + 6, 2, 7, glow ? '#5dc493' : ink);
    rect(x + 4, y + 11, 8, 1, ink);
  } else if (variant === 4) {
    rect(x + 2, y + 5, 11, 1, ink);
    rect(x + 5, y + 2, 1, 11, ink);
    rect(x + 10, y + 2, 1, 9, ink);
    rect(x + 2, y + 10, 5, 2, ink);
  } else if (variant === 5) {
    rect(x + 4, y + 3, 8, 1, ink);
    rect(x + 4, y + 3, 2, 5, ink);
    rect(x + 4, y + 7, 8, 1, ink);
    rect(x + 10, y + 7, 2, 5, ink);
    rect(x + 4, y + 12, 8, 1, glow ? '#66cf9c' : ink);
  } else if (variant === 6) {
    rect(x + 3, y + 3, 2, 8, ink);
    rect(x + 7, y + 4, 2, 9, ink);
    rect(x + 11, y + 2, 2, 9, ink);
    rect(x + 2, y + 12, 12, 1, ink);
  } else {
    rect(x + 6, y + 2, 4, 4, ink);
    rect(x + 3, y + 7, 10, 2, ink);
    rect(x + 4, y + 10, 2, 4, ink);
    rect(x + 10, y + 10, 2, 4, ink);
  }
  if (glow && time > 0) {
    const pulse = 0.22 + 0.16 * Math.sin(time * 2.2 + tx * 0.7 + ty * 0.4);
    rect(x + 6, y + 7, 4, 2, `rgba(98, 224, 166, ${pulse.toFixed(2)})`);
  }
}

function drawNativeTorch(rect, x, y, floor, time) {
  const cultTorch = floor >= JUNGLE_CAVE.templeStartRow;
  // Charred wooden stake wrapped with cord & small bone/feather binding
  rect(x - 2, y - 22, 4, 22, '#4f3526');
  rect(x - 1, y - 22, 2, 21, '#734f38');
  rect(x - 3, y - 16, 6, 2, cultTorch ? '#543b61' : '#b84b39');
  rect(x - 3, y - 20, 6, 3, '#3b2b23');
  rect(x - 4, y - 23, 8, 3, '#634a3c');
  rect(x - 2, y - 13, 4, 2, '#d8cfb8');

  const flicker = Math.round(Math.sin(time * 12 + x * 0.3) * 1.6);
  const rise = Math.round(((time * 16 + x) % 10));
  if (cultTorch) {
    rect(x - 5, y - 34, 10, 11, '#44b87c26');
    rect(x - 4, y - 31 - Math.max(0, flicker), 8, 8 + Math.max(0, flicker), '#2f8f66');
    rect(x - 3, y - 33 + Math.min(0, flicker), 6, 9, '#62d996');
    rect(x - 1, y - 29, 3, 5, '#d6ffca');
    rect(x + flicker - 1, y - 35 - rise, 2, 2, '#9cf5b8');
  } else {
    rect(x - 5, y - 34, 10, 11, '#f0944624');
    rect(x - 4, y - 31 - Math.max(0, flicker), 8, 8 + Math.max(0, flicker), '#d4553b');
    rect(x - 3, y - 33 + Math.min(0, flicker), 6, 9, '#f09a43');
    rect(x - 2, y - 29, 4, 5, '#ffe388');
    rect(x + flicker, y - 35 - rise, 2, 2, '#ffe388');
  }
}

function drawBones(rect, x, y) {
  // Cracked skulls and scattered bones on cavern stones
  rect(x - 10, y - 3, 18, 2, '#998e78');
  rect(x - 11, y - 2, 6, 2, '#cbbda4');
  rect(x - 2, y - 4, 11, 2, '#dfd3b9');
  rect(x + 4, y - 2, 7, 2, '#b6aa92');
  // Skull silhouette
  rect(x - 7, y - 10, 9, 7, '#b9ad95');
  rect(x - 6, y - 11, 7, 7, '#e2d7be');
  rect(x - 5, y - 8, 2, 2, '#2d2528');
  rect(x - 1, y - 8, 2, 2, '#2d2528');
  rect(x - 5, y - 5, 5, 2, '#8b7e69');
  // Rib / femur fragments
  rect(x + 4, y - 8, 2, 6, '#d8ccb2');
  rect(x + 3, y - 9, 4, 2, '#e2d7be');
}

function drawScriptureTablet(rect, x, y, floor, time) {
  const mossLevel = Math.max(0.15, Math.min(1, (floor - JUNGLE_CAVE.scriptureStartRow) / 180));
  const deep = floor >= JUNGLE_CAVE.deepstoneRow;
  const body = deep ? '#29373a' : '#3a4648';
  const bevel = deep ? '#3f5456' : '#536262';
  const groove = deep ? '#192224' : '#252e30';
  const glyph = deep ? '#5ec696' : '#738e83';

  rect(x - 13, y - 44, 26, 44, groove);
  rect(x - 12, y - 43, 24, 43, body);
  rect(x - 11, y - 45, 22, 3, bevel);
  rect(x - 12, y - 42, 2, 41, bevel);

  // Carved rows of meaningless alien symbols
  for (let row = 0; row < 4; row++) {
    const ry = y - 38 + row * 9;
    rect(x - 9, ry, 18, 6, groove);
    drawJungleWallGlyphs(rect, x - 9, ry - 4, Math.floor(x / TILE) + row, floor + row, mossLevel, time);
    rect(x - 7, ry + 2, 4, 1, glyph);
    rect(x + 1, ry + 1, 5, 2, glyph);
  }

  // Creeping cave moss along edges
  if (mossLevel > 0.2) {
    rect(x - 13, y - 45, 9, 4, '#3d6e43');
    rect(x - 12, y - 41, 4, 9, '#4f854b');
    rect(x + 6, y - 28, 7, 5, '#3b673f');
    rect(x - 13, y - 6, 12, 6, '#39653d');
  }
}

function drawTempleColumn(rect, x, y, floor) {
  const deep = floor >= JUNGLE_CAVE.deepstoneRow;
  const stone = deep ? '#354147' : '#4a5557';
  const dark = deep ? '#20282e' : '#2f383b';
  const light = deep ? '#54686b' : '#6e7b7a';

  // Stepped pedestal plinth
  rect(x - 13, y - 6, 26, 6, dark);
  rect(x - 12, y - 6, 24, 2, light);
  rect(x - 10, y - 11, 20, 5, stone);
  rect(x - 10, y - 11, 20, 1, light);

  // Fluted ancient shaft with fractures
  rect(x - 8, y - 68, 16, 57, stone);
  rect(x - 8, y - 68, 3, 57, light);
  rect(x + 4, y - 68, 4, 57, dark);
  rect(x - 3, y - 66, 2, 53, dark);
  rect(x + 1, y - 66, 2, 53, dark);
  for (const band of [y - 26, y - 42, y - 56]) {
    rect(x - 8, band, 16, 2, dark);
  }

  // Carved Lovecraftian lotus/tentacle capital
  rect(x - 11, y - 74, 22, 6, dark);
  rect(x - 12, y - 78, 24, 5, stone);
  rect(x - 12, y - 78, 24, 2, light);
  // Hanging vines & cave moss
  rect(x - 9, y - 78, 7, 8, '#3f7344');
  rect(x - 8, y - 70, 2, 12, '#4e884b');
  rect(x + 5, y - 52, 4, 11, '#39673d');
  rect(x - 11, y - 9, 8, 5, '#467a48');
}

function drawTentacleStatue(rect, polygon, x, y, time) {
  const shade = '#273236';
  const stone = '#3b4a4c';
  const edge = '#5c716d';
  const moss = '#427446';

  // Moss-grown stone base
  rect(x - 16, y - 7, 32, 7, shade);
  rect(x - 15, y - 7, 30, 2, edge);
  rect(x - 12, y - 13, 24, 6, stone);

  // Robed humanoid torso & stone rib-folds
  rect(x - 10, y - 52, 20, 39, stone);
  rect(x - 10, y - 52, 4, 39, edge);
  rect(x + 5, y - 52, 5, 39, shade);
  rect(x - 14, y - 54, 28, 8, stone);
  rect(x - 14, y - 54, 28, 2, edge);

  // Extended clawed stone arms
  polygon([[x - 14, y - 50], [x - 21, y - 41], [x - 18, y - 34], [x - 10, y - 42]], stone);
  polygon([[x + 14, y - 50], [x + 21, y - 41], [x + 18, y - 34], [x + 10, y - 42]], stone);
  rect(x - 21, y - 36, 5, 3, edge);
  rect(x + 16, y - 36, 5, 3, edge);

  // Bulbous cephalopod/octopus-like humanoid head
  rect(x - 9, y - 76, 18, 22, shade);
  rect(x - 8, y - 77, 16, 20, stone);
  rect(x - 6, y - 78, 12, 4, edge);
  // Slit elder eyes
  const pulse = 0.45 + 0.25 * Math.sin(time * 2.1 + x * 0.2);
  const eyeColor = `rgba(92, 218, 162, ${pulse.toFixed(2)})`;
  rect(x - 6, y - 66, 4, 2, '#182022');
  rect(x + 2, y - 66, 4, 2, '#182022');
  rect(x - 5, y - 66, 2, 1, eyeColor);
  rect(x + 3, y - 66, 2, 1, eyeColor);

  // Writhing sculpted face tentacles & base tendrils
  for (const [dx, len, curve] of [[-7, 22, -2], [-3, 27, -1], [2, 26, 1], [6, 21, 2]]) {
    polygon([
      [x + dx, y - 59],
      [x + dx + 3, y - 59],
      [x + dx + 3 + curve, y - 59 + Math.floor(len * 0.6)],
      [x + dx + curve * 2, y - 59 + len],
      [x + dx - 1 + curve, y - 59 + Math.floor(len * 0.6)],
    ], dx % 2 === 0 ? edge : stone);
  }

  // Moss drapery over shoulders and plinth
  rect(x - 9, y - 77, 7, 5, moss);
  rect(x - 14, y - 55, 8, 5, moss);
  rect(x + 6, y - 16, 9, 6, moss);
}

function drawCultIdol(rect, polygon, x, y, time) {
  const pulse = 0.55 + 0.35 * Math.sin(time * 2.8);
  const orbGlow = `rgba(110, 244, 178, ${pulse.toFixed(2)})`;

  // Grand three-tier stepped stone pedestal with ceremonial cloth & cryptic runes
  rect(x - 24, y - 7, 48, 7, '#222a2e');
  rect(x - 23, y - 7, 46, 2, '#4c5e61');
  rect(x - 19, y - 15, 38, 8, '#2d393d');
  rect(x - 18, y - 15, 36, 2, '#5c7273');
  rect(x - 13, y - 26, 26, 11, '#36464a');
  rect(x - 14, y - 28, 28, 3, '#637a78');

  // Ceremonial purple cult cloth draped down pedestal center
  rect(x - 6, y - 26, 12, 19, '#57325c');
  rect(x - 4, y - 25, 8, 17, '#754478');
  rect(x - 2, y - 22, 4, 11, '#c69e59');

  // Eldritch jade-gold Lovecraftian idol seated upon the pedestal
  // Glow halo
  rect(x - 18, y - 72, 36, 38, 'rgba(72, 204, 148, 0.14)');
  // Folded dark wings behind idol
  polygon([[x - 5, y - 52], [x - 18, y - 66], [x - 14, y - 40]], '#2b4d44');
  polygon([[x + 5, y - 52], [x + 18, y - 66], [x + 14, y - 40]], '#2b4d44');
  // Squat horned-jade body
  rect(x - 9, y - 53, 18, 25, '#3b6e5c');
  rect(x - 8, y - 52, 16, 22, '#529177');
  rect(x - 6, y - 34, 12, 6, '#3b6e5c');
  // Idol head & radiant triple-slit eyes
  rect(x - 7, y - 69, 14, 17, '#3f7662');
  rect(x - 6, y - 71, 12, 15, '#62a889');
  rect(x - 5, y - 65, 3, 2, '#d8ffd2');
  rect(x + 2, y - 65, 3, 2, '#d8ffd2');
  rect(x - 1, y - 68, 2, 2, orbGlow);
  // Curling golden-jade idol tentacles
  for (const [dx, drop, sway] of [[-6, 14, -2], [-2, 17, -1], [2, 17, 1], [6, 14, 2]]) {
    polygon([
      [x + dx - 1, y - 56],
      [x + dx + 2, y - 56],
      [x + dx + 1 + sway, y - 56 + drop],
      [x + dx - 1 + sway, y - 56 + drop],
    ], '#c8b062');
  }
  // Pulsing eldritch orb held in claws
  rect(x - 4, y - 46, 8, 8, '#3f9c73');
  rect(x - 3, y - 45, 6, 6, orbGlow);
  rect(x - 1, y - 43, 2, 2, '#f2fff5');
}

function drawJungleBloom(rect, polygon, x, y, time) {
  const pulse = 0.55 + 0.3 * Math.sin(time * 2.7 + x * 0.17);
  const glow = `rgba(148, 250, 178, ${pulse.toFixed(2)})`;
  // Broad dark-emerald jungle cave leaves
  polygon([[x - 10, y], [x - 5, y - 6], [x - 1, y - 2]], '#265338');
  polygon([[x + 10, y], [x + 5, y - 6], [x + 1, y - 2]], '#265338');
  rect(x - 1, y - 14, 2, 14, '#3c7b4d');
  // Luminous bioluminescent petals & glowing stamen core
  polygon([[x - 8, y - 13], [x - 2, y - 20], [x, y - 12]], '#4ba66a');
  polygon([[x + 8, y - 13], [x + 2, y - 20], [x, y - 12]], '#4ba66a');
  polygon([[x - 5, y - 16], [x, y - 23], [x + 5, y - 16], [x, y - 12]], '#80e297');
  rect(x - 4, y - 20, 8, 8, 'rgba(122, 226, 148, 0.22)');
  rect(x - 2, y - 17, 4, 4, glow);
  rect(x - 1, y - 16, 2, 2, '#f1fff2');
}

function drawTempleBrazier(rect, polygon, x, y, time) {
  // Stepped obsidian-jade temple pedestal holding a roaring emerald flame bowl.
  rect(x - 10, y - 4, 20, 4, '#202928');
  rect(x - 9, y - 4, 18, 1, '#4c625a');
  rect(x - 6, y - 14, 12, 10, '#2c3936');
  rect(x - 5, y - 14, 3, 10, '#465c55');
  rect(x - 11, y - 19, 22, 5, '#364642');
  rect(x - 10, y - 19, 20, 2, '#c89e52');
  rect(x - 7, y - 21, 14, 2, '#222b29');
  const flicker = Math.round(Math.sin(time * 11 + x * 0.25) * 2);
  rect(x - 7, y - 34, 14, 14, 'rgba(98, 224, 152, 0.22)');
  polygon([[x - 6, y - 20], [x - 3, y - 33 - Math.max(0, flicker)], [x, y - 27], [x + 3, y - 35 + Math.min(0, flicker)], [x + 6, y - 20]], '#329666');
  polygon([[x - 4, y - 20], [x, y - 32 - flicker], [x + 4, y - 20]], '#75eb9d');
  rect(x - 2, y - 25, 4, 5, '#e8ffd8');
}

function drawTempleArch(rect, polygon, x, y, time) {
  // Grand stepped Mesoamerican-Eldritch temple doorway arch.
  const pulse = 0.5 + 0.35 * Math.sin(time * 2.2 + x * 0.1);
  const runeGlow = `rgba(116, 246, 178, ${pulse.toFixed(2)})`;
  for (const side of [-34, 22]) {
    rect(x + side - 2, y - 6, 16, 6, '#1f2826');
    rect(x + side, y - 64, 12, 58, '#2d3b37');
    rect(x + side, y - 64, 3, 58, '#4a6058');
    rect(x + side + 9, y - 64, 3, 58, '#1d2523');
    for (let band = -54; band <= -14; band += 13) {
      rect(x + side, y + band, 12, 2, '#1b2321');
      rect(x + side + 4, y + band - 5, 4, 3, '#c89e52');
    }
  }
  // Stepped corbelled lintel crown
  rect(x - 38, y - 72, 76, 9, '#2b3835');
  rect(x - 37, y - 72, 74, 2, '#536c63');
  rect(x - 30, y - 82, 60, 10, '#364642');
  rect(x - 28, y - 82, 56, 2, '#c89e52');
  polygon([[x - 20, y - 82], [x, y - 94], [x + 20, y - 82]], '#2c3936');
  // Glowing keystone tablet
  rect(x - 5, y - 79, 10, 11, '#1b2422');
  rect(x - 3, y - 77, 6, 7, runeGlow);
  rect(x - 1, y - 75, 2, 3, '#ebfff2');
  for (const side of [-1, 1]) {
    drawPennant(rect, x + side * 16, y - 64, time, side, '#24625b', '#153e40', '#d9ab58');
    for (let i = 1; i <= 3; i++) {
      const px = x + side * (6 + i * 6);
      rect(px - 2, y - 78, 4, 4, '#202e2a');
      rect(px - 1, y - 78, 2, 2, '#b68d49');
    }
    drawSeal(rect, x + side * 28, y - 68, '#162420', '#c89e52', runeGlow);
  }
}

function drawSerpentRelief(rect, polygon, x, y, time) {
  // Carved jade-and-gold serpent wall frieze mounted on temple stone.
  const pulse = 0.52 + 0.3 * Math.sin(time * 2.6 + x * 0.15);
  const eye = `rgba(122, 245, 178, ${pulse.toFixed(2)})`;
  rect(x - 15, y - 54, 30, 54, '#1c2422');
  rect(x - 14, y - 53, 28, 53, '#2d3c37');
  rect(x - 14, y - 53, 3, 53, '#4b6158');
  rect(x - 12, y - 50, 24, 46, '#232f2b');
  // Coiling serpent motif in tarnished gold & jade
  rect(x - 9, y - 44, 18, 4, '#b89249');
  rect(x - 9, y - 34, 18, 4, '#4c8c68');
  rect(x - 9, y - 24, 18, 4, '#b89249');
  rect(x - 9, y - 14, 18, 4, '#4c8c68');
  polygon([[x - 7, y - 47], [x, y - 51], [x + 7, y - 47], [x + 5, y - 41], [x - 5, y - 41]], '#589b72');
  rect(x - 4, y - 46, 2, 2, eye);
  rect(x + 2, y - 46, 2, 2, eye);
}

export function drawJungleBanyanHeart(rect, polygon, noise, x, ground, time = 0) {
  const scale = 1.45;
  const form = (points, color) => polygon(points.map(([dx, dy]) => [x + dx * scale, ground + dy * scale]), color);

  // Soft emerald mist shafts filtering down through the vaulted cavern roof.
  for (const [width, height, color] of [[155, 240, '#6ce09c0d'], [95, 200, '#9cf5b812']]) {
    polygon([
      [x - width, ground],
      [x + width, ground],
      [x + 42, ground - height],
      [x - 36, ground - height - 24],
    ], color);
  }

  // Deep anchoring root buttresses gripping into the lower cavern stone.
  for (const [dx, lean, depth] of [[-38, -28, 34], [-18, -10, 40], [10, 18, 38], [32, 32, 28]]) {
    form([
      [dx - 4, -8], [dx - 2, 10], [dx + lean * 0.55, depth * 0.65],
      [dx + lean, depth], [dx + lean * 0.65, depth * 0.6], [dx + 5, 10], [dx + 6, -10],
    ], '#483a2c');
    form([
      [dx - 2, -2], [dx, 10], [dx + lean * 0.55, depth * 0.65],
      [dx + lean * 0.6, depth * 0.6], [dx + 2, 8],
    ], '#6b533b');
  }

  // Lush overhead jungle canopy clusters gripping the vaulted ceiling.
  for (let i = 0; i < 48; i++) {
    const dx = (noise(i, 15) - 0.5) * 230;
    const dy = -126 - noise(i, 18) * 62 + Math.abs(dx) * 0.24;
    const radius = 12 + noise(i, 23) * 16;
    form([
      [dx - radius, dy],
      [dx - radius * 0.45, dy - radius * 0.7],
      [dx + radius * 0.5, dy - radius * 0.8],
      [dx + radius, dy - 2],
      [dx + radius * 0.6, dy + radius * 0.55],
      [dx - radius * 0.65, dy + radius * 0.65],
    ], ['#1f4d35', '#2b613e', '#387646', '#4a8b4d', '#62a454'][i % 5]);
  }

  // Braided central banyan trunks & dark hollows.
  form([
    [-58, 0], [-28, -10], [-14, -36], [-18, -82], [-30, -112], [-72, -142],
    [-46, -138], [-16, -116], [-6, -90], [-2, -158], [6, -168], [5, -126],
    [16, -104], [46, -132], [80, -140], [44, -120], [20, -82], [14, -34],
    [32, -10], [56, 0], [18, -6], [0, -22], [-20, -6],
  ], '#533f31');
  form([
    [-34, -4], [-18, -14], [-9, -38], [-11, -80], [-20, -102], [-38, -124],
    [-12, -108], [-1, -84], [2, -40], [-4, -16], [-18, -8],
  ], '#7d5f47');
  form([
    [5, -36], [7, -82], [14, -102], [44, -126], [28, -96], [15, -72], [12, -24],
  ], '#3a2d24');
  // Ground moss tufts & ancient emerald moss over root knees.
  form([[-36, -4], [-14, -15], [6, -11], [24, -7], [42, -3], [16, -4], [0, -9], [-18, -7]], '#4a7f43');

  // Swaying hanging jungle vines & glowing bioluminescent flowers under the canopy.
  for (let i = 0; i < 38; i++) {
    const dx = (noise(i, 61) - 0.5) * 224;
    const dy = -120 - noise(i, 64) * 54 + Math.abs(dx) * 0.24;
    const reach = 10 + noise(i, 67) * 28;
    const bend = Math.sin(time * 1.15 + i * 0.9) * 2.2;
    form(
      [[dx, dy - 1], [dx + 2.5, dy], [dx + bend + 1, dy + reach], [dx + bend - 0.8, dy + reach]],
      ['#3d7841', '#54964c', '#74b85b'][i % 3],
    );
    if (i % 5 === 0) {
      const tipX = x + (dx + bend) * scale;
      const tipY = ground + (dy + reach) * scale;
      rect(tipX - 2, tipY - 2, 5, 5, '#68e8a238');
      rect(tipX - 1, tipY - 1, 2, 2, '#9cf5b8');
    }
  }

  // Drifting golden-emerald cave fireflies around the banyan roots.
  for (let i = 0; i < 36; i++) {
    const dx = (noise(i, 29) - 0.5) * 340;
    const fy = -260 + noise(i, 33) * 245;
    const flyX = x + dx + Math.sin(time * 0.85 + i * 2.7) * 14;
    const flyY = ground + fy + Math.cos(time * 0.95 + i * 1.3) * 11;
    if (Math.sin(time * 1.8 + i * 2.3) > -0.35) {
      rect(flyX - 3, flyY - 3, 7, 7, '#82efb022');
      rect(flyX, flyY, i % 3 ? 1 : 2, 1, '#c4ffd8');
    }
  }
}

export function drawJungleCaveStructure(rect, polygon, structure, x, y, time = 0) {
  switch (structure.kind) {
    case 'native-torch':
      drawNativeTorch(rect, x, y, structure.floor, time);
      break;
    case 'bones':
      drawBones(rect, x, y);
      break;
    case 'scripture':
      drawScriptureTablet(rect, x, y, structure.floor, time);
      break;
    case 'temple-column':
      drawTempleColumn(rect, x, y, structure.floor);
      break;
    case 'tentacle-statue':
      drawTentacleStatue(rect, polygon, x, y, time);
      break;
    case 'cult-idol':
      drawCultIdol(rect, polygon, x, y, time);
      break;
    case 'jungle-bloom':
      drawJungleBloom(rect, polygon, x, y, time);
      break;
    case 'temple-brazier':
      drawTempleBrazier(rect, polygon, x, y, time);
      break;
    case 'temple-arch':
      drawTempleArch(rect, polygon, x, y, time);
      break;
    case 'serpent-relief':
      drawSerpentRelief(rect, polygon, x, y, time);
      break;
  }
}
