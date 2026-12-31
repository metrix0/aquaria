import test from 'node:test';
import assert from 'node:assert/strict';
import { bindInput } from '../src/input.js';
import { TELEPORT_DESTINATIONS } from '../src/gameplay/teleport.js';

function withKeyboard(cleanPlay, run) {
  const originalWindow = globalThis.window;
  const originalDocument = globalThis.document;
  const handlers = new Map();
  const node = { addEventListener() {} };
  globalThis.window = { addEventListener: (type, fn) => handlers.set(type, fn) };
  globalThis.document = {
    documentElement: { classList: { contains: name => name === 'clean-play' && cleanPlay } },
    querySelectorAll: () => [],
    getElementById: () => node,
  };
  try {
    const calls = [];
    let panel = null;
    const input = bindInput(node, {}, {
      blocked: () => panel,
      chestOpen: () => false,
      backpack: () => calls.push('backpack'),
      character: () => calls.push('character'),
      craft: () => calls.push('craft'),
      teleportMenu: () => calls.push('teleport'),
      teleportTo: index => calls.push(['teleport', index]),
      emotes: () => calls.push('emotes'),
      dance: () => calls.push('dance'),
      select: index => calls.push(['select', index]),
      toggleGodMode: () => calls.push('toggle'),
      cycleFlightSpeed: () => calls.push('speed'),
      zoomBy: delta => calls.push(delta),
    });
    const key = (code, options = {}) => handlers.get('keydown')({ code, preventDefault() {}, ...options });
    run({ key, input, calls, setPanel: id => { panel = id; } });
  } finally {
    if (originalWindow === undefined) delete globalThis.window;
    else globalThis.window = originalWindow;
    if (originalDocument === undefined) delete globalThis.document;
    else globalThis.document = originalDocument;
  }
}

test('God Mode and zoom shortcuts use Shift without toggling flight or repeating', () => {
  withKeyboard(false, ({ key, calls, setPanel }) => {
    key('KeyG');
    key('KeyG', { shiftKey: true });
    key('KeyZ');
    key('KeyZ', { shiftKey: true });
    key('KeyG', { shiftKey: true, repeat: true });
    key('KeyZ', { repeat: true });
    key('KeyZ', { ctrlKey: true });
    setPanel('backpack-panel');
    key('KeyZ');
    key('KeyG', { shiftKey: true });
    assert.deepEqual(calls, ['toggle', 'speed', -1, 1]);
  });
});

test('each teleport label matches a unique shortcut while T is open', () => {
  withKeyboard(false, ({key, setPanel, calls}) => {
    setPanel('teleport-panel');
    for (const [index, {key: shortcut}] of TELEPORT_DESTINATIONS.entries()) {
      const code = (/\d/.test(shortcut) ? 'Digit' : 'Key') + shortcut;
      key(code);
      key(code, {repeat:true});
      assert.deepEqual(calls.splice(0), [['teleport',index]], shortcut);
    }
    key('Numpad0');
    key('Numpad8');
    key('Escape');
    assert.deepEqual(calls, [['teleport',9],['teleport',7],'teleport']);
  });
});

test('clean play keeps inventory, crafting and gameplay keys but disables other footer shortcuts', () => {
  withKeyboard(true, ({ key, input, calls, setPanel }) => {
    for (const code of ['KeyV', 'KeyG', 'KeyZ', 'KeyT', 'KeyB']) {
      key(code);
      key(code, { shiftKey: true });
    }
    key('Digit2');
    key('KeyD');
    key('KeyC');
    setPanel('backpack-panel');
    key('Tab');
    key('Tab', { shiftKey: true });
    key('KeyC');
    key('KeyV');
    setPanel('teleport-panel');
    key('Digit1');
    key('Numpad2');
    key('KeyG');
    key('Digit0');
    assert.deepEqual(calls, [['select', 1], 'craft', 'backpack', 'craft']);
    assert.equal(input.sample().right, true);
  });
});
