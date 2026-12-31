import { playSound } from './audio/engine.js';
import { ADDONS, ARROW, BOW, CHEST_SIZE, FEET_GEAR, KELP_DRESSING, MATERIAL, POISON_ARROW, SNORKELS, FOODS, STEW, stewRecipe } from './content.js';
import { BACKPACK_SIZE, EQUIPMENT_ITEMS, GRAPPLING_HOOK, HOOKS, WOODEN_SHIELD, HOTBAR_SIZE, ITEMS, ROOT_RING, weaponDamageMultiplier } from './inventory.js';
import { TILE } from './world/generation.js';
import { pickaxeIcon } from './pickaxe-art.js';
import { ITEM_ICON_IDS } from './art/items/manifest.js';
import { canToss } from './multiplayer/crew.js';

function createSlots(container, group, size) {
  return Array.from({ length: size }, (_, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'slot';
    button.dataset.group = group;
    button.dataset.index = index;
    if (group === 'hotbar') {
      const key = document.createElement('kbd');
      key.textContent = index + 1;
      key.setAttribute('aria-hidden', 'true');
      button.append(key);
    }
    const icon = document.createElement('span');
    const count = document.createElement('b');
    icon.setAttribute('aria-hidden', 'true');
    count.setAttribute('aria-hidden', 'true');
    button.append(icon, count);
    container.append(button);
    return button;
  });
}

export function setItemIcon(icon, id) {
  const item = ITEMS[id] ?? EQUIPMENT_ITEMS[id];
  const appearance = item?.icon ?? id;
  // Placeable terrain cubes use their original block icon, not a loose-resource sprite.
  const cubeBlock = Boolean(item?.block && item.block !== MATERIAL.workbench && item.block !== MATERIAL.fireplace && item.block !== MATERIAL.cauldron);
  const sprite = Boolean(!cubeBlock && appearance && ITEM_ICON_IDS.has(appearance));
  icon.className = id ? 'item item-' + appearance : '';
  if (item?.pickaxe) icon.classList.add('item-pickaxe');
  if (sprite) icon.classList.add('item-sprite');
  icon.style.backgroundImage = sprite
    ? 'url("' + new URL('./art/items/' + appearance + '.png', import.meta.url).href + '")'
    : item?.pickaxe
      ? pickaxeIcon(item.pickaxe)
      : '';
}

// Highlight precisely the equipment slot that accepts this item.
export function equipmentSlotForItem(id) {
  if (Object.hasOwn(SNORKELS, id)) return 'head';
  if (Object.hasOwn(FEET_GEAR, id)) return 'feet';
  if (id === ROOT_RING.id) return 'ring';
  if (Object.hasOwn(HOOKS, id) || id === WOODEN_SHIELD.id) return 'offhand';
  return ADDONS[id]?.addonSlot ? 'addon-' + ADDONS[id].addonSlot : null;
}

function drawStack(button, stack) {
  setItemIcon(button.querySelector('span'), stack?.id);
  button.querySelector('b').textContent = stack?.count > 1 ? stack.count : '';
  button.toggleAttribute('data-filled', Boolean(stack));
}

function drawSlots(buttons, stacks, selected) {
  for (const [index, button] of buttons.entries()) {
    const stack = stacks[index];
    const label = { hotbar: 'Hotbar', backpack: 'Backpack', chest: 'Chest', head: 'Head equipment', feet: 'Feet equipment', ring: 'Ring equipment', offhand: 'Off-hand equipment' }[button.dataset.group] ?? button.dataset.group.replace('addon-', 'Accessory ') ;
    const details = stack
      ? ITEMS[stack.id].name + (stack.count > 1 ? ' × ' + stack.count : '')
      : 'Empty';
    drawStack(button, stack);
    const isEquip = ['head', 'feet', 'ring', 'offhand'].includes(button.dataset.group) || button.dataset.group.startsWith('addon-');
    button.setAttribute('aria-label', (isEquip ? label : label + ' ' + (index + 1)) + ', ' + details);
    if (isEquip) button.title = stack ? '' : label;
    if (selected !== undefined) button.setAttribute('aria-pressed', String(index === selected));
  }
}

