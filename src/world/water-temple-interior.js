import { MATERIAL } from '../content.js';
import { STARTER_CLASS_IDS, STARTER_CLASSES } from '../starter-classes.js';
import { TILE, WEST_EXTENSION } from './generation.js';
import { waterTempleDoorBounds } from './water-temple.js';

export const OVERWORLD_ZONE = 'overworld';
export const WATER_TEMPLE_ZONE = 'water-temple';

export const WATER_TEMPLE_INTERIOR = Object.freeze({
  mainRoomCols: 46,
  gateCol: 42,
  gateWidthTiles: 2,
  gateTopRow: 78,
  gateHeightTiles: 6,
  corridorCols: 28,
  coliseumGateCol: 72,
  coliseumStartCol: 74,
  coliseumCols: 54,
  coliseumExitGateCol: 128,
  corridor2StartCol: 130,
  corridor2Cols: 20,
  pistonRoomStartCol: 150,
  pistonRoomCols: 30,
  pistonLeftCol: 161,
  pistonWidthTiles: 8,
  upperFloorRow: 20,
  lowerRowOffset: 64,
  wallCols: 4,
  cols: 184,
  rows: 90,
  waterRow: 90,
  lowerFloorRow: 84,
  exitColumn: 7,
  exitDoorWidthTiles: 4,
  exitDoorHeightTiles: 6,
});

function fillRect(grid, cols, left, top, right, bottom, material) {
  for (let ty = top; ty <= bottom; ty++) {
    for (let tx = left; tx <= right; tx++) {
      grid[ty * cols + tx] = material;
    }
  }
}

/** Return the overworld main door entry descriptor for the Water Temple. */
export function createOverworldTempleDoors(westExtension = WEST_EXTENSION) {
  const bounds = waterTempleDoorBounds(westExtension);
  return [
    {
      id: 'water-temple-main-door',
      kind: 'temple-door',
      targetZone: WATER_TEMPLE_ZONE,
      name: 'Water Temple',
      prompt: 'Enter Water Temple',
      tx: bounds.tx,
      floor: bounds.floor,
      x: bounds.x + bounds.width / 2,
      y: bounds.floor * TILE - 16,
      bounds,
    },
  ];
}

export const STATUE_AWAKEN_SECONDS = 1.65;
export const SIGN_PART_1_DELAY_SECONDS = 1.2;
export const SIGN_PART_2_DELAY_SECONDS = 3.8;
export const SIGN_AWAKEN_SECONDS = 5.4;
export const TEMPLE_GATE_OPEN_SECONDS = 1.4;
export const COLISEUM_PISTON_SECONDS = 4.6;
export const COLISEUM_TRIAL_TORCH_SECONDS = 1.1;
export const COLISEUM_TRIAL_WARDEN_DELAY = 1.35;
export const COLISEUM_TRIAL_AWAKEN_SECONDS = 2.2;
const unit = value => Math.max(0, Math.min(1, value));
export function createColiseumTrial() {
  return {
    status: 'idle',
    elapsed: 0,
    torchesLit: false,
    wardenLit: false,
    wardenSpawned: false,
    wardenDefeated: false,
    wayfarerLit: false,
    wayfarerSpawned: false,
    wayfarerDefeated: false,
    scholarLit: false,
    scholarSpawned: false,
    scholarDefeated: false,
  };
}
export function coliseumLightLevel(world) {
  const trial = world?.coliseumTrial;
  if (!trial || trial.status === 'idle') return 0;
  if (trial.torchesLit || trial.status === 'active') return 1;
  return unit(trial.elapsed / COLISEUM_TRIAL_TORCH_SECONDS);
}
export function coliseumSymbolLevel(world, symbolId) {
  const trial = world?.coliseumTrial;
  if (!trial || trial.status === 'idle') return 0;
  if (symbolId === 'wayfarer') return trial.wayfarerLit || trial.wardenDefeated ? 1 : 0;
  if (symbolId === 'scholar') return trial.scholarLit || trial.wayfarerDefeated ? 1 : 0;
  if (symbolId !== 'warden') return 0;
  if (trial.wardenLit || trial.status === 'active') return 1;
  if (trial.elapsed < COLISEUM_TRIAL_WARDEN_DELAY) return 0;
  return unit((trial.elapsed - COLISEUM_TRIAL_WARDEN_DELAY) / (COLISEUM_TRIAL_AWAKEN_SECONDS - COLISEUM_TRIAL_WARDEN_DELAY));
}
// All fixtures ignite outward from the central ancient sign or chosen statue during awakening.
export function sanctuaryLightLevel(world) {
  if (world.sanctuaryLit) return 1;
  if (world.signAwakening) {
    return unit((world.signAwakening.elapsed - SIGN_PART_2_DELAY_SECONDS) / (SIGN_AWAKEN_SECONDS - SIGN_PART_2_DELAY_SECONDS));
  }
  return unit(((world.statueAwakening?.elapsed ?? 0) / STATUE_AWAKEN_SECONDS - .18) / .72);
}

