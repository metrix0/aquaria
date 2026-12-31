import { HEART_GEMSTONE } from './lives.js';
import { BREATH_FLASK, EMPTY_BREATH_FLASK } from './breath-flask.js';
import { SUNFORGED_SCIMITAR, ADDONS, ARMOR, ARROW, BOW, BROKEN_PICKAXE, CAPTAINS_CUTLASS, CLOTH, COBALT_SPEAR, COOKED_CRAB, COOKED_FISH, COPPER_PICKAXE, COPPER_SPEAR, FEET_GEAR, FIREPLACE, CAULDRON, STEW, FOODS, stewRecipe, IRON_PICKAXE, IRON_SWORD, KELP_DRESSING, MATERIAL, MORNINGSTAR, POISON_ARROW, POISON_NEEDLE, RAW_CRAB, RAW_FISH, SNORKELS, SPEAR, STRING, TENT, RAFT_LOG, RAFT_HELM, RAFT_SAIL, RAFT_ANCHOR, RAFT_RECLAIMER, PACKED_RAFT, TREE_SEED, WORKBENCH, normalizeSnorkel } from './content.js';
import { decodeRaft, encodeRaft } from './gameplay/raft.js';
import { TILE } from './world/generation.js';

import { SPELL_ITEMS } from './spells.js';
import { RECIPE_SCROLLS } from './recipe-scrolls.js';

export const HOTBAR_SIZE = 6;
export const BACKPACK_SIZE = 24;

export const ROOT_RING = { id: 'root-ring', name: 'Root ring', cooldown: 18, description: 'A living knot from the grove. It remembers what trespassers sound like.' };
export const GRAPPLING_HOOK = {
  id: 'grappling-hook',
  name: 'Grappling hook',
  range: 9 * TILE,
  speed: 420,
  pullSpeed: 300,
  colors: ['#5f7880', '#9cb4b6', '#a77850', '#634330', '#384a52'],
  description: 'A climber’s hooked line. Reaches up to 9 blocks.',
};

export const IRON_GRAPPLING_HOOK = {
  id: 'iron-grappling-hook',
  name: 'Iron grappling hook',
  station: WORKBENCH.id,
  cost: { [GRAPPLING_HOOK.id]: 1, iron: 4 },
  range: 14 * TILE,
  speed: 470,
  pullSpeed: 330,
  colors: ['#9aafb0', '#e3ece0', '#9aafb0', '#4f646d', '#546b75'],
  description: 'Reinforced iron chain and claws. Reaches up to 14 blocks.',
};

export const COBALT_GRAPPLING_HOOK = {
  id: 'cobalt-grappling-hook',
  name: 'Cobalt grappling hook',
  station: WORKBENCH.id,
  cost: { [IRON_GRAPPLING_HOOK.id]: 1, cobalt: 3 },
  range: 20 * TILE,
  speed: 530,
  pullSpeed: 370,
  colors: ['#687ac8', '#bfd0ff', '#6274c2', '#313d73', '#3c4a82'],
  description: 'Deep-forged cobalt winch with maximum reach. Reaches up to 20 blocks.',
};

export const HOOKS = Object.freeze(Object.fromEntries(
  [GRAPPLING_HOOK, IRON_GRAPPLING_HOOK, COBALT_GRAPPLING_HOOK].map((hook) => [hook.id, hook]),
));

export const WOODEN_SHIELD = { id: 'wooden-shield', name: 'Wooden shield', station: WORKBENCH.id, cost: { wood: 4, copper: 2 }, description: 'Equip in your off-hand to use Shield Rush.' };