function itemStats(id, item, stack) {
  const quality = stack.quality === "perfect" ? "Perfect · " : "";
  if (id === STEW.id) {
    const recipe = stewRecipe(stack.ingredients);
    if (!recipe) return "";
    const risk = 1 - recipe.poisonIngredients.reduce((chance,id)=>chance*(1-FOODS[id].poisonChance),1);
    return [recipe.heal ? recipe.heal + " health" : "", recipe.oxygen ? recipe.oxygen + " s oxygen" : "", risk ? Math.round(risk*100) + "% poison risk" : ""].filter(Boolean).join(" · ");
  }
  if (item.weapon?.damage) return quality + Number((item.weapon.damage * weaponDamageMultiplier(stack)).toFixed(2)) + ' damage';
  if (id === ARROW.id) return ARROW.damage + ' damage';
  if (id === POISON_ARROW.id) return POISON_ARROW.damage + ' damage + poison';
  if (item.range) return Math.round(item.range / TILE) + ' block reach';
  if (item.weapon?.id === BOW.id) return quality + Number((ARROW.damage * weaponDamageMultiplier(stack)).toFixed(2)) + ' damage per fully drawn arrow';
  if (id === KELP_DRESSING.id) return 'Restores up to ' + KELP_DRESSING.heal + ' health';
  if (item.oxygen) {
    return 'Restores ' + item.oxygen + ' s oxygen' + (item.poisonChance ? ' · ' + Math.round(item.poisonChance * 100) + '% poison risk' : '');
  }
  if (item.heal) {
    return 'Restores up to ' + item.heal + ' health' + (item.poisonChance ? ' · ' + Math.round(item.poisonChance * 100) + '% poison risk' : '');
  }
  if (item.bonusSeconds) return '+' + item.bonusSeconds + ' s underwater';
  if (item.swimMultiplier) return item.swimMultiplier + '× swim speed';
  if (item.protection) return quality + Math.round((item.protection + (stack.quality === 'perfect' ? .05 : 0)) * 100) + '% damage reduction';
  if (item.miningSpeed) return '+' + Math.round(item.miningSpeed * 100) + '% mining speed';
  if (item.moveSpeed) return '+' + Math.round(item.moveSpeed * 100) + '% ground movement speed';
  if (item.fallProtection) return '-' + Math.round(item.fallProtection * 100) + '% fall damage';
  if (item.oreSense) return 'Nearby ore veins glimmer';
  if (item.inkBurst) return `Below ${Math.round(item.inkBurst.threshold * 100)}% health · Blinds foes within ${item.inkBurst.radius} blocks · ${item.inkBurst.cooldown}s recharge`;
  if (item.pickaxe) {
    const tier = 'Mining tier ' + item.pickaxe;
    return item.miningTime ? tier + ' · ' + Math.round((1 - item.miningTime) * 100) + '% less mining time' : tier;
  }
  if (id === ROOT_RING.id) return `F · Lift and bind a foe · ${ROOT_RING.cooldown}s recharge`;
  if (Object.hasOwn(HOOKS, id)) return 'E · Fire hook toward cursor · Space to jump off';
  if (id === 'breath-flask') return 'Full breath · 10 min cooldown';
  if (id === 'empty-breath-flask') return 'Refill in Crafting · 1 kelp';
  if (ITEMS[id]?.type === 'recipe') return 'Use to permanently learn the recipe';
  if (id === 'explorers-map') return 'Opens while held';
  if (id === 'raft-log') return 'Right-click open water · up to 15 per raft';
  if (id === 'raft-helm') return 'Right-click a raft log · E to steer';
  if (id === 'raft-anchor') return 'Right-click a raft log / E to raise or lower';
  if (id === 'raft-reclaimer') return 'Right-click a raft log / Click installed reclaimer or press E to pack';
  if (id === 'packed-raft') return (stack.raft?.cells?.filter(cell => cell[3] === 1).length ?? 0) + ' logs / Right-click open water to relaunch';
  if (id === 'raft-sail') return 'Right-click a raft log · E to raise/lower · catches wind';
  return '';
}

