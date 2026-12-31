import { account, sendSignInLink, syncSavedWorld } from './world-library.js';

export function bindPauseSave({ accountWorld, saveLocal, checkWorld }) {
  const panel = document.getElementById('pause-panel');
  const title = document.getElementById('pause-title');
  const button = document.getElementById('pause-save');
  const arrow = button.querySelector('.pause-chevron');
  const status = document.getElementById('pause-save-status');
  const form = document.getElementById('pause-save-form');
  const email = document.getElementById('pause-email');
  const send = form.querySelector('[type=submit]');
  const message = document.getElementById('pause-email-status');
  let watching = false;
  let request = 0;

  function report(text, state = 'saved') {
    status.dataset.state = state;
    if (status.textContent !== text) status.textContent = text;
    button.disabled = state === 'saving';
  }

  function showSignIn(open) {
    form.hidden = !open;
    title.textContent = open ? 'Save game' : 'Game paused';
    if (open) {
      email.focus();
    } else if (panel.open) {
      button.focus();
    }
  }

  async function save({ manual = false, background = false } = {}) {
    if (background && button.disabled) return;
    const current = ++request;
    if (!background) arrow.hidden = true;
    try {
      if (!saveLocal(manual)) {
        report('Could not save on this device. Try again.', 'error');
        return;
      }
    } catch {
      report('Could not access your browser storage.', 'error');
      return;
    }
    const id = accountWorld();
    if (!id) {
      report(manual ? 'Game saved on this device' : 'Saved on this device');
      return;
    }

    if (!background) report('Saving…', 'saving');
    try {
      if (!watching) {
        const client = await account();
        // A sign-in link normally opens in another tab. Wait until the auth
        // callback has released its session lock before reading the session.
        client.auth.onAuthStateChange(event => {
          if (event === 'SIGNED_IN' || event === 'SIGNED_OUT') {
            setTimeout(() => {
              if (!panel.open || !accountWorld()) return;
              if (event === 'SIGNED_IN' && !form.hidden) showSignIn(false);
              void save();
            }, 0);
          }
        });
        watching = true;
      }
      const destination = await syncSavedWorld(id);
      if (current !== request) return;
      if (destination === 'changed') {
        report('A newer save is available. Reload to continue.', 'error');
        button.disabled = true;
        return;
      }
      arrow.hidden = destination !== 'device';
      report(destination === 'account' ? 'Saved to your account' : 'Saved on this device');
      if (destination === 'account' && !form.hidden) showSignIn(false);
      if (destination === 'device' && manual) showSignIn(true);
    } catch {
      if (current === request) report('Saved on this device. Account save failed. Try again.', 'error');
    } finally {
      void checkWorld();
    }
  }

  button.addEventListener('click', () => void save({ manual: true }));
  document.getElementById('pause-save-back').addEventListener('click', () => showSignIn(false));
  panel.addEventListener('close', () => {
    if (panel.open) return;
    request++;
    showSignIn(false);
  });
  email.addEventListener('input', () => {
    if (send.disabled) return;
    message.textContent = '';
    send.textContent = 'Send sign-in link';
  });
  // Keep gameplay shortcuts such as C for crafting out of email addresses.
  form.addEventListener('keydown', event => {
    event.stopPropagation();
    if (event.key === 'Escape') {
      event.preventDefault();
      showSignIn(false);
    }
  });
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (send.disabled) return;
    send.disabled = true;
    email.readOnly = true;
    message.textContent = 'Sending your sign-in link…';
    try {
      const { error } = await sendSignInLink(email.value.trim());
      if (error) throw error;
      message.textContent = 'Open the link in your email on this device to finish signing in.';
      send.textContent = 'Resend sign-in link';
    } catch {
      message.textContent = 'Could not send the link. Please try again.';
    } finally {
      send.disabled = false;
      email.readOnly = false;
    }
  });
  return save;
}
