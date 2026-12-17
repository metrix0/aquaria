import assert from 'node:assert/strict';
import test from 'node:test';
import { createGame } from '../src/gameplay/simulation.js';
import { createRenderer, OCEAN_GREEN_FADE_END_COLUMN, OCEAN_GREEN_FADE_START_COLUMN } from '../src/render.js';
import { JUNGLE_FADE_START_COLUMN, TILE, WEST_EXTENSION } from '../src/world/generation.js';

test('renderer does not freeze or throw when crossing the green ocean fade and jungle transition', () => {
  const prevPath2D = globalThis.Path2D;
  globalThis.Path2D = class {
    rect() {}
    addPath() {}
  };
  try {
    const noop = () => {};
    const makeCtx = () => ({
      save: noop, restore: noop, scale: noop, rotate: noop, translate: noop, setTransform: noop,
      beginPath: noop, closePath: noop, moveTo: noop, lineTo: noop, arc: noop,
      quadraticCurveTo: noop, rect: noop, strokeRect: noop, clip: noop, drawImage: noop,
      putImageData: noop, stroke: noop, fill: noop, fillRect: noop, clearRect: noop,
      createImageData: (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }),
      createLinearGradient: () => ({ addColorStop: noop }),
      createRadialGradient: () => ({ addColorStop: noop }),
      getTransform: () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }),
    });
    const canvas = {
      width: 640,
      height: 360,
      ownerDocument: { createElement: () => ({ width: 0, height: 0, getContext: () => makeCtx() }) },
      getContext: () => makeCtx(),
    };
    const renderer = createRenderer(canvas);
    const game = createGame();
    const fadeStartTx = JUNGLE_FADE_START_COLUMN + WEST_EXTENSION;

    for (const tx of [
      OCEAN_GREEN_FADE_START_COLUMN - 13,
      OCEAN_GREEN_FADE_START_COLUMN,
      OCEAN_GREEN_FADE_END_COLUMN,
      fadeStartTx - 13,
      fadeStartTx - 9,
      fadeStartTx,
      fadeStartTx + 18,
      fadeStartTx + 48,
      fadeStartTx + 72,
    ]) {
      game.player.x = tx * TILE;
      game.player.y = 40 * TILE;
      assert.doesNotThrow(() => {
        renderer.draw({
          world: game.world,
          player: game.player,
          snorkel: null,
          camera: { x: tx * TILE - 160, y: 40 * TILE - 90, width: 640, height: 360 },
          time: 1,
          elapsed: 1,
          aim: null,
          mining: null,
          miningSwing: null,
          held: null,
          attack: null,
          hasArrow: false,
          playerArrows: [],
          targetMob: null,
          particles: [],
          reducedMotion: false,
          conditions: { darkness: 0, rain: 0, night: false },
          worldTime: 0.25,
          weatherSeed: 0,
          caveShadowsHidden: true,
          openChestId: null,
        });
      }, `draw must succeed cleanly at tx=${tx}`);
    }
  } finally {
    globalThis.Path2D = prevPath2D;
  }
});
