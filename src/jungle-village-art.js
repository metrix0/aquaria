import { spearCannibalThrust } from './gameplay/enemies/cannibal.js';

function drawHut(rect, polygon, x, y, chief) {
  const halfW = chief ? 26 : 19;
  const wallH = chief ? 24 : 19;
  const roofH = chief ? 20 : 15;
  const stiltH = 4;
  const wallTop = y - stiltH - wallH;

  // Timber stilts & deck platform.
  rect(x - halfW + 2, y - stiltH, 3, stiltH, '#4f3626');
  rect(x + halfW - 5, y - stiltH, 3, stiltH, '#4f3626');
  rect(x - 2, y - stiltH, 4, stiltH, '#5e402d');
  rect(x - halfW - 1, y - stiltH - 2, halfW * 2 + 2, 3, '#6b4c35');
  rect(x - halfW, y - stiltH - 2, halfW * 2, 1, '#9d7557');

  // Woven bamboo hut walls.
  rect(x - halfW + 3, wallTop, (halfW - 3) * 2, wallH, '#7d5f3e');
  for (let row = wallTop + 3; row < y - stiltH - 2; row += 4) {
    rect(x - halfW + 3, row, (halfW - 3) * 2, 1, '#5d442b');
  }
  rect(x - halfW + 3, wallTop, 3, wallH, '#553a24');
  rect(x + halfW - 6, wallTop, 3, wallH, '#553a24');

  // Dark arched doorway.
  const doorW = chief ? 12 : 9;
  const doorH = chief ? 16 : 13;
  rect(x - Math.floor(doorW / 2) - 1, y - stiltH - 2 - doorH - 1, doorW + 2, doorH + 1, '#4a3220');
  rect(x - Math.floor(doorW / 2), y - stiltH - 2 - doorH, doorW, doorH, '#161b20');

  // Steep layered palm-thatch roof.
  const peakY = wallTop - roofH;
  polygon(
    [
      [x - halfW - 6, wallTop + 3],
      [x, peakY],
      [x + halfW + 6, wallTop + 3],
    ],
    '#5e4e2a',
  );
  polygon(
    [
      [x - halfW - 4, wallTop + 1],
      [x, peakY + 2],
      [x + halfW + 4, wallTop + 1],
    ],
    '#876f3b',
  );
  polygon(
    [
      [x - halfW - 2, wallTop - 1],
      [x, peakY + 3],
      [x + 2, wallTop - 1],
    ],
    '#a98d4b',
  );
  // Crossed ridge poles & tribal mask emblem on chief hut.
  rect(x - 4, peakY - 4, 2, 6, '#6b4c35');
  rect(x + 2, peakY - 4, 2, 6, '#6b4c35');
  rect(x - 1, peakY - 6, 2, 5, '#d95c48');
  if (chief) {
    rect(x - 3, wallTop + 3, 6, 5, '#b84839');
    rect(x - 2, wallTop + 4, 2, 2, '#f1f3e5');
    rect(x + 1, wallTop + 4, 2, 2, '#f1f3e5');
  }
}

function drawTotem(rect, x, y) {
  rect(x - 5, y - 34, 10, 34, '#543828');
  rect(x - 4, y - 34, 8, 34, '#745038');
  rect(x - 3, y - 33, 2, 32, '#946a49');
  // Top feathered crest & carved faces.
  rect(x - 7, y - 37, 14, 3, '#c8503c');
  rect(x - 4, y - 40, 8, 3, '#e6b86a');
  rect(x - 5, y - 30, 10, 7, '#3c261b');
  rect(x - 4, y - 28, 3, 2, '#f1f3e5');
  rect(x + 1, y - 28, 3, 2, '#f1f3e5');
  rect(x - 2, y - 25, 4, 2, '#d95c48');
  rect(x - 5, y - 18, 10, 7, '#3c261b');
  rect(x - 4, y - 16, 3, 2, '#f0c88b');
  rect(x + 1, y - 16, 3, 2, '#f0c88b');
  rect(x - 3, y - 13, 6, 2, '#c8503c');
}

