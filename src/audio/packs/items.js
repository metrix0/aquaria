// Inventory cues are close-miked; terrain cues share the mixer’s spatial rolloff.
const pack = {};

function register(action, profile, { count = 3, gain = .72, pitchVariance = .035, cooldown = .08, priority = 2, radius = 240 } = {}) {
  pack[`sfx.items.${action}.${profile}`] = {
    bus: 'sfx',
    files: Array.from({ length: count }, (_, index) => `items/${action}/${profile}-${index + 1}.ogg`),
    gain, pitchVariance, cooldown, priority, radius,
  };
}

// Explicitly map the current inventory and equipment catalog, including legacy-safe
// normalized item IDs. The values describe the actual object in the player's hands.
export const itemFamilies = Object.freeze({
  sand: 'sand', stone: 'stone', wood: 'wood', door: 'wood', workbench: 'wood',
  fireplace: 'stone', cauldron: 'metal', seed: 'seed', kelp: 'kelp',
  copper: 'copper', iron: 'iron', cobalt: 'cobalt', 'yellow-gem': 'gem', 'orange-gem': 'gem',
  'broken-pickaxe': 'tool', 'copper-pickaxe': 'tool', 'iron-pickaxe': 'tool',
  spear: 'wood', 'copper-spear': 'metal', 'iron-sword': 'metal', 'cobalt-spear': 'metal',
  'hourglass-of-regret': 'glass', 'sunforged-scimitar': 'metal', 'scarab-brooch': 'gem',
  'mirage-cloak': 'cloth', 'pharaohs-mask': 'metal', 'sandwalkers-boots': 'leather',
  'captains-cutlass': 'metal', morningstar: 'chain', bow: 'wood', 'wooden-shield': 'wood',
  arrow: 'arrow', 'poison-arrow': 'arrow', 'poison-needle': 'bone',
  string: 'thread', cloth: 'cloth', 'torn-cloth': 'cloth', 'rope-bundle': 'rope', tent: 'cloth',
  'raw-fish': 'fish', 'cooked-fish': 'fish', 'raw-crab': 'crab', 'cooked-crab': 'crab', stew: 'food',
  'kelp-dressing': 'kelp', 'breath-flask': 'glass', 'empty-breath-flask': 'glass',
  'raft-log': 'wood', 'raft-helm': 'wood', 'raft-anchor': 'chain', 'raft-reclaimer': 'gears',
  'packed-raft': 'rope', 'raft-sail': 'cloth', 'grappling-hook': 'rope',
  'iron-grappling-hook': 'chain', 'cobalt-grappling-hook': 'chain',
  'copper-snorkel': 'copper', 'iron-snorkel': 'iron', 'cobalt-snorkel': 'cobalt',
  'copper-breastplate': 'copper', 'iron-breastplate': 'iron', 'cobalt-breastplate': 'cobalt',
  'diving-fin': 'leather', 'parrot-pet': 'feather', 'scrappers-gloves': 'leather',
  'explorers-anklet': 'coin', 'padded-leg-wraps': 'cloth', 'prospectors-brooch': 'gem',
  'kraken-heart': 'fish', 'root-ring': 'wood', 'heart-gemstone': 'gem',
  'lesser-soul': 'gem', 'greater-soul': 'gem', 'explorers-map': 'paper',
  'rusty-metal-scraps': 'scrap', 'broken-gears': 'gears', 'leviathan-fossil': 'bone',
  'ancient-coins': 'coin', 'glowshroom-torch': 'wood',
  'firebolt-scroll': 'paper', 'firebolt-tome': 'book', 'frost-lance-scroll': 'paper', 'frost-lance-tome': 'book',
  'mend-scroll': 'paper', 'mend-tome': 'book', 'storm-arc-scroll': 'paper', 'storm-arc-tome': 'book',
  'tidal-pulse-scroll': 'paper', 'tidal-pulse-tome': 'book',
  'raft-log-recipe': 'paper', 'raft-helm-recipe': 'paper', 'raft-sail-recipe': 'paper',
});

const families = new Set([...Object.values(itemFamilies), 'misc']);
for (const family of families) {
  register('pickup', family, { gain: .58, cooldown: .13 });
  register('drop', family, { gain: .57, cooldown: .12 });
  register('equip', family, { gain: .65, cooldown: .14 });
}