/** Full-temple ambient illumination once False Scholar is defeated and the right coliseum gate opens. */
export function templeVictoryLightLevel(world) {
  if (!world?.coliseumTrial?.scholarDefeated) return 0;
  const gate = world.coliseumExitGate;
  if (!gate || gate.status === 'closed') return 0;
  if (gate.status === 'open') return 1;
  return unit(gate.progress ?? 0);
}
export function sanctuaryBrazierLevel(world, tx) {
  if (tx >= WATER_TEMPLE_INTERIOR.corridor2StartCol) {
    const eGate = world?.coliseumExitGate;
    if (!eGate || eGate.status === 'closed') return 0;
    if (eGate.status === 'open') return 1;
    const dist = Math.min(1, Math.max(0, (tx - WATER_TEMPLE_INTERIOR.corridor2StartCol) / Math.max(1, WATER_TEMPLE_INTERIOR.cols - WATER_TEMPLE_INTERIOR.corridor2StartCol)));
    return unit((eGate.progress - dist * 0.35) / 0.55);
  }
  if (tx >= WATER_TEMPLE_INTERIOR.coliseumStartCol) {
    const trial = world?.coliseumTrial;
    if (!trial || trial.status === 'idle') return 0;
    if (trial.torchesLit || trial.status === 'active') return 1;
    const center = WATER_TEMPLE_INTERIOR.coliseumStartCol + WATER_TEMPLE_INTERIOR.coliseumCols / 2;
    const dist = Math.abs(tx - center) / (WATER_TEMPLE_INTERIOR.coliseumCols / 2);
    return unit((trial.elapsed - dist * 0.4) / 0.65);
  }
  if (world.sanctuaryLit) return 1;
  if (world.signAwakening) {
    const afterPart2 = world.signAwakening.elapsed - SIGN_PART_2_DELAY_SECONDS;
    if (afterPart2 <= 0) return 0;
    const distance = Math.abs(tx - TEMPLE_ANCIENT_SIGN.column);
    const delay = (distance / Math.max(1, WATER_TEMPLE_INTERIOR.mainRoomCols / 2)) * 0.85;
    return unit((afterPart2 - delay) / 0.6);
  }
  const state = world.statueAwakening;
  if (!state) return 0;
  const statue = world.items.find(item => item.id === state.id);
  const delay = Math.abs(tx - (statue?.column ?? tx)) / WATER_TEMPLE_INTERIOR.mainRoomCols * .65;
  return unit((state.elapsed / STATUE_AWAKEN_SECONDS - .12 - delay) / .32);
}

export function createTempleGate(tx = WATER_TEMPLE_INTERIOR.gateCol, id = 'water-temple-right-gate') {
  return {
    id,
    tx,
    widthTiles: WATER_TEMPLE_INTERIOR.gateWidthTiles,
    topRow: WATER_TEMPLE_INTERIOR.gateTopRow,
    heightTiles: WATER_TEMPLE_INTERIOR.gateHeightTiles,
    floor: WATER_TEMPLE_INTERIOR.lowerFloorRow,
    status: 'closed',
    elapsed: 0,
    progress: 0,
  };
}

export function createColiseumPiston() {
  return {
    id: 'coliseum-piston',
    tx: WATER_TEMPLE_INTERIOR.pistonLeftCol,
    widthTiles: WATER_TEMPLE_INTERIOR.pistonWidthTiles,
    bottomFloor: WATER_TEMPLE_INTERIOR.lowerFloorRow,
    topFloor: WATER_TEMPLE_INTERIOR.upperFloorRow,
    status: 'idle',
    elapsed: 0,
    windup: 0,
    progress: 0,
    riding: false,
    y: WATER_TEMPLE_INTERIOR.lowerFloorRow * TILE,
  };
}

