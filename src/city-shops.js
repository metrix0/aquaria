import { WARES } from './charts.js';
import { APPEARANCE, INTERACTION_RANGE } from './content.js';
import { ITEMS, Inventory } from './inventory.js';
import { MAX_HEALTH } from './gameplay/player.js';
import { createCharacterRenderer } from './character.js';
import { CITY_ACCESSORIES } from './city-accessories.js';
import { CITY_OUTFITS, CITY_OUTFIT_BY_ID } from './city-outfits.js';
import { playSound } from './audio/engine.js';

const coins = 'ancient-coins';
const hairColors = APPEARANCE.hairColor.map(({ name, base }, value) => ({
  id: 'dye-' + value, name, shade: base, part: 'hairColor', value, price: 0,
}));
const shops = {
  trader: {
    name: 'Caravan Exchange',
    offers: [...WARES, ['arrow', 24, 2], ['cloth', 4, 3]].map(([id, count, price]) => ({
      id, count, price, name: ITEMS[id].name,
    })),
  },
  tavern: {
    name: 'The Brass Gull',
    offers: [
      { id: 'sun-tea', name: 'Sun tea', price: 1, detail: 'Drink now · 90s of cave light' },
      { id: 'palm-nectar', name: 'Palm nectar', price: 1, detail: 'Drink now · +35 health' },
      { id: 'sailors-stew', name: 'Sailor’s stew', price: 2, detail: 'Pack · +30 health and +15s air',
        ingredients: ['cooked-crab', 'cooked-crab', 'cooked-fish'] },
      { id: 'reef-stew', name: 'Reef stew', price: 2, detail: 'Pack · +15 health and +30s air',
        ingredients: ['cooked-fish', 'cooked-fish', 'cooked-crab'] },
    ],
  },
  tailor: {
    name: 'Silk House',
    offers: [
      { id: 'remove-outfit', name: 'Original clothes', outfit: 0, price: 0 },
      ...CITY_OUTFITS,
      ...APPEARANCE.hair.map(({ name, id }, value) => ({
        id: 'hair-' + id, name, part: 'hair', value, price: 0,
      })),
      ...hairColors,
      ...CITY_ACCESSORIES.map(({ id, name, shade }) => ({
        id: 'extra-' + id, name, shade, part: 'accessory', value: id, price: 0,
      })),
    ],
  },
};

function priceOf(game, offer) {
  return offer.outfit && game.progress.cityOutfits?.includes(offer.outfit) ? 0 : offer.price;
}

function wearing(appearance, offer) {
  if (offer.part === 'accessory') return (appearance.accessory ?? 'none') === offer.value;
  if (offer.part) return appearance[offer.part] === offer.value;
  return (appearance.outfit ?? 0) === offer.outfit;
}

function tryOn(appearance, offer) {
  const next = { ...appearance, [offer.part ?? 'outfit']: offer.value ?? offer.outfit };
  if (next.accessory === 'none') delete next.accessory;
  return next;
}

// Derive price and stock from the nearby fixture, never from the clicked row.
export function buyCityOffer(game, vendor, key) {
  const { player, inventory, world, progress } = game;
  if (game.zone !== world.zone || player.downed || player.cityLift || vendor?.kind !== 'merchant' ||
      !world.items.includes(vendor) || Math.hypot(player.x - vendor.x,
        player.y + Math.ceil(player.height / 2) - vendor.y) >= INTERACTION_RANGE) return 'Too far from the counter.';
  const offer = shops[vendor.shop]?.offers?.find(item => item.id === key);
  if (!offer || (offer.earned && !progress.cityOutfits?.includes(offer.outfit))) return 'Unavailable.';
  const price = priceOf(game, offer);
  if (inventory.count(coins) < price) return 'Not enough coins.';

  if (vendor.shop === 'tailor') {
    if (wearing(player.appearance, offer)) return 'Already wearing this.';
    if (price) (progress.cityOutfits ??= []).push(offer.outfit);
    player.appearance = tryOn(player.appearance, offer);
  } else if (key === 'palm-nectar') {
    if (player.health >= MAX_HEALTH) return 'Already at full health.';
    player.health = Math.min(MAX_HEALTH, player.health + 35);
  } else if (key === 'sun-tea') {
    if (player.glowSeconds > 0) return 'Your light is still glowing.';
    player.glowSeconds = 90;
  } else {
    // Trial the payment first so spending a final stack of coins can free a slot.
    const order = [offer.ingredients ? 'stew' : offer.id, offer.count ?? 1, { ingredients: offer.ingredients }];
    const preview = new Inventory(inventory);
    preview.spend(coins, price);
    if (!preview.add(...order)) return 'Backpack full.';
    inventory.spend(coins, price);
    inventory.add(...order);
    game.dirty = true;
    return null;
  }
  if (price) inventory.spend(coins, price);
  game.dirty = true;
  return null;
}

