import { guardReady, spellCharge } from './gameplay/starter-passives.js';
import { SPELLS } from './spells.js';

function glint(rect, x, y, size, color) {
  rect(x - size, y, 1 + 2 * size, 1, color);
  rect(x, y - size, 1, 1 + 2 * size, color);
  rect(x, y, 1, 1, '#fffdeb');
}

// The same cues appear on peer sprites without adding permanent HUD icons.
export function drawStarterPassive(ctx, rect, p, time, reducedMotion) {
  if (p.downed || p.flightOrigin) return;
  const x = Math.round(p.x), cy = Math.round(p.y + p.height * .5);
  const t = reducedMotion ? 0 : time;
  if (p.guardReady || guardReady(p) || p.guardFlash > 0) {
    const shatter = p.guardFlash > 0;
    const growth = shatter && !reducedMotion ? 1 - p.guardFlash / .3 : 0;
    ctx.save();
    ctx.globalAlpha = shatter ? p.guardFlash / .3 : .78 + .14 * Math.sin(3 * t);
    for (const side of [-1, 1]) {
      const dx = side * (8 + 7 * growth);
      rect(x + dx, cy - 5, 1, 9, '#fdb84988');
      rect(x + dx - side, cy - 5, 1, 6, '#fff1a683');
      glint(rect, x + dx, cy - 2 + side * Math.cos(t * 2) * 5, shatter ? 2 : 1, '#ffdb74');
      rect(x + dx - side * 2, cy + 5 + 4 * growth, 1, 2, '#ffdb74');
    }
    ctx.restore();
  }
  if (p.momentum > .2) {
    const dir = Math.sign(p.dx) || p.facing;
    const full = p.momentum >= 1;
    for (let i = 0; i < 3; i++) {
      const drift = reducedMotion ? 0 : (i * 4 + t * 26) % 8;
      const length = Math.ceil((i === 1 ? 10 : 6) * p.momentum);
      const tailX = x - dir * (5 + drift);
      rect(tailX - (dir > 0 ? length : 0), cy + i * 4, length, 1, full ? '#9fe9bee0' : '#9fe9be80');
      if (full) rect(tailX, cy + i * 4, 1, 1, '#e7ffd7');
    }
  }
  const spell = SPELLS[p.spellDraw?.spell ?? p.chargingSpell];
  if (!spell) return;
  const charge = p.spellDraw ? spellCharge(p) : p.charge;
  if (!(charge > 0)) return;
  const ox = x + p.facing * 10, oy = cy - 4, size = Math.round(1 + charge * 2);
  rect(ox - size, oy - size + 1, size * 2 + 1, size * 2 - 1, spell.color);
  rect(ox - size + 1, oy - size, size * 2 - 1, size * 2 + 1, spell.color);
  for (let i = 0; i < 4; i++) {
    const angle = i * Math.PI / 2 + 4 * t;
    const radius = 10 - 4 * charge;
    glint(rect, ox + Math.cos(angle) * radius, oy + Math.sin(angle) * radius, charge >= 1 ? 1 : 0, spell.color);
  }
  glint(rect, ox, oy, charge >= 1 ? 4 : 1, '#fff8ec');
}