export const ITEMS = {
  [HEART_GEMSTONE]: { name: "Heart Gemstone", description: "An impossibly rare crimson crystal. Use from your hotbar to restore one life, up to three hearts." },
  ...SPELL_ITEMS,
  ...RECIPE_SCROLLS,
  [WOODEN_SHIELD.id]: WOODEN_SHIELD,
  [BROKEN_PICKAXE.id]: {
    name: 'Broken Pickaxe', description: 'One tooth left. The mountain still counts it.', hotbar: 0, pickaxe: 1,
  },
  [COPPER_PICKAXE.id]: {
    name: 'Copper pickaxe', description: 'Rings like a harbor bell on the first strike.', pickaxe: 2,
  },
  [IRON_PICKAXE.id]: {
    name: 'Iron pickaxe', description: 'Miners say you can hear it grinning in the dark.', pickaxe: 3, miningTime: IRON_PICKAXE.miningTime,
  },
  [ROOT_RING.id]: ROOT_RING,
  'lesser-soul': { name: 'Lesser Soul', description: 'A soulbound ember of a fallen champion. Use it from your hotbar to attune its power. Cannot be traded or dropped.' },
  'greater-soul': { name: 'Greater Soul', description: 'The soulbound essence of a fallen boss. Use it from your hotbar to attune its power; major stars also cost two Lesser Souls. Cannot be traded or dropped.' },
  ...HOOKS,
  [BREATH_FLASK.id]: { ...BREATH_FLASK, description: 'A sealed vessel recovered from the western shipwreck. Fully restores oxygen and leaves an empty flask. 10-minute cooldown.' },
  [EMPTY_BREATH_FLASK.id]: { ...EMPTY_BREATH_FLASK, description: 'A spent breath flask. Refill in Crafting using 1 kelp.' },
  'explorers-map': { name: 'Weathered explorer’s map', description: 'The ink survived the sea. The warnings in the margins nearly didn’t.' },
  [KELP_DRESSING.id]: { name: 'Kelp dressing', description: 'A tidewitch’s remedy. Cold, slimy, and annoyingly effective.' },
  'hourglass-of-regret': {
    name: 'Hourglass of Regret',
    description: 'Use to return to your position and health 4 seconds ago. 90 second cooldown.',
  },
  [SUNFORGED_SCIMITAR.id]: {
    name: SUNFORGED_SCIMITAR.name, weapon: SUNFORGED_SCIMITAR,
    description: 'Stores up to six charges in daylight. At night, each charged hit sets a foe ablaze.',
  },
  [CAPTAINS_CUTLASS.id]: {
    name: CAPTAINS_CUTLASS.name, description: 'The captain went down with the ship. His grudges came back up.', weapon: CAPTAINS_CUTLASS,
  },
  [MORNINGSTAR.id]: {
    name: MORNINGSTAR.name, description: 'A chained iron ball rimmed with wicked spikes. Crushes armor on impact.', weapon: MORNINGSTAR,
  },
  [IRON_SWORD.id]: { name: 'Iron sword', description: 'The smith etched a prayer on the edge, where it would do the most good.', weapon: IRON_SWORD },
  [COBALT_SPEAR.id]: { name: 'Cobalt spear', description: 'A blue glint is often the last thing a cave beast sees.', weapon: COBALT_SPEAR },
  [SPEAR.id]: { name: 'Spear', description: 'A stone tooth on a shaft. Every village’s first answer to a monster.', weapon: SPEAR },
  [COPPER_SPEAR.id]: { name: 'Copper spear', description: 'Shore guards polish the tip so trouble can see itself coming.', weapon: COPPER_SPEAR },
  [BOW.id]: { name: 'Bow', description: 'Driftwood bent low and strung with spider silk. It sings on the release.', weapon: BOW },
  [STRING.id]: { name: 'String', description: 'Tough silk spun by cave spiders. Used to string bows.' },
  [CLOTH.id]: { name: 'Cloth', description: 'Neatly woven spider silk fabric. Used to pitch tents and tailor equipment.' },
  [ARROW.id]: { name: 'Arrow', description: 'Stone-tipped and straight enough for a smuggler’s oath.' },
  [POISON_NEEDLE.id]: { name: 'Poison needle', description: 'A venomous spine taken from a lionfish.' },
  [POISON_ARROW.id]: { name: 'Poison arrow', description: 'Tipped with lionfish venom. Poisons enemies on hit.' },
  sand: { name: 'Sand', description: 'A handful of beach that will outlive every attempt to shake it out.', block: MATERIAL.sand, hotbar: 1 },
  stone: { name: 'Stone', description: 'Cold and stubborn. Dwarves have been accused of worse.', block: MATERIAL.stone, hotbar: 2 },
  wood: { name: 'Wood', description: 'The grain curls like a tiny chart of the sea.', block: MATERIAL.wood, hotbar: 3 },
  door: { name: 'Wooden door', description: 'A good door makes even a rented cave feel like a castle.' },
  [WORKBENCH.id]: { name: 'Workbench', description: 'Its legs are uneven. Its claim to have built a kingdom is unproven.', block: MATERIAL.workbench },
  [FIREPLACE.id]: { name: 'Fireplace', description: 'A stone hearth for cooking raw catch into safe, hearty meals.', block: MATERIAL.fireplace },
  [CAULDRON.id]: { ...CAULDRON, block: MATERIAL.cauldron, description: "Combine up to three foods into a stew." },
  ...Object.fromEntries(Object.entries(FOODS).map(([id,food])=>[id,{...food,description:"Food."}])),
  [STEW.id]: { ...STEW, description: "Combines all ingredient effects." },
  [TENT.id]: { name: 'Tent', description: 'A sturdy canvas shelter. Place it on dry ground to set your respawn point.' },
  [RAFT_LOG.id]: { name: 'Raft Log', description: 'A rope-lashed log. Right-click open water to start a raft, then lay more logs beside it.' },
  [RAFT_HELM.id]: { name: "Raft Wheel", description: 'Place it on top of a raft log, then press E beside it to take the wheel and sail.' },
  [RAFT_ANCHOR.id]: { name: 'Raft Anchor', description: 'Install on a raft log. Press E to raise or lower it. Holds the raft still against wind and the ocean current.' },
  [RAFT_RECLAIMER.id]: { name: 'Raft Reclaimer', description: 'Install on a raft log, then click it or press E to pack your entire raft into one inventory slot.' },
  [PACKED_RAFT.id]: { name: 'Packed Raft', description: 'Your entire raft, including its construction and equipment. Right-click open water to launch it again.' },
  [RAFT_SAIL.id]: { name: 'Raft Sail', description: 'Place on an open raft log. Raised sails boost speed with the wind but slow you against it. Lower with E.' },
  [TREE_SEED.id]: { name: 'Tree seed', description: 'Plant on sand for a palm tree or on dirt for a jungle tree. Grows in open air after 2 days.' },
  [RAW_FISH.id]: { ...RAW_FISH, description: 'Fresh from the reef. Restores 5 seconds of oxygen, with a 10% chance of poison.' },
  [COOKED_FISH.id]: { ...COOKED_FISH, description: 'Seared over open coals. Safely restores 15 seconds of oxygen.' },
  [RAW_CRAB.id]: { ...RAW_CRAB, description: 'Pinchy shore catch. Restores 5 health, with a 10% chance of poison.' },
  [COOKED_CRAB.id]: { ...COOKED_CRAB, description: 'Roasted crisp and sweet. Safely restores 15 health.' },
  ...SNORKELS,
  ...FEET_GEAR,
  ...ADDONS,
  'rusty-metal-scraps': { name: 'Rusty metal scraps', description: 'Twisted armor fragments; smelt four at a workbench for copper.' },
  'torn-cloth': { name: 'Torn cloth', description: 'Old expedition fabric. Three pieces braid into a rope bundle.' },
  'broken-gears': { name: 'Broken gears', description: 'Worn-down machine parts; salvage three at a workbench for iron.' },
  'leviathan-fossil': { name:'Leviathan fossil', description:'A mineralized tooth pried from the creature that dwells in the ancient ribcage.' },
  'treasure-map': { name:'Treasure map', description:'Hold to preview. Unroll to reveal the location and save it in Charts.' },
  'ancient-coins': { name: 'Ancient coins', description: 'Weathered currency from a forgotten settlement. Accepted by traders in the western desert.' },
  'glowshroom-torch': { name: 'Glowshroom torch', description: 'Use from your hotbar for 90 seconds of brighter cave light.' },
  'rope-bundle': { name: 'Rope bundle', description: 'Place six blocks of climbing rope. Use on existing rope to extend it downward.' },
  kelp: { name: 'Kelp', description: 'Sailors call it mermaid’s ribbon. Mermaids have lodged complaints.' },
  copper: { name: 'Copper ore', description: 'Little flecks of sunset trapped in stone.' },
  iron: { name: 'Iron ore', description: 'An old forge song calls it the bones of the earth.' },
  'yellow-gem': { name: 'Yellow gem', description: 'A bright golden crystal found in the upper caves.' },
  'orange-gem': { name: 'Orange gem', description: 'A warm amber crystal from the Undergrounds.' },
  cobalt: { name: 'Cobalt ore', description: 'A vein of midnight blue. The deep keeps its finest colors to itself.' },
};

