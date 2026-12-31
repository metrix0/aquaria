import { CITY_SHOPS, MARBLE_CITY_ZONE } from '../world/marble-city.js';
import { TILE, WEST_EXTENSION, ISLAND_CAVE, JUNGLE_ISLAND, JUNGLE_CAVE, SPAWN, WATER_ROW, groundAt } from '../world/generation.js';
import { GATEKEEPER_ARENA, ROOT_GROVE, groveFloor } from '../world/island-cave.js';
import { DESERT, ISLETS, OASES, PYRAMIDS } from '../world/western-reaches.js';
import { wreckColumn, wreckRow } from '../world/shipwreck.js';
import { CORAL_DIALS } from '../world/ocean-layout.js';
import { OVERWORLD_ZONE, WATER_TEMPLE_ZONE } from '../world/water-temple-interior.js';
import { worldCols, worldRows, worldTopRow } from '../world.js';
import { collides, PLAYER_SIZE } from './player.js';
import { transitionZone } from './simulation.js';
import { KRAKEN_RAFTS, raftReturnTime } from './kraken-rafts.js';
import { CITY_GATES } from './city-gates.js';
import { toggleRaftHelm } from './raft.js';

const eastGate = CITY_GATES[1];
const grove = ROOT_GROVE.column + 5;
const surface = column => ({ column, floor: groundAt(column + WEST_EXTENSION) });

export const TELEPORT_DESTINATIONS = Object.freeze([
  { key: '1', id: 'undergrounds', name: 'Undergrounds', zone: OVERWORLD_ZONE, column: GATEKEEPER_ARENA.left + 11, floor: GATEKEEPER_ARENA.floor },
  { key: '2', id: 'cave-1', name: 'Cave 1', zone: OVERWORLD_ZONE, column: ISLAND_CAVE.camp, floor: ISLAND_CAVE.campFloor },
  { key: '3', id: 'mermaid-puzzle', name: 'Mermaid Puzzle', zone: OVERWORLD_ZONE, column: CORAL_DIALS[2].column, row: CORAL_DIALS[2].row },
  { key: '4', id: 'statues', name: 'Statues', zone: WATER_TEMPLE_ZONE },
  { key: '5', id: 'jungle', name: 'Jungle Island', zone: OVERWORLD_ZONE, column: JUNGLE_ISLAND.center - 4, floor: JUNGLE_ISLAND.floor },
  { key: '6', id: 'jungle-temple', name: 'Jungle Temple', zone: OVERWORLD_ZONE, column: JUNGLE_CAVE.center, floor: JUNGLE_CAVE.templeVestibuleFloor },
  { key: '7', id: 'kraken', name: 'Kraken', zone: OVERWORLD_ZONE },
  { key: '8', id: 'starting-island', name: 'Starting Island', zone: OVERWORLD_ZONE },
  { key: '9', id: 'desert', name: 'Great Desert', zone: OVERWORLD_ZONE, ...surface(DESERT.east - 20) },
  { key: '0', id: 'marble-city', name: 'Marble City', zone: OVERWORLD_ZONE, ...surface(DESERT.market - 2) },
  { key: 'G', id: 'city-gate', name: 'City Gate', zone: OVERWORLD_ZONE, column: eastGate.tx - WEST_EXTENSION + 2, floor: eastGate.y / TILE },
  { key: 'O', id: 'oasis', name: 'Oasis', zone: OVERWORLD_ZONE, ...surface(OASES[2] + 15) },
  { key: 'W', id: 'west-pyramid', name: 'West Pyramid', zone: OVERWORLD_ZONE, column: PYRAMIDS[0] + 21, floor: 44 },
  { key: 'E', id: 'east-pyramid', name: 'East Pyramid', zone: OVERWORLD_ZONE, column: PYRAMIDS[1] + 21, floor: 44 },
  { key: 'P', id: 'pyramid-entrance', name: 'Pyramid Entrance', zone: OVERWORLD_ZONE, ...surface(PYRAMIDS[1] + 20) },
  { key: 'B', id: 'buried-ship', name: 'Buried Ship', zone: OVERWORLD_ZONE, column: DESERT.wreck + 4, floor: 39 },
  { key: 'R', id: 'root-grove', name: 'Root Grove', zone: OVERWORLD_ZONE, column: grove, floor: groveFloor(grove) },
  { key: 'S', id: 'sunken-ship', name: 'Sunken Ship', zone: OVERWORLD_ZONE, column: wreckColumn(31), floor: wreckRow(7) },
  { key: 'L', id: 'leviathan-bell', name: 'Leviathan Bell', zone: OVERWORLD_ZONE },
  { key: 'U', id: 'upper-city', name: 'Terraces (preview)', zone: MARBLE_CITY_ZONE },
  { key: 'I', id: 'open-ocean', name: 'Open Ocean', zone: OVERWORLD_ZONE, column: ISLETS[0], row: WATER_ROW },
]);

