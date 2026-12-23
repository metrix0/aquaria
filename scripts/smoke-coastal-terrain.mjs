import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const base = process.env.AQUARIA_TEST_URL ?? 'http://localhost:6002';
const browser = await chromium.launch({ headless: true, channel: 'chrome' });
try {
  for (const { width, height, zoom } of [
    { width: 640, height: 400, zoom: 1 },
    { width: 780, height: 640, zoom: 1.8 },
    { width: 390, height: 844, zoom: 1.25 },
    { width: 844, height: 390, zoom: 1.25 },
  ]) {
    const page = await browser.newPage({ viewport: { width, height } });
    await page.goto(base + '/start');
    const contrasts = await page.evaluate(async ({ width, height, zoom }) => {
      const { createRenderer } = await import('/src/render.js');
      const { createGame } = await import('/src/gameplay/simulation.js');
      const { worldConditions } = await import('/src/environment.js');
      const { TILE, WATER, WEST_EXTENSION } = await import('/src/world/generation.js');

      const { world, player } = createGame();
      world.mobs = [];
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const renderer = createRenderer(canvas);
      const camera = {
        x: (WEST_EXTENSION + 68) * TILE,
        y: WATER - 32,
        width: width / zoom,
        height: height / zoom,
      };
      Object.assign(player, { x: camera.x + 150, y: WATER + 70 });
      renderer.draw({
        world, player, camera, time: 5, elapsed: 5, particles: [], playerArrows: [],
        conditions: worldConditions(0, 0, 'sunny'), worldTime: 0, weatherSeed: 0,
        reducedMotion: true, peers: [],
      });

      const { data } = canvas.getContext('2d').getImageData(0, 0, width, height);
      const difference = (ax, ay, bx, by) => Math.max(...[0, 1, 2].map(channel =>
        Math.abs(data[4 * (ay * width + ax) + channel] - data[4 * (by * width + bx) + channel])));
      const results = [];
      // Natural soil/stone and reef/stone joins on the island's east coast.
      // Sample through the middle of each edge to avoid intentional surface rims.
      for (const [column, row, vertical] of [
        [70, 17, true], [73, 19, true], [73, 20, false], [74, 21, false], [77, 23, false],
      ]) {
        const x = ((WEST_EXTENSION + column) * TILE - camera.x) * zoom;
        const y = (row * TILE - camera.y) * zoom;
        const samples = [];
        for (let i = Math.ceil(4 * zoom); i < 12 * zoom; i++) {
          samples.push(vertical
            ? difference(Math.floor(x) - 1, Math.floor(y) + i, Math.ceil(x), Math.floor(y) + i)
            : difference(Math.floor(x) + i, Math.floor(y) - 1, Math.floor(x) + i, Math.ceil(y)));
        }
        samples.sort((a, b) => a - b);
        results.push({ column, row, contrast: samples[Math.floor(samples.length / 2)] });
      }
      return results;
    }, { width, height, zoom });
    console.log(`${width}x${height}`, contrasts);
    for (const { column, row, contrast } of contrasts) {
      assert.ok(contrast <= 5, `Sharp coastal material edge at ${column}, ${row}: ${contrast}`);
    }
    await page.close();
  }
} finally {
  await browser.close();
}
