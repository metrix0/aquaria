import { HORIZON_SHOT, HYPER_BEAM } from './gameplay/enemies/false-champion-beam.js';
import { FALSE_SCHOLAR_CODEX_WINDUP, FALSE_SCHOLAR_SCEPTER_WINDUP } from './gameplay/enemies/false-scholar.js';

function drawBeamAim(ctx, attack) {
  const { beam, angle, windup } = attack;
  const horizon = attack.kind === 'horizon';
  const spec = horizon ? HORIZON_SHOT : HYPER_BEAM;
  const locked = windup <= spec.lock;
  const charge = 1 - windup / spec.windup;
  const length = Math.hypot(beam.endX - beam.x, beam.endY - beam.y);
  const tint = horizon ? '#aefdb9' : '#d7acff';
  ctx.translate(beam.x, beam.y);
  ctx.rotate(angle);

  // A faint band shows the width of the shot. The dotted sightline turns
  // solid when the player can break away without dragging the aim along.
  ctx.globalAlpha = locked ? 0.14 : 0.07;
  ctx.fillStyle = tint;
  ctx.fillRect(0, -spec.radius, length, spec.radius * 2);
  ctx.globalAlpha = locked ? 0.88 : 0.54;
  ctx.lineWidth = 1;
  ctx.strokeStyle = locked ? '#fffde9' : tint;
  if (!locked) ctx.setLineDash([6, 5]);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(length, 0);
  ctx.stroke();

  // Arrow fletching for the Wayfarer, split crystals for the Scholar.
  ctx.setLineDash([]);
  ctx.strokeStyle = tint;
  ctx.lineWidth = 1.5;
  const gap = (1 - charge) * 6;
  ctx.beginPath();
  for (let x = 30; x < length - 5; x += 42) {
    for (const sign of [-1, 1]) {
      const y = sign * (spec.radius + gap);
      ctx.moveTo(x - 4, y);
      ctx.lineTo(x, y - sign * 4);
      if (!horizon) ctx.lineTo(x + 4, y);
    }
  }
  ctx.stroke();
}

function drawRuneFan(ctx, attack) {
  const { originX, originY, angle, fan, windup } = attack;
  const charge = 1 - windup / (fan ? FALSE_SCHOLAR_CODEX_WINDUP : FALSE_SCHOLAR_SCEPTER_WINDUP);
  const distance = 18 + charge * 19;
  ctx.translate(originX, originY);
  ctx.strokeStyle = attack.empowered ? '#b8ffb5' : '#e2bdff';
  ctx.lineWidth = 2;
  ctx.globalAlpha = 0.45 + charge * 0.5;
  for (const offset of fan ?? [0]) {
    ctx.save();
    ctx.rotate(angle + offset);
    ctx.beginPath();
    ctx.moveTo(distance - 10, 0);
    ctx.lineTo(distance, 0);
    ctx.stroke();
    ctx.fillStyle = '#fff9e5';
    ctx.fillRect(distance - 1, -1.5, 3, 3);
    ctx.restore();
  }
}

// Draw in world space: the player may be in range while the caster is offscreen.
export function drawChampionAim(ctx, attack) {
  if (!(attack.windup > 0)) return;
  ctx.save();
  if (attack.beam) drawBeamAim(ctx, attack);
  else if (attack.originX != null) drawRuneFan(ctx, attack);
  ctx.restore();
}
