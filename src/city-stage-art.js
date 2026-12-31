import { STAGE, onStage } from './gameplay/city-stage.js';
import { box } from './desert-city-art.js';

const performing = actor => actor.dancing > 0 && onStage(actor);

// Flowers sweep in from the wings. One shared ovation keeps the stage
// readable when several players join the acrobats together.
export function drawStageEncore(c, camera, t, player, peers, still) {
  if (camera.x > STAGE.x + 90 || camera.x + camera.width < STAGE.x - 90 ||
      (!performing(player) && !peers.some(performing))) return;
  c.save();
  c.translate(STAGE.x, STAGE.y);
  for (let i = 0; i < 10; i++) {
    const side = i % 2 ? 1 : -1;
    const u = still ? (i + .5) / 10 : (t * .78 + i * .31) % 1;
    const x = side * (83 - (56 + i * 3) * u);
    const y = 7 * u - 4 * u * (1 - u) * (55 + (i % 4) * 7);
    const color = i % 3 ? '#ff8291' : '#fff4cd';
    c.globalAlpha = Math.min(1, 9 * u, 10 * (1 - u));
    box(c, x - 1, y + 1, 3, 2, '#459563');
    box(c, x - 2, y - 1, 5, 2, color);
    box(c, x - 1, y - 2, 3, 4, color);
    box(c, x, y - 1, 1, 2, '#ffc332');
  }
  c.restore();
}