function drawSpearRack(rect, x, y) {
  rect(x - 8, y - 16, 2, 16, '#5e402d');
  rect(x + 6, y - 16, 2, 16, '#5e402d');
  rect(x - 9, y - 12, 18, 2, '#855b42');
  for (const sx of [-5, 0, 5]) {
    rect(x + sx, y - 22, 1, 21, '#9d7557');
    rect(x + sx - 1, y - 25, 3, 3, '#b8c4c7');
    rect(x + sx, y - 27, 1, 2, '#e2e9eb');
  }
}

function drawCampfire(rect, x, y, time) {
  // Stone pit ring & crossed logs.
  rect(x - 8, y - 3, 16, 3, '#414f55');
  rect(x - 6, y - 4, 12, 2, '#627379');
  rect(x - 6, y - 5, 12, 2, '#4d3324');
  rect(x - 4, y - 6, 8, 2, '#734b34');
  // Flickering flames & ember sparks.
  const flicker = Math.round(Math.sin(time * 13 + x) * 2);
  const rise = Math.round((time * 18) % 12);
  rect(x - 4, y - 12 - Math.max(0, flicker), 8, 7 + Math.max(0, flicker), '#d95c48');
  rect(x - 3, y - 14 + Math.min(0, flicker), 6, 8, '#f09c46');
  rect(x - 2, y - 10, 4, 5, '#ffe17d');
  rect(x - 1 + flicker, y - 16 - rise, 2, 2, '#ffe17d');
  rect(x + 2 - flicker, y - 20 - ((rise + 5) % 12), 2, 2, '#8b9ca355');
}

function drawWatchtower(rect, polygon, x, y) {
  // Tall timber watchtower with braced stilts, ladder rungs, and crimson lookout banner.
  for (const side of [-14, 11]) {
    rect(x + side, y - 46, 3, 46, '#4a3220');
    rect(x + side + 1, y - 46, 1, 46, '#745038');
  }
  polygon([[x - 12, y - 14], [x + 12, y - 34], [x + 12, y - 30], [x - 12, y - 10]], '#5e402d');
  polygon([[x + 12, y - 14], [x - 12, y - 34], [x - 12, y - 30], [x + 12, y - 10]], '#5e402d');
  // Central climbing ladder
  rect(x - 4, y - 44, 2, 44, '#6b4c35');
  rect(x + 2, y - 44, 2, 44, '#6b4c35');
  for (let rung = 5; rung < 42; rung += 6) {
    rect(x - 4, y - rung, 8, 2, '#9d7557');
  }
  // Elevated deck & woven railing
  rect(x - 19, y - 46, 38, 4, '#6b4c35');
  rect(x - 18, y - 46, 36, 1, '#9d7557');
  rect(x - 17, y - 54, 34, 8, '#7d5f3e');
  rect(x - 17, y - 54, 34, 2, '#a98d4b');
  // Crimson tribal lookout pennant & skull emblem
  rect(x - 19, y - 53, 2, 11, '#d95c48');
  rect(x - 18, y - 51, 3, 5, '#b84839');
  // Corner posts & steep palm-thatch lookout roof
  rect(x - 15, y - 66, 2, 12, '#5e402d');
  rect(x + 13, y - 66, 2, 12, '#5e402d');
  polygon([[x - 22, y - 64], [x, y - 80], [x + 22, y - 64]], '#5e4e2a');
  polygon([[x - 19, y - 66], [x, y - 78], [x + 19, y - 66]], '#876f3b');
  polygon([[x - 14, y - 67], [x, y - 76], [x + 4, y - 67]], '#a98d4b');
  rect(x - 1, y - 85, 2, 6, '#d95c48');
}

