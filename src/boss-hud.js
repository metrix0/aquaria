import { mobSpec } from './gameplay/mobs.js';
import { bossEncounter } from './gameplay/boss-encounter.js';
import { formatBossHp } from './kraken-art.js';
import { clamp } from './world/generation.js';

const accents = {
  gatekeeper: '#ffc580', 'captain-ghost': '#a0eaff',
  'false-wayfarer': '#b6e993', 'false-warden': '#ff9e85', 'false-scholar': '#c8a2ff',
  'bone-parasite': '#f7d9a4',
};

// Only announce attacks while the enemy is actually winding up.
export function bossWarning(mob) {
  if (mob.gatePhase === 'windup') return mob.gateKind;
  if (mob.parasiteMode === 'windup') return mob.parasiteAttack;
  if (mob.ghostAttack === 'hand' && mob.ghostTimer > .28) return 'Spectral hand';
  if (mob.waveWindup > 0) return 'Wave';
  if (mob.orbWindup > 0) return 'Orb';
  if (!(mob.windup > 0)) return '';
  if (mob.kind === 'kraken') return mob.attackMode;
  if (mob.kind === 'temple-guardian') return mob.pendingBurst ? 'Bolt volley' : 'Cleave';
  return (mob.wardenAttack ?? mob.wayfarerAttack ?? mob.falseScholarAttack)?.kind ?? '';
}

export function createBossTracker() {
  let current, last, nextScan, lastSeen, entrance;
  function reset() {
    current = last = null;
    nextScan = lastSeen = -Infinity;
    entrance = 0;
  }
  reset();
  return {
    reset,
    get encounter() { return current; },
    get enteredAt() { return entrance; },
    update(game, time) {
      const p = game.player;
      if (p.downed || p.flightOrigin || p.godMode) { reset(); return; }
      if (time >= nextScan || current?.mob.health <= 0) {
        const boss = bossEncounter(game);
        nextScan = time + .1;
        if (boss) {
          const key = boss.mob.id ?? boss.id;
          if (last !== key || time - lastSeen > 4) entrance = time;
          last = key;
          lastSeen = time;
        }
        current = boss;
      }
    },
  };
}

export function cameraLead(player, width, boss, introAge) {
  if (player.downed || player.flightOrigin || player.climb || player.hurt > 0) return 0;
  // Compensate for follow lag. Never pull more than a tenth of a viewport.
  const speed = player.dx ?? 0;
  const run = Math.sign(speed) * Math.max(0, Math.abs(speed) - 15) * .33;
  const reveal = boss && introAge < 1.65 ? Math.sin(Math.PI * introAge / 1.65) : 0;
  const offset = run * (1 - reveal) + (boss ? (boss.mob.x - player.x) * .32 * reveal : 0);
  const limit = Math.min(52, width * .1);
  return clamp(offset, -limit, limit);
}

export function createBossHud(container) {
  const root = document.createElement('section');
  root.className = 'boss-hud';
  root.hidden = true;
  root.innerHTML = '<div class="boss-name" role="status"></div><span class="boss-hp"></span>' +
    '<div class="boss-track" role="meter" aria-valuemin="0" aria-valuemax="100"><i></i><b></b></div>' +
    '<div class="boss-warning" role="status"></div>';
  const [name, hp, track, warning] = root.children;
  const krakenBar = container.querySelector('#kraken-boss-bar');
  const krakenWarning = warning.cloneNode();
  krakenBar.append(krakenWarning);
  container.append(root);
  let key, health;
  return function show(boss) {
    const attack = boss && bossWarning(boss.mob);
    const label = attack ? attack.replaceAll('-', ' ') : '';
    const kraken = boss?.id === 'kraken';
    const krakenLabel = kraken ? label : '';
    if (krakenWarning.textContent !== krakenLabel) krakenWarning.textContent = krakenLabel;
    if (!boss || kraken) {
      if (!root.hidden) root.hidden = true;
      key = null;
      return;
    }
    const { mob, id } = boss;
    const next = mob.id ?? id;
    if (key !== next) {
      key = next;
      name.textContent = mobSpec(mob).name;
      track.setAttribute('aria-label', name.textContent);
      root.style.setProperty('--boss-accent', accents[id] ?? '#88efbf');
      health = null;
    }
    if (mob.health !== health) {
      health = mob.health;
      const percent = clamp(Math.ceil(100 * health / mob.maxHealth), 0, 100);
      hp.textContent = formatBossHp(health) + ' / ' + formatBossHp(mob.maxHealth);
      track.setAttribute('aria-valuenow', percent);
      track.style.setProperty('--remaining', percent + '%');
      root.classList.toggle('boss-low', percent <= 50);
    }
    if (warning.textContent !== label) warning.textContent = label;
    if (root.hidden) root.hidden = false;
  };
}
