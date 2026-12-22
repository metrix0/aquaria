import { mobSpec } from './gameplay/mobs.js';
import { bossEncounter } from './gameplay/boss-encounter.js';
import { formatBossHp } from './kraken-art.js';
import { clamp } from './world/generation.js';

const accents = {
  kraken: '#ca9aef', 'jade-serpent': '#b7ffb4',
  gatekeeper: '#ffc580', 'captain-ghost': '#a0eaff',
  'false-wayfarer': '#b6e993', 'false-warden': '#ff9e85', 'false-scholar': '#c8a2ff',
  'bone-parasite': '#f7d9a4',
};

// Frame the existing camera lead. The HUD and attack warnings are drawn
// above this pass and the encounter never takes control away from the player.
export function bossArrival(boss, age) {
  if (!boss || age <= 0 || age >= 1.65 || bossWarning(boss.mob)) return null;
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

// Leave room for the Kraken above the swimmer and below its health bar.
// Keep a stationary pointer over the same screen pixel while the view widens.
export function frameKraken(camera, pointer, player, mob, viewport, dt, snap) {
  const normal = viewport.height;
  const portrait = viewport.width < normal;
  const target = mob ? normal + (portrait ? 450 : 186) : normal;
  const delta = target - camera.height;
  const height = snap || Math.abs(delta) < .1 ? target : camera.height + delta * (1 - Math.exp(-4 * dt));
  const width = viewport.width * (height / normal);
  if (height !== camera.height || width !== camera.width) {
    pointer.x *= width / camera.width;
    pointer.y *= height / camera.height;
    camera.x += (camera.width - width) / 2;
    camera.y += (camera.height - height) / 2;
    camera.width = width;
    camera.height = height;
  }
  if (!mob) return null;
  const dx = mob.x - player.x;
  const limit = camera.width * (portrait ? .34 : .28);
  const lead = clamp(dx * .62, -limit, limit);
  const focusY = mob.y - 156 - height * (portrait ? .46 : .5);
  const top = clamp(focusY, player.y - height * .67, player.y - height * .32);
  return { lead, top, target };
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
