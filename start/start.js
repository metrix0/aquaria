import { preference, reducedEffects, setPreference } from '../src/display-preferences.js';
import { createCharacterRenderer } from '../src/character.js';
import { areaFor } from '../src/audio/director.js';
import { START_WORLD_TIME } from '../src/environment.js';
import { TILE, WATER_ROW, WEST_EXTENSION } from '../src/world/generation.js';
import { audio } from '../src/audio/engine.js';
import { bindAudioControls } from '../src/audio/controls.js';
import { account, pendingLosses, worlds, record, saveKey, selectWorld, syncWorlds } from '../src/world-library.js';
import { config } from '../src/config.js';
import { normalizeAppearance } from '../src/content.js';
import { createCharacterEditor } from '../src/character-editor.js';
import { consumeNewGame, queueNewGame } from '../src/start-flow.js';

bindAudioControls();
audio.setLoop('score', 'music.menu', { fade: 2 });

const byId = (id) => document.getElementById(id);
const panel = byId('customize-panel');
const gate = byId('account-panel');
const worldPanel = byId('world-panel');
const form = byId('account-form');
const send = byId('send-link');
const email = byId('account-email');
const name = byId('world-name');
const soundButton = byId('menu-sound');
const canSignIn = Boolean(config.url && config.publishableKey);
for (const control of document.querySelectorAll('[data-pref]')) {
  control.checked = preference(control.dataset.pref);
  control.addEventListener('change', () => {
    setPreference(control.dataset.pref, control.checked);
    window.dispatchEvent(new Event('aquaria-preferences'));
  });
}
const actions = ['start-game', 'customize', 'multiplayer', 'load-game', 'game-options', 'sign-in'];
const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });
let mode;
let checking = false;
let leaving = false;
let listRequest = 0;
let muteOnClick = false;
soundButton.hidden = !(window.AudioContext || window.webkitAudioContext);

// The three primary actions form a column. Left/right moves along the utility row.
const menuActions = document.querySelector('.menu-actions');
document.addEventListener('keydown', event => {
  if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || leaving ||
      !event.key.startsWith('Arrow') || document.querySelector('dialog[open]')) return;
  if (event.target !== document.body && !menuActions.contains(event.target)) return;
  const horizontal = event.key === 'ArrowLeft' || event.key === 'ArrowRight';
  const utilities = menuActions.querySelector('.menu-utilities');
  const inRow = utilities.contains(event.target);
  if (horizontal && !inRow) return;
  const step = event.key === 'ArrowDown' || event.key === 'ArrowRight' ? 1 : -1;
  const choices = horizontal
    ? [...utilities.querySelectorAll('button:not([hidden], :disabled)')]
    : [...menuActions.querySelectorAll('.menu-button'), byId('customize')];
  const index = choices.indexOf(inRow && !horizontal ? byId('customize') : event.target);
  const next = index < 0 ? (step > 0 ? 0 : -1) : (index + step) % choices.length;
  event.preventDefault();
  choices.at(next)?.focus();
});

function renderSoundButton() {
  const { muted, master } = audio.getSettings();
  const silent = muted || master === 0;
  muteOnClick = !silent && audio.getState().unlocked;
  soundButton.dataset.state = silent ? 'muted' : muteOnClick ? 'on' : 'locked';
  const action = silent ? 'Unmute sound' : muteOnClick ? 'Mute sound' : 'Enable sound';
  soundButton.setAttribute('aria-label', action);
  soundButton.title = action;
}

// Some browsers permit autoplay. Others require a click, tap or keypress.
// Keep the initial button action stable if the pending resume resolves on pointerdown.
renderSoundButton();
let interacted = false;
const markInteraction = () => { interacted = true; };
document.addEventListener('pointerdown', markInteraction, { once: true, capture: true });
document.addEventListener('keydown', markInteraction, { once: true, capture: true });
void audio.unlock().then(() => {
  if (!interacted) renderSoundButton();
});

function playSound(id, options) {
  if (audio.getState().unlocked) {
    void audio.play(id, options);
  } else if (navigator.userActivation?.isActive) {
    void audio.unlock().then(unlocked => {
      if (unlocked) void audio.play(id, options);
    });
  }
}