export function createInventoryUi(panel, { getInventory, getChest, getSnorkel, getFeet, getRing, getOffhand, getAddon, onMove, onSelect, canMove, moveInventoryStack, collectChest }) {
  const hudSlots = createSlots(document.getElementById('hotbar-slots'), 'hotbar', HOTBAR_SIZE);
  const panelHotbar = createSlots(panel.querySelector('#backpack-hotbar'), 'hotbar', HOTBAR_SIZE);
  const backpackSlots = createSlots(panel.querySelector('#backpack-slots'), 'backpack', BACKPACK_SIZE);
  const chestSlots = createSlots(panel.querySelector('#chest-slots'), 'chest', CHEST_SIZE);
  const headSlot = panel.querySelector('#backpack-head-slot');
  const feetSlot = panel.querySelector('#backpack-feet-slot');
  const ringSlot = panel.querySelector('#backpack-ring-slot');
  const offhandSlot = panel.querySelector('#backpack-offhand-slot');
  const addonSlots = ['head', 'chest', 'legs', 'feet', 'hands'];
  const equipSlots = {
    head: { slot: headSlot, label: panel.querySelector('#backpack-head-label'), fallback: 'Head', get: getSnorkel },
    feet: { slot: feetSlot, label: panel.querySelector('#backpack-feet-label'), fallback: 'Feet', get: getFeet },
    ring: { slot: ringSlot, label: panel.querySelector('#backpack-ring-label'), fallback: 'Ring', get: getRing },
    offhand: { slot: offhandSlot, label: panel.querySelector('#backpack-offhand-label'), fallback: 'Off-hand', get: getOffhand },
    ...Object.fromEntries(addonSlots.map((type) => ['addon-' + type, {
      slot: panel.querySelector('#backpack-addon-' + type + '-slot'),
      label: panel.querySelector('#backpack-addon-' + type + '-label'),
      fallback: type.charAt(0).toUpperCase() + type.slice(1), get: () => getAddon(type),
    }])),
  };
  const groups = {
    hotbar: panelHotbar, backpack: backpackSlots, chest: chestSlots,
    ...Object.fromEntries(Object.entries(equipSlots).map(([group, { slot }]) => [group, [slot]])),
  };
  const chestStorage = panel.querySelector('#chest-storage');
  const chestCount = panel.querySelector('#chest-count');
  const packCount = panel.querySelector('#pack-count');
  const collectAll = panel.querySelector('#chest-collect-all');
  const chestStatus = panel.querySelector('#chest-status');
  const close = panel.querySelector('[data-close]');
  const inventoryFocus = panel.querySelector('#inventory-focus');
  const armorSlot = panel.querySelector('#backpack-armor').parentElement;
  const game = panel.parentElement;
  const tooltip = panel.querySelector('#inventory-tooltip');
  const tooltipName = tooltip.querySelector('strong');
  const tooltipStats = tooltip.querySelector('small');
  const tooltipDescription = tooltip.querySelector('em');
  let chestId;
  const ghost = panel.querySelector('#inventory-drag');
  let gesture;
  let picked;
  let highlighted;
  let tooltipSlot;

  const address = (button) => ({ group: button.dataset.group, index: Number(button.dataset.index) });
  const stackAt = (button) => {
    const { group, index } = address(button);
    if (Object.hasOwn(equipSlots, group)) {
      const equipped = equipSlots[group].get?.();
      return equipped && { id: equipped.id, count: 1 };
    }
    return (group === 'chest' ? getChest(chestId) : getInventory()[group])?.[index];
  };
  function showCompatibleSlots(id) {
    const destination = equipmentSlotForItem(id);
    for (const [group, { slot }] of Object.entries(equipSlots)) {
      slot.toggleAttribute('data-compatible', Boolean(destination && group === destination));
    }
  }
  const slotAt = (element) => element?.closest('#backpack-panel .slot[data-group]');
  const slotAtPointer = ({ clientX, clientY }) => slotAt(document.elementFromPoint(clientX, clientY));

  function renderTooltip() {
    if (!tooltipSlot) return;
    const stack = tooltipSlot === armorSlot ? { id: armorSlot.dataset.item, count: 1, quality: armorSlot.dataset.quality } : stackAt(tooltipSlot);
    const item = ITEMS[stack?.id] ?? EQUIPMENT_ITEMS[stack?.id];
    const anchor = tooltipSlot.getBoundingClientRect();
    const bounds = panel.contains(tooltipSlot) ? panel.getBoundingClientRect() : null;
    if (!item || !anchor.height || (bounds && (!panel.open || anchor.bottom <= bounds.top || anchor.top >= bounds.bottom))) {
      tooltipSlot.removeAttribute('aria-describedby');
      tooltip.hidden = true;
      return;
    }

    const host = bounds ? panel : game;
    if (tooltip.parentElement !== host) host.append(tooltip);
    tooltipName.textContent = item.name + (stack.count > 1 ? ' × ' + stack.count : '');
    tooltipStats.textContent = itemStats(stack.id, item, stack);
    if (!bounds && canToss(stack.id)) {
      const tip = globalThis.matchMedia?.('(pointer: coarse)').matches ? 'Drag into the world to throw' : 'X · Throw toward cursor';
      tooltipStats.textContent += (tooltipStats.textContent ? ' · ' : '') + tip;
    }
    tooltipStats.hidden = !tooltipStats.textContent;
    tooltipDescription.textContent = stack.id === STEW.id ? "Ingredients: " + (stack.ingredients ?? []).map(id=>FOODS[id].name).join(", ") : item.description;
    tooltip.hidden = false;
    tooltipSlot.setAttribute('aria-describedby', tooltip.id);

    const gap = 8;
    const { offsetWidth: width, offsetHeight: height } = tooltip;
    const { clientWidth, clientHeight } = document.documentElement;
    const left = (anchor.left + anchor.right - width) / 2;
    const above = anchor.top - height - gap;
    const top = above >= gap ? above : anchor.bottom + gap;
    tooltip.style.left = Math.max(gap, Math.min(left, clientWidth - width - gap)) + 'px';
    tooltip.style.top = Math.max(gap, Math.min(top, clientHeight - height - gap)) + 'px';
  }

  function showTooltip(slot) {
    tooltipSlot?.removeAttribute('aria-describedby');
    tooltipSlot = slot;
    tooltip.hidden = true;
    if (!picked) showCompatibleSlots(slot && slot !== armorSlot ? stackAt(slot)?.id : null);
    renderTooltip();
  }

  for (const slot of [...hudSlots, ...Object.values(groups).flat(), armorSlot]) {
    // Equipment rows include the item name; either the icon or label can reveal its tooltip.
    const hoverTarget = slot.closest('.gear-slots li') ?? slot;
    hoverTarget.addEventListener('pointerenter', ({ pointerType }) => {
      if (pointerType !== 'touch' && !gesture) showTooltip(slot);
    });
    hoverTarget.addEventListener('pointerleave', ({ pointerType }) => {
      if (pointerType !== 'touch' && tooltipSlot === slot && !slot.matches(':focus-visible')) showTooltip(null);
    });
    slot.addEventListener('focus', () => {
      if (slot.matches(':focus-visible')) showTooltip(slot);
    });
    slot.addEventListener('blur', () => {
      if (tooltipSlot === slot && !hoverTarget.matches(':hover')) showTooltip(null);
    });
  }
  game.addEventListener('pointerdown', () => showTooltip(null), { capture: true });
  panel.addEventListener('scroll', renderTooltip);
  window.addEventListener('resize', renderTooltip);

  function pick(button) {
    picked?.removeAttribute('data-picked');
    picked = button;
    picked?.setAttribute('data-picked', '');
    showCompatibleSlots(picked ? stackAt(picked)?.id : (tooltipSlot && tooltipSlot !== armorSlot ? stackAt(tooltipSlot)?.id : null));
  }

  function highlight(button) {
    highlighted?.removeAttribute('data-drop-target');
    highlighted = button;
    highlighted?.setAttribute('data-drop-target', '');
  }

  function move(from, to) {
    pick(null);
    if (!canMove() || from === to) return;
    const source = address(from);
    const target = address(to);
    if (moveInventoryStack(chestId, source, target)) {
      chestStatus.textContent = '';
      onMove();
      playSound('sfx.ui.confirm');
    } else playSound('sfx.ui.invalid');
  }

  function activate(button) {
    if (picked) move(picked, button);
    else if (stackAt(button)) { pick(button); playSound('sfx.ui.navigate'); }
  }

  function endGesture() {
    gesture = null;
    ghost.hidden = true;
    highlight(null);
  }

  collectAll.addEventListener('click', () => {
    if (!canMove() || gesture) return;
    showTooltip(null);
    pick(null);
    if (collectChest(chestId)) { onMove(); playSound('sfx.ui.confirm'); }
    else playSound('sfx.ui.invalid');
    chestStatus.textContent = collectAll.disabled ? '' : 'Inventory full. Remaining items are in the chest.';
  });

  panel.addEventListener('pointerdown', (event) => {
    const button = slotAt(event.target);
    if (!button || gesture || event.button !== 0) return;
    gesture = { button, id: event.pointerId, x: event.clientX, y: event.clientY, dragging: false };
    button.setPointerCapture(event.pointerId);
  });
  panel.addEventListener('pointermove', (event) => {
    if (gesture?.id !== event.pointerId) return;
    if (!gesture.dragging) {
      const stack = stackAt(gesture.button);
      if (!stack || Math.hypot(event.clientX - gesture.x, event.clientY - gesture.y) < 6) return;
      gesture.dragging = true;
      showTooltip(null);
      pick(gesture.button);
      drawStack(ghost, stack);
      ghost.hidden = false;
    }
    ghost.style.left = event.clientX + 'px';
    ghost.style.top = event.clientY + 'px';
    highlight(slotAtPointer(event));
  });
  panel.addEventListener('pointerup', (event) => {
    if (gesture?.id !== event.pointerId) return;
    const { button, dragging } = gesture;
    const target = slotAtPointer(event);
    endGesture();
    if (dragging) {
      if (target) move(button, target);
      else pick(null);
    } else if (target === button) activate(button);
    if (event.pointerType === 'touch' && !dragging && picked === target) showTooltip(target);
  });
  armorSlot.addEventListener('pointerup', ({ pointerType }) => {
    if (pointerType === 'touch') showTooltip(armorSlot);
  });
  for (const name of ['pointercancel', 'lostpointercapture']) {
    panel.addEventListener(name, ({ pointerId }) => {
      if (gesture?.id !== pointerId) return;
      endGesture();
      pick(null);
    });
  }
  panel.addEventListener('click', (event) => {
    const button = slotAt(event.target);
    if (button && event.detail === 0) activate(button);
  });
  panel.addEventListener('keydown', (event) => {
    if ((event.target === close || event.target === inventoryFocus || event.target.id === 'inventory-pane') && event.code === 'ArrowDown') {
      event.preventDefault();
      (chestId ? chestSlots : panelHotbar)[0].focus();
      return;
    }
    const button = slotAt(event.target);
    if (!button) return;
    const { group, index } = address(button);
    const columns = group === 'chest' ? 4 : 6;
    const direction = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -columns, ArrowDown: columns }[event.code];
    if (direction === undefined) return;
    event.preventDefault();

    // In the centered layout the equipped slots sit to the left of the pack.
    const gearOnLeft = panel.classList.contains('pack') && matchMedia('(min-width: 900px) and (min-height: 431px)').matches;
    const towardGear = gearOnLeft ? 'ArrowLeft' : 'ArrowRight';
    const towardItems = gearOnLeft ? 'ArrowRight' : 'ArrowLeft';
    const edge = gearOnLeft ? 0 : columns - 1;
    if (Object.hasOwn(equipSlots, group) && event.code === towardItems) panelHotbar[edge].focus();
    else if (group === 'head' && event.code === 'ArrowDown') feetSlot.focus();
    else if (group === 'feet' && event.code === 'ArrowUp') headSlot.focus();
    else if (group === 'feet' && event.code === 'ArrowDown') ringSlot.focus();
    else if (group === 'ring' && event.code === 'ArrowUp') feetSlot.focus();
    else if (group === 'ring' && event.code === 'ArrowDown') offhandSlot.focus();
    else if (group === 'addon-hands' && event.code === 'ArrowUp') equipSlots['addon-feet'].slot.focus();
    else if (group === 'addon-hands' && event.code === 'ArrowDown') offhandSlot.focus();
    else if (group === 'offhand' && event.code === 'ArrowUp') ringSlot.focus();
    else if (group === 'hotbar' && index === edge && event.code === towardGear) headSlot.focus();
    else if (group === 'backpack' && index % columns === edge && event.code === towardGear) (index >= 12 ? feetSlot : headSlot).focus();
    else if (group === 'hotbar' && event.code === 'ArrowDown') backpackSlots[index].focus();
    else if (group === 'hotbar' && event.code === 'ArrowUp' && chestId) chestSlots[Math.min(index, 3) + 4].focus();
    else if (group === 'backpack' && index < 6 && event.code === 'ArrowUp') panelHotbar[Math.min(index, HOTBAR_SIZE - 1)].focus();
    else if (group === 'chest' && index >= 4 && event.code === 'ArrowDown') panelHotbar[index - 4].focus();
    else groups[group][index + direction]?.focus();
  });
  function clearSelection() {
    showTooltip(null);
    endGesture();
    pick(null);
  }
  panel.addEventListener('close', clearSelection);
  for (const [index, slot] of hudSlots.entries()) {
    slot.addEventListener('click', (event) => {
      onSelect(index);
      if (event.detail) slot.blur();
      if (event.pointerType === 'touch') showTooltip(slot);
    });
  }

  return {
    clearSelection,
    clearTooltip: () => showTooltip(null),
    showChest(chest) {
      chestId = chest?.id;
      chestStatus.textContent = '';
      const title = panel.querySelector('#backpack-title');
      title.textContent = chest?.name ?? 'Chest';
      title.hidden = !chest;
      panel.setAttribute('aria-label', chest ? title.textContent : 'Inventory and crafting');
      chestStorage.hidden = !chest;
      panel.querySelector('#chest-backpack-label').hidden = !chest;
    },
    openChestId: () => panel.open ? chestId : undefined,
    render(selected) {
      const { hotbar, backpack } = getInventory();
      drawSlots(hudSlots, hotbar, selected);
      drawSlots(panelHotbar, hotbar, selected);
      drawSlots(backpackSlots, backpack);
      packCount.textContent = backpack.filter(Boolean).length + ' / ' + BACKPACK_SIZE;
      for (const [group, { slot, label, fallback, get }] of Object.entries(equipSlots)) {
        const equipped = get?.();
        drawSlots([slot], [equipped && { id: equipped.id, count: 1 }]);
        label.textContent = group === 'ring' && equipped ? 'Root ring [F]'
          : group === 'offhand' && Object.hasOwn(HOOKS, equipped?.id) ? `${equipped.name} [E]`
          : (equipped?.name ?? fallback);
      }
      if (chestId) {
        const slots = getChest(chestId);
        drawSlots(chestSlots, slots);
        const occupied = slots.filter(Boolean).length;
        chestCount.textContent = occupied + ' / ' + CHEST_SIZE + ' slots';
        collectAll.disabled = occupied === 0;
      }
      renderTooltip();
    },
  };
}
