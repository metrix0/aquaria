import {account, worlds, record, selectWorld, syncWorlds} from '../src/world-library.js';
import {config} from '../src/config.js';
import { normalizeAppearance } from '../src/content.js';
import { createCharacterEditor } from '../src/character-editor.js';
import { queueNewGame } from '../src/start-flow.js';

const panel = document.getElementById('customize-panel');
const startButton = document.getElementById('start-game');
const backButton = document.getElementById('back-menu');
const fade = document.getElementById('page-fade');
const status = document.getElementById('menu-message');
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
let leaving = false;
let noticeTimeout;

function note(message) {
  status.textContent = message;
  clearTimeout(noticeTimeout);
  noticeTimeout = setTimeout(() => { status.textContent = ''; }, 3500);
}

const editor = createCharacterEditor(panel, (appearance) => {
  if (leaving) return;
  if (!queueNewGame(appearance)) {
    note('This browser could not prepare a new game. Please enable session storage.');
    return;
  }
  const id = crypto.randomUUID();
  record(id,{name:document.querySelector('#world-name').value.trim() || 'My island'});
  selectWorld(id);
  if (mode === 'multiplayer') sessionStorage.setItem('aquaria.openRoom','1');
  leaving = true;
  fade.classList.add('visible');
  setTimeout(() => { location.assign('/'); }, reduceMotion ? 50 : 760);
});

let mode;
const gate = document.querySelector('#account-panel');
const hint = document.querySelector('#auth-status');
async function proceed() {
  gate.close();
  if (mode === 'game-options') return;
  if (mode === 'load-game') {
    try { await syncWorlds(); } catch { note('Cloud sync unavailable. Showing local worlds.'); }
    const list = document.querySelector('#world-list');
    list.replaceChildren();
    for (const world of worlds()) {
      const button = document.createElement('button');
      button.className = 'menu-button secondary';
      button.textContent = world.name;
      button.onclick = () => { selectWorld(world.id); location.assign('/'); };
      list.append(button);
    }
    if (!list.children.length) list.textContent = 'No saved worlds yet.';
    document.querySelector('#world-panel').showModal();
  } else {
    editor.open(normalizeAppearance());
    panel.showModal();
  }
}
async function choose(id) {
  mode = id;
  if (config.url) {
    try {
      const session = (await (await account()).auth.getSession()).data.session;
      if (session) {
        if (id === 'game-options') { await syncWorlds(); note('Worlds synced to ' + session.user.email); return; }
        await proceed(); return;
      }
    } catch { /* Guest play remains available offline. */ }
  }
  gate.showModal();
}
for (const id of ['start-game','multiplayer','load-game','game-options'])
  document.getElementById(id).onclick = () => choose(id);
document.querySelector('#skip').onclick = proceed;
document.querySelector('#account-form').onsubmit = async event => {
  event.preventDefault();
  try {
    const redirect = new URL('/start/',location.origin);
    redirect.searchParams.set('continue',mode);
    const {error} = await (await account()).auth.signInWithOtp({email:event.target.querySelector('input').value.trim(),options:{emailRedirectTo:redirect.href}});
    hint.textContent = error?.message || 'Check your inbox for your sign-in link.';
  } catch { hint.textContent = 'Could not send the link. Try again or skip.'; }
};
backButton.onclick = () => panel.close();
const resume = new URLSearchParams(location.search).get('continue');
if (['load-game','start-game','multiplayer','game-options'].includes(resume)) void choose(resume);