function drawWarDrum(rect, x, y, time) {
  // Carved ritual war drum mounted on crossed bone-lashed timbers.
  rect(x - 11, y - 14, 3, 14, '#4f3626');
  rect(x + 8, y - 14, 3, 14, '#4f3626');
  rect(x - 12, y - 19, 24, 14, '#6b442d');
  rect(x - 10, y - 18, 20, 12, '#8b5a3c');
  rect(x - 10, y - 20, 20, 3, '#e5d8b8');
  // Tribal zigzag paint & crimson hide straps
  for (let i = -8; i <= 6; i += 4) {
    rect(x + i, y - 16, 2, 7, '#d95c48');
    rect(x + i + 2, y - 13, 2, 5, '#3b261b');
  }
  const beat = Math.round(Math.sin(time * 8 + x) * 1.5);
  rect(x - 8, y - 24 + Math.max(0, beat), 2, 5, '#9d7557');
  rect(x + 6, y - 24 + Math.max(0, -beat), 2, 5, '#9d7557');
  rect(x - 9, y - 25 + Math.max(0, beat), 4, 3, '#f1f3e5');
  rect(x + 5, y - 25 + Math.max(0, -beat), 4, 3, '#f1f3e5');
}

function drawPalisade(rect, polygon, x, y) {
  // Sharpened bamboo spike barricade lashed with crimson cord & bone shield.
  for (const [dx, h] of [[-12, 24], [-7, 29], [-2, 32], [3, 28], [8, 25]]) {
    rect(x + dx, y - h, 4, h, '#5d442b');
    rect(x + dx + 1, y - h + 2, 2, h - 2, '#876f3b');
    polygon([[x + dx, y - h], [x + dx + 2, y - h - 5], [x + dx + 4, y - h]], '#a98d4b');
  }
  rect(x - 14, y - 13, 28, 3, '#4f3626');
  rect(x - 13, y - 12, 26, 1, '#d95c48');
  rect(x - 4, y - 21, 8, 9, '#b84839');
  rect(x - 2, y - 19, 4, 5, '#f1f3e5');
}

function drawJungleMonolith(rect, polygon, x, y, time) {
  // Ancient overgrown stone stele with pulsing emerald-jade runes.
  const pulse = 0.48 + 0.32 * Math.sin(time * 2.4 + x * 0.13);
  const glyph = `rgba(104, 224, 152, ${pulse.toFixed(2)})`;
  rect(x - 12, y - 6, 24, 6, '#283433');
  rect(x - 10, y - 8, 20, 3, '#475955');
  polygon([[x - 8, y - 8], [x - 7, y - 42], [x, y - 48], [x + 7, y - 42], [x + 8, y - 8]], '#364543');
  rect(x - 6, y - 40, 3, 32, '#516661');
  rect(x - 3, y - 35, 6, 3, '#1e2827');
  rect(x - 2, y - 34, 4, 2, glyph);
  rect(x - 4, y - 26, 8, 3, '#1e2827');
  rect(x - 3, y - 25, 6, 1, glyph);
  rect(x - 2, y - 18, 4, 4, '#1e2827');
  rect(x - 1, y - 17, 2, 2, glyph);
  // Hanging jungle moss
  rect(x - 8, y - 41, 6, 5, '#3b6e42');
  rect(x + 2, y - 32, 6, 4, '#4e8a4e');
  rect(x - 10, y - 11, 7, 5, '#3b6e42');
}

