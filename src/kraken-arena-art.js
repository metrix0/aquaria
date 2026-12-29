import { WATER, clamp } from './world/generation.js';
import { KRAKEN_RAFTS, REBUILD_TIME, raftHeight, raftReturnTime } from './gameplay/kraken-rafts.js';
import { SURGE_DURATION, SURGE_IMPACT } from './gameplay/enemies/kraken-pose.js';
import { GEYSER_OFFSETS, GEYSER_RADIUS, GEYSER_TIME } from './gameplay/enemies/kraken.js';
import { krakenCountdown } from './kraken-art.js';

function drawDeck(rect, raft, y, warning, time) {
  const { x, width, pallet } = raft;
  const left = x - width / 2;
  const dark = '#301e28';
  // Short, separated slats on twin runners, or lashed logs with round ends.
  if (pallet) {
    rect(left + 2, y + 3, width - 4, 5, dark);
    rect(left + 3, y + 4, width - 6, 2, '#9c5834');
    for (let dx = 0; dx < width - 4; dx += 8) {
      rect(left + dx, y, 7, 5, dark);
      rect(left + dx + 1, y + 1, 5, 3, '#c57945');
      rect(left + dx + 1, y, 5, 2, '#ffce85');
      rect(left + dx + 2, y + 2, 1, 1, dark);
    }
  } else {
    rect(left, y, width, 11, dark);
    rect(left + 1, y + 1, width - 2, 8, '#904529');
    rect(left + 1, y + 1, width - 2, 4, '#d48845');
    rect(left + 2, y, width - 4, 2, '#ffda90');
    for (let dx = 13; dx < width - 14; dx += 12) {
      rect(left + dx, y + 4, 10, 1, '#a35a2f');
      rect(left + dx + 3, y + 7, 6, 1, '#d17a43');
    }
    for (const side of [-1, 1]) {
      const end = x + side * (width / 2 - 5);
      rect(end - 5, y + 2, 10, 9, dark);
      rect(end - 4, y + 1, 8, 11, dark);
      rect(end - 3, y + 2, 6, 8, '#dc914f');
      rect(end - 2, y + 4, 4, 5, '#8d482d');
      rect(end - 1, y + 5, 2, 2, '#feb664');
      const rope = end - side * 7;
      rect(rope - 3, y - 1, 6, 13, dark);
      for (let k = 0; k < 4; k++) {
        rect(rope - 2, y + k * 3, 4, 2, '#d9a762');
        rect(rope - 1, y + k * 3, 3, 1, '#fff1b4');
      }
    }
  }
  if (y === raft.top) {
    for (const side of [-1, 1]) {
      const crest = Math.round(Math.sin(time * 3 + x + side) * 3);
      rect(x + side * width / 2 - 8 + crest, WATER, 16, 2, '#e2ffeb');
      rect(x + side * (width / 2 + 7) - 6 - crest, WATER + 3, 12, 1, '#92e9e4');
    }
  }
  if (warning > 0) {
    // Light the whole dangerous span. The two embers meet on impact.
    rect(left, y - 2, width, 4, '#872738');
    rect(left, y - 2, width, 2, '#ff703d');
    const fill = Math.round(width * warning / 2);
    for (const side of [-1, 1]) {
      const tip = x + side * (width / 2 - fill);
      rect(side < 0 ? left : tip, y - 2, fill, 3, '#ffcf54');
      rect(tip - 2, y - 4, 4, 6, '#fffaab');
      const edge = x + side * (width / 2 - 4);
      for (let i = 0; i < 3; i++) {
        rect(edge - 5 + i, y - 13 + i * 2, 10 - i * 2, 3, '#612438');
        rect(edge - 4 + i, y - 13 + i * 2, 8 - i * 2, 2, '#ffcc59');
      }
    }
  }
}

