import { EAST_SHIFT } from './ocean-layout.js';

const CENTER = 450 + EAST_SHIFT;

export const JUNGLE_ISLAND = Object.freeze({
  center: CENTER,
  halfWidth: 112,
  villageStart: CENTER - 20,
  villageEnd: CENTER + 18,
  westVillageCenter: CENTER - 72,
  eastCitadelCenter: CENTER + 70,
  floor: 11,
});

export function jungleIslandSurface(x) {
  const d = x - JUNGLE_ISLAND.center;
  if (d < -93) return 15 + Math.floor((-94 - d) * 1.6);
  if (d < -88) return 10 + Math.ceil((-88 - d) * 0.8);
  if (d <= -56) return 10;
  if (d <= -49) return 10;
  if (d <= -43) return 9;
  if (d <= -35) return 8;
  if (d <= -29) return 9;
  if (d <= -24) return 10;
  if (d <= 18) return JUNGLE_ISLAND.floor;
  if (d <= 24) return 10;
  if (d <= 31) return 9;
  if (d <= 37) return 8;
  if (d <= 43) return 7;
  if (d <= 48) return 8;
  if (d <= 52) return 9;
  if (d <= 88) return 10;
  if (d <= 95) return 9;
  if (d <= 98) return 10;
  if (d <= 101) return 12;
  if (d <= 103) return 14;
  return 15 + Math.floor((d - 104) * 1.7);
}

// [column, height, direction] — 34 towering tropical trees spanning beaches, villages, and highland ridges.
export const jungleTreeSpecs = [
  // West coast & hunting camp fringe
  [-92, 74, -1], [-88, 92, 1], [-83, 84, -1], [-66, 86, 1], [-57, 94, -1],
  // Deep Jungle Western Canopy Ridge
  [-53, 102, 1], [-48, 112, -1], [-44, 96, 1], [-37, 116, -1], [-32, 106, 1], [-26, 98, -1],
  // Central Native Village & Sinkhole Plaza
  [-22, 88, 1], [-14, 94, -1], [-4, 86, 1], [6, 98, -1], [15, 90, 1], [19, 96, -1],
  // Deep Jungle Eastern Highland
  [23, 106, 1], [27, 114, -1], [34, 108, 1], [37, 118, -1], [44, 110, 1], [49, 102, -1], [52, 96, 1],
  // East Tribal Citadel
  [57, 90, -1], [67, 96, 1], [77, 88, -1], [86, 94, 1],
  // Eastern Cliffside Overlook
  [90, 104, -1], [96, 92, 1], [99, 82, -1], [102, 72, 1], [-76, 80, -1], [29, 94, 1],
].map(([offset, height, direction]) => [CENTER + offset, height, direction]);

const structure = (id, kind, offset) => {
  const column = CENTER + offset;
  return [id, kind, column, jungleIslandSurface(column)];
};

// [id, kind, column, floor]
export const jungleVillageStructures = [
  // West Hunting Camp ("Shore Camp")
  structure('west-camp-totem', 'totem', -86),
  structure('west-camp-watchtower', 'watchtower', -81),
  structure('west-camp-hut-west', 'hut', -75),
  structure('west-camp-rack', 'spear-rack', -70),
  structure('west-camp-campfire', 'campfire', -66),
  structure('west-camp-hut-east', 'hut', -61),
  structure('west-camp-palisade', 'palisade', -56),
  // Western Deep Jungle Ridge
  structure('west-ridge-monolith', 'jungle-monolith', -40),
  structure('west-ridge-totem', 'totem', -30),
  // Central Native Village & Sinkhole Clearing (campfire at center + 4 preserves lighting anchor)
  structure('village-totem-west', 'totem', -20),
  structure('village-hut-west', 'hut', -16),
  structure('village-hut-chief', 'chief-hut', -10),
  structure('village-rack', 'spear-rack', -5),
  structure('village-sinkhole-shrine', 'sinkhole-shrine', 0),
  structure('village-campfire', 'campfire', 4),
  structure('village-hut-east', 'hut', 10),
  structure('village-totem-east', 'totem', 16),
  // Eastern Deep Jungle Highland
  structure('east-highland-monolith-west', 'jungle-monolith', 28),
  structure('east-highland-watchtower', 'watchtower', 40),
  structure('east-highland-monolith-east', 'jungle-monolith', 48),
  // East Tribal Citadel ("High Chief's Village")
  structure('citadel-palisade', 'palisade', 54),
  structure('citadel-watchtower', 'watchtower', 59),
  structure('citadel-hut-west', 'hut', 64),
  structure('citadel-war-drum', 'war-drum', 69),
  structure('citadel-chief-hut', 'chief-hut', 74),
  structure('citadel-campfire', 'campfire', 79),
  structure('citadel-hut-east', 'hut', 84),
  structure('citadel-totem', 'totem', 87),
  // Eastern Cliffside Overlook
  structure('east-overlook-monolith', 'jungle-monolith', 92),
];

