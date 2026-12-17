import { audio } from './engine.js';
export function bindAudioControls(engine = audio, doc = document) {
  const unlock = () => { void engine.unlock(); };
  doc.addEventListener('pointerdown', unlock, { capture: true, passive: true });
  doc.addEventListener('keydown', unlock, { capture: true });
  const visibility = () => engine.setHidden(doc.hidden);
  doc.addEventListener('visibilitychange', visibility); visibility();
  const root = doc.getElementById('audio-settings');
  if (!root) return;
  const settings = engine.getSettings();
  for (const control of root.querySelectorAll('[data-audio]')) {
    const name = control.dataset.audio;
    if (name === 'muted') control.checked = settings.muted;
    else control.value = Math.round(settings[name] * 100);
    control.addEventListener('input', () => engine.setSettings({ [name]: name === 'muted' ? control.checked : Number(control.value) / 100 }));
  }
}