export function drawKrakenRafts(ctx, rect, mob, camera, still) {
  const time = still ? 0 : mob.poseTime ?? 0;
  for (const raft of KRAKEN_RAFTS) {
    if (raft.x < camera.x - 95 || raft.x > camera.x + camera.width + 95) continue;
    const left = raftReturnTime(mob, raft);
    const age = REBUILD_TIME - left;
    const height = raftHeight(mob, raft);
    if (height == null) {
      if (age >= 1 || still) continue;
      ctx.save();
      ctx.globalAlpha = 1 - age * age;
      for (let i = 0; i < 14; i++) {
        const dx = (i % 2 ? 1 : -1) * (5 + i * 5);
        const dy = age * (165 * age - 80 - i * 9 % 70);
        const x = Math.round(raft.x + dx * (.4 + age));
        const y = Math.round(raft.top + dy);
        rect(x, y, 4 + i % 6, 4, '#502331');
        rect(x + 1, y, 2 + i % 6, 2, '#ffbc6a');
      }
      ctx.restore();
      continue;
    }
    const y = Math.round(height);
    if (y > camera.y + camera.height + 120 || y < camera.y - 24) continue;
    if (left > 0 && !still) {
      for (let i = 0; i < 20; i++) {
        const rise = (i * .31 + time * .9) % 1;
        const x = raft.x + Math.round(Math.sin(5 * i + rise * 3) * raft.width * .54);
        const by = y - Math.round(rise * 100);
        if (by > WATER) rect(x, by, i % 3 + 1, 2, '#c9fcffbb');
      }
    }
    const target = mob.breakTarget === raft.index && !mob.strikeImpact;
    const warning = target ? Math.max(.01, 1 - krakenCountdown(mob)) : 0;
    drawDeck(rect, raft, y, warning, time);
    if (left > 0) rect(raft.x - raft.width / 2, y, raft.width, 11, '#007ea480');
  }
}

export function drawGeysers(ctx, rect, mob, still) {
  const charging = mob.attackMode === 'geysers' && mob.windup > 0;
  if (!charging && !mob.geysers) return;
  const center = charging ? mob.aim.x : mob.geysers.x;
  const age = charging ? 0 : (mob.poseTime - mob.geysers.time) / GEYSER_TIME;
  const t = still ? 0 : mob.poseTime;
  ctx.save();
  for (const offset of GEYSER_OFFSETS) {
    const x = Math.round(center + offset);
    if (charging) {
      const charge = 1 - krakenCountdown(mob);
      rect(x - GEYSER_RADIUS, WATER - 95, GEYSER_RADIUS * 2, 163, '#ff582b35');
      // A pair of upward chevrons stays visible over both sky and tentacles.
      for (const side of [-1, 1]) {
        const edge = x + side * GEYSER_RADIUS;
        for (let j = 0; j < 10; j++) {
          const y = WATER - 94 + j * 16;
          rect(edge - 1, y, 3, 9, '#5f143c99');
          rect(edge, y, 1, 7, '#ffd469');
        }
        for (let j = 0; j < 2; j++) {
          const y = WATER - 76 + j * 10 - Math.round(charge * 11);
          for (let i = 0; i < 4; i++) {
            const sx = x + side * i * 3;
            rect(sx - 3, y + i * 2, 6, 6, '#68213c');
            rect(sx - 2, y + i * 2 + 1, 4, 3, j === 0 ? '#fff8b5' : '#ffb936');
          }
        }
      }
      rect(x - GEYSER_RADIUS, WATER - 2, GEYSER_RADIUS * 2, 5, '#9e2532');
      rect(x - GEYSER_RADIUS, WATER - 2, GEYSER_RADIUS * 2, 2, '#ffdf77');
      for (let i = 0; i < 16; i++) {
        const y = WATER + 40 - (t * 88 + i * 17) % (52 + 64 * charge);
        rect(x + (i * 19 % 32) - 16, Math.round(y), 3, 4, i % 2 ? '#ffae4c' : '#fff6af');
      }
    } else {
      const crest = (1 - age * age) * (still ? 1 : Math.min(1, .4 + age * 4));
      ctx.globalAlpha = 1 - age * age;
      for (let i = -4; i <= 4; i++) {
        const h = Math.round((112 - 8 * Math.abs(i) + 11 * Math.sin(i * 17 + offset)) * crest);
        const sx = x + i * 4;
        rect(sx, WATER - h, 4, h + 14, i % 2 ? '#59c5dec4' : '#adf4f8be');
        rect(sx - 1, WATER - h - 4, 6, 9, '#edfff4');
        const streak = Math.round((t * 4 + i * .38 + 2) % 1 * h);
        rect(sx, WATER - streak, 2, 8, '#edfff4');
        rect(sx - 3, WATER - 3 - (i % 3) * 2, 11, 5, '#b4f5ff');
      }
      if (!still) for (let i = 0; i < 24; i++) {
        const dx = (i % 2 ? 1 : -1) * (7 + age * (i * 23 % 42));
        const rise = age * (320 + (i * 31 % 146) - 404 * age);
        rect(x + Math.round(dx), WATER - Math.round(rise), 3, 5, '#edfff4');
      }
    }
  }
  ctx.restore();
}

