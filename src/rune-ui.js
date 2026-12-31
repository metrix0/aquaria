import { POWERS } from './gameplay/runes.js';
import { drawGlyph } from './rune-art.js';

function offerCard(id, level) {
  const power = POWERS[id];
  const card = document.createElement('button');
  card.className = 'rune-card';
  card.style.setProperty('--ink',power.color);
  const glyph = document.createElement('canvas');
  glyph.width=28; glyph.height=32; glyph.setAttribute('aria-hidden','true');
  drawGlyph(glyph.getContext('2d'),id,4,2,4);
  const rank = document.createElement('small');
  rank.textContent = level ? 'Level ' + level + ' → ' + (level+1) : 'Level ' + (level || 1);
  const name = document.createElement('strong');
  name.textContent = power.name;
  const detail = document.createElement('span');
  detail.textContent = power.effect(level + 1);
  card.append(glyph,rank,name,detail);
  return card;
}

export function renderRuneOffers(rune, levels, choose) {
  const list = document.getElementById('rune-offers');
  list.replaceChildren(...rune.offers.map(id => {
    const button = offerCard(id,levels?.[id] || 0);
    // A tap on the stone opens the dialog on pointerdown. Its trailing click
    // can land on a new card. Only accept a fresh press or keyboard activation.
    let pressed = false;
    button.onpointerdown = () => { pressed = true; };
    button.onpointercancel = () => { pressed = false; };
    button.onclick = event => {
      if (event.detail && !pressed) return;
      for (const option of list.children) option.disabled = true;
      choose(id);
    };
    return button;
  }));
}

function railIcon(id, glyph, name, rank, detail) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'rune-token';
  button.setAttribute('aria-label', name + ', ' + rank);
  glyph.setAttribute('aria-hidden', 'true');
  const tip = document.createElement('span');
  tip.id = 'backpack-effect-' + id;
  tip.className = 'rune-tip';
  tip.setAttribute('role', 'tooltip');
  const title = document.createElement('strong');
  title.textContent = name + ' · ' + rank;
  tip.append(title, document.createTextNode(detail));
  button.setAttribute('aria-describedby', tip.id);
  button.onclick = () => button.focus();
  button.append(glyph, tip);
  return button;
}

export function renderRuneInventory(levels, effects) {
  const rail = document.getElementById('rune-inventory');
  const icons = [];
  for (const [id, level] of Object.entries(levels ?? {})) {
    const power = POWERS[id];
    const glyph = document.createElement('canvas');
    glyph.width = 14;
    glyph.height = 18;
    drawGlyph(glyph.getContext('2d'), id, 2, 2, 2);
    icons.push(railIcon(id, glyph, power.name, 'Level ' + level, power.effect(level)));
  }
  for (const effect of effects) {
    const glyph = document.createElement('span');
    glyph.className = 'status-icon status-icon-' + effect.id;
    icons.push(railIcon(effect.id, glyph, effect.title, effect.labelText ?? effect.seconds + 's', effect.detail));
  }
  rail.replaceChildren(...icons);
  rail.hidden = !icons.length;
}