export function createColiseumPedestal() {
  const centerCol = WATER_TEMPLE_INTERIOR.coliseumStartCol + WATER_TEMPLE_INTERIOR.coliseumCols / 2;
  const floor = WATER_TEMPLE_INTERIOR.lowerFloorRow;
  const x = centerCol * TILE;
  return {
    id: 'coliseum-pedestal',
    kind: 'coliseum-pedestal',
    name: 'Ancient Pedestal',
    prompt: 'Begin trial',
    column: centerCol,
    floor,
    x,
    y: floor * TILE - 20,
    bounds: {
      x: x - 22,
      y: floor * TILE - 44,
      width: 44,
      height: 44,
    },
  };
}

export const PISTON_HELM_OFFSET_Y = 24;
export const PISTON_HELM_SIZE = 34;

export function syncPistonHelm(helm, pistonY) {
  if (!helm) return;
  const y = pistonY - PISTON_HELM_OFFSET_Y;
  const half = PISTON_HELM_SIZE * 0.5;
  helm.y = y;
  helm.bounds = {
    x: helm.x - half,
    y: y - half,
    width: PISTON_HELM_SIZE,
    height: PISTON_HELM_SIZE,
  };
}

export function createPistonHelm() {
  const floor = WATER_TEMPLE_INTERIOR.lowerFloorRow;
  const column = WATER_TEMPLE_INTERIOR.pistonLeftCol + WATER_TEMPLE_INTERIOR.pistonWidthTiles - 1.25;
  const x = column * TILE;
  const helm = {
    id: 'temple-piston-helm',
    kind: 'piston-helm',
    name: 'Ancient Stone Helm',
    prompt: 'Spin ancient helm',
    column,
    floor,
    x,
    y: floor * TILE - PISTON_HELM_OFFSET_Y,
    angle: 0,
    spinSpeed: 0,
    bounds: null,
  };
  syncPistonHelm(helm, floor * TILE);
  return helm;
}

export function isTempleGateSolidAt(world, tx, ty) {
  if (!world?.templeGate && !world?.coliseumGate && !world?.coliseumExitGate && !world?.coliseumPiston) return false;
  for (const gate of [world?.templeGate, world?.coliseumGate, world?.coliseumExitGate]) {
    if (!gate || gate.status === 'open') continue;
    if (
      tx >= gate.tx && tx < gate.tx + gate.widthTiles &&
      ty >= gate.topRow && ty < gate.topRow + gate.heightTiles
    ) {
      return true;
    }
  }
  const piston = world?.coliseumPiston;
  if (piston && tx >= piston.tx && tx < piston.tx + piston.widthTiles) {
    if (piston.status === 'idle' && ty === piston.bottomFloor) return true;
    if (piston.status === 'raised' && ty === piston.topFloor) return true;
  }
  return false;
}
// Statue including pedestal: 68 px, versus 23 px for a standing player.
export const CLASS_STATUE_HEIGHT = 68;
export const CLASS_STATUE_HALF_WIDTH = 26;
export const CLASS_STATUES = Object.freeze(STARTER_CLASS_IDS.map((classId, index) => {
  const centerCol = WATER_TEMPLE_INTERIOR.pistonRoomStartCol + WATER_TEMPLE_INTERIOR.pistonRoomCols / 2;
  const column = [centerCol - 8, centerCol, centerCol + 8][index];
  const floor = WATER_TEMPLE_INTERIOR.upperFloorRow;
  const def = STARTER_CLASSES[classId];
  return Object.freeze({
    id: 'class-statue-' + classId, kind: 'class-statue', classId,
    name: def.name, accent: def.accent, column, floor,
    x: column * TILE, y: floor * TILE - 16,
    bounds: Object.freeze({ x: column * TILE - CLASS_STATUE_HALF_WIDTH, y: floor * TILE - CLASS_STATUE_HEIGHT, width: CLASS_STATUE_HALF_WIDTH * 2, height: CLASS_STATUE_HEIGHT }),
  });
}));

export function createTempleTelescope() {
  const column = WATER_TEMPLE_INTERIOR.pistonRoomStartCol + WATER_TEMPLE_INTERIOR.pistonRoomCols - 2.5;
  const floor = WATER_TEMPLE_INTERIOR.upperFloorRow;
  const x = column * TILE;
  const floorY = floor * TILE;
  return {
    id: 'temple-telescope',
    kind: 'telescope',
    name: 'Ocean Telescope',
    prompt: 'Look through telescope',
    column,
    floor,
    x,
    y: floorY - 30,
    bounds: {
      x: x - 20,
      y: floorY - 52,
      width: 40,
      height: 52,
    },
  };
}