function safePosition(world, x, y) {
  // Find nearby open space if a player has built over the intended arrival point.
  const height = PLAYER_SIZE.height;
  for (let radius = 0; radius <= 4; radius++) {
    for (let dy = -radius; dy <= radius; dy++) for (let dx = -radius; dx <= radius; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== radius) continue;
      const px = x + dx * TILE, py = y + dy * TILE;
      if (px < PLAYER_SIZE.width || px > worldCols(world) * TILE - PLAYER_SIZE.width || py < worldTopRow(world) * TILE || py + height > worldRows(world) * TILE) continue;
      if (!collides(world, px, py, height)) return { x: px, y: py, height };
    }
  }
  return null;
}

export function teleportPlayer(game, id) {
  const destination = TELEPORT_DESTINATIONS.find(entry => entry.id === id);
  if (!destination || game.player.downed || game.world.statueAwakening) return false;
  const world = game.worlds[destination.zone];
  if (!world) return false;
  let position;
  if (id === 'upper-city') {
    const trader = CITY_SHOPS.find(s => s.shop === 'trader');
    position = safePosition(world, trader.x - TILE, trader.floor * TILE - PLAYER_SIZE.height);
  } else if (id === 'starting-island') {
    position = safePosition(world, SPAWN.x, SPAWN.y);
  } else if (id === 'leviathan-bell') {
    const bell = world.items.find(item => item.id === id);
    if (!bell) return false;
    position = safePosition(world, bell.x, bell.y - PLAYER_SIZE.height / 2);
  } else if (id === 'kraken') {
    const boss = world.mobs.find(m => m.id === 'kraken-east' && m.health > 0);
    if (!boss) return false;
    // Prefer the wide western raft. Never teleport into a pending smash.
    for (const index of [1, 2, 0, 3, 4, 5]) {
      const raft = KRAKEN_RAFTS[index];
      if (raftReturnTime(boss, raft) || boss.breakTarget === index) continue;
      position = safePosition(world, raft.x, raft.top - PLAYER_SIZE.height);
      if (position) break;
    }
  } else {
    const focal = destination.zone === WATER_TEMPLE_ZONE && world.items.find(item => item.kind === 'temple-sign' || item.kind === 'class-statue');
    const x = focal ? focal.x - 2 * TILE : (destination.column + WEST_EXTENSION + .5) * TILE;
    const y = focal ? focal.floor * TILE - PLAYER_SIZE.height
      : destination.floor != null ? destination.floor * TILE - PLAYER_SIZE.height
      : (destination.row + .5) * TILE - PLAYER_SIZE.height / 2;
    position = safePosition(world, x, y);
  }
  if (!position) return false;
  const flying = Boolean(game.player.flightOrigin);
  // Release the wheel in the source world before it can pull us back next frame.
  if (game.player.isSailingOnRaft) toggleRaftHelm(game);
  if (game.zone !== destination.zone && !transitionZone(game, destination.zone)) return false;
  const { player } = game;
  const overworld = game.worlds[OVERWORLD_ZONE];
  overworld.cityPassage = null;
  delete player.festivalAge;
  player.cityLift = null;
  // Teleporting isn't a crossing of the Kraken's boundary. Drop any forced
  // return still tied to this diver, leaving other players' grabs alone.
  if (overworld.gatekeeperGrab) {
    const keeper = overworld.mobs.find(m => m.kind === 'gatekeeper' && !m.testSpawn);
    if (keeper?.netTarget === player.netPeerId) overworld.gatekeeperGrab = null;
  }
  const kraken = overworld.mobs.find(m => m.id === 'kraken-east');
  if (kraken) {
    if (world === overworld) kraken.lastPlayerX = position.x;
    if (kraken.devour && kraken.devour.peer === player.netPeerId) kraken.devour = null;
  }
  Object.assign(player, position, {
    dx: 0, dy: 0, fallDistance: 0, grounded: false, jumpGrace: 0,
    canShortenJump: false, waterJump: false, climb: null, climbJump: false, hook: null,
    onRaft: false, raftId: null, crawling: false,
    flightOrigin: flying ? { ...position } : null,
  });
  game.attack = null;
  game.bowDraw = null;
  game.morningstarDraw = null;
  game.dirty = true;
  return true;
}