const masterVolume = byId('volume-master');
let previousVolume = Number(masterVolume.value) || 80;
masterVolume.addEventListener('input', () => {
  if (Number(masterVolume.value)) previousVolume = Number(masterVolume.value);
  renderSoundButton();
});
soundButton.addEventListener('click', async () => {
  const muted = muteOnClick;
  if (!muted && audio.getSettings().master === 0) {
    masterVolume.value = previousVolume;
    masterVolume.dispatchEvent(new Event('input'));
  }
  audio.setSettings({ muted });
  renderSoundButton();
  if (await audio.unlock()) {
    renderSoundButton();
    if (!muted) playSound('sfx.ui.confirm');
  }
});

document.addEventListener('click', event => {
  if (!soundButton.contains(event.target)) void audio.unlock().then(renderSoundButton);
});
document.addEventListener('keydown', ({ key, target }) => {
  if (target !== soundButton || (key !== ' ' && key !== 'Enter')) {
    void audio.unlock().then(renderSoundButton);
  }
});

function playHover(button) {
  if (!button || button.disabled || checking || leaving) return;
  playSound('sfx.ui.navigate', { emitter: 'start-menu-hover', gain: 1 });
}

// Delegation also covers the saved-world buttons created after opening Load Game.
document.addEventListener('pointerover', (event) => {
  if (event.pointerType === 'touch') return;
  const button = event.target.closest('button');
  if (button && !button.contains(event.relatedTarget)) playHover(button);
});
document.addEventListener('focusin', (event) => {
  if (event.target.matches('button:focus-visible')) playHover(event.target);
});

function status(id, text = '') {
  const element = byId(id);
  element.textContent = text;
  element.hidden = !text;
}

const resumeInfo = byId('continue-world');
const drawExplorer = createCharacterRenderer(resumeInfo.querySelector('canvas').getContext('2d'));
let menuSession;

function lastWorld() {
  const id = localStorage.getItem('aquaria.last') || 'legacy';
  return worlds().find(world => world.id === id && (!world.owner || world.owner === menuSession?.user?.id));
}

function renderContinue() {
  resumeInfo.hidden = true;
  byId('continue-name').textContent = '';
  byId('start-game').removeAttribute('title');
  try {
    const world = lastWorld();
    if (!world) return;
    const snapshot = JSON.parse(localStorage.getItem(saveKey(world.id)));
    if (!snapshot?.player) return;
    const { x, y } = snapshot.player;
    const details = [];
    if (Number.isFinite(x) && Number.isFinite(y)) {
      const player = { x: x + WEST_EXTENSION * TILE, y, height: 23 };
      const region = areaFor({ player }, y > WATER_ROW * TILE);
      details.push(region.replaceAll('-', ' ').replace(/^./, c => c.toUpperCase()));
    }
    if (Number.isFinite(snapshot.worldTime)) {
      const minutes = Math.floor(Math.max(0, snapshot.worldTime - START_WORLD_TIME) / 60);
      details.push(minutes < 1 ? '<1 min solo' : minutes + ' min solo');
    }
    byId('continue-name').textContent = world.name;
    byId('start-game').title = ['Continue ' + world.name, ...details].join(' · ');
    const canvas = resumeInfo.querySelector('canvas');
    canvas.getContext('2d').clearRect(0, 0, canvas.width, canvas.height);
    const appearance = normalizeAppearance(snapshot.appearance);
    drawExplorer({ x: 18, y: appearance.outfit ? 8 : 5, height: 23, grounded: true, facing: 1, dx: 0, walkPhase: 0 }, appearance);
    resumeInfo.hidden = false;
  } catch { /* Leave new-game actions available if a local save cannot be read. */ }
}
window.addEventListener('storage', renderContinue);
window.addEventListener('pageshow', event => {
  if (!event.persisted) return;
  leaving = false;
  byId('page-fade').classList.remove('visible');
  renderContinue();
});
renderContinue();

function renderAccount(session) {
  menuSession = session;
  renderContinue();
  const address = session?.user?.email;
  byId('signed-in-email').textContent = address || '';
  byId('signed-in-account').hidden = !address;
  byId('sign-in').hidden = !canSignIn || Boolean(session);
}

async function watchAccount() {
  if (!canSignIn) return;
  try {
    const client = await account();
    client.auth.onAuthStateChange((_event, session) => {
      renderAccount(session);
      // A quick reload or an offline death can interrupt the last cloud write.
      if (session && pendingLosses(session.user.id)) {
        setTimeout(() => void syncWorlds().then(renderContinue).catch(() => {}), 0);
      }
    });
  } catch {
    // The main menu remains usable when account initialization fails.
  }
}