export const TEMPLE_SIGN_PART_1 = 'THOSE WHO DENY THE ANCIENT POWER';
export const TEMPLE_SIGN_PART_2 = 'ARE FATED TO OBLIVION';
export const TEMPLE_SIGN_TEXT = `${TEMPLE_SIGN_PART_1} ${TEMPLE_SIGN_PART_2}`;
export const TEMPLE_ANCIENT_SIGN = Object.freeze({
  id: 'water-temple-ancient-sign',
  kind: 'temple-sign',
  name: 'Ancient Sign',
  prompt: 'Read ancient sign',
  inscription: TEMPLE_SIGN_TEXT,
  column: 24,
  floor: WATER_TEMPLE_INTERIOR.lowerFloorRow,
  x: (24 + 0.5) * TILE,
  y: WATER_TEMPLE_INTERIOR.lowerFloorRow * TILE - 16,
  bounds: Object.freeze({
    x: (24 + 0.5) * TILE - 76,
    y: WATER_TEMPLE_INTERIOR.lowerFloorRow * TILE - 92,
    width: 152,
    height: 92,
  }),
});

export const COLISEUM_PEDESTAL = Object.freeze(createColiseumPedestal());
export const PISTON_HELM = Object.freeze(createPistonHelm());

/** Multi-stage temple interior: first room, corridor, Coliseum, second corridor, small piston chamber, and Upper Class Sanctuary. */
export function createWaterTempleWorld() {
  const {
    mainRoomCols, gateCol, gateTopRow,
    coliseumGateCol, coliseumStartCol, coliseumCols,
    coliseumExitGateCol, pistonRoomStartCol, pistonRoomCols,
    pistonLeftCol, pistonWidthTiles, upperFloorRow, lowerRowOffset,
    cols, rows, waterRow, lowerFloorRow, exitColumn,
  } = WATER_TEMPLE_INTERIOR;
  const pistonRoomEndCol = pistonRoomStartCol + pistonRoomCols;
  const pistonRightCol = pistonLeftCol + pistonWidthTiles - 1;
  const grid = new Uint8Array(cols * rows);
  const flooded = new Uint8Array(cols * rows);
  // Top ceiling and solid ground floor across the full length
  fillRect(grid, cols, 0, 0, cols - 1, 2, MATERIAL.stone);
  fillRect(grid, cols, 0, lowerFloorRow, cols - 1, rows - 1, MATERIAL.stone);
  // Solid stone ceiling mass above the lower chambers up to the Upper Class Chamber (pistonRoomStartCol..pistonRoomEndCol).
  fillRect(grid, cols, 0, 0, pistonRoomStartCol - 1, lowerRowOffset + 2, MATERIAL.stone);
  fillRect(grid, cols, pistonRoomEndCol, 0, cols - 1, rows - 1, MATERIAL.stone);
  // Upper Class Chamber floor slab (rows upperFloorRow..lowerRowOffset+2) with central piston shaft gap (pistonLeftCol..pistonRightCol).
  fillRect(grid, cols, pistonRoomStartCol, upperFloorRow, pistonLeftCol - 1, lowerRowOffset + 2, MATERIAL.stone);
  fillRect(grid, cols, pistonRightCol + 1, upperFloorRow, pistonRoomEndCol - 1, lowerRowOffset + 2, MATERIAL.stone);
  // Recessed piston pit beneath the small piston room floor (piston slab fills row lowerFloorRow when idle).
  fillRect(grid, cols, pistonLeftCol, lowerFloorRow, pistonRightCol, lowerFloorRow + 2, MATERIAL.air);

  // Outer west wall, first gate lintel + corridor ceiling, and second gate lintel + second corridor ceiling.
  fillRect(grid, cols, 0, 0, 3, rows - 1, MATERIAL.stone);
  fillRect(grid, cols, gateCol, lowerRowOffset, coliseumStartCol - 1, gateTopRow - 1, MATERIAL.stone);
  fillRect(grid, cols, coliseumExitGateCol, lowerRowOffset, pistonRoomStartCol - 1, gateTopRow - 1, MATERIAL.stone);

  // Lower main chamber & Coliseum vaulted stone shoulders (Coliseum roof stays fully sealed above).
  for (let i = 0; i < 5; i++) {
    fillRect(grid, cols, 4 + i * 2, lowerRowOffset + 3, 5 + i * 2, lowerRowOffset + 7 - i, MATERIAL.stone);
    fillRect(grid, cols, mainRoomCols - 6 - i * 2, lowerRowOffset + 3, mainRoomCols - 5 - i * 2, lowerRowOffset + 7 - i, MATERIAL.stone);
  }
  const coliseumEndCol = coliseumStartCol + coliseumCols;
  for (let i = 0; i < 6; i++) {
    fillRect(grid, cols, coliseumStartCol + i * 2, lowerRowOffset + 3, coliseumStartCol + 1 + i * 2, lowerRowOffset + 8 - i, MATERIAL.stone);
    fillRect(grid, cols, coliseumEndCol - 2 - i * 2, lowerRowOffset + 3, coliseumEndCol - 1 - i * 2, lowerRowOffset + 8 - i, MATERIAL.stone);
  }
  // Small piston chamber lower ceiling shoulders flanking the shaft opening.
  for (let i = 0; i < 4; i++) {
    fillRect(grid, cols, pistonRoomStartCol + i * 2, lowerRowOffset + 3, pistonRoomStartCol + 1 + i * 2, lowerRowOffset + 6 - i, MATERIAL.stone);
    fillRect(grid, cols, pistonRoomEndCol - 2 - i * 2, lowerRowOffset + 3, pistonRoomEndCol - 1 - i * 2, lowerRowOffset + 6 - i, MATERIAL.stone);
  }
  // Upper Class Chamber vaulted stone shoulders.
  for (let i = 0; i < 4; i++) {
    fillRect(grid, cols, pistonRoomStartCol + i * 2, 3, pistonRoomStartCol + 1 + i * 2, 6 - i, MATERIAL.stone);
    fillRect(grid, cols, pistonRoomEndCol - 2 - i * 2, 3, pistonRoomEndCol - 1 - i * 2, 6 - i, MATERIAL.stone);
  }

  const width = WATER_TEMPLE_INTERIOR.exitDoorWidthTiles * TILE;
  const height = WATER_TEMPLE_INTERIOR.exitDoorHeightTiles * TILE;
  const exitX = (exitColumn + .5) * TILE;
  const exitBounds = { tx: exitColumn, floor: lowerFloorRow,
    x: exitX - width / 2, y: lowerFloorRow * TILE - height, width, height };
  const colPedestal = createColiseumPedestal();
  const pistonHelm = createPistonHelm();
  const telescope = createTempleTelescope();
  return {
    zone: WATER_TEMPLE_ZONE, cols, rows, waterRow, immutableTerrain: true, grid, flooded,
    items: [TEMPLE_ANCIENT_SIGN, colPedestal, pistonHelm, telescope, ...CLASS_STATUES],
    templeDoors: [{ id: 'water-temple-exit-door', kind: 'temple-door', targetZone: OVERWORLD_ZONE,
      name: 'Water Temple Exit', prompt: 'Exit Water Temple', tx: exitColumn, floor: lowerFloorRow,
      x: exitX, y: lowerFloorRow * TILE - 16, bounds: exitBounds }],
    templeGate: createTempleGate(gateCol, 'water-temple-right-gate'),
    coliseumGate: createTempleGate(coliseumGateCol, 'water-temple-coliseum-gate'),
    coliseumExitGate: createTempleGate(coliseumExitGateCol, 'water-temple-coliseum-exit-gate'),
    coliseumPiston: createColiseumPiston(),
    coliseumTrial: createColiseumTrial(),
    braziers: [11, 17, 32, 36, 51, 61, 79, 93, 109, 122, 136, 144, 154, 175].map(tx => ({ tx, floor: lowerFloorRow, main: true })),
    statueAwakening: null, signAwakening: null, sanctuaryLit: false, signActivated: false,
    trees: [], caveMushrooms: [], doors: new Map(), tent: null, mobs: [],
    caveTraps: [], caveClimbs: [], caveStructures: [], mineDecks: [], projectiles: [], vents: [],
    fixtureIds: new Set([TEMPLE_ANCIENT_SIGN.id, colPedestal.id, pistonHelm.id, telescope.id, ...CLASS_STATUES.map(s => s.id)]),
    harvested: new Set(), pendingWreckLoot: new Map(), chunks: new Map(), edits: new Map(), recentChunk: null,
    spawnPoint: { x: (exitColumn + 4) * TILE, floorY: lowerFloorRow * TILE, facing: 1 },
  };
}