export const jungleVillageCache = {
  id: 'jungle-village-cache',
  name: 'Village supply chest',
  column: CENTER - 3,
  floor: jungleIslandSurface(CENTER - 3),
  resource: 'cobalt',
  amount: 6,
  bonusLoot: [{ id: 'poison-arrow', count: 8 }],
};

export const jungleVillageCaches = [
  jungleVillageCache,
  {
    id: 'jungle-west-camp-cache',
    name: 'Hunting camp stash',
    column: CENTER - 72,
    floor: jungleIslandSurface(CENTER - 72),
    resource: 'cobalt',
    amount: 4,
    bonusLoot: [{ id: 'kelp-dressing', count: 2 }],
  },
  {
    id: 'jungle-citadel-cache',
    name: 'Tribal citadel coffer',
    column: CENTER + 71,
    floor: jungleIslandSurface(CENTER + 71),
    resource: 'cobalt',
    amount: 6,
    bonusLoot: [{ id: 'poison-arrow', count: 10 }, { id: 'ancient-coins', count: 5 }],
  },
  {
    id: 'jungle-overlook-cache',
    name: 'Cliffside ritual chest',
    column: CENTER + 94,
    floor: jungleIslandSurface(CENTER + 94),
    resource: 'cobalt',
    amount: 5,
    bonusLoot: [{ id: 'kelp-dressing', count: 2 }],
  },
];

const mob = (id, kind, offset, respawnDelay) => {
  const column = CENTER + offset;
  return [id, kind, column, jungleIslandSurface(column), respawnDelay];
};

// [id, kind, column, floor, respawnDelay]
export const jungleMobs = [
  // West Hunting Camp
  mob('jungle-west-lookout', 'cannibal-bow', -83, 46),
  mob('jungle-west-camp-warrior', 'cannibal-spear', -77, 45),
  mob('jungle-west-camp-hunter', 'cannibal-bow', -68, 48),
  mob('jungle-west-camp-guard', 'cannibal-spear', -59, 45),
  // Western Deep Jungle Ridge
  mob('jungle-west-ridge-brute', 'tribal-brute', -39, 55),
  mob('jungle-west-ridge-hunter', 'cannibal-bow', -35, 48),
  mob('jungle-west-ridge-warrior', 'cannibal-spear', -26, 45),
  // Central Native Village
  mob('jungle-west-warrior', 'cannibal-spear', -15, 45),
  mob('jungle-chief-guard', 'cannibal-spear', -6, 45),
  mob('jungle-camp-hunter', 'cannibal-bow', 12, 48),
  mob('jungle-east-warrior', 'cannibal-spear', 16, 45),
  // Eastern Deep Jungle Highland
  mob('jungle-east-highland-hunter', 'cannibal-bow', 27, 48),
  mob('jungle-east-highland-shaman', 'shaman', 35, 52),
  mob('jungle-east-highland-brute', 'tribal-brute', 44, 55),
  // East Tribal Citadel & Overlook
  mob('jungle-citadel-guard-west', 'cannibal-spear', 57, 45),
  mob('jungle-citadel-archer', 'cannibal-bow', 66, 48),
  mob('jungle-citadel-brute', 'tribal-brute', 72, 55),
  mob('jungle-citadel-shaman', 'shaman', 81, 52),
  mob('jungle-east-lookout', 'cannibal-bow', 86, 48),
];
