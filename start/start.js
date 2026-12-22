import { audio } from '../src/audio/engine.js';
import { bindAudioControls } from '../src/audio/controls.js';
import { account, worlds, record, saveKey, selectWorld, syncWorlds } from '../src/world-library.js';
import { config } from '../src/config.js';
import { normalizeAppearance } from '../src/content.js';
import { createCharacterEditor } from '../src/character-editor.js';
import { queueNewGame } from '../src/start-flow.js';

bindAudioControls();
audio.setLoop('score', 'music.menu', { fade: 2 });

const byId = (id) => document.getElementById(id);
const panel = byId('customize-panel');
const gate = byId('account-panel');
const worldPanel = byId('world-panel');
const form = byId('account-form');
const send = byId('send-link');
const skip = byId('skip');
const email = byId('account-email');
const name = byId('world-name');
const soundButton = byId('menu-sound');
const canSignIn = Boolean(config.url && config.publishableKey);
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const actions = ['start-game', 'multiplayer', 'load-game', 'game-options'];
const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });
let mode;
let checking = false;
let leaving = false;
let listRequest = 0;
let muteOnClick = false;

function renderSoundButton() {
  const { muted } = audio.getSettings();
  muteOnClick = !muted && audio.getState().unlocked;
  soundButton.querySelector('span').textContent = muted ? 'Unmute sound'
    : muteOnClick ? 'Mute sound' : 'Enable sound';
}

// Some browsers permit autoplay. Others require a click, tap or keypress.
// Keep the initial button action stable if the pending resume resolves on pointerdown.
renderSoundButton();
void audio.unlock().then(() => {
  if (!navigator.userActivation?.isActive) renderSoundButton();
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

soundButton.addEventListener('click', async () => {
  const muted = muteOnClick;
  audio.setSettings({ muted });
  renderSoundButton();
  if (await audio.unlock()) {
    renderSoundButton();
    if (!muted) playSound('sfx.ui.confirm');
  }
});

document.addEventListener('click', () => { void audio.unlock().then(renderSoundButton); });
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

function renderAccount(session) {
  const address = session?.user?.email;
  byId('signed-in-email').textContent = address || '';
  byId('signed-in-account').hidden = !address;
}

async function watchAccount() {
  if (!canSignIn) return;
  try {
    const client = await account();
    client.auth.onAuthStateChange((_event, session) => renderAccount(session));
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
void watchAccount();

function enterGame() {
  if (leaving) return;
  leaving = true;
  playSound('sfx.ui.confirm');
  byId('page-fade').classList.add('visible');
  setTimeout(() => location.assign('/play'), reducedMotion.matches ? 0 : 330);
}

const editor = createCharacterEditor(panel, (appearance) => {
  if (leaving) return;
  try {
    const id = crypto.randomUUID();
    record(id, { name: name.value.trim() || 'My island' });
    selectWorld(id);
    if (!queueNewGame(appearance)) throw new Error('Session storage unavailable.');
    if (mode === 'multiplayer') sessionStorage.setItem('aquaria.openRoom', '1');
    enterGame();
  } catch {
    playSound('sfx.ui.invalid');
    status('menu-message', 'Could not start the game. Check that browser storage is enabled.');
  }
});

function openCreator() {
  const multiplayer = mode === 'multiplayer';
  byId('customize-title').textContent = multiplayer ? 'Create a multiplayer world' : 'Create a singleplayer world';
  byId('enter-world').textContent = multiplayer ? 'Create and host world' : 'Create world';
  byId('singleplayer-notice').hidden = multiplayer;
  name.value = 'My island';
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
    button.addEventListener('click', () => {
      selectWorld(world.id);
      enterGame();
    });
    list.append(button);
  }
  byId('empty-create').hidden = saved.length > 0;
  if (!saved.length) list.textContent = 'No saved worlds yet.';
}

async function loadWorlds(session) {
  const request = ++listRequest;
  renderWorlds(session);
  status('world-status', session ? 'Checking for cloud saves…' : '');
  worldPanel.showModal();
  if (!session) return;
  try {
    await syncWorlds();
    if (request !== listRequest || !worldPanel.open) return;
    renderWorlds(session);
    status('world-status');
  } catch {
    if (request === listRequest) status('world-status', 'Could not reach cloud saves. You can open a browser save.');
  }
}

function proceed(session) {
  gate.close();
  if (mode === 'load-game') void loadWorlds(session);
  else if (mode !== 'game-options') openCreator();
}

async function choose(action) {
  if (checking || leaving || gate.open) return;
  mode = action;
  playSound('sfx.ui.confirm');
  checking = true;
  status('menu-message', canSignIn ? 'Checking sign-in…' : '');
  let session;
  try {
    if (canSignIn) session = (await (await account()).auth.getSession()).data.session;
  } catch {
    // Keep guest access available if the account service fails.
  } finally {
    checking = false;
    status('menu-message');
  }
  const options = action === 'game-options';
  if (session && !options) {
    proceed(session);
    return;
  }
  byId('account-title').textContent = options ? 'Account & saves' : 'Save across devices';
  byId('account-description').textContent = session ? 'Signed in as ' + session.user.email
    : 'Sign in by email to sync your worlds. Guest saves stay in this browser.';
  form.hidden = !canSignIn || Boolean(session);
  skip.textContent = options ? 'Back to menu' : 'Skip and play as guest';
  send.textContent = 'Send sign-in link';
  status('auth-status', canSignIn ? '' : 'Email sign-in is unavailable in this build.');
  gate.showModal();
  if (!session) return;
  status('auth-status', 'Syncing your worlds…');
  try {
    await syncWorlds();
    if (gate.open && mode === action) status('auth-status', 'Your worlds are synced.');
  } catch {
    if (gate.open && mode === action) status('auth-status', 'Could not sync your worlds. Reopen Options to retry.');
  }
}

for (const action of actions) byId(action).addEventListener('click', () => void choose(action));
byId('preview-walk').addEventListener('click', () => playSound('sfx.ui.navigate'));
for (const button of document.querySelectorAll('[data-close]')) {
  button.addEventListener('click', () => {
    playSound('sfx.ui.cancel');
    button.closest('dialog').close();
  });
}
for (const dialog of [panel, gate, worldPanel]) dialog.addEventListener('cancel', () => playSound('sfx.ui.cancel'));
skip.addEventListener('click', () => { playSound(mode === 'game-options' ? 'sfx.ui.cancel' : 'sfx.ui.confirm'); proceed(); });
byId('empty-create').addEventListener('click', () => {
  worldPanel.close();
  playSound('sfx.ui.navigate');
  mode = 'start-game';
  openCreator();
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
    redirect.searchParams.set('continue', action);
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

const resume = new URLSearchParams(location.search).get('continue');
if (actions.includes(resume)) {
  void choose(resume).then(() => {
    if (!location.hash) history.replaceState(null, '', location.pathname);
  });
}