byId('logout').addEventListener('click', async () => {
  if (checking || leaving) return;
  playSound('sfx.ui.confirm');
  const button = byId('logout');
  button.disabled = true;
  checking = true;
  status('menu-message');
  try {
    const { error } = await (await account()).auth.signOut({ scope: 'local' });
    if (error) throw error;
    renderAccount(null);
  } catch {
    status('menu-message', 'Could not log out. Try again.');
  } finally {
    checking = false;
    button.disabled = false;
  }
});
byId('sign-in').hidden = !canSignIn;
void watchAccount();

function enterGame() {
  if (leaving) return;
  leaving = true;
  if (worldPanel.open) worldPanel.close();
  playSound('sfx.movement.water-enter', { gain: .85 });
  byId('page-fade').classList.add('visible');
  setTimeout(() => location.assign('/play'), reducedEffects() ? 0 : 520);
}

function resumeWorld(id) {
  if (checking || leaving) return;
  try {
    // A canceled navigation can leave a new-game request in this tab.
    consumeNewGame();
    sessionStorage.removeItem('aquaria.openRoom');
    selectWorld(id);
    enterGame();
  } catch {
    status(worldPanel.open ? 'world-status' : 'menu-message', 'Could not load the game. Check your browser storage.');
  }
}

function defaultName() {
  const base = 'My island';
  try {
    const names = new Set(worlds().filter(world => !world.owner || world.owner === menuSession?.user.id)
      .map(world => world.name));
    let title = base;
    for (let i = 2; names.has(title); i++) title = base + ' ' + i;
    return title;
  } catch {
    return base;
  }
}

function startWorld(appearance, title, multiplayer) {
  if (checking || leaving) return false;
  try {
    const id = crypto.randomUUID();
    sessionStorage.removeItem('aquaria.openRoom');
    if (!queueNewGame(appearance)) throw new Error('Session storage unavailable.');
    record(id, { name: title });
    selectWorld(id);
    if (multiplayer) sessionStorage.setItem('aquaria.openRoom', '1');
    enterGame();
  } catch {
    consumeNewGame();
    playSound('sfx.ui.invalid');
    status(panel.open ? 'creator-status' : 'menu-message', 'Could not start the game. Check that browser storage is enabled.');
    return false;
  }
}

const editor = createCharacterEditor(panel, appearance =>
  startWorld(appearance, name.value.trim() || name.placeholder, mode === 'multiplayer'),
  { visualChoices: true });

function openCreator() {
  const multiplayer = mode === 'multiplayer';
  byId('enter-world').querySelector('span').textContent = multiplayer ? 'Host world'
    : resumeInfo.hidden ? 'Play solo' : 'Create & play';
  byId('singleplayer-notice').hidden = multiplayer;
  status('creator-status');
  name.value = name.placeholder = defaultName();
  editor.open(normalizeAppearance());
  panel.showModal();
}

function renderWorlds(session) {
  const list = byId('world-list');
  const saved = worlds().filter(world => localStorage.getItem(saveKey(world.id)) &&
    (!world.owner || world.owner === session?.user.id))
    .sort((first, second) => (second.modified || 0) - (first.modified || 0));
  list.replaceChildren();
  for (const world of saved) {
    const button = document.createElement('button');
    const title = document.createElement('strong');
    const details = document.createElement('small');
    const modified = new Date(world.modified);
    button.type = 'button';
    button.className = 'world-row';
    title.textContent = world.name;
    details.textContent = Number.isFinite(modified.getTime())
      ? 'Last saved ' + dateFormat.format(modified) : 'Browser save';
    button.append(title, details);
    button.insertAdjacentHTML('beforeend', '<svg class="ui-icon world-row-arrow" aria-hidden="true" focusable="false"><use href="/assets/ui/lucide.svg#chevron-right"/></svg>');
    button.addEventListener('click', () => resumeWorld(world.id));
    list.append(button);
  }
  byId('load-sign-in').hidden = !canSignIn || Boolean(session);
  if (!saved.length) list.textContent = 'No saved worlds yet.';
}

async function loadWorlds(session) {
  const request = ++listRequest;
  worldPanel.classList.toggle('cloud-saves', Boolean(session));
  worldPanel.showModal();
  try {
    renderWorlds(session);
  } catch {
    byId('world-list').replaceChildren();
    status('world-status', 'Could not read saved worlds. Check your browser storage.');
    return;
  }
  status('world-status', session ? 'Checking for cloud saves…' : '');
  if (!session) return;
  try {
    await syncWorlds();
    renderContinue();
    if (request !== listRequest || !worldPanel.open) return;
    renderWorlds(session);
    status('world-status');
  } catch {
    if (request === listRequest) status('world-status', 'Cloud unavailable. Local saves only.');
  }
}

