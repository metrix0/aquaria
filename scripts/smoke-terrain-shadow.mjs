import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const base = process.env.AQUARIA_TEST_URL ?? 'http://localhost:6002';
const browser = await chromium.launch({ headless: true, channel: 'chrome' });
try {
  for (const { width, height, zoom } of [
    { width: 1044, height: 310, zoom: 1.8 },
    { width: 390, height: 844, zoom: 1.25 },
  ]) {
    const page = await browser.newPage({ viewport: { width, height } });
    await page.goto(base + '/deploy-info.json');
    const results = await page.evaluate(async ({ width, height, zoom }) => {
      const { createRenderer } = await import('/src/render.js');
      const { createGame } = await import('/src/gameplay/simulation.js');
      const { worldConditions } = await import('/src/environment.js');
      const { TILE, WEST_EXTENSION } = await import('/src/world/generation.js');
      const { world, player } = createGame();
      world.mobs = [];
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const renderer = createRenderer(canvas);
      const ctx = canvas.getContext('2d');
      const drawImage = ctx.drawImage;

      return [
        { surface: 'sky', column: 42, row: 15, dx: -2, dy: 13 },
        { surface: 'water', column: 72, row: 16, dx: 2, dy: 6 },
        { surface: 'terrain', column: 71, row: 17, dx: 8, dy: 8 },
      ].map(({ surface, column, row, dx, dy }) => {
        const sampleX = (WEST_EXTENSION + column) * TILE + dx;
        const sampleY = row * TILE + dy;
        const camera = {
          x: sampleX - width / (2 * zoom),
          y: sampleY - height / (2 * zoom),
          width: width / zoom,
          height: height / zoom,
        };
        const px = Math.floor((sampleX - Math.round(camera.x)) * zoom);
        const py = Math.floor((sampleY - Math.round(camera.y)) * zoom);
        const pixel = () => ctx.getImageData(px, py, 1, 1).data;
        let darkening;
        ctx.drawImage = function (source, ...args) {
          const [, , w, h] = args;
          // The cave shadow is the last tile-scale source-over pass before color grading.
          if (this.globalCompositeOperation !== 'source-over' ||
              w !== source.width * TILE || h !== source.height * TILE) {
            return drawImage.call(this, source, ...args);
          }
          const before = pixel();
          drawImage.call(this, source, ...args);
          const after = pixel();
          darkening = Math.max(before[0] - after[0], before[1] - after[1], before[2] - after[2]);
        };
        renderer.draw({
          world, player, camera, time: 1, elapsed: 1, particles: [], playerArrows: [],
          conditions: worldConditions(0, 0, 'cloudy'), worldTime: 0, weatherSeed: 0,
          reducedMotion: true, peers: [],
        });
        return { surface, darkening };
      });
    }, { width, height, zoom });
    console.log(`${width}x${height}`, results);
    for (const { surface, darkening } of results) {
      if (surface === 'terrain') assert.ok(darkening > 5, 'Shoreline terrain lost its shadow');
      else assert.equal(darkening, 0, `Cave shadow spills into open ${surface}`);
    }
    await page.close();
  }
} finally {
  await browser.close();
}