function drawSinkholeShrine(rect, polygon, x, y, time) {
  // Carved serpent-arch gateway marking the cavern descent at the center of Jungle Island.
  const pulse = 0.52 + 0.3 * Math.sin(time * 2.6);
  const eyeGlow = `rgba(116, 245, 178, ${pulse.toFixed(2)})`;
  for (const side of [-20, 12]) {
    rect(x + side - 1, y - 32, 9, 32, '#283433');
    rect(x + side, y - 32, 7, 32, '#3d4d4a');
    rect(x + side, y - 32, 2, 32, '#5a6e69');
    rect(x + side - 2, y - 5, 11, 5, '#475955');
  }
  // Carved lintel & twin serpent heads
  rect(x - 24, y - 40, 48, 9, '#31403e');
  rect(x - 22, y - 39, 44, 3, '#586c67');
  polygon([[x - 18, y - 40], [x, y - 52], [x + 18, y - 40]], '#3d4d4a');
  polygon([[x - 12, y - 40], [x, y - 48], [x + 12, y - 40]], '#586c67');
  // Glowing jade keystone & flanking serpent eyes
  rect(x - 3, y - 44, 6, 6, '#1f2b29');
  rect(x - 2, y - 43, 4, 4, eyeGlow);
  rect(x - 17, y - 36, 3, 2, eyeGlow);
  rect(x + 14, y - 36, 3, 2, eyeGlow);
  // Draped moss & ceremonial red feathers
  rect(x - 22, y - 41, 9, 4, '#3b6e42');
  rect(x + 13, y - 41, 9, 4, '#3b6e42');
  rect(x - 10, y - 32, 3, 6, '#d95c48');
  rect(x + 7, y - 32, 3, 6, '#d95c48');
}

export function drawJungleVillageStructure(rect, polygon, kind, x, y, time) {
  if (kind === 'chief-hut') drawHut(rect, polygon, x, y, true);
  else if (kind === 'hut') drawHut(rect, polygon, x, y, false);
  else if (kind === 'totem') drawTotem(rect, x, y);
  else if (kind === 'spear-rack') drawSpearRack(rect, x, y);
  else if (kind === 'campfire') drawCampfire(rect, x, y, time);
  else if (kind === 'watchtower') drawWatchtower(rect, polygon, x, y);
  else if (kind === 'war-drum') drawWarDrum(rect, x, y, time);
  else if (kind === 'palisade') drawPalisade(rect, polygon, x, y);
  else if (kind === 'jungle-monolith') drawJungleMonolith(rect, polygon, x, y, time);
  else if (kind === 'sinkhole-shrine') drawSinkholeShrine(rect, polygon, x, y, time);
}

/** Render the translucent green slow bubble around the player and twitching lightning tether to the active monolith. */
export function drawMonolithSlowEffect(ctx, player, time = 0, reducedMotion = false) {
  if (!player || !(player.monolithSlow > 0)) return;
  const cx = player.x;
  const cy = player.y + (player.height ?? 22) * 0.5;
  const radius = ((player.height ?? 22) > 16 ? 17 : 15) + (reducedMotion ? 0 : Math.sin(time * 4.5) * 0.8);

  ctx.save();
  // Translucent emerald bubble covering the slowed player
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(72, 224, 132, 0.25)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(116, 245, 168, 0.65)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Bubble sheen highlight
  ctx.beginPath();
  ctx.arc(cx, cy, Math.max(2, radius - 3), Math.PI * 1.08, Math.PI * 1.48);
  ctx.strokeStyle = 'rgba(220, 255, 234, 0.45)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Twitching green translucent lightning line connecting the bubble edge to the monolith while in range
  const tether = player.monolithTether;
  if (tether) {
    const dx = tether.x - cx;
    const dy = tether.y - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > 1) {
      const ux = dx / dist;
      const uy = dy / dist;
      const startX = dist > radius ? cx + ux * radius : cx;
      const startY = dist > radius ? cy + uy * radius : cy;
      const spanX = tether.x - startX;
      const spanY = tether.y - startY;
      const perpX = -uy;
      const perpY = ux;
      const segments = 6;
      const points = [[startX, startY]];
      for (let i = 1; i < segments; i++) {
        const t = i / segments;
        const envelope = Math.sin(t * Math.PI);
        const raw = reducedMotion
          ? (i % 2 ? 1 : -1) * 0.65
          : Math.sin(time * 36 + i * 7.3) * 0.65 + Math.cos(time * 58 + i * 11.7) * 0.45;
        const jitter = raw * 7 * envelope;
        points.push([startX + spanX * t + perpX * jitter, startY + spanY * t + perpY * jitter]);
      }
      points.push([tether.x, tether.y]);

      const strokeBolt = (color, width) => {
        ctx.beginPath();
        points.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.stroke();
      };
      strokeBolt('rgba(72, 232, 138, 0.34)', 3.5);
      strokeBolt('rgba(164, 255, 202, 0.72)', 1.4);

      ctx.beginPath();
      ctx.arc(tether.x, tether.y, 4.5, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(120, 248, 172, 0.42)';
      ctx.fill();
    }
  }
  ctx.restore();
}

