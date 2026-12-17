const LIFETIME = 1.15;
const SPACING = 5;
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
    const strength = Math.min(1, speed / 140);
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
    for (const p of wake.foam) {
      const age = time - p.born;
      const progress = age / LIFETIME;
      const x = p.x - p.dir * age * (7 + p.strength * 8);
      if (!isWater(x)) continue;
      const length = 3 + p.seed * 4 + progress * 5;
      const depth = 1 + progress * (3 + p.seed * 5);
      // The compact white crest stretches into separated turquoise ripples.
      ctx.globalAlpha = alpha * (1 - progress) * (0.52 + p.strength * 0.38);
      pixel(ctx, x - length / 2, p.y + depth, length, 1, "#69afbf");
      pixel(ctx, x - length * 0.35, p.y + depth - 1, length * 0.7, 1, "#a9e1e6");
      if (progress < 0.55) {
        pixel(ctx, x - length * 0.2, p.y - 1 + Math.floor(progress * 3), length * 0.4, 1, "#e4faf6");
        pixel(ctx, x + p.dir * (2 + p.seed * 3), p.y + 3 + p.seed * 4, 1, 1, "#b8e7e9");
      } else {
        pixel(ctx, x + p.dir * length * 0.65, p.y + depth + 2, 2, 1, "#8ecbd5");
      }
    }

    if (moving) {
      // A short broken foam crest at both contact points, with a stepped
      // bow wave and ballistic pixel spray rather than a transparent strip.
      ctx.globalAlpha = alpha * (0.45 + strength * 0.45);
      const at = (origin, offset, dy, w, h, color) => {
        const x = origin + dir * offset;
        if (isWater(x)) pixel(ctx, x - w / 2, y + dy, w, h, color);
      };
      at(stern, -3, 0, 6, 2, "#a9e1e6");
      at(stern, -6, -1, 5, 1, "#effdf6");
      at(stern, -8, 3, 7, 1, "#75bdcc");
      at(bow, 2, -2, 5, 2, "#e4faf6");
      at(bow, 5, -1, 5, 1, "#c2e9e8");
      at(bow, 8, 1, 5, 1, "#80c6d3");
      if (!reducedMotion) {
        for (let i = 0; i < 3; i++) {
          const phase = (time * (2.5 + strength * 2) + i / 3) % 1;
          const offset = 2 + phase * (5 + strength * 8);
          const height = 2 + Math.sin(phase * Math.PI) * (2 + strength * 6);
          ctx.globalAlpha = alpha * (1 - phase) * (0.4 + strength * 0.5);
          at(bow, offset, -height, i === 0 ? 2 : 1, 1, "#effdf6");
        }
      }
    }
    ctx.restore();
  };
}