// Distinct signatures for collectible relics, spell forms, gems, and named rewards.
const special = [
  'yellow-gem', 'orange-gem', 'heart-gemstone', 'lesser-soul', 'greater-soul', 'root-ring',
  'kraken-heart', 'breath-flask', 'empty-breath-flask', 'explorers-map', 'glowshroom-torch',
  'leviathan-fossil', 'parrot-pet', 'prospectors-brooch', 'explorers-anklet', 'scrappers-gloves',
  'padded-leg-wraps', 'diving-fin', 'captains-cutlass', 'morningstar', 'grappling-hook',
  'iron-grappling-hook', 'cobalt-grappling-hook', 'packed-raft', 'poison-arrow', 'poison-needle',
  'firebolt-scroll', 'firebolt-tome', 'frost-lance-scroll', 'frost-lance-tome',
  'mend-scroll', 'mend-tome', 'storm-arc-scroll', 'storm-arc-tome',
  'tidal-pulse-scroll', 'tidal-pulse-tome', 'raft-log-recipe', 'raft-helm-recipe', 'raft-sail-recipe',
];
for (const id of special) {
  register('pickup', id, { count: 2, gain: .69, cooldown: .13, priority: 3 });
  register('drop', id, { count: 2, gain: .55, cooldown: .12 });
}
for (const id of ['root-ring', 'kraken-heart', 'prospectors-brooch', 'explorers-anklet', 'scrappers-gloves',
  'padded-leg-wraps', 'diving-fin', 'parrot-pet', 'grappling-hook', 'iron-grappling-hook', 'cobalt-grappling-hook']) {
  register('equip', id, { count: 3, gain: .7, priority: 3 });
}

export const craftFamilies = Object.freeze({
  copper: 'salvage', iron: 'salvage', 'rope-bundle': 'weave', 'kelp-dressing': 'weave', cloth: 'weave', tent: 'weave',
  'copper-snorkel': 'forge', 'iron-snorkel': 'forge', 'cobalt-snorkel': 'forge',
  'iron-grappling-hook': 'forge', 'cobalt-grappling-hook': 'forge', cauldron: 'forge',
  'copper-spear': 'forge', 'iron-sword': 'forge', 'cobalt-spear': 'forge',
  'copper-breastplate': 'forge', 'iron-breastplate': 'forge', 'cobalt-breastplate': 'forge',
  'copper-pickaxe': 'forge', 'iron-pickaxe': 'forge', 'raft-anchor': 'forge',
  workbench: 'joinery', door: 'joinery', spear: 'fletch', bow: 'fletch', arrow: 'fletch',
  'poison-arrow': 'venom', 'wooden-shield': 'joinery', fireplace: 'masonry',
  'cooked-fish': 'cook', 'cooked-crab': 'cook', stew: 'stew', 'breath-flask': 'refill',
  'raft-log': 'joinery', 'raft-helm': 'joinery', 'raft-sail': 'weave', 'raft-reclaimer': 'assembly',
});
for (const family of new Set([...Object.values(craftFamilies), 'misc', 'perfect'])) {
  register('craft', family, { gain: .74, cooldown: .2, priority: 3 });
}

for (const material of ['sand', 'soil', 'stone', 'reef', 'deepstone', 'wood', 'door', 'tent', 'workbench', 'fireplace',
  'cauldron', 'copper', 'iron', 'cobalt', 'yellow-gem', 'orange-gem', 'kelp', 'trap', 'monolith']) {
  register('mine', material, { count: 4, gain: .66, pitchVariance: .045, cooldown: .12, priority: 1, radius: 260 });
  register('break', material, { count: 3, gain: .82, pitchVariance: .025, cooldown: .13, radius: 300 });
}
for (const material of ['sand', 'stone', 'wood', 'door', 'tent', 'workbench', 'fireplace', 'cauldron', 'seed', 'rope-bundle']) {
  register('place', material, { gain: .77, cooldown: .12, radius: 270 });
}
for (const id of ['heart-gemstone', 'breath-flask', 'lesser-soul', 'greater-soul', 'glowshroom-torch', 'kelp-dressing',
  'raw-fish', 'cooked-fish', 'raw-crab', 'cooked-crab', 'stew']) {
  register('use', id, { gain: id === 'breath-flask' ? .34 : .78, cooldown: .22, priority: 3, count: 3, pitchVariance: .018 });
}
for (const id of ['raft-log-recipe', 'raft-helm-recipe', 'raft-sail-recipe']) {
  register('learn', id, { count: 2, gain: .8, priority: 4, pitchVariance: .012 });
}
for (const rarity of ['common', 'uncommon', 'rare', 'epic']) {
  register('loot', rarity, { count: 3, gain: .69, priority: 3, cooldown: .2, pitchVariance: .018 });
}

export function itemCue(action, id) {
  if (!id) return null;
  const base = `sfx.items.${action}.`;
  const family = action === 'craft' ? craftFamilies[id] : itemFamilies[id];
  return [id, family, 'misc'].map(name => base + name).find(key => Object.hasOwn(pack, key)) ?? null;
}

export function terrainItemCue(action, edit, material) {
  const name = edit.trap ? 'trap' : edit.monolith ? 'monolith' : edit.door ? 'door' : edit.tent ? 'tent' :
    edit.item === 'kelp' ? 'kelp' : action === 'place' ? edit.item :
      ({ yellowGem: 'yellow-gem', orangeGem: 'orange-gem' }[material] ?? material);
  const cue = `sfx.items.${action}.${name}`;
  return Object.hasOwn(pack, cue) ? cue : null;
}

export default Object.freeze(pack);