async function choose(action) {
  if (checking || leaving || gate.open) return;
  mode = action;
  playSound('sfx.ui.confirm');
  status('menu-message');
  if (action === 'start-game') {
    if (resumeInfo.hidden) {
      startWorld(normalizeAppearance(), defaultName(), false);
    } else {
      const world = lastWorld();
      if (!world || !localStorage.getItem(saveKey(world.id))) return renderContinue();
      resumeWorld(world.id);
    }
    return;
  }
  if (action === 'customize' || action === 'multiplayer') {
    openCreator();
    return;
  }
  // The initial session can still be resolving on a sign-in link. Don't block
  // Play or reopen a dialog if the player has since picked another action.
  let session = menuSession;
  if (canSignIn && session === undefined) {
    status('menu-message', 'Checking sign-in…');
    try {
      session = (await (await account()).auth.getSession()).data.session;
    } catch {
      // Local saves and settings remain available offline.
    }
    if (leaving || checking || mode !== action || gate.open || worldPanel.open) return;
    status('menu-message');
  }
  if (action === 'load-game') return loadWorlds(session);
  const options = action === 'game-options';
  byId('start-settings').hidden = !options;
  byId('account-title').textContent = options ? 'Settings' : 'Save across devices';
  byId('account-description').textContent = session ? 'Signed in as ' + session.user.email
    : canSignIn ? 'Sign in to sync worlds. Guest saves stay in this browser.' : 'Saves stay in this browser.';
  form.hidden = !canSignIn || Boolean(session);
  send.textContent = 'Send sign-in link';
  status('auth-status');
  gate.showModal();
  if (!session) return;
  status('auth-status', 'Syncing your worlds…');
  try {
    await syncWorlds();
    renderContinue();
    if (gate.open && mode === action) status('auth-status', 'Your worlds are synced.');
  } catch {
    if (gate.open && mode === action) status('auth-status', 'Could not sync your worlds. Reopen Settings to retry.');
  }
}

for (const action of actions) byId(action).addEventListener('click', () => void choose(action));
byId('preview-walk').addEventListener('click', () => playSound('sfx.ui.navigate'));
byId('randomize').addEventListener('click', () => playSound('sfx.ui.confirm'));
panel.querySelector('.character-fields').addEventListener('change', () => playSound('sfx.ui.navigate'));
for (const button of document.querySelectorAll('[data-close]')) {
  button.addEventListener('click', () => {
    playSound('sfx.ui.cancel');
    button.closest('dialog').close();
  });
}
for (const dialog of [panel, gate, worldPanel]) dialog.addEventListener('cancel', () => playSound('sfx.ui.cancel'));
byId('load-sign-in').addEventListener('click', () => {
  worldPanel.close();
  void choose('sign-in');
});
byId('new-game').addEventListener('click', () => {
  worldPanel.close();
  startWorld(normalizeAppearance(), defaultName(), false);
});

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  playSound('sfx.ui.confirm');
  const address = email.value.trim();
  const action = mode;
  send.disabled = true;
  status('auth-status', 'Sending your sign-in link…');
  try {
    const redirect = new URL('/start/', location.origin);
    redirect.searchParams.set('continue', action === 'sign-in' ? 'load-game' : action);
    const { error } = await (await account()).auth.signInWithOtp({
      email: address, options: { emailRedirectTo: redirect.href },
    });
    if (gate.open && mode === action) {
      status('auth-status', error?.message || 'Link sent to ' + address + '. Open it to sign in and continue.');
      if (!error) send.textContent = 'Resend sign-in link';
    }
  } catch {
    if (gate.open && mode === action) status('auth-status', 'Could not send the link. Try again.');
  } finally {
    send.disabled = false;
  }
});

const params = new URLSearchParams(location.search);
if (params.get('room') === 'unavailable') {
  status('menu-message', 'This room is closed or you have no lives left in it.');
  history.replaceState(null, '', location.pathname);
}
const resume = params.get('continue');
if (actions.includes(resume)) {
  // Following an older email link must never create a save without a play action.
  void choose(resume === 'start-game' ? 'customize' : resume).then(() => {
    if (!location.hash) history.replaceState(null, '', location.pathname);
  });
}