// Normalize old item IDs and validate per-stack metadata at every inventory boundary.
export function normalizeItemStack(stack) {
  if (!stack || typeof stack.id !== 'string' || !Number.isSafeInteger(stack.count) || stack.count < 1) return null;
  const original = stack.id;
  const id = original === 'tool' ? BROKEN_PICKAXE.id : original.startsWith('perfect-') ? original.slice(8)
    : original.startsWith('stew-') ? STEW.id : normalizeSnorkel(original) ?? original;
  if (!Object.hasOwn(ITEMS,id)) return null;
  const result = { id, count: stack.count };
  if (id === PACKED_RAFT.id) {
    if (stack.count !== 1 || !stack.raft) return null;
    const shape = decodeRaft({ ...stack.raft, x: 0, waterY: 0, id: 'packed' }, 0);
    if (!shape?.reclaimer) return null;
    result.raft = encodeRaft(shape, 0);
  }
  if (ITEMS[id].weapon && (stack.quality === 'perfect' || original.startsWith('perfect-'))) result.quality = 'perfect';
  if (id === STEW.id) {
    const recipe = stewRecipe(original.startsWith('stew-') ? original.slice(5).split('+') : stack.ingredients);
    if (!recipe) return null;
    result.ingredients = recipe.ingredients;
  }
  return result;
}
export function sameItemVariant(a,b) {
  return Boolean(a && b && a.id === b.id && a.id !== PACKED_RAFT.id && a.quality === b.quality &&
    (a.ingredients ?? []).join('+') === (b.ingredients ?? []).join('+'));
}
export function weaponDamageMultiplier(stack) {
  return stack?.quality === 'perfect' ? 1.15 : 1;
}
export const EQUIPMENT_ITEMS = ARMOR;