export function drawCannibal(ctx, rect, polygon, mob, time) {
  const airborne = mob.grounded === false;
  const moving = !airborne && Math.abs(mob.dx) > 2;
  const spear = mob.kind === 'cannibal-spear';
  const running = spear && Math.abs(mob.dx) > 45;
  const stride = moving ? Math.round(Math.sin(time * (running ? 20 : 12) + mob.phase) * (running ? 3 : 2)) : 0;
  const bob = airborne ? (mob.dy < -30 ? 2 : 1)
    : moving ? Math.abs(Math.round(Math.cos(time * (running ? 20 : 12) + mob.phase))) : 0;
  const windingUp = mob.windup > 0;
  const skinShade = '#3a5930';
  const skin = '#567d43';
  const skinLight = '#76a159';
  const hair = '#1c1921';
  const wrapDark = '#4a3d24';
  const wrap = '#705b34';
  const wrapLight = '#947846';
  const paint = '#d95c48';
  const paintDark = '#9e382b';
  const bone = '#f1f3e5';

  ctx.scale(mob.facing, 1);

  // Back clawed arm.
  rect(-5 - Math.round(stride * 0.6), -15 - bob, 3, 5, skinShade);

  // Digitigrade-style hunched goblin/orc legs & clawed feet.
  if (airborne) {
    const tuck = mob.dy < -30 ? 2 : 1;
    rect(-4, -6 - tuck, 3, 4, skinShade);
    rect(-5, -3 - tuck, 4, 2, skinShade);
    rect(2, -7 - tuck, 3, 4, skin);
    rect(2, -4 - tuck, 4, 2, skinLight);
  } else {
    rect(-4 - stride, -6, 3, 5, skinShade);
    rect(-5 - stride, -2, 4, 2, skinShade);
    rect(1 + stride, -6, 3, 5, skin);
    rect(1 + stride, -2, 4, 2, skinLight);
  }

  // Tattered hide loincloth & bone-clasp sash.
  rect(-5, -10 - bob, 10, 4, wrap);
  rect(-5, -10 - bob, 10, 1, paintDark);
  rect(-4, -7 - bob, 2, 2, wrapDark);
  rect(0, -7 - bob, 2, 2, wrapLight);
  rect(3, -7 - bob, 2, 2, wrapDark);

  // Hunched muscular orc/goblin torso with bone necklace & war paint.
  rect(-5, -16 - bob, 9, 6, skin);
  rect(-5, -16 - bob, 2, 6, skinShade);
  rect(1, -15 - bob, 3, 4, skinLight);
  rect(-2, -16 - bob, 1, 1, bone);
  rect(0, -15 - bob, 1, 1, bone);
  rect(2, -16 - bob, 1, 1, bone);
  rect(-3, -13 - bob, 6, 1, paint);
  rect(-1, -12 - bob, 4, 1, bone);

  // Pointed goblin/orc ears, heavy brow, glowing fierce eyes & jutting lower-jaw tusks.
  polygon([[-5, -21 - bob], [-10, -24 - bob], [-9, -20 - bob], [-4, -19 - bob]], skinShade);
  polygon([[-5, -21 - bob], [-9, -23 - bob], [-5, -20 - bob]], skinLight);
  rect(-5, -23 - bob, 9, 7, skin);
  rect(-5, -23 - bob, 2, 7, skinShade);
  // Heavy furrowed brow & snarling jutting jaw
  rect(-3, -22 - bob, 7, 2, skinShade);
  rect(-1, -18 - bob, 6, 3, skinLight);
  rect(-1, -17 - bob, 5, 1, skinShade);
  // Upturned tusks
  rect(1, -19 - bob, 1, 2, bone);
  rect(4, -19 - bob, 1, 2, bone);
  // Fierce glowing goblin/orc eyes
  rect(0, -20 - bob, 2, 2, '#161b20');
  rect(3, -20 - bob, 2, 2, '#161b20');
  rect(1, -20 - bob, 1, 1, '#ff5a3c');
  rect(4, -20 - bob, 1, 1, '#ffd978');
  // Lead pointed ear tip
  polygon([[0, -21 - bob], [-3, -24 - bob], [-2, -20 - bob]], skinLight);

  if (spear) {
    // Orc raider spiked leather shoulder pad & crimson war-crest
    rect(-6, -17 - bob, 4, 3, wrapDark);
    rect(-5, -18 - bob, 1, 1, bone);
    rect(-2, -26 - bob, 2, 3, paint);
    rect(0, -25 - bob, 2, 2, hair);
    rect(-1, -18 - bob, 5, 1, paint);

    const phase = mob.spearThrust == null ? null : Math.min(1, mob.spearThrust / 0.4);
    const thrust = phase == null ? (running ? 2 : 0) : spearCannibalThrust(phase);
    rect(0, -14 - bob, 5 + Math.max(0, Math.round(thrust * 0.4)), 3, skinLight);

    const sx = -7 + thrust;
    const sy = -13 - bob;
    rect(sx, sy, 21, 2, '#855b42');
    rect(sx + 2, sy, 17, 1, '#d29c65');
    rect(sx + 15, sy - 1, 2, 3, paint);
    rect(sx + 17, sy - 1, 4, 4, '#6e888a');
    rect(sx + 18, sy, 5, 2, '#b8c4c7');
    rect(sx + 21, sy, 3, 1, '#e2e9eb');
    if (phase != null && phase >= 0.28 && phase <= 0.65) {
      rect(sx + 12, sy - 1, 7, 1, '#f4d4a5a8');
    }
  } else {
    // Goblin bow skirmisher leafy hide hood & bone-tipped feather
    rect(-5, -24 - bob, 10, 2, '#2f5939');
    rect(-3, -24 - bob, 6, 1, '#4f824e');
    rect(-4, -26 - bob, 3, 2, paint);
    rect(-5, -27 - bob, 2, 1, '#e6b86a');

    rect(1, -14 - bob, 5, 2, skinLight);
    const bowX = windingUp ? 10 : 8;
    if (windingUp && mob.bowAim) {
      ctx.translate(4, -13 - bob);
      ctx.rotate(Math.atan2(mob.bowAim.dy, Math.abs(mob.bowAim.dx)));
      ctx.translate(-4, 13 + bob);
    }
    polygon(
      [
        [bowX - 2, -20 - bob],
        [bowX + 2, -17 - bob],
        [bowX + 2, -10 - bob],
        [bowX - 2, -7 - bob],
        [bowX + 1, -11 - bob],
        [bowX + 1, -16 - bob],
      ],
      '#855b42',
    );
    rect(bowX + 1, -17 - bob, 1, 8, '#d29c65');
    rect(bowX - 2 - (windingUp ? 2 : 0), -19 - bob, 1, 11, '#ccc0b1');
    if (windingUp) {
      rect(bowX - 4, -14 - bob, 11, 1, '#d29c65');
      rect(bowX + 6, -15 - bob, 3, 3, mob.windup < .15 ? '#d9ff8e' : '#b8c4c7');
      rect(bowX - 5, -15 - bob, 2, 3, paint);
    }
  }
}

