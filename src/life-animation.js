import { MAX_LIVES, normalizeLives } from './lives.js';

// A faceted soul crystal; each polygon is a real independently animated shard.
const outline = '24,44 5,24 3,14 9,5 19,5 24,11 29,5 39,5 45,14 43,24';
const facets = [
  ['3,14 9,5 19,5 24,11 15,18', '#ffc3b2', -67,-64,-55],
  ['3,14 15,18 12,29 5,24', '#d63d65', -98,-12,-95],
  ['15,18 24,11 24,26 12,29', '#ff7587', -48,-24,65],
  ['24,11 29,5 39,5 45,14 33,18', '#ff9c9e', 72,-70,80],
  ['33,18 45,14 43,24 36,29', '#b42d59', 108,-15,120],
  ['24,11 33,18 36,29 24,26', '#ec466a', 55,-28,-68],
  ['12,29 24,26 24,44', '#bc315d', -48,82,-115],
  ['24,26 36,29 24,44', '#761b45', 56,94,105],
];
function heartMarkup() {
  const pieces = facets.map(([points, color, x, y, angle], i) =>
    '<polygon class="life-shard" points="'+points+'" fill="'+color+'" style="--dx:'+x+'px;--dy:'+y+'px;--spin:'+angle+'deg;--delay:'+i*18+'ms"/>').join('');
  const sparks = Array.from({ length: 24 }, (_, i) => {
    const angle = i * Math.PI * 2 / 24 + (i % 3) * .08;
    const distance = 62 + (i * 37 % 85);
    return '<b class="life-spark" style="--dx:'+Math.round(Math.cos(angle)*distance)+'px;--dy:'+Math.round(Math.sin(angle)*distance)+'px;--delay:'+(i%5)*28+'ms;--size:'+(2+i%4)+'px;--spin:'+(i*43)+'deg"></b>';
  }).join('');
  return '<span class="life-heart"><svg viewBox="0 0 48 48" aria-hidden="true"><polygon class="life-empty" points="'+outline+'"/><g class="life-crystal">'+pieces+'</g><polyline class="life-crack" points="26,9 20,19 28,24 19,32 24,44"/><path class="life-glint" d="M9 8 17 8 10 13 7 19 7 13Z"/></svg><i class="life-ring"></i><i class="life-ring second"></i><i class="life-flare"></i>'+sparks+'</span>';
}

export function createLifeAnimation(overlay) {
  overlay.innerHTML = Array.from({length:MAX_LIVES}, heartMarkup).join('');
  const icons = [...overlay.children];
  let currentGame, previous, timer;
  function hide() { overlay.hidden = true; }
  return function update(game) {
    const lives = normalizeLives(game.player.lives);
    const sameGame = currentGame === game;
    if (sameGame && previous === lives) return;
    clearTimeout(timer);
    hide();
    const before = sameGame ? previous : lives;
    currentGame = game;
    previous = lives;
    overlay.dataset.lives = String(lives);
    overlay.setAttribute('aria-label', lives + ' of ' + MAX_LIVES + ' lives');
    overlay.classList.toggle('life-loss', lives < before);
    overlay.classList.toggle('life-gain', lives > before);
    icons.forEach((heart, i) => {
      heart.classList.toggle('full', i < lives);
      heart.classList.remove('consumed', 'restored');
    });
    if (before === lives) return;
    overlay.hidden = false;
    void overlay.offsetWidth;
    icons.forEach((heart, i) => {
      if ((i < before) !== (i < lives)) heart.classList.add(i < lives ? 'restored' : 'consumed');
    });
    timer = setTimeout(hide, 3400);
  };
}
