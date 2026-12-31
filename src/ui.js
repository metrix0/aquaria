import { renderCityShop } from './city-shops.js';
import { createWorldMap } from './world-map.js';
import { hasMaps, renderCharts, renderHeldMap, renderMarket } from './chart-ui.js';
import { readChart } from './charts.js';
import { renderRuneInventory } from './rune-ui.js';
import { playSound } from './audio/engine.js';
import { bindSupport } from './support-ui.js';
import { createLifeAnimation } from './life-animation.js';
import { BREATH_FLASK, EMPTY_BREATH_FLASK, breathFlaskCooldown, breathFlaskTimeLabel } from './breath-flask.js';
import { advanceSkyView, skyInterfaceOpacity } from './sky-camera.js';
import { ARMOR } from './content.js';
import { ISLAND_DEEPSTONE_ROW, isDryIslandCave } from './world/island-cave.js';
import { JUNGLE_CAVE, isDryJungleCave } from './world/jungle-cave.js';
import { TILE, WEST_EXTENSION } from './world/generation.js';
import { createCharacterRenderer } from './character.js';
import { createCharacterEditor } from './character-editor.js';
import { createCraftingUi } from './crafting-ui.js';
import { recipes } from './crafting-recipes.js';
import { createDeployUi } from './deploy-ui.js';
import { createInventoryUi, setItemIcon } from './inventory-ui.js';
import { GRAPPLING_HOOK, HOOKS, ITEMS } from './inventory.js';
import { SPELLS, spellCooldown } from './spells.js';
import { createItemsMenu } from './items-menu.js';
import { createDropsUI } from './drops-ui.js';
import { createClassesUI } from './classes-ui.js';
import { createSpawnMenu } from './spawn-menu.js';
import { ringCooldown } from './gameplay/root-ring.js';
import { CLASS_DEFS, equippedSkill, SKILL_KEYS } from './classes.js';
import { WARDEN_SKILLS } from './gameplay/warden.js';
import { SCHOLAR_SKILLS, feastChoice } from './gameplay/scholar.js';
import { WAYFARER_SKILLS } from './gameplay/wayfarer.js';
import { BOW } from './content.js';
import { MAX_HEALTH, playerHeadInWater, playerStatusEffects } from './gameplay/player.js';
import { formatBossHp, getActiveKrakenBoss } from './kraken-art.js';
import { hudVisibility } from './hud-state.js';
import { nearestDowned, REVIVE_SECONDS } from './gameplay/revival.js';
import { areaDepth, canCraftItem, nearestItem, oxygenCapacity } from './gameplay/simulation.js';

import { TELEPORT_DESTINATIONS } from './gameplay/teleport.js';

// The HUD runs every frame. Reassigning hidden can mutate the attribute even
// when visibility hasn't changed, invalidating styles on the game container.
function setHidden(element, hidden) {
  if (element.hidden !== hidden) element.hidden = hidden;
}