export function drawNativeShaman(ctx, rect, polygon, mob, time) {
  const moving = Math.abs(mob.dx) > 2;
  const stride = moving ? Math.round(Math.sin(time * 11 + (mob.phase ?? 0)) * 2) : 0;
  const bob = moving ? Math.abs(Math.round(Math.cos(time * 11 + (mob.phase ?? 0)))) : 0;
  const windingUp = mob.windup > 0;
  const skinShade = '#324d31';
  const skin = '#4c7046';
  const skinLight = '#6a915e';
  const cloakDark = '#3a2645';
  const cloak = '#563961';
  const bone = '#ece3c8';
  const boneShade = '#b5ab92';
  const emerald = '#5ee67d';

  ctx.scale(mob.facing, 1);

  // Legs & bone anklets
  rect(-4 - stride, -6, 3, 6, skinShade);
  rect(2 + stride, -6, 3, 6, skin);
  rect(-4 - stride, -3, 3, 1, bone);
  rect(2 + stride, -3, 3, 1, bone);

  // Layered shaman cloak & waist fetish wrap
  polygon([[-6, -4 - bob], [-5, -16 - bob], [4, -16 - bob], [5, -4 - bob]], cloakDark);
  rect(-4, -15 - bob, 7, 10, cloak);
  rect(-2, -13 - bob, 4, 2, emerald);
  rect(-5, -10 - bob, 10, 2, '#9c7b49');

  // Long pointed goblin ears, hunched head, horned skull mask & lower-jaw tusks
  polygon([[-5, -21 - bob], [-10, -24 - bob], [-8, -20 - bob], [-4, -19 - bob]], skinShade);
  polygon([[3, -21 - bob], [8, -23 - bob], [4, -19 - bob]], skinLight);
  rect(-5, -24 - bob, 9, 8, skinShade);
  rect(-4, -23 - bob, 8, 7, bone);
  rect(0, -21 - bob, 2, 2, '#17211d');
  rect(3, -21 - bob, 2, 2, '#17211d');
  rect(1, -21 - bob, 1, 1, '#a9ff9e');
  rect(4, -21 - bob, 1, 1, '#a9ff9e');
  rect(-1, -18 - bob, 6, 2, skin);
  rect(1, -19 - bob, 1, 2, bone);
  rect(3, -19 - bob, 1, 2, bone);
  // Horned crest
  polygon([[-5, -23 - bob], [-8, -28 - bob], [-3, -25 - bob]], boneShade);
  polygon([[1, -24 - bob], [4, -29 - bob], [4, -23 - bob]], bone);
  rect(-3, -26 - bob, 2, 3, '#c8503c');

  // Staff arm & skull-topped totem staff glowing with green flame
  const raise = windingUp ? -4 : 0;
  rect(1, -14 - bob + Math.round(raise * 0.5), 5, 2, skin);
  rect(6, -24 - bob + raise, 2, 23 - raise, '#734b34');
  rect(6, -22 - bob + raise, 2, 2, '#b84839');
  // Floating green-flamed skull atop staff
  const flame = Math.round(Math.sin(time * 13 + (mob.phase ?? 0)) * 1.5);
  rect(4, -31 - bob + raise + flame, 6, 7, windingUp ? '#78ffa044' : '#50d17428');
  rect(5, -29 - bob + raise, 5, 5, bone);
  rect(6, -28 - bob + raise, 1, 1, '#1b2b20');
  rect(8, -28 - bob + raise, 1, 1, '#1b2b20');
  rect(6, -32 - bob + raise + Math.min(0, flame), 3, 3, emerald);
  if (windingUp) rect(5, -34 - bob + raise - Math.abs(flame), 5, 3, '#b8ffb8');
}
