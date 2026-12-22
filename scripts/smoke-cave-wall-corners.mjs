import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const base = process.env.AQUARIA_TEST_URL ?? 'http://localhost:6002';
const browser = await chromium.launch({ headless: true, channel: 'chrome' });
try {
  for (const { width, height, zoom } of [
    { width: 1113, height: 595, zoom: 2 },
    { width: 390, height: 844, zoom: 1.25 },
  ]) {
    const page = await browser.newPage({ viewport: { width, height } });
    await page.goto(base + '/start');
    const contrasts = await page.evaluate(async ({ width, height, zoom }) => {
      const { createRenderer } = await import('/src/render.js');
      const { createGame } = await import('/src/gameplay/simulation.js');
      const { worldConditions } = await import('/src/environment.js');
      const { TILE, WEST_EXTENSION, WATER_ROW, groundAt } = await import('/src/world/generation.js');
      const { editTile } = await import('/src/world.js');
      const { MATERIAL } = await import('/src/content.js');

      const game = createGame();
      game.world.mobs = [];
      game.player.x = (WEST_EXTENSION + 20) * TILE;
      game.player.y = 100;
      // Expose the background walls at a rising and a falling surface step.
      for (const [start, end] of [[44, 52], [63, 68]]) {
        for (let x = WEST_EXTENSION + start; x <= WEST_EXTENSION + end; x++) {
          for (let y = groundAt(x); y < WATER_ROW; y++) {
            editTile(game.world, x, y, MATERIAL.air);
          }
        }
      }

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const renderer = createRenderer(canvas);
      const ctx = canvas.getContext('2d');
      const results = [];
      for (const column of [50, 66]) {
        const tx = WEST_EXTENSION + column;
        const boundary = tx * TILE;
        const cornerY = (Math.max(groundAt(tx - 1), groundAt(tx)) + 1) * TILE;
        const camera = {
          x: boundary - width / (2 * zoom),
          y: cornerY - 90 / zoom,
          width: width / zoom,
          height: height / zoom,
        };
        const px = Math.round((boundary - Math.round(camera.x)) * zoom);
        const py = Math.round((cornerY - Math.round(camera.y)) * zoom);
        for (const mood of ['rose', 'night']) {
          renderer.draw({
            world: game.world, player: game.player, camera, time: 1, elapsed: 1,
            particles: [], playerArrows: [], conditions: worldConditions(0, 0, mood),
            worldTime: 0, weatherSeed: 0, reducedMotion: true, peers: [],
          });
          const samples = ctx.getImageData(px - 1, py, 2, 4).data;
          let contrast = 0;
          for (let i = 0; i < samples.length; i += 8) {
            for (let channel = 0; channel < 3; channel++) {
              contrast = Math.max(contrast, Math.abs(samples[i + channel] - samples[i + 4 + channel]));
            }
          }
          results.push({ column, mood, contrast });
        }
      }
      return results;
    }, { width, height, zoom });
    console.log(width, contrasts);
    for (const { column, mood, contrast } of contrasts) {
      assert.ok(contrast <= 20, `Sharp wall corner at ${column} in ${mood}: ${contrast}`);
    }
    await page.close();
  }
} finally {
  await browser.close();
}
