// Separate from the biome tables so a relic never replaces a guaranteed reward.
export const RELIC_CHANCE = Object.freeze({ ordinary: .012, treasure: .06 });
export const RELICS = [
  ['hourglass-of-regret', 'utilities'], ['sandwalkers-boots', 'addons'],
  ['pharaohs-mask', 'addons'], ['sunforged-scimitar', 'weapons'],
  ['scarab-brooch', 'addons'], ['mirage-cloak', 'addons'],
];

export function relicDrop(item, worldSeed) {
  let hash = worldSeed >>> 0;
  for (const char of 'relic:' + item.id) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619);
  hash = Math.imul(hash ^ (hash >>> 16), 0x45d9f3b);
  hash = Math.imul(hash ^ (hash >>> 16), 0x45d9f3b);
  const roll = ((hash ^ (hash >>> 16)) >>> 0) / 4294967296;
  const chance = item.treasure ? RELIC_CHANCE.treasure : RELIC_CHANCE.ordinary;
  if (roll >= chance) return null;
  return { id: RELICS[Math.floor(roll * RELICS.length / chance)][0], count: 1 };
}