// All weather is behind the combat silhouettes and tied to the boss clock.
export function drawKrakenStorm(ctx, rect, polygon, mob, camera, still) {
  const age = SURGE_DURATION - (mob.surgeTime ?? 0);
  const impact = age - SURGE_IMPACT;
  const light = still ? 0 : clamp(1 - Math.abs(impact - .1) / .86, 0, 1);
  const dark = clamp(age / .95, 0, 1) * (1 - .53 * clamp(impact / 1.6, 0, 1));
  const x = Math.round(mob.x);
  const sky = ctx.createLinearGradient(0, WATER - 340, 0, WATER + 340);
  sky.addColorStop(0, '#140f3b');
  sky.addColorStop(.44, '#442572');
  sky.addColorStop(.5, '#b75389');
  sky.addColorStop(.51, '#3a236a');
  sky.addColorStop(1, '#161237');
  ctx.save();
  ctx.globalAlpha = dark * .87;
  ctx.fillStyle = sky;
  ctx.fillRect(camera.x - 10, camera.y - 10, camera.width + 20, camera.height + 20);
  if (light > 0) {
    const corona = ctx.createRadialGradient(x, WATER - 80, 60, x, WATER - 80, 390);
    corona.addColorStop(0, '#ffe8a2');
    corona.addColorStop(.53, '#fa8590a8');
    corona.addColorStop(1, '#8039ff00');
    ctx.globalAlpha = light;
    ctx.fillStyle = corona;
    ctx.fillRect(x - 390, WATER - 470, 780, 780);
    for (const side of [-1, 1]) {
      const bolt = [[69,-62],[212,-162],[171,-160],[265,-253],[249,-247],[388,-415],
        [278,-259],[306,-269],[205,-175],[247,-180]];
      for (const scale of [1, .64]) {
        const offset = scale === 1 ? 0 : 94;
        polygon(bolt.map(([dx,dy]) => [x + side * (dx * scale + offset), WATER + dy - (side === 1 ? 38 : 0)]),
          scale === 1 ? '#fffad2' : '#ffc687');
      }
    }
  }
  if (mob.surgeTime > 0 && !still) {
    // Inward wakes reverse into great breaking fans on the downbeat.
    for (const side of [-1, 1]) {
      for (let i = 0; i < 58; i++) {
        const t = impact - (i % 8) * .038;
        const distance = 40 + (i * 53 % 198);
        if (t < 0) {
          ctx.globalAlpha = dark * .8;
          const dx = (distance + 320 * -t) % 350;
          rect(x + side * dx, WATER + (i * 7 % 22) - 10, 4 + i % 19, 2, '#affcff');
        } else {
          const rise = t * (225 + i * 71 % 390 - 506 * t);
          if (rise <= 0) continue;
          ctx.globalAlpha = clamp(1 - t * .85, 0, 1);
          const dx = side * (distance * .66 + t * (74 + i * 17 % 195));
          rect(Math.round(x + dx), Math.round(WATER - rise), 3 + i % 6, 3 + i % 13, i % 3 ? '#f2fff4' : '#89e0ed');
        }
      }
    }
  }
  ctx.restore();
}
