import { WARES } from './charts.js';
import { INTERACTION_RANGE } from './content.js';
import { ITEMS, Inventory } from './inventory.js';
import { MAX_HEALTH } from './gameplay/player.js';
import { createCharacterRenderer } from './character.js';
import { CITY_OUTFITS } from './city-outfits.js';
import { playSound } from './audio/engine.js';

const coins = 'ancient-coins';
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
      ...CITY_OUTFITS,
      { id: 'remove-outfit', name: 'Original clothes', outfit: 0, price: 0 },
    ],
  },
};

function priceOf(game, offer) {
  return offer.outfit && game.progress.cityOutfits?.includes(offer.outfit) ? 0 : offer.price;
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
    if ((player.appearance.outfit ?? 0) === offer.outfit) return 'Already wearing this.';
    if (price) (progress.cityOutfits ??= []).push(offer.outfit);
    player.appearance = { ...player.appearance, outfit: offer.outfit };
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
  if (offer.outfit === 0) return null;
  if (offer.ingredients) return symbol('stew');
  if (offer.count) return symbol(offer.id);
  const canvas = element('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  const ctx = canvas.getContext('2d');
  if (offer.outfit) {
    canvas.width = 32;
    canvas.height = 34;
    createCharacterRenderer(ctx)({ x: 16, y: 8, height: 23, grounded: true, facing: 1, dx: 0, walkPhase: 0 },
      { ...game.player.appearance, outfit: offer.outfit }, { reducedMotion: true });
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

export function renderCityShop(game, vendor, changed) {
  const panel = document.getElementById('city-shop-panel');
  const body = document.getElementById('city-shop-body');
  const purse = document.getElementById('city-purse');
  const status = document.getElementById('city-shop-status');
  const shop = shops[vendor.shop];
  panel.dataset.shop = vendor.shop;
  document.getElementById('city-shop-title').textContent = shop.name;
  const rows = [];
  panel.querySelector('.silk-tools')?.remove();
  body.replaceChildren();
  body.scrollTop = 0;
  status.textContent = vendor.shop === 'tailor' ? 'Buy once to wear. Switch here for free.' : '';

  let ownedOnly = false;
  let controls, all, owned;
  if (vendor.shop === 'tailor') {
    controls = element('div');
    controls.className = 'silk-tools';
    all = element('button');
    owned = element('button');
    for (const filter of [all, owned]) {
      filter.type = 'button';
      filter.setAttribute('aria-controls', body.id);
      filter.onclick = () => {
        ownedOnly = filter === owned;
        body.scrollTop = 0;
        refresh();
      };
      controls.append(filter);
    }
    body.before(controls);
  }

  function refresh() {
    const balance = game.inventory.count(coins);
    purse.replaceChildren(symbol(coins), document.createTextNode(balance));
    purse.title = balance + ' ancient coins';
    if (controls) {
      const count = game.progress.cityOutfits?.length ?? 0;
      owned.textContent = 'Owned · ' + count;
      owned.disabled = !count;
      all.setAttribute('aria-pressed', String(!ownedOnly));
      owned.setAttribute('aria-pressed', String(ownedOnly));
    }
    for (const { button, cost, offer } of rows) {
      const price = priceOf(game, offer);
      const worn = offer.outfit === (game.player.appearance.outfit || 0);
      button.disabled = worn || price > balance;
      button.hidden = offer.outfit === 0 ? worn : ownedOnly && price > 0;
      if (offer.outfit !== undefined) button.setAttribute('aria-pressed', String(worn));
      if (price) cost.replaceChildren(symbol(coins), document.createTextNode(price));
      else cost.textContent = worn ? 'Wearing' : offer.outfit ? 'Wear' : '';
      button.setAttribute('aria-label', [offer.name, offer.count > 1 ? '× ' + offer.count : '', offer.detail,
        price ? price + ' ancient coins' : cost.textContent].filter(Boolean).join(', '));
    }
  }

  for (const offer of shop.offers) {
    if (offer.earned && !game.progress.cityOutfits?.includes(offer.outfit)) continue;
    const button = element('button');
    button.type = 'button';
    button.dataset.offer = offer.id;
    if (offer.shade) button.style.setProperty('--silk', offer.shade);
    const image = icon(game, offer);
    if (image) button.append(image);
    const label = element('span', offer.name);
    if (offer.count > 1) label.append(element('small', ' × ' + offer.count));
    if (offer.detail) label.append(element('small', offer.detail));
    const cost = element('b');
    button.append(label, cost);
    rows.push({ button, offer, cost });
    // Keep the original clothes accessible even at the end of the catalogue.
    (offer.outfit === 0 ? controls : body).append(button);
    // An interaction on the game canvas may open this dialog on pointerdown.
    // Require a fresh press so that releasing that tap cannot buy an item.
    let pressed = false;
    button.onpointerdown = () => { pressed = true; };
    button.onpointercancel = () => { pressed = false; };
    button.onclick = event => {
      if (event.detail && !pressed) return;
      pressed = false;
      const error = buyCityOffer(game, vendor, offer.id);
      if (!error) {
        changed();
        refresh();
      }
      playSound(error ? 'sfx.ui.invalid' : 'sfx.ui.confirm');
      status.textContent = error ?? (offer.outfit === 0 ? 'Original clothes restored.'
        : offer.outfit ? 'Wearing ' + offer.name
        : offer.id === 'sun-tea' ? 'Cave light for 90 seconds.'
        : offer.id === 'palm-nectar' ? 'Health restored.'
        : 'Packed ' + offer.name + (offer.count > 1 ? ' × ' + offer.count : ''));
    };
  }
  if (all) all.textContent = 'All · ' + body.childElementCount;
  refresh();
}