// Every reusable handheld weapon, tool, and wearable occupies its own slot.
export function isStackable(id) {
  const item = ITEMS[id];
  return !(item?.weapon || item?.pickaxe || item?.form === 'tome' ||
    Object.hasOwn(HOOKS,id) || Object.hasOwn(SNORKELS,id) ||
    Object.hasOwn(FEET_GEAR,id) || Object.hasOwn(ADDONS,id) ||
    Object.hasOwn(ARMOR,id) || id === ROOT_RING.id || id === WOODEN_SHIELD.id ||
    id === PACKED_RAFT.id || id === 'hourglass-of-regret' || id === 'explorers-map' || id === BREATH_FLASK.id || id === EMPTY_BREATH_FLASK.id);
}

// Split old saves without discarding items. If every slot is occupied, the
// remaining legacy stack can only be withdrawn one at a time into free slots.
function splitLegacyStacks(source, targets, hotbar = null) {
  for (const stack of source) {
    if (!stack || isStackable(stack.id)) continue;
    while (stack.count > 1) {
      const destination = targets.find(slots => slots.some((slot,index) => slot === null && (slots !== hotbar || index < HOTBAR_SIZE-1)));
      if (!destination) break;
      const index = destination.findIndex((slot,index) => slot === null && (destination !== hotbar || index < HOTBAR_SIZE-1));
      destination[index] = {...stack,count:1};
      stack.count--;
    }
  }
}

export function restoreSlots(slots, size, hotbar = false) {
  const restored = Array.from({ length: size }, (_, index) => {
    return normalizeItemStack(slots?.[index]);
  });
  splitLegacyStacks(restored,[restored],hotbar ? restored : null);
  return restored;
}

export class Inventory {
  constructor(saved) {
    this.hotbar = restoreSlots(saved?.hotbar, HOTBAR_SIZE, true);
    this.backpack = restoreSlots(saved?.backpack, BACKPACK_SIZE);
    splitLegacyStacks(this.hotbar,[this.backpack,this.hotbar],this.hotbar);
    splitLegacyStacks(this.backpack,[this.backpack,this.hotbar],this.hotbar);
    if (Array.isArray(saved?.hotbar) && Array.isArray(saved?.backpack)) return;

    this.add(BROKEN_PICKAXE.id, 1);
    for (const id of new Set([...Object.keys(ITEMS), ...Object.keys(saved ?? {})])) {
      if (id === BROKEN_PICKAXE.id) continue;
      const count = saved?.[id];
      if (Number.isSafeInteger(count) && count >= 0) this.add(id, count);
      else if (id === 'wood') this.add(id, 3);
    }
  }

