// The mirage has the wearer's silhouette, frozen where they started the dodge.
export function drawRelics(ctx, rect, drawCharacter, p, time, still, held) {
  const t = still ? 0 : time;
  if (p.mirage?.life > 0) {
    ctx.save();
    ctx.globalAlpha *= .48 * Math.min(1, p.mirage.life * 2);
    ctx.filter = 'sepia(1) hue-rotate(145deg) saturate(1.7) brightness(1.3)';
    const echo = { ...p, ...p.mirage, dx: 0, dy: 0, hurt: 0, climb: null, grounded: true };
    drawCharacter(echo, echo.appearance, { reducedMotion: true });
    ctx.restore();
  }
  if (p.sandStride) {
    for (let i = 0; i < 4; i++) {
      const phase = (t * 3 + i / 4) % 1;
      rect(p.x - p.facing * (4 + 18 * phase), p.y + p.height - Math.sin(phase * Math.PI) * 3,
        i % 2 ? 2 : 4, 1, i % 2 ? '#edd578' : '#cbfffe');
    }
  }
  if (held === 'sunforged-scimitar') {
    for (let i = 0; i < 6; i++) {
      rect(p.x - 8 + i * 3, p.y - 5, 2, 2, p.solarPips > i ? '#ffd379' : '#73503f');
    }
  }
  const spirit = p.shade;
  if (!spirit) return;
  ctx.save();
  ctx.globalAlpha *= Math.min(.8, spirit.life);
  const x = spirit.x, y = spirit.y + Math.sin(t * 4) * 2;
  const glow = spirit.cooldown > .96 ? '#ffedab' : '#81eee5';
  rect(x - 4, y - 4, 8, 8, '#32617a');
  rect(x - 3, y - 5, 6, 8, glow);
  rect(x - 2, y - 2, 1, 2, '#253755');
  rect(x + 1, y - 2, 1, 2, '#253755');
  for (const side of [-1, 1]) {
    rect(x + side * 3 - 1, y + 2, 2, 4, glow);
    rect(x + side * 4 - 1, y - 5, 2, 2, '#ffc368');
  }
  rect(x - 3, y - 7, 6, 1, '#ffd88b');
  rect(x - 1, y - 8, 2, 2, '#fff1b6');
  ctx.restore();
}
