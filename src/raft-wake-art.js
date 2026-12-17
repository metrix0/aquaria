const LIFETIME = 1.6;
const SPACING = 8;
const MAX_PARTICLES = 48;

// Rendering-only state: wakes stay where the hull disturbed the water,
// not attached to the stern. Never serialize or broadcast them.
export function createRaftWakePainter() {
  const wakes = new WeakMap();
  const pixel = (ctx, x, y, w, h, color) => {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x), Math.round(y), Math.max(1, Math.round(w)), h);
  };

  return function drawWake(ctx, raft, left, right, time, reducedMotion, isWater) {
    const speed = Math.abs(raft.vx ?? 0);
    const dir = Math.sign(raft.vx ?? 0);
    const moving = speed > 8;
    const stern = dir > 0 ? left : right;
    const bow = dir > 0 ? right : left;
    const y = raft.waterY;
    const strength = Math.min(1, speed / 180);
    let wake = wakes.get(raft);
    if (!wake || time < wake.time || time - wake.time > LIFETIME || Math.abs(raft.x - wake.x) > 100) {
      wake = { time, x: raft.x, stern, dir, carry: 0, serial: 0, foam: [] };
      wakes.set(raft, wake);
    }
    const dt = time - wake.time;
    if (reducedMotion) {
      wake.foam.length = 0;
      wake.carry = 0;
    } else {
      wake.foam = wake.foam.filter(p => time - p.born < LIFETIME);
      if (moving && dt > 0) {
        const distance = Math.abs(raft.x - wake.x);
        if (wake.dir !== dir || Math.abs(stern - wake.stern) > distance + 1) wake.carry = 0;
        else {
          for (let d = SPACING - wake.carry; d <= distance; d += SPACING) {
            const fraction = d / distance;
            wake.foam.push({
              x: wake.stern + (stern - wake.stern) * fraction - dir * 2,
              y, dir, strength, born: wake.time + dt * fraction,
              seed: ((++wake.serial * 0.61803398875) % 1),
            });
          }
          wake.carry = (wake.carry + distance) % SPACING;
        }
      } else if (!moving) wake.carry = 0;
      if (wake.foam.length > MAX_PARTICLES) wake.foam.splice(0, wake.foam.length - MAX_PARTICLES);
    }
    wake.time = time;
    wake.x = raft.x;
    wake.stern = stern;
    wake.dir = dir;

    ctx.save();
    const alpha = ctx.globalAlpha;
    // Clip individual pixel runs at shorelines, including crests that cross a tile edge.
    const wetPixel = (x, y, w, h, color) => {
      x = Math.round(x);
      const end = x + Math.max(1, Math.round(w));
      let run = null;
      for (let i = x; i <= end; i++) {
        if (i < end && isWater(i)) {
          if (run === null) run = i;
        } else if (run !== null) {
          pixel(ctx, run, y, i - run, h, color);
          run = null;
        }
      }
    };

    for (const p of wake.foam) {
      const age = time - p.born;
      const progress = age / LIFETIME;
      const x = p.x - p.dir * age * (9 + p.strength * 13);
      const decay = Math.pow(1 - progress, 0.8);
      const spread = Math.round(4 + p.seed * 3 + progress * 6);
      const swell = Math.sin(Math.PI * Math.min(1, progress * 1.45));
      const height = (2 + p.strength * 5) * swell * (0.52 + p.seed * 0.83);
      // Each packet rolls into a little asymmetric breaking wave, then
      // flattens into long, fractured streaks rather than just fading dots.
      ctx.globalAlpha = alpha * decay * (0.5 + p.strength * 0.45);
      for (let d = -spread; d <= spread; d += 2) {
        const u = (d + spread) / (spread * 2);
        const crest = Math.pow(Math.sin(Math.pow(u, 0.65 + p.seed * 0.5) * Math.PI), 2) * height;
        const xx = x + p.dir * d;
        const top = Math.round(p.y - crest + progress * 2);
        const depth = Math.round(2 + crest * 0.7 + progress * 4);
        // A dark trough, blue-green wave body, and lit, stepped rim.
        wetPixel(xx, top + 2, 2, depth + 1, "#397e98");
        wetPixel(xx, top + 1, 2, Math.max(1, depth - 1), "#69afbf");
        if ((progress < 0.64 && (p.seed > 0.3 || u < 0.7)) || (d + spread) % 4 === 0) {
          wetPixel(xx, top, 2, 1, progress < 0.42 ? "#e4faf6" : "#a9e1e6");
        }
      }

      // Bubbles tumble down and flatten into separate underwater eddies.
      const depth = 3 + progress * (7 + p.seed * 6);
      const drift = Math.sin(progress * 7 + p.seed * 6) * (1 + progress * 4);
      const bx = x + drift;
      ctx.globalAlpha = alpha * decay * (0.4 + p.strength * 0.35);
      wetPixel(bx - spread * 0.45, p.y + depth, spread * 0.9, 1, "#75bdcc");
      wetPixel(bx - spread * 0.2, p.y + depth + 1, spread * 0.6, 1, "#397e98");
      if (progress < 0.7) {
        const bubbleY = p.y + 3 + (1 - progress) * (3 + p.seed * 7);
        wetPixel(bx, bubbleY, 2, 1, "#b8e7e9");
        wetPixel(bx - 1, bubbleY + 1, 1, 2, "#69afbf");
        wetPixel(bx + 2, bubbleY + 1, 1, 2, "#69afbf");
        wetPixel(bx, bubbleY + 3, 2, 1, "#397e98");
      }
    }

    if (moving) {
      const at = (origin, offset, dy, w, h, color) => {
        const x = origin + dir * offset;
        wetPixel(x - w / 2, y + dy, w, h, color);
      };
      // Water piles up at the bow and curls over a darker pressure wave.
      // At high speeds the crest is taller and the breaking lip extends out.
      const waveWidth = Math.round(9 + strength * 12);
      const waveHeight = 2 + strength * 7;
      const pulse = reducedMotion ? 1 : 0.86 + 0.14 * Math.sin(time * 9);
      ctx.globalAlpha = alpha * (0.65 + strength * 0.3);
      for (let d = 1; d <= waveWidth; d += 2) {
        const u = d / waveWidth;
        const crest = Math.round(Math.pow(Math.sin(Math.PI * Math.pow(u, 0.66)), 1.5) * waveHeight * pulse);
        at(bow, d, -crest + 2, 2, crest + 3, "#397e98");
        at(bow, d, -crest + 1, 2, crest + 1, "#75bdcc");
        at(bow, d, -crest, 2, 1, "#e4faf6");
        if (crest >= 4) at(bow, d + 1, -crest - 1, 2, 1, "#effdf6");
      }
      // A continuous churning strip immediately off the stern ties the
      // independent wave packets into one coherent wake.
      const churnWidth = Math.round(8 + strength * 13);
      for (let d = 1; d <= churnWidth; d += 2) {
        const phase = d * 0.5 + (reducedMotion ? 0 : time * 13);
        const crest = Math.round((1 + Math.sin(phase)) * (1 + strength));
        at(stern, -d, -crest, 3, crest + 2, "#69afbf");
        at(stern, -d, -crest - 1, 2, 1, "#a9e1e6");
        if (d % 4 === 1) at(stern, -d, -crest - 2, 2, 1, "#effdf6");
      }
      if (!reducedMotion) {
        // Distinct sizes and flight times create a fan of airborne droplets.
        for (let i = 0; i < 9; i++) {
          const seed = (i * 0.61803398875) % 1;
          const phase = (time * (2.2 + seed * 1.3 + strength) + seed) % 1;
          const offset = 3 + phase * (8 + strength * (8 + seed * 13));
          const height = 1 + 4 * phase * (1 - phase) * (3 + strength * (6 + seed * 12));
          ctx.globalAlpha = alpha * (1 - phase * 0.8) * (0.6 + strength * 0.35);
          at(bow, offset, -height, i % 3 === 0 ? 2 : 1, i % 4 === 0 ? 2 : 1, "#effdf6");
          if (i < 4) {
            const splash = (phase + 0.3) % 1;
            at(stern, -2 - splash * (7 + strength * 11),
              -1 - 4 * splash * (1 - splash) * (2 + strength * 6), 1, 1, "#e4faf6");
          }
        }
      }
    }
    ctx.restore();
  };
}
