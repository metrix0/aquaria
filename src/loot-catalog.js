import { MAP_CHANCE, MAP_ID } from './charts.js';
import { RELICS, RELIC_CHANCE } from './relics.js';
import { HEART_GEMSTONE, HEART_DROP_CHANCE } from './lives.js';
import { DROPS, MATERIAL_IDS } from './content.js';
import { SOUL_ITEMS } from './classes.js';
import { ITEMS, EQUIPMENT_ITEMS } from './inventory.js';
import { recipes } from './crafting-recipes.js';
import { RECIPE_SCROLLS } from './recipe-scrolls.js';
import { generateFixtures } from './world/generation.js';
import { shipwreckCaches } from './world/shipwreck.js';
import { DROP_TYPES, RARITIES, WILD_CHEST_LOOT_TABLES, MOB_LOOT, SOUL_LOOT,
  WRECK_RARE_DROP, KRAKEN_CHEST_LOOT, fixedDrop } from './loot.js';

const catalogItems = { ...ITEMS, ...EQUIPMENT_ITEMS };
const source = (kind, name, area, entries, note = '') => ({ kind, name, area, entries, note });
export function sourceLabel(s) {
  return s.area && s.area !== s.name ? s.name + ' · ' + s.area : s.name;
}
export function createLootCatalog() {
  const result = [];
  for (const table of Object.values(WILD_CHEST_LOOT_TABLES)) {
    const guarantees = [
      table.guaranteedPerChest?.length ? 'One of ' + table.guaranteedPerChest.map(c => DROP_TYPES[c].toLowerCase()).join(' or ') + ' guaranteed per chest.' : '',
      ...(table.guaranteedPerBiome ?? []).map(c => 'At least one ' + DROP_TYPES[c].toLowerCase() + ' across the area.'),
    ].filter(Boolean).join(' ');
    result.push(source('Wild chest', 'Wild chests', table.name, table.entries,
      table.minDrops + '–' + table.maxDrops + ' different items per chest. ' + guarantees + ' * Base unrestricted roll share; guarantees and unique selection affect final chest odds.'));
  }
  const fixed = generateFixtures().filter(f => f.kind === 'chest' && f.chestType !== 'wild');
  const wreckIds = new Set(shipwreckCaches.map(c => c.id));
  for (const chest of fixed) {
    if (!chest.lootArea) throw new Error('Missing loot area: ' + chest.id);
    result.push(source('Chest', chest.name, chest.lootArea,
      [chest.loot, ...(chest.bonusLoot ?? [])].map(fixedDrop).concat(wreckIds.has(chest.id) ? [WRECK_RARE_DROP] : [])));
  }
  result.push(source('Boss chest', 'Kraken chest', 'Kraken', [fixedDrop(KRAKEN_CHEST_LOOT)]));
  result.push(source('Chest','Treasure maps','Uncharted caches',[
    {id:MAP_ID,category:'utilities',rarity:'Uncommon',min:1,max:1,chance:MAP_CHANCE},
  ],'Bonus in ordinary chests with space. Also sold at the desert market.'));
  for (const [type, total] of Object.entries(RELIC_CHANCE)) {
    result.push(source('Chest', 'Desert relics', type === 'treasure' ? 'Mapped treasure' : 'Ordinary chests',
      RELICS.map(([id, category]) => ({ id, category, rarity: 'Epic', min: 1, max: 1, chance: total / RELICS.length })),
      'One independent bonus roll per chest with space.'));
  }
  const mobs = new Map();
  for (const [kind, rule] of Object.entries(MOB_LOOT)) {
    mobs.set(kind, source('Mob', rule.name, rule.area, [rule.entry]));
  }
  for (const [kind, rule] of Object.entries(SOUL_LOOT)) {
    const group = mobs.get(kind) ?? source('Mob', rule.name, null, []);
    group.entries.push({ id: SOUL_ITEMS[rule.type], category: 'souls', rarity: rule.type === 'greater' ? 'Epic' : 'Rare',
      min: 1, max: 1, chance: 1, condition: 'Once per creature identity' });
    mobs.set(kind, group);
  }
  result.push(...mobs.values());
  result.push(source("Universal bonus", "Enemies and loot chests", null, [{ id: HEART_GEMSTONE, category: "utilities", rarity: "Epic", min: 1, max: 1, chance: HEART_DROP_CHANCE }], "Independent bonus roll, in addition to normal loot."));
  for (const s of result) for (const entry of s.entries) {
    if (!entry.unavailable && !Object.hasOwn(catalogItems, entry.id)) throw new Error('Unknown loot item: ' + entry.id);
    if (!Object.hasOwn(DROP_TYPES, entry.category) || !RARITIES.includes(entry.rarity)) throw new Error('Invalid loot metadata: ' + entry.id);
  }
  return result;
}

let cache;
export function lootCatalog() {
  return cache ??= createLootCatalog();
}

export function itemSources() {
  const map = new Map();
  const add = (id, label) => {
    const labels = map.get(id) ?? new Set();
    labels.add(label);
    map.set(id, labels);
  };
  for (const s of lootCatalog()) for (const entry of s.entries) {
    if (!entry.unavailable) add(entry.id, sourceLabel(s) + (entry.condition ? ' (once)' : ''));
  }
  for (const [material, id] of Object.entries(DROPS)) {
    add(id, id === 'yellow-gem' ? 'Mining: Upper caves' :
      id === 'orange-gem' ? 'Mining: Undergrounds' : 'Mining: ' + MATERIAL_IDS[material]);
  }
  for (const scroll of Object.values(RECIPE_SCROLLS)) add(scroll.id, scroll.source);
  add('wood', 'Harvest trees');
  add('seed', 'Harvest trees');
  add('kelp', 'Harvest kelp');
  add('empty-breath-flask', 'Use Breath Flask');
  add('broken-pickaxe', 'Starting equipment');
  add('door', 'Recover placed door');
  add('tent', 'Recover placed tent');
  add('packed-raft', 'Use Raft Reclaimer');
  for (const { recipe } of recipes) {
    const station = catalogItems[recipe.station]?.name ?? recipe.station;
    const label = (recipe.station === 'fireplace' ? 'Cooking' : 'Crafting') + (station ? ' · ' + station : '') +
      (recipe.requiresSkill ? ' (skill required)' : '');
    add(recipe.id, label);
    if (catalogItems[recipe.id]?.weapon) add(recipe.id, label + ' (Perfect quality possible with skill)');
  }
  return Object.fromEntries([...map].map(([id, labels]) => [id, [...labels]]));
}
