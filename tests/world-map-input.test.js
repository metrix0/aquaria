import test from 'node:test';
import assert from 'node:assert/strict';
import { bindInput } from '../src/input.js';

test('M is available in clean play with no item, toggles the world map and respects text fields', t => {
  t.after(() => { delete globalThis.window; delete globalThis.document; });
  globalThis.window = new EventTarget();
  globalThis.document = {
    documentElement: { classList: { contains: name => name === 'clean-play' } },
    querySelectorAll: () => [],
    getElementById: () => new EventTarget(),
  };
  let panel = null, toggles = 0;
  bindInput(new EventTarget(), {}, {
    blocked: () => panel,
    worldMap: () => { toggles++; },
  });
  const press = (props = {}) => window.dispatchEvent(Object.assign(new Event('keydown', { cancelable: true }), { code: 'KeyM', ...props }));
  assert.equal(press(), false);
  press({ repeat: true });
  press({ ctrlKey: true });
  for (panel of ['room-panel', 'bug-report-panel', 'items-panel', 'pause-panel']) press();
  assert.equal(toggles, 1);
  for (panel of ['world-map-panel', 'backpack-panel', 'folio-panel']) press();
  assert.equal(toggles, 4);
});
