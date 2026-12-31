// Explicit creature catalog for the Spawn menu and enemy spawner.
export const SPAWN_CATEGORIES = Object.freeze([
  { name: 'Ocean', entries: [
    ['jellyfish', 'Jellyfish'], ['squid', 'Squid'], ['shark', 'Shark'],
    ['sawfish', 'Sail sawfish'], ['volt-angler', 'Volt angler'],
    ['pink-dolphin', 'Pink dolphin'], ['lionfish', 'Lionfish'], ['pufferfish', 'Pufferfish'], ['reef-snapper', 'Reef snapper'],
    ['lanternfish', 'Lanternfish'], ['bone-parasite', 'Bone parasite'], ['kraken', 'Kraken'],
  ] },
  { name: 'Island caves', entries: [
    ['spider', 'Cave spider'], ['archer', 'Skeleton archer'],
    ['miner', 'Skeletal miner'], ['scorpion', 'Scorpion'],
    ['hammer', 'Hammer skeleton'], ['greatsword', 'Greatsword skeleton'],
    ['armored-skeleton', 'Armoured skeleton'], ['mimic', 'Mimic'],
    ['blood-bat', 'Blood bat'],
  ] },
  { name: 'The Undergrounds', entries: [
    ['crystal-mimic', 'Crystal mimic'], ['lantern-keeper', 'Lantern keeper'],
    ['ceiling-stalker', 'Ceiling stalker'], ['chained-knight', 'Chained knight'],
    ['hollow-king', 'Hollow King'],
  ] },
  { name: 'Jungle', entries: [
    ['cannibal-spear', 'Spear cannibal'], ['cannibal-bow', 'Bow cannibal'],
    ['tribal-brute', 'Tribal brute'], ['shaman', 'Native shaman'],
    ['jade-serpent', 'Jade serpent'], ['cave-frog', 'Giant cave frog'],
    ['frog', 'Frog cultist'], ['worm', 'Jungle worm'], ['giant-spider', 'Giant spider'],
    ['temple-guardian', 'Jade sentinel'], ['temple-priest', 'Idol high priest'],
  ] },
  { name: 'Shipwreck', entries: [['ghost', 'Wreck ghost']] },
  { name: 'Water Temple', entries: [['false-warden', 'False Warden'], ['false-wayfarer', 'False Wayfarer'], ['false-scholar', 'False Scholar']] },
  { name: 'Passive cave wildlife', entries: [
    ['ambient-ant', 'Ant'], ['ambient-spider', 'Tiny spider'], ['ambient-bat', 'Bat'],
  ] },
]);

// Encounters that are not a single creature. The Spawn menu lists them after the creatures.
export const ENCOUNTER_SPAWNS = Object.freeze([
  ['pirate-ship', 'Pirate ship (board a raft first)'],
]);