export function createUI(actions, version) {
  const byId = (id) => document.getElementById(id);
  const fields = Object.fromEntries([
    'depth', 'depth-label', 'depth-meter', 'health-label', 'health-fill', 'hud-context', 'air-label', 'air-fill', 'oxygen-meter',
    'interact', 'feedback', 'backpack-chest-label', 'room-status', 'room-invitation', 'room-create', 'room-join', 'room-copy',
    'room-leave', 'room-join-form', 'multiplayer', 'breath-warning', 'life-game-over',
    'mana-meter', 'mana-fill', 'mana-label', 'wayfarer-status',
  ].map((id) => [id, byId(id)]));
  const panels = [...document.querySelectorAll('dialog')];
  const mapPanel = byId('world-map-panel');
  const worldMap = createWorldMap(mapPanel, actions.getGame);
  const backpack = byId('backpack-panel');
  const craftingUI = createCraftingUi(backpack, actions);
  const playerView = document.documentElement.classList.contains('clean-play');
  const craftHint = byId('craft-hint');
  const handRecipes = recipes.filter(({ recipe }) => !recipe.station);

  function updateCraftHint(game) {
    const available = !game.progress.craftHintDismissed && !game.player.downed && handRecipes.some(({ recipe }) => canCraftItem(game, recipe));
    if (craftHint.hidden === available) craftHint.hidden = !available;
  }
  const itemsMenu = createItemsMenu(byId('items-panel'), actions.giveItem);
  createDropsUI(byId('drops-content'));
  const classesUI = createClassesUI(byId('classes-panel'), byId('skilltree-panel'), {
    ...actions, notify: (message) => notify(message), openClasses: () => open('classes-panel'),
  });
  createSpawnMenu(byId('spawn-panel'), actions.spawnEnemy);
  const characterEditor = createCharacterEditor(byId('customize-panel'), actions.customize);
  const explorer = playerView && byId('gear-explorer').getContext('2d');
  const drawExplorer = explorer && createCharacterRenderer(explorer);
  const inventoryUI = createInventoryUi(backpack, {
    getInventory: actions.getInventory,
    getChest: actions.getChest,
    moveInventoryStack: actions.moveInventoryStack,
    collectChest: actions.collectChest,
    notify,
    getSnorkel: actions.getSnorkel,
    getFeet: actions.getFeet,
    getRing: actions.getRing,
    getOffhand: actions.getOffhand,
    getAddon: actions.getAddon,
    onMove: actions.inventoryChanged,
    onSelect: actions.select,
    onThrow: actions.throwFromSlot,
    onAim: actions.aimThrow,
    canMove: actions.canMoveInventory,
  });
  const touch = matchMedia('(pointer: coarse)').matches;
  let toastTimer;
  const updateLifeAnimation = createLifeAnimation(byId('life-hearts'));
  let ringWasCharging = false;
  let ringFlashUntil = 0;
  const ringSlot = byId('cast-ring');
  const ringTimer = ringSlot.querySelector('b');
  const hookSlot = byId('use-hook');
  // Reuse the inventory's actual grappling-hook sprite instead of the obsolete CSS glyph.
  setItemIcon(hookSlot.querySelector('span'), GRAPPLING_HOOK.id);
  const wardenSkills = byId('warden-skills');
  const skillButtons = [...document.querySelectorAll('[data-skill-slot]')];
  const skillDefs = [...WARDEN_SKILLS, ...WAYFARER_SKILLS, ...SCHOLAR_SKILLS];
  const skillGlyphs = { shieldRush: '\u26e8', rage: '\u2694', aegisAura: '\u2727', horizonShot: '\u27b6', counter: '\u21c4', huntersMark: '\u25ce', hyperBeam: '\u2726', beastFlask: '\u2697', feast: '\u2668' };
  const braceLabel = byId('warden-brace');
  const statusEffects = byId('status-effects');
  const statusTooltip = byId('status-tooltip');
  const statusTitle = statusTooltip?.querySelector('strong');
  const statusDesc = statusTooltip?.querySelector('em');
  const statusNodes = new Map();
  let hoveredEffectId = null;
  let lastEffects = [];

  function renderStatusTooltip() {
    if (!statusTooltip) return;
    const active = hoveredEffectId && !panels.some((panel) => panel.open)
      ? lastEffects.find((effect) => effect.id === hoveredEffectId)
      : null;
    const node = active && statusNodes.get(active.id);
    if (!active || !node) {
      setHidden(statusTooltip, true);
      return;
    }
    const unit = active.seconds === 1 ? 'second' : 'seconds';
    const description = `${active.detail} Duration ${active.seconds} ${unit}.`;
    if (statusTitle.textContent !== active.title) statusTitle.textContent = active.title;
    if (statusDesc.textContent !== description) statusDesc.textContent = description;
    setHidden(statusTooltip, false);
    const anchor = node.getBoundingClientRect();
    const { offsetWidth: width, offsetHeight: height } = statusTooltip;
    const { clientWidth, clientHeight } = document.documentElement;
    const left = Math.max(8, Math.min(anchor.left - width - 8, clientWidth - width - 8));
    const top = Math.max(8, Math.min(anchor.top + (anchor.height - height) / 2, clientHeight - height - 8));
    statusTooltip.style.left = left + 'px';
    statusTooltip.style.top = top + 'px';
  }

  function updateStatusEffects(game) {
    if (!statusEffects) return;
    const active = playerStatusEffects(game.player);
    lastEffects = active;
    if (!active.length && !statusNodes.size) return;
    const activeIds = new Set(active.map((effect) => effect.id));
    for (const [id, node] of statusNodes) {
      if (!activeIds.has(id)) {
        node.remove();
        statusNodes.delete(id);
        if (hoveredEffectId === id) hoveredEffectId = null;
      }
    }
    for (const [index, effect] of active.entries()) {
      let node = statusNodes.get(effect.id);
      if (!node) {
        node = document.createElement('button');
        node.type = 'button';
        node.className = 'status-effect';
        node.dataset.effect = effect.id;
        const icon = document.createElement('span');
        icon.className = 'status-icon status-icon-' + effect.id;
        icon.setAttribute('aria-hidden', 'true');
        const duration = document.createElement('b');
        duration.setAttribute('aria-hidden', 'true');
        node.append(icon, duration);
        node.addEventListener('pointerenter', ({ pointerType }) => {
          if (pointerType !== 'touch') {
            hoveredEffectId = effect.id;
            renderStatusTooltip();
          }
        });
        node.addEventListener('pointerleave', ({ pointerType }) => {
          if (pointerType !== 'touch' && hoveredEffectId === effect.id && !node.matches(':focus-visible')) {
            hoveredEffectId = null;
            renderStatusTooltip();
          }
        });
        node.addEventListener('focus', () => {
          if (node.matches(':focus-visible')) {
            hoveredEffectId = effect.id;
            renderStatusTooltip();
          }
        });
        node.addEventListener('blur', () => {
          if (hoveredEffectId === effect.id && !node.matches(':hover')) {
            hoveredEffectId = null;
            renderStatusTooltip();
          }
        });
        node.addEventListener('click', (event) => {
          if (event.pointerType === 'touch') {
            hoveredEffectId = hoveredEffectId === effect.id ? null : effect.id;
            renderStatusTooltip();
          }
        });
        statusNodes.set(effect.id, node);
      }
      if (statusEffects.children[index] !== node) statusEffects.insertBefore(node, statusEffects.children[index] ?? null);
      const timer = node.lastElementChild;
      const timerText = effect.labelText ?? (effect.seconds + 's');
      if (timer.textContent !== timerText) timer.textContent = timerText;
      const label = effect.labelText
        ? `${effect.title}, ${effect.labelText}`
        : `${effect.title}, ${effect.seconds} ${effect.seconds === 1 ? 'second' : 'seconds'} remaining`;
      if (node.getAttribute('aria-label') !== label) node.setAttribute('aria-label', label);
    }
    renderStatusTooltip();
  }

  function updateHook() {
    const item = actions.getOffhand();
    setHidden(hookSlot, !item);
    if (!item) return;
    if (hookSlot.dataset.item !== item.id) {
      hookSlot.dataset.item = item.id;
      setItemIcon(hookSlot.querySelector('span'), item.id);
      const label = Object.hasOwn(HOOKS, item.id) ? item.name + ' / Interact' : item.name + ' (passive) / Interact';
      hookSlot.setAttribute('aria-label', label);
      hookSlot.title = label;
    }
  }

  const spellSlots = document.querySelectorAll('#hotbar-slots .slot');
  function updateSpellTimers(game) {
    // Tomes share a cooldown, but each can have a different mana cost.
    let tomeSeconds;
    spellSlots.forEach((slot, i) => {
      const item = ITEMS[game.inventory.hotbar[i]?.id];
      let label;
      if (item?.id === BREATH_FLASK.id || item?.id === EMPTY_BREATH_FLASK.id) {
        const seconds = breathFlaskCooldown(game);
        if (seconds > 0) label = breathFlaskTimeLabel(seconds);
      } else if (item?.form === 'tome') {
        const manaReady = game.player.skillBonuses?.manaCapacity && game.player.mana >= SPELLS[item.spell]?.cooldown;
        if (!manaReady) {
          tomeSeconds ??= Math.ceil(spellCooldown(game, item));
          if (tomeSeconds > 0) label = tomeSeconds + 's';
        }
      }
      if (slot.dataset.spellCooldown === label) return;
      if (label) slot.dataset.spellCooldown = label;
      else delete slot.dataset.spellCooldown;
    });
  }

  function updateRing(game) {
    const equipped = Boolean(actions.getRing());
    setHidden(ringSlot, !equipped);
    const seconds = equipped ? Math.ceil(ringCooldown(game)) : 0;
    if (equipped && ringWasCharging && !seconds) ringFlashUntil = game.elapsed + .9;
    if (!equipped) ringFlashUntil = 0;
    ringWasCharging = seconds > 0;
    ringSlot.toggleAttribute('data-charging', ringWasCharging);
    if (ringSlot.getAttribute('aria-disabled') !== String(ringWasCharging)) {
      ringSlot.setAttribute('aria-disabled', String(ringWasCharging));
    }
    ringSlot.toggleAttribute('data-recharged', equipped && game.elapsed < ringFlashUntil);
    const label = seconds ? `Root Ring recharging, ${seconds} seconds` : 'Cast Root Ring';
    if (ringSlot.getAttribute('aria-label') !== label) ringSlot.setAttribute('aria-label', label);
    const text = seconds ? seconds + 's' : '';
    if (ringTimer.textContent !== text) ringTimer.textContent = text;
  }

  function setText(id, value) {
    const element = fields[id];
    if (element && element.textContent !== value) element.textContent = value;
  }

  function notify(message) {
    fields.feedback.textContent = message;
    fields.feedback.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { fields.feedback.hidden = true; }, 2700);
  }

  const skyPanels = new Set([byId('classes-panel'), byId('skilltree-panel')]);
  let skyProgress = 0;
  const skyReducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  function closePanel(panel, immediate = false, silent = immediate) {
    if (!panel.open || panel.classList.contains('sky-leaving') && !immediate) return;
    if (panel.id === 'rune-panel') actions.leaveRune();
    if (!silent) {
      if (panel.id === 'backpack-panel') {
        playSound(inventoryUI.openChestId() ? 'sfx.world.chest.close' : 'sfx.ui.inventory.close');
      } else playSound('sfx.ui.cancel');
    }
    if (!skyPanels.has(panel) || immediate || skyReducedMotion()) {
      panel.classList.remove('sky-leaving');
      panel.close();
      if (skyPanels.has(panel) && !immediate) skyProgress = 0;
      return;
    }
    panel.classList.add('sky-leaving');
  }
  for (const panel of panels) {
    panel.addEventListener('cancel', event => { event.preventDefault(); closePanel(panel); });
    panel.addEventListener('close', () => {
      if (!panel.open) panel.classList.remove('sky-leaving');
    });
  }
  function updateSky(dt) {
    const panel = [...skyPanels].find(p => p.open);
    if (!panel) { skyProgress = 0; return 0; }
    const opening = !panel.classList.contains('sky-leaving');
    skyProgress = advanceSkyView(skyProgress, opening, dt, skyReducedMotion());
    panel.style.setProperty('--sky-opacity', String(skyInterfaceOpacity(skyProgress)));
    if (!opening && skyProgress === 0) {
      panel.close();
      panel.classList.remove('sky-leaving');
    }
    return skyProgress;
  }
  const inventoryFocus = byId('inventory-focus');
  const craftFocus = byId('craft-focus');
  function selectPane(pane) {
    if (backpack.dataset.pane === pane) return;
    backpack.dataset.pane = pane;
    inventoryFocus.setAttribute('aria-pressed', String(pane === 'inventory'));
    craftFocus.setAttribute('aria-pressed', String(pane === 'craft'));
    if (pane === 'craft') {
      inventoryUI.clearSelection();
      actions.dismissCraftHint();
    }
  }
  function focusPane(pane) {
    selectPane(pane);
    if (pane === 'craft') craftingUI.focus();
    else (inventoryFocus.getClientRects().length ? inventoryFocus : byId('inventory-pane')).focus({ preventScroll: true });
  }
  inventoryFocus.addEventListener('click', () => focusPane('inventory'));
  craftFocus.addEventListener('click', () => focusPane('craft'));
  byId('inventory-pane').addEventListener('focusin', () => selectPane('inventory'));
  byId('craft-panel').addEventListener('focusin', () => selectPane('craft'));

  function openInventory(pane, source) {
    if (backpack.open) {
      if (!inventoryUI.openChestId() && backpack.dataset.pane !== pane) {
        focusPane(pane);
        return;
      }
      const leavingChest = inventoryUI.openChestId() && pane === 'craft';
      closePanel(backpack);
      if (!leavingChest) return;
    }
    const chest = source?.kind === 'chest' ? source : undefined;
    backpack.classList.toggle('pack', playerView && !chest);
    inventoryUI.showChest(chest);
    inventoryFocus.hidden = Boolean(chest);
    craftFocus.hidden = Boolean(chest);
    byId('craft-panel').hidden = Boolean(chest);
    selectPane(pane);
    open('backpack-panel', source);
    if (!chest) focusPane(pane);
  }

  function open(id, source) {
    const panel = byId(id);
    if (panel.open) {
      closePanel(panel);
      return;
    }
    const fromSky = [...skyPanels].some(other => other.open);
    for (const other of panels) if (other.open) closePanel(other, true);
    inventoryUI.clearTooltip();
    if (id === 'folio-panel') renderCharts(actions.getGame(),actions.inventoryChanged);
    if (id === 'city-shop-panel') renderCityShop(actions.getGame(),source,actions.inventoryChanged);
    if (id === 'market-panel') renderMarket(actions.getGame(),actions.inventoryChanged);
    if (id === 'items-panel') itemsMenu.selectTab('all');
    actions.beforePanel(id, source);
    if (id === 'classes-panel') classesUI.renderClasses();
    if (id === 'skilltree-panel') classesUI.renderTree();
    if (skyPanels.has(panel)) {
      if (!fromSky) skyProgress = skyReducedMotion() ? 1 : 0;
      panel.classList.remove('sky-leaving');
      panel.style.setProperty('--sky-opacity', String(skyInterfaceOpacity(skyProgress)));
    } else skyProgress = 0;
    panel.showModal();
    if (panel === mapPanel) worldMap.show();
    if (id === 'backpack-panel') {
      if (!source) playSound('sfx.ui.inventory.open');
    } else if (!source) playSound('sfx.ui.navigate');
  }

  bindSupport(open);
  byId('version').textContent = 'v' + version.replace(/\+(\d+)\.([a-f0-9]+)$/i, ' · Build $1 · $2');
  byId('open-maps').addEventListener('click', () => open('world-map-panel'));
  byId('open-charts').addEventListener('click', () => open('folio-panel'));
  byId('unroll-map').addEventListener('click', () => {
    const game = actions.getGame();
    if (game.player.downed || !actions.canMoveInventory()) return;
    if (readChart(game)) actions.inventoryChanged();
    open('folio-panel');
  });
  byId('backpack').addEventListener('click', () => openInventory('inventory'));
  byId('customize').addEventListener('click', () => open('customize-panel'));
  byId('craft').addEventListener('click', () => openInventory('craft'));
  craftHint.addEventListener('click', () => openInventory('craft'));
  byId('items').addEventListener('click', () => open('items-panel'));
  byId('teleport').addEventListener('click', actions.teleportMenu);
  for (const [index, destination] of TELEPORT_DESTINATIONS.entries()) {
    const button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('aria-keyshortcuts', destination.key);
    const key = document.createElement('kbd');
    key.textContent = destination.key;
    const name = document.createElement('span');
    name.textContent = destination.name;
    button.append(key, name);
    button.addEventListener('click', () => actions.teleportTo(index));
    byId('teleport-destinations').append(button);
  }
  byId('spawn').addEventListener('click', () => open('spawn-panel'));
  if (!playerView) byId('kill-nearest-boss').addEventListener('click', actions.killNearestBoss);
  byId('drops').addEventListener('click', () => open('drops-panel'));
  byId('classes').addEventListener('click', () => open('classes-panel'));
  byId('skilltree').addEventListener('click', () => open('skilltree-panel'));
  byId('backpack-class').addEventListener('click', () => open('skilltree-panel'));
  byId('debug-souls').addEventListener('click', actions.grantDebugSouls);
  byId('pause')?.addEventListener('click', () => open('pause-panel'));
  if (playerView) {
    const customize = byId('pause-customize');
    customize.hidden = false;
    customize.addEventListener('click', () => open('customize-panel'));
    document.querySelector('[data-menu="backpack"]').addEventListener('click', () => openInventory('inventory'));
    document.querySelector('[data-menu="pause"]').addEventListener('click', () => open('pause-panel'));
    // Keep the summary under the pointer while the mixer folds up or down.
    const pause = byId('pause-panel');
    byId('audio-settings').querySelector('summary').addEventListener('click', () => {
      pause.style.setProperty('--pause-top', getComputedStyle(pause).marginBlockStart);
    });
    window.addEventListener('resize', () => pause.style.removeProperty('--pause-top'));
  }
  byId('multiplayer').addEventListener('click', () => open('room-panel'));
  byId('resume').addEventListener('click', () => closePanel(byId('pause-panel')));
  byId('reset-world').addEventListener('click', actions.restart);
  createDeployUi(byId('deploy'), byId('deploy-age'), byId('deploy-status'), notify);
  const zoomOut = byId('zoom-out');
  const zoomIn = byId('zoom-in');
  zoomOut.addEventListener('click', () => actions.zoomBy(-1));
  zoomIn.addEventListener('click', () => actions.zoomBy(1));
  const godMode = byId('god-mode');
  godMode.addEventListener('click', actions.toggleGodMode);
  const godModeMore = byId('god-mode-more');
  const godModeMenu = byId('god-mode-menu');
  const cheatButtons = [...(godModeMenu?.querySelectorAll('[data-cheat]') ?? [])];
  function toggleGodModeMenu(open) {
    if (!godModeMenu || !godModeMore) return;
    const next = typeof open === 'boolean' ? open : godModeMenu.hidden;
    godModeMenu.hidden = !next;
    godModeMenu.inert = !next;
    godModeMore.setAttribute('aria-expanded', String(next));
  }
  godModeMore?.addEventListener('click', () => toggleGodModeMenu());
  for (const button of cheatButtons) {
    button.addEventListener('click', () => {
      actions.toggleCheat?.(button.dataset.cheat);
    });
  }
  document.addEventListener('click', (event) => {
    if (!godModeMenu || godModeMenu.hidden) return;
    if (!event.target.closest?.('.god-mode-anchor')) toggleGodModeMenu(false);
  });
  const emotesButton = byId('emotes');
  const emoteBar = byId('emote-bar');
  const danceButton = byId('emote-dance');
  function toggleEmotes(open) {
    if (!emoteBar || !emotesButton) return;
    const next = typeof open === 'boolean' ? open : emoteBar.hidden;
    emoteBar.hidden = !next;
    emoteBar.inert = !next;
    emotesButton.setAttribute('aria-expanded', String(next));
  }
  emotesButton?.addEventListener('click', () => toggleEmotes());
  danceButton?.addEventListener('click', () => actions.dance?.());
  for (const button of emoteBar?.querySelectorAll('[data-emoji]') ?? []) {
    button.addEventListener('click', () => {
      actions.emitEmoji?.(button.dataset.emoji);
      toggleEmotes(false);
    });
  }
  const flightSpeed = byId('flight-speed');
  const flightSpeedValue = byId('flight-speed-value');
  const flightSlower = byId('flight-slower');
  const flightFaster = byId('flight-faster');
  flightSlower.addEventListener('click', () => actions.adjustFlightSpeed(-1));
  flightFaster.addEventListener('click', () => actions.adjustFlightSpeed(1));
  const weatherValue = byId('weather-value');
  byId('weather-prev').addEventListener('click', () => actions.adjustWeather(-1));
  byId('weather-next').addEventListener('click', () => actions.adjustWeather(1));
  const shadows = byId('hide-cave-shadows');
  shadows.addEventListener('click', () => {
    const hidden = shadows.getAttribute('aria-pressed') !== 'true';
    shadows.setAttribute('aria-pressed', String(hidden));
    actions.hideCaveShadows(hidden);
  });
  byId('room-create').addEventListener('click', () => actions.enterRoom());
  byId('room-join-form').addEventListener('submit', (event) => {
    event.preventDefault();
    actions.enterRoom(byId('room-code').value.trim());
  });
  byId('room-copy').addEventListener('click', actions.copyRoom);
  byId('room-leave').addEventListener('click', actions.leaveRoom);
  for (const button of document.querySelectorAll('[data-close]')) button.addEventListener('click', () => closePanel(button.closest('dialog')));
  return {
    open,
    openInventory,
    setZoom(percent, atMinimum, atMaximum) {
      byId('camera-zoom').value = percent + '%';
      zoomOut.disabled = atMinimum;
      zoomIn.disabled = atMaximum;
    },
    godMode(enabled) {
      godMode.setAttribute('aria-pressed', String(enabled));
      flightSpeed.hidden = !enabled;
      godModeMenu?.classList.toggle('above-flight', Boolean(enabled));
    },
    setCheats(cheats) {
      for (const button of cheatButtons) {
        const key = button.dataset.cheat;
        button.setAttribute('aria-pressed', String(Boolean(cheats?.[key])));
      }
    },
    toggleGodModeMenu,
    toggleEmotes,
    dancing(enabled) {
      if (danceButton && danceButton.getAttribute('aria-pressed') !== String(enabled)) {
        danceButton.setAttribute('aria-pressed', String(enabled));
      }
    },
    setFlightSpeed(multiplier, atMinimum, atMaximum) {
      flightSpeedValue.value = 'Speed ' + multiplier + '×';
      flightSlower.disabled = atMinimum;
      flightFaster.disabled = atMaximum;
    },
    setWeather(label) {
      weatherValue.value = label;
    },
    close: (id) => closePanel(byId(id), false, true),
    activePanel: () => panels.find((panel) => panel.open)?.id,
    updateSky,
    updateCraft: craftingUI.render,
    openChestId: inventoryUI.openChestId,
    updateCustomize: (game) => characterEditor.open(game.player.appearance),
    updateBackpack(game) {
      if (drawExplorer) {
        const { appearance, armor, feet } = game.player;
        const snorkel = playerHeadInWater(game.world, game.player) ? actions.getSnorkel()?.id : null;
        explorer.clearRect(0, 0, 32, 36);
        drawExplorer({ x: 16, y: 7, height: 23, grounded: true, facing: 1, dx: 0, dy: 0,
          walkPhase: 0, armor, feet }, appearance, { snorkel, ring: Boolean(actions.getRing()), reducedMotion: true });
      }
      renderRuneInventory(game.progress.runes,playerStatusEffects(game.player));
      byId('open-charts').hidden = !hasMaps(game);
      const classButton = byId('backpack-class');
      const activeClass = CLASS_DEFS[game.classes.active];
      classButton.hidden = !activeClass;
      classButton.textContent = activeClass?.name ?? '';
      const armor = ARMOR[game.player.armor];
      const icon = byId('backpack-armor');
      const slot = icon.parentElement;
      icon.hidden = !armor;
      if (armor) {
        icon.className = 'item item-' + armor.id;
        slot.dataset.item = armor.id;
        slot.dataset.quality = game.player.perfectArmor ? "perfect" : "";
        slot.tabIndex = 0;
        slot.setAttribute('role', 'img');
        slot.setAttribute('aria-label', armor.name);
        slot.removeAttribute('aria-hidden');
      } else {
        delete slot.dataset.item;
        delete slot.dataset.quality;
        slot.removeAttribute('tabindex');
        slot.removeAttribute('role');
        slot.removeAttribute('aria-label');
        slot.setAttribute('aria-hidden', 'true');
      }
      setText('backpack-chest-label', armor ? armor.name : 'Chest');
    },
    clearNotice() {
      clearTimeout(toastTimer);
      fields.feedback.hidden = true;
    },
    select(slot) {
      inventoryUI.render(slot);
      renderHeldMap(actions.getGame(), slot);
    },
    notify,
    room(state) {
      const inRoom = Boolean(state.room);
      const invite = fields['room-invitation'];
      invite.hidden = !inRoom;
      if (!inRoom) invite.value = '';
      else if (invite.value !== state.link) invite.value = state.link;
      fields['room-copy'].hidden = !inRoom;
      fields['room-leave'].hidden = !inRoom;
      setText('room-leave', state.hosting ? 'Return to singleplayer' : 'Leave world');
      fields['room-create'].hidden = inRoom;
      fields['room-join-form'].hidden = inRoom;
      fields['room-create'].disabled = state.busy || !state.available;
      fields['room-join'].disabled = state.busy || !state.available;
      fields['room-leave'].disabled = state.busy;
      setText('room-status', state.message);
      setText('multiplayer', inRoom ? 'Multiplayer · ' + state.count : 'Multiplayer');
    },
    update(game, conditions, encounter, drowning = 0) {
      if (mapPanel.open) worldMap.update();
      if (!playerView) updateCraftHint(game);
      updateRing(game);
      updateSpellTimers(game);
      updateHook();
      updateStatusEffects(game);
      const health = Math.round(game.player.health / MAX_HEALTH * 100);
      const healthValue = health + '%';
      const depth = areaDepth(game);
      const { oxygenPercent: air, showOxygen, showDepth } =
        hudVisibility(game.player.oxygen, oxygenCapacity(game), depth);
      const airValue = air + '%';
      setHidden(fields['oxygen-meter'], !showOxygen);
      setHidden(fields['breath-warning'], !showOxygen || Boolean(game.player.downed) || drowning < .06);
      setHidden(fields['depth-meter'], !showDepth);
      setHidden(fields['hud-context'], !showOxygen && !showDepth);
      if (showDepth) setText('depth', depth + ' m');
      const row = Math.floor((game.player.y + game.player.height / 2) / TILE);
      const column = Math.floor(game.player.x / TILE) - WEST_EXTENSION;
      const zone = isDryIslandCave(column, row)
        ? (row >= ISLAND_DEEPSTONE_ROW ? 'UNDERGROUND' : 'CAVES')
        : isDryJungleCave(column, row)
          ? (row >= 412 ? 'SANCTUM' : row >= JUNGLE_CAVE.deepstoneRow ? 'TEMPLE' : 'JUNGLE CAVE')
          : 'DEPTH';
      setText('depth-label', zone);
      setText('health-label', String(health));
      const healthTrack = fields['health-fill'].parentElement;
      const player = game.player;
      updateLifeAnimation(game);
      setHidden(fields['life-game-over'], !player.downed?.gameOver);
      const manaBar = fields['mana-meter'], manaCap = player.skillBonuses?.manaCapacity || 0;
      setHidden(manaBar, !manaCap);
      if (manaCap) {
        const mana = Math.max(0,Math.min(manaCap,player.mana ?? manaCap));
        const value = String(Math.floor(mana));
        const width = (mana / manaCap * 100) + '%';
        if (fields['mana-fill'].style.width !== width) fields['mana-fill'].style.width = width;
        setText('mana-label', value + ' / ' + manaCap);
        if (manaBar.getAttribute('aria-valuenow') !== value) manaBar.setAttribute('aria-valuenow', value);
      }
      const bloodrush = Boolean(player.skillBonuses?.missingHealthAttack && health < 100);
      fields['health-fill'].classList.toggle('bloodrush', bloodrush);
      if (bloodrush) { const hue = String(Math.round((100 - health) * .38)) + 'deg'; if (fields['health-fill'].style.getPropertyValue('--rage-hue') !== hue) fields['health-fill'].style.setProperty('--rage-hue', hue); }
      let visible = false;
      for (const [index, button] of skillButtons.entries()) {
        const node = equippedSkill(game.classes, index);
        const skill = node && skillDefs.find(def => def.id === node.ability);
        setHidden(button, !skill);
        if (!skill) continue;
        const cd = Math.ceil(player.wardenCooldowns?.[skill.id] || 0);
        const active = Math.ceil(player[skill.timer] || 0);
        const glyph = button.querySelector('span'), timer = button.querySelector('b');
        const symbol = skillGlyphs[skill.id] ?? node.name.slice(0, 1);
        const text = skill.id === 'feast' && active ? 'Pick' : skill.id === 'huntersMark' && active ? '!' : active ? active + 's' : cd ? cd + 's' : '';
        const label = SKILL_KEYS[index] + ' ' + node.name + (text ? ' (' + text + ')' : '');
        if (glyph.textContent !== symbol) glyph.textContent = symbol;
        if (timer.textContent !== text) timer.textContent = text;
        if (button.getAttribute('aria-label') !== label) {
          button.setAttribute('aria-label', label);
          button.title = label;
        }
        const disabled = Boolean(cd || (skill.id==='hyperBeam' && (player.mana||0)<5));
        if (button.disabled !== disabled) button.disabled = disabled;
        button.classList.toggle('active', Boolean(active));
      }
      setHidden(braceLabel, !player.bracing);
      if (player.bracing) { visible = true; const text = player.braceTime >= 1.5 ? 'Guarded' : 'Bracing ' + player.braceTime.toFixed(1) + '/1.5s'; if (braceLabel.textContent !== text) braceLabel.textContent = text; }
      const draw=game.bowDraw;
      const labels=[];
      if (draw) labels.push(draw.extra ? 'Overdraw ready' : draw.elapsed>=BOW.drawTime-1e-6 ? (player.skillBonuses?.extraDraw ? 'Ready / Overdraw '+Math.min(100,Math.round((draw.elapsed-BOW.drawTime)*100))+'%' : 'Ready') : 'Drawing '+Math.round(draw.elapsed/BOW.drawTime*100)+'%');
      if (player.skillBonuses?.heat) labels.push('Heat +'+Math.round((player.heatBonus||0)*100)+'%');
      if (player.catching) labels.push('Ready to catch');
      if(player.feastSelecting) labels.push('Feast: '+feastChoice(player)+' (press skill again)');
      const statusText=labels.join(' | ');
      setText('wayfarer-status', statusText);
      setHidden(fields['wayfarer-status'], !statusText);
      setHidden(wardenSkills, !visible && !statusText);
      if (healthTrack.getAttribute('aria-valuenow') !== String(health)) {
        healthTrack.setAttribute('aria-valuenow', String(health));
        fields['health-fill'].style.width = healthValue;
        fields['health-fill'].classList.toggle('low', health <= 25);
      }
      setText('air-label', airValue);
      const fill = fields['air-fill'];
      if (fill.style.width !== airValue) {
        fill.style.width = airValue;
        fill.classList.toggle('low', air <= 25);
        fill.parentElement.setAttribute('aria-valuenow', String(air));
      }
      const bossBar = byId('kraken-boss-bar');
      if (bossBar) {
        const kraken = encounter ? (encounter.id === 'kraken' ? encounter.mob : null) : getActiveKrakenBoss(game);
        if (bossBar.hidden === Boolean(kraken)) bossBar.hidden = !kraken;
        if (kraken) {
          const maxHp = Math.max(1, kraken.maxHealth ?? 1);
          const hp = Math.max(0, kraken.health ?? 0);
          const pct = (hp / maxHp) * 100 + '%';
          const dying = (kraken.deathTime ?? 0) > 0;
          bossBar.classList.toggle('enraged', Boolean(kraken.enraged));
          bossBar.style.opacity = dying ? String(Math.max(0, Math.min(1, kraken.deathTime / 1.4))) : '1';
          const hpText = formatBossHp(hp) + ' / ' + formatBossHp(maxHp);
          const hpLabel = byId('kraken-hp-label');
          if (hpLabel.textContent !== hpText) hpLabel.textContent = hpText;
          const hpTrack = byId('kraken-hp-track');
          if (hpTrack.getAttribute('aria-valuemax') !== String(maxHp)) hpTrack.setAttribute('aria-valuemax', String(maxHp));
          const value = String(Math.round(hp * 10) / 10);
          if (hpTrack.getAttribute('aria-valuenow') !== value) hpTrack.setAttribute('aria-valuenow', value);
          const hpFill = byId('kraken-hp-fill');
          const hpGhost = byId('kraken-hp-ghost');
          if (hpFill.style.width !== pct) hpFill.style.width = pct;
          if (hpGhost.style.width !== pct) hpGhost.style.width = pct;
        }
      }
      const prompt = fields.interact;
      const down = game.player.downed;
      const riding = game.player.carryTarget ? game.wayfarerPeers?.find(peer => peer.downed?.id === game.player.carryTarget) : null;
      const ally = riding ?? nearestDowned(game.player, game.wayfarerPeers);
      const carry = byId('carry');
      const canCarry = Boolean(ally && !ally.downed.reviver && !ally.downed.carrier && ally.downed.refused !== game.localPeerId);
      const carryAction = down?.carrier ? 'Get down' : riding ? 'Put down' : canCarry ? 'Carry' : '';
      if (carry.hidden === Boolean(carryAction)) carry.hidden = !carryAction;
      if (carryAction && carry.textContent !== carryAction) carry.textContent = carryAction;
      if (down || ally) {
        const state = down ?? ally.downed;
        const seconds = Math.ceil(state.remaining);
        const percent = Math.min(100, Math.floor(state.progress / REVIVE_SECONDS * 100));
        const action = down?.gameOver ? "No lives remaining" : down?.carrier ? 'Being carried · ' + seconds + 's' : down ? (state.reviver ? 'Being revived · ' + percent + '%' : 'Respawning in ' + seconds + 's')
          : (state.reviver ? 'Reviving · ' + percent + '% · timer paused' : (touch ? 'Hold Use' : 'Hold E') + ' to revive · ' + seconds + 's');
        setHidden(prompt, false);
        setHidden(prompt.querySelector('kbd'), true);
        const label = prompt.querySelector('span');
        if (label.textContent !== action) label.textContent = action;
        return;
      }
      const waitingForSignText = Boolean(game.readingTempleSign && game.world.signAwakening && !game.world.signAwakening.part2Shown);
      const pistonBusy = Boolean(game.world.coliseumPiston && (game.world.coliseumPiston.status === 'rising' || game.world.coliseumPiston.status === 'lowering'));
      const focusedItem = panels.some((panel) => panel.open) || game.world.statueAwakening || pistonBusy || waitingForSignText ? null : nearestItem(game);
      setHidden(prompt, !focusedItem);
      if (focusedItem) {
        setHidden(prompt.querySelector('kbd'), touch);
        const label = prompt.querySelector('span');
        const action = game.readingTempleSign && focusedItem.kind === 'temple-sign'
          ? 'Exit sign'
          : focusedItem.kind === 'class-statue' ? (game.classes.active === focusedItem.classId ? 'View ' : 'Awaken ') + focusedItem.name : focusedItem.prompt ?? ((focusedItem.kind === 'coral-dial' ? 'Change ' : 'Open ') + focusedItem.name.toLowerCase());
        if (label.textContent !== action) label.textContent = action;
      }
    },
  };
}