  add(id, count, { preferHotbar = false, quality, ingredients, raft } = {}) {
    const stack = normalizeItemStack({id,count,quality,ingredients,raft});
    if (!stack) return false;
    id = stack.id;
    const preferred = ITEMS[id].hotbar;
    if (!isStackable(id)) {
      const hotbarSlots = this.hotbar.map((slot,index) => slot === null && index < HOTBAR_SIZE-1 ? index : -1).filter(index => index !== -1);
      const backpackSlots = this.backpack.map((slot,index) => slot === null ? index : -1).filter(index => index !== -1);
      // Match normal placement preferences, but reserve every required slot
      // before writing any copies so a failed pickup/craft is atomic.
      const choices = [];
      if (hotbarSlots.includes(preferred)) {
        choices.push([this.hotbar,preferred]);
        hotbarSlots.splice(hotbarSlots.indexOf(preferred),1);
      }
      const hot = hotbarSlots.map(index=>[this.hotbar,index]);
      const bag = backpackSlots.map(index=>[this.backpack,index]);
      choices.push(...(preferHotbar ? [...hot,...bag] : [...bag,...hot]));
      if (choices.length < count) return false;
      for (const [slots,index] of choices.slice(0,count)) slots[index]={...stack,count:1};
      return true;
    }
    const preferredFree = preferred !== undefined && preferred < HOTBAR_SIZE - 1 && this.hotbar[preferred] === null;
    const hotbarSlot = preferredFree ? preferred : this.hotbar.findIndex((stack, index) => index < HOTBAR_SIZE - 1 && stack === null);
    const existing = this.hotbar.find((entry) => sameItemVariant(entry,stack)) ??
      ((!preferHotbar || hotbarSlot === -1) ? this.backpack.find((entry) => sameItemVariant(entry,stack)) : undefined);
    if (existing) {
      if (!Number.isSafeInteger(existing.count + count)) return false;
      existing.count += count;
      return true;
    }

    const backpackSlot = this.backpack.indexOf(null);
    if (hotbarSlot !== -1 && (preferHotbar || preferredFree || backpackSlot === -1)) this.hotbar[hotbarSlot] = stack;
    else if (backpackSlot !== -1) this.backpack[backpackSlot] = stack;
    else return false;
    return true;
  }

  bestPickaxe(slot) {
    const held = this.hotbar[slot]?.id;
    const item = ITEMS[held];
    if (!held || item?.weapon || item?.form === 'tome' || item?.form === 'scroll' || held === ROOT_RING.id) return undefined;
    let tool = item?.pickaxe ? held : undefined;
    for (const slots of [this.hotbar, this.backpack]) {
      for (const stack of slots) {
        const id = stack?.id;
        if ((ITEMS[id]?.pickaxe ?? 0) > (ITEMS[tool]?.pickaxe ?? 0)) tool = id;
      }
    }
    return tool;
  }

  canAdd(id, count, options) {
    return new Inventory(this).add(id, count, options);
  }

  count(id) {
    // Crafting, ammo and the HUD query the same live stacks each frame.
    let total = 0;
    for (const stack of this.hotbar) if (stack?.id === id) total += stack.count;
    for (const stack of this.backpack) if (stack?.id === id) total += stack.count;
    return total;
  }

  spend(id, count) {
    for (const slots of [this.backpack, this.hotbar]) {
      for (const [index, stack] of slots.entries()) {
        if (stack?.id !== id) continue;
        const consumed = Math.min(count, stack.count);
        this.consume(slots, index, consumed);
        count -= consumed;
        if (count === 0) return;
      }
    }
  }

  consume(slots, index, count) {
    const stack = slots[index];
    stack.count -= count;
    if (stack.count === 0) slots[index] = null;
  }

  move(from, to) {
    const source = this[from.group];
    const target = this[to.group];
    return moveStack(source, from.index, target, to.index);
  }
}

export function moveStack(source, sourceIndex, target, targetIndex) {
  if (!source || !target ||
      !Number.isInteger(sourceIndex) || sourceIndex < 0 || sourceIndex >= source.length ||
      !Number.isInteger(targetIndex) || targetIndex < 0 || targetIndex >= target.length) return false;
  const stack = source[sourceIndex];
  const replacement = target[targetIndex];
  if (!stack || stack === replacement) return false;
  if (!isStackable(stack.id)) {
    if (sameItemVariant(stack,replacement)) return false;
    if (stack.count > 1) {
      if (replacement) return false;
      target[targetIndex] = { ...stack,count:1 };
      stack.count--;
      return true;
    }
  }
  if (replacement && !isStackable(replacement.id) && replacement.count > 1) return false;
  if (sameItemVariant(stack,replacement)) {
    if (!Number.isSafeInteger(stack.count + replacement.count)) return false;
    replacement.count += stack.count;
    source[sourceIndex] = null;
  } else {
    target[targetIndex] = stack;
    source[sourceIndex] = replacement;
  }
  return true;
}
