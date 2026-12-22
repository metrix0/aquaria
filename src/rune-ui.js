import { POWERS } from './gameplay/runes.js';
import { drawGlyph } from './rune-art.js';

function entry(id, level, choice) {
  const power = POWERS[id];
  const card = document.createElement(choice ? 'button' : 'div');
  card.className = 'rune-card';
  card.style.setProperty('--ink',power.color);
  const glyph = document.createElement('canvas');
  glyph.width=28; glyph.height=32; glyph.setAttribute('aria-hidden','true');
  drawGlyph(glyph.getContext('2d'),id,4,2,4);
  const rank = document.createElement('small');
  rank.textContent = choice && level ? 'Level ' + level + ' → ' + (level+1) : 'Level ' + (level || 1);
  const name = document.createElement('strong');
  name.textContent = power.name;
  const detail = document.createElement('span');
  detail.textContent = power.effect(level + (choice ? 1 : 0));
  card.append(glyph,rank,name,detail);
  return card;
}

export function renderRuneOffers(rune, levels, choose) {
  const list = document.getElementById('rune-offers');
  list.replaceChildren(...rune.offers.map(id => {
    const button = entry(id,levels?.[id] || 0,true);
    button.onclick = () => {
      for (const option of list.children) option.disabled = true;
      choose(id);
    };
    return button;
  }));
}

export function renderRuneInventory(levels, effects) {
  const section = document.getElementById('rune-inventory');
  const active = Object.entries(levels ?? {});
  section.hidden = !active.length && !effects.length;
  const list = section.querySelector('.rune-list');
  list.replaceChildren(...active.map(([id,level]) => entry(id,level,false)));
  for (const effect of effects) {
    const row = document.createElement('p');
    row.className = 'rune-status';
    row.textContent = effect.title + ' · ' + (effect.labelText ?? (effect.seconds + 's')) + ' — ' + effect.detail;
    list.append(row);
  }
}