function element(tag, text) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  return node;
}

function symbol(id) {
  const image = element('img');
  image.alt = '';
  image.src = 'src/art/items/' + id + '.png';
  return image;
}

function icon(game, offer) {
  if (offer.ingredients) return symbol('stew');
  if (offer.count) return symbol(offer.id);
  const canvas = element('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  const ctx = canvas.getContext('2d');
  if (offer.outfit !== undefined || offer.part) {
    const look = tryOn(game.player.appearance, offer);
    const hair = offer.part === 'hair';
    if (hair) {
      // Keep the haircut visible under hats without taking them off the player.
      if (CITY_OUTFIT_BY_ID.get(look.outfit)?.cut) look.outfit = 0;
      delete look.accessory;
    }
    canvas.width = hair ? 24 : 32;
    canvas.height = hair ? 24 : 34;
    createCharacterRenderer(ctx)({ x: hair ? 14 : 16, y: hair ? 6 : 8, height: 23,
      grounded: true, facing: 1, dx: 0, walkPhase: 0 }, look, { reducedMotion: true });
  } else {
    canvas.width = canvas.height = 20;
    const tea = offer.id === 'sun-tea';
    const box = (x, y, w, h, color) => { ctx.fillStyle = color; ctx.fillRect(x, y, w, h); };
    box(12, 7, 6, 6, '#d89747');
    box(13, 8, 4, 4, '#512934');
    box(3, 6, 12, 8, '#b0693b');
    box(4, 7, 9, 7, tea ? '#de8532' : '#b84441');
    box(5, 14, 8, 2, '#e49e4d');
    box(3, 6, 12, 2, '#ffde95');
    box(4, 6, 10, 1, tea ? '#ffb842' : '#eb595a');
    box(5, 8, 2, 5, '#ffdba5');
    box(9, 10, 2, 2, '#ffe18a');
    if (tea) {
      for (const x of [6, 10]) {
        box(x, 3, 1, 2, '#ffe8bb');
        box(x + 1, 1, 1, 2, '#ffda81');
      }
    } else {
      box(12, 3, 3, 3, '#69bd62');
      box(15, 2, 2, 2, '#add46f');
    }
  }
  return canvas;
}

const sections = {
  Everyday: offer => offer.everyday,
  Costumes: offer => offer.outfit && !offer.everyday,
  Hair: offer => offer.part === 'hair',
  Extras: offer => offer.part === 'accessory',
  Owned: (offer, game) => offer.outfit !== undefined && !priceOf(game, offer),
};

export function renderCityShop(game, vendor, changed) {
  const panel = document.getElementById('city-shop-panel');
  const body = document.getElementById('city-shop-body');
  const purse = document.getElementById('city-purse');
  const status = document.getElementById('city-shop-status');
  const shop = shops[vendor.shop];
  const tailor = vendor.shop === 'tailor';
  panel.dataset.shop = vendor.shop;
  document.getElementById('city-shop-title').textContent = shop.name;
  panel.querySelector('.silk-tools')?.remove();
  const rows = [];
  const filters = new Map();
  let section, dyes;

  if (tailor) {
    const controls = element('div');
    controls.className = 'silk-tools';
    const tabs = element('div');
    tabs.className = 'silk-tabs';
    for (const name of Object.keys(sections)) {
      const button = element('button', name);
      button.type = 'button';
      button.setAttribute('aria-controls', body.id);
      button.onclick = () => show(name);
      filters.set(name, button);
      tabs.append(button);
    }
    dyes = element('div');
    dyes.className = 'hair-colors';
    dyes.setAttribute('role', 'group');
    dyes.setAttribute('aria-label', 'Hair color');
    for (const offer of hairColors) {
      const button = element('button');
      button.type = 'button';
      button.title = offer.name;
      button.setAttribute('aria-label', 'Hair color: ' + offer.name);
      button.style.setProperty('--dye', offer.shade);
      button.onclick = () => choose(offer);
      dyes.append(button);
    }
    controls.append(tabs, dyes);
    body.before(controls);
  }

  function refresh() {
    const balance = game.inventory.count(coins);
    purse.replaceChildren(symbol(coins), document.createTextNode(balance));
    purse.title = balance + ' ancient coins';
    if (section === 'Hair') {
      for (const [i, button] of [...dyes.children].entries()) {
        button.setAttribute('aria-pressed', String(i === game.player.appearance.hairColor));
      }
    }
    for (const { button, cost, offer } of rows) {
      const price = priceOf(game, offer);
      const worn = tailor && wearing(game.player.appearance, offer);
      button.disabled = worn || price > balance;
      if (tailor) button.setAttribute('aria-pressed', String(worn));
      if (price) cost.replaceChildren(symbol(coins), document.createTextNode(price));
      else if (offer.part) cost.textContent = worn ? 'Selected' : 'Free';
      else cost.textContent = worn ? 'Wearing' : 'Wear';
      button.setAttribute('aria-label', [offer.name, offer.count > 1 ? '× ' + offer.count : '', offer.detail,
        price ? price + ' ancient coins' : cost.textContent].filter(Boolean).join(', '));
    }
  }

  function choose(offer) {
    if (tailor && wearing(game.player.appearance, offer)) return;
    const error = buyCityOffer(game, vendor, offer.id);
    if (!error) {
      changed();
      if (offer.part === 'hairColor') {
        for (const row of rows) row.button.firstChild.replaceWith(icon(game, row.offer));
      }
      refresh();
    }
    playSound(error ? 'sfx.ui.invalid' : 'sfx.ui.confirm');
    status.textContent = error ?? (offer.outfit === 0 ? 'Original clothes restored.'
      : offer.part === 'hairColor' || offer.part === 'hair' ? 'Hair · ' + offer.name
      : offer.value === 'none' ? 'Accessory removed.'
      : tailor ? 'Wearing ' + offer.name
      : offer.id === 'sun-tea' ? 'Cave light for 90 seconds.'
      : offer.id === 'palm-nectar' ? 'Health restored.'
      : 'Packed ' + offer.name + (offer.count > 1 ? ' × ' + offer.count : ''));
  }

  function show(name) {
    section = name;
    for (const [key, filter] of filters) filter.setAttribute('aria-pressed', String(key === name));
    if (dyes) dyes.hidden = name !== 'Hair';
    rows.length = 0;
    body.replaceChildren();
    body.scrollTop = 0;
    status.textContent = !tailor ? '' : name === 'Hair' ? 'Change your cut and color for free.'
      : name === 'Extras' ? 'Choose one accessory to wear with any outfit.'
      : name === 'Owned' ? 'Switch outfits for free.' : 'Buy once and switch for free in Owned.';
    for (const offer of shop.offers) {
      if (tailor && !sections[name](offer, game)) continue;
      if (offer.earned && !game.progress.cityOutfits?.includes(offer.outfit)) continue;
      const button = element('button');
      button.type = 'button';
      button.dataset.offer = offer.id;
      if (offer.shade) button.style.setProperty('--silk', offer.shade);
      const label = element('span', offer.name);
      if (offer.count > 1) label.append(element('small', ' × ' + offer.count));
      if (offer.detail) label.append(element('small', offer.detail));
      const cost = element('b');
      button.append(icon(game, offer), label, cost);
      rows.push({ button, cost, offer });
      body.append(button);
      // Opening on the game canvas can happen on pointerdown. Don't buy on release.
      let pressed = false;
      button.onpointerdown = () => { pressed = true; };
      button.onpointercancel = () => { pressed = false; };
      button.onclick = event => {
        if (event.detail && !pressed) return;
        pressed = false;
        choose(offer);
      };
    }
    refresh();
  }
  show(tailor ? 'Everyday' : null);
}
