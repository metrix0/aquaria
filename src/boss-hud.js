import { GHOST_HAND_DURATION } from './gameplay/enemies/wreck-ghost.js';
import { mobSpec } from './gameplay/mobs.js';
import { bossEncounter } from './gameplay/boss-encounter.js';
import { formatBossHp } from './kraken-art.js';
import { clamp } from './world/generation.js';

const accents = {
  'jade-serpent': '#b7ffb4', 'temple-guardian': '#6fe7b3', 'temple-priest': '#f2ca79',
  gatekeeper: '#ffc580', 'captain-ghost': '#a0eaff',
  'false-wayfarer': '#b6e993', 'false-warden': '#ff9e85', 'false-scholar': '#c8a2ff',
  'bone-parasite': '#f7d9a4',
};

// Frame the existing camera lead. The HUD and attack warnings are drawn
// above this pass and the encounter never takes control away from the player.
export function bossArrival(boss, age) {
  if (!boss || boss.id === 'kraken' || age <= 0 || age >= 1.65 || bossWarning(boss.mob)) return null;
  return { color: accents[boss.id] ?? '#88efbf', strength: Math.sin(Math.PI*age/1.65) };
}

export function drawBossArrival(ctx, camera, arrival) {
  const {width, height} = camera;
  const {strength, color} = arrival;
  const bar = Math.round(Math.min(12, height*.03)*strength);
  if (!bar) return;
  ctx.save();
  const fade = ctx.createLinearGradient(0, 0, 0, height);
  fade.addColorStop(0, '#05091bdd');
  fade.addColorStop(.24, '#05091b00');
  fade.addColorStop(.76, '#05091b00');
  fade.addColorStop(1, '#05091bdd');
  ctx.globalAlpha = strength*.75;
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = '#06081a';
  ctx.fillRect(0,0,width,bar);
  ctx.fillRect(0,height-bar,width,bar);
  ctx.fillStyle = color;
  const length = Math.round(width*.29*strength);
  for (const y of [bar,height-bar-1]) {
    for (const side of [-1,1]) {
      const end = side < 0 ? length : width-length;
      ctx.fillRect(side < 0 ? 0 : end, y, length, 1);
      ctx.fillRect(end-1,y-1,3,3);
      ctx.fillRect(end-side*6,y,2,1);
    }
  }
  ctx.restore();
}

// Only announce attacks while the enemy is actually winding up.
export function bossWarning(mob) {
  if (mob.gatePhase === 'windup') return mob.gateKind;
  if (mob.parasiteMode === 'windup') return mob.parasiteAttack;
  if (mob.ghostAttack === 'hand' && mob.ghostTimer > GHOST_HAND_DURATION) return 'Spectral hand';
  if (mob.leaping && mob.kind === 'false-warden') return 'Axe slam';
  if (mob.waveWindup > 0) return 'Ground wave';
  if (mob.orbWindup > 0) return mob.volley?.angles.length === 2 ? 'Twin orbs' : 'Orb volley';
  if (!(mob.windup > 0)) return '';
  if (mob.kind === 'kraken') return mob.attackMode === 'ink-burst' ? 'Ink nova' : mob.attackMode;
  if (mob.kind === 'jade-serpent') return 'Venom dive';
  if (mob.kind === 'temple-priest') return 'Staff strike';
  if (mob.wayfarerAttack?.kind === 'horizon') return 'Horizon shot';
  if (mob.wayfarerAttack?.overdraw) return 'Overdraw';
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
        const boss = bossEncounter(game, current);
        nextScan = time + .1;
        if (boss) {
          const key = boss.mob.id ?? boss.id;
          if ((!current && last !== key) || time - lastSeen > 4) entrance = time;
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
  const reveal = boss && boss.id !== 'kraken' && introAge < 1.65 ? Math.sin(Math.PI * introAge / 1.65) : 0;
  const offset = run * (1 - reveal) + (boss ? (boss.mob.x - player.x) * .32 * reveal : 0);
  const limit = Math.min(52, width * .1);
  return clamp(offset, -limit, limit);
}

// Drive the shrinking warning directly from the simulation clock. Pausing,
// slowing and cancelling a cast must also stop its cue.
export function warningTime(mob) {
  if (mob.gatePhase === 'windup') return mob.gateTimer;
  if (mob.parasiteMode === 'windup') return mob.parasiteTimer;
  if (mob.ghostAttack === 'hand') return Math.max(0, mob.ghostTimer - GHOST_HAND_DURATION);
  return mob.waveWindup || mob.orbWindup || mob.windup || 0;
}

function createCastCue(warning) {
  let duration = 0, lastStep = -1, owner;
  return (mob) => {
    const label = mob ? (bossWarning(mob) ?? '').replaceAll('-', ' ') : '';
    const remaining = label ? warningTime(mob) : 0;
    if (owner !== mob || warning.textContent !== label) {
      owner = mob;
      warning.textContent = label;
      duration = 0;
    }
    duration = Math.max(duration, remaining);
    const step = duration ? Math.round(100 * remaining / duration) : 0;
    if (lastStep !== step) {
      warning.style.setProperty('--charge', String(step / 100));
      lastStep = step;
    }
  };
}

export function createBossHud(container) {
  const root = document.createElement('section');
  root.className = 'boss-hud';
  root.hidden = true;
  root.innerHTML = '<div class="boss-name" role="status"></div><span class="boss-hp"></span>' +
    '<div class="boss-track" role="meter" aria-valuemin="0" aria-valuemax="100"><i></i><b></b><em aria-hidden="true"></em></div>' +
    '<div class="boss-warning" role="status"></div>';
  const [name, hp, track, warning] = root.children;
  container.append(root);
  const krakenWarning = warning.cloneNode();
  document.getElementById('kraken-boss-bar').append(krakenWarning);
  const cue = createCastCue(warning);
  const krakenCue = createCastCue(krakenWarning);
  let key, health;
  return function show(boss) {
    krakenCue(boss?.id === 'kraken' ? boss.mob : null);
    if (!boss || boss.id === 'kraken') {
      if (!root.hidden) { root.hidden = true; cue(null); }
      key = null;
      return;
    }
    const { mob, id } = boss;
    cue(mob);
    const next = mob.id ?? id;
    if (key !== next) {
      key = next;
      name.textContent = mobSpec(mob).name;
      track.setAttribute('aria-label', name.textContent);
      root.style.setProperty('--boss-accent', accents[id]);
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
    if (root.hidden) root.hidden = false;
  };
}
