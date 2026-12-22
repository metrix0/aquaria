const { sin, cos, PI } = Math;
const tau = 2 * PI;

function ellipse(ctx, x, y, w, h, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.ellipse(x, y, w, h, 0, 0, tau);
  ctx.fill();
}

// A contraction of the bell pushes the animal upward. The wave reaches the
// trailing arms later, and the long outer filaments follow the current.
export function jellyfish(ctx, x, y, radius, phase, violet = false) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(.18 + .18 * sin(phase * .39));
  ctx.scale(radius, radius);
  ctx.globalCompositeOperation = 'lighter';
  const pulse = sin(phase);
  const tint = violet ? '174,114,255' : '36,217,255';
  const ink = alpha => `rgba(${tint},${alpha})`;
  const halo = ctx.createRadialGradient(0, 0, 0, 0, 0, 2.65);
  halo.addColorStop(0, ink(.4));
  halo.addColorStop(.42, ink(.15));
  halo.addColorStop(1, ink(0));
  ellipse(ctx, 0, 0, 2.65, 2.65, halo);

  for (let i = -7; i <= 7; i++) {
    const arm = Math.abs(i) < 3;
    const length = arm ? 2.1 + .6 * cos(i * 2) : 3.4 + sin(i * 7.7);
    const trail = ctx.createLinearGradient(0, 0, 0, length);
    trail.addColorStop(0, ink(.76));
    trail.addColorStop(.49, ink(arm ? .29 : .47));
    trail.addColorStop(1, ink(0));
    ctx.strokeStyle = trail;
    ctx.lineWidth = arm ? .079 : .019;
    ctx.beginPath();
    const segments = arm ? 84 : 36;
    for (let j = 0; j <= segments; j++) {
      const f = j / segments, d = length * f, wave = phase - d * 2.2;
      const drift = .24 * d * sin(wave * .46 + i * .055) + .12 * sin(wave + i);
      const curl = arm ? .064 * sin(d * 16 + phase + i * 2.4) : 0;
      ctx.lineTo(i * (.111 + .016 * sin(wave)) + drift + curl, d);
    }
    ctx.stroke();
  }

  ctx.scale(1 + .105 * pulse, 1 - .13 * pulse);
  const bell = ctx.createRadialGradient(-.2, -.18, .16, 0, 0, 1.1);
  bell.addColorStop(0, ink(.14));
  bell.addColorStop(.57, ink(.34));
  bell.addColorStop(.82, ink(.48));
  bell.addColorStop(.95, ink(.9));
  bell.addColorStop(1, '#e2ffff');
  ctx.fillStyle = bell;
  ctx.strokeStyle = '#beffffaf';
  ctx.lineWidth = .026;
  ctx.beginPath();
  ctx.moveTo(-1, 0);
  ctx.bezierCurveTo(-1, -1.33, 1, -1.33, 1, 0);
  for (let i = 0; i < 10; i++) {
    const u = 1 - .2 * i;
    ctx.quadraticCurveTo(u - .1, -.11 + .23 * (u - .1) ** 2, u - .2, -.23 * (1 - (u - .2) ** 2));
  }
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = ink(.43);
  ctx.lineWidth = .018;
  for (let i = -4; i <= 4; i++) {
    const u = i * .2;
    ctx.beginPath();
    ctx.moveTo(0, -.98);
    ctx.quadraticCurveTo(u * .97, -.86, u, -.23 * (1 - u * u));
    ctx.stroke();
    ellipse(ctx, u, -.23 * (1 - u * u), .036, .028, '#f9ffff');
  }
  for (let i = 0; i < 40; i++) {
    const r = .88 * Math.sqrt(i / 40);
    ellipse(ctx, r * cos(i * 2.4), -.53 + .42 * r * sin(i * 2.4), .018, .013, '#d2ffffaf');
  }
  ellipse(ctx, 0, -.02, .89, .18, ink(.22));
  ctx.restore();
}

// Each fish banks and beats its tail independently along the school's path.
export function school(ctx, x, y, size, time, count) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size, Math.abs(size));
  for (let i = 0; i < count; i++) {
    const phase = i * 2.4;
    const dx = -Math.sqrt(i) * 2.35 + 1.6 * sin(phase * 3 + time * .6);
    const dy = sin(phase) * Math.sqrt(i) * .63 + 1.25 * sin(time + dx * .32);
    const scale = .58 + .23 * cos(i * 73 + time * .8);
    ctx.save();
    ctx.translate(dx, dy);
    ctx.rotate(.23 * cos(time + dx * .32) - .1);
    ctx.scale(scale, scale);
    ctx.fillStyle = '#042032';
    ctx.beginPath();
    ctx.moveTo(1.3, 0);
    ctx.quadraticCurveTo(.49, -.67, -.64, -.05);
    const tail = -1.06 + .19 * sin(time * 9 + i);
    ctx.lineTo(tail, -.32);
    ctx.lineTo(-.93, 0);
    ctx.lineTo(tail, .34);
    ctx.lineTo(-.64, .05);
    ctx.quadraticCurveTo(.34, .62, 1.3, 0);
    ctx.fill();
    ellipse(ctx, .34, -.18, .57, .073, i % 4 ? '#86dedd' : '#ffdc93');
    ctx.restore();
  }
  ctx.restore();
}

// Viewed from beneath, the two fins fold at different distances from the camera.
export function manta(ctx, x, y, size, phase) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-.14 + .06 * sin(phase));
  ctx.scale(size, size);
  ctx.fillStyle = '#041b2c';
  ctx.beginPath();
  ctx.moveTo(.32, -.11);
  ctx.bezierCurveTo(.99, .06, 1.79, -.21, 2.55, .11 * sin(phase - 1));
  ctx.bezierCurveTo(1.79, -.19, .99, .1, .32, .11);
  ctx.fill();
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.scale(1, side);
    const lift = side * sin(phase);
    const tip = .99 + lift * .36;
    const sweep = .53 + side * .19 * cos(phase);
    const wing = ctx.createLinearGradient(0, 0, 0, tip);
    wing.addColorStop(0, '#031a2c');
    wing.addColorStop(.54, side > 0 ? '#06354a' : '#06293b');
    wing.addColorStop(1, '#0d5262');
    ctx.fillStyle = wing;
    ctx.beginPath();
    ctx.moveTo(-.64, -.005);
    ctx.quadraticCurveTo(-.62, .13, -.9, .15);
    ctx.quadraticCurveTo(-.8, .24, -.59, .19);
    ctx.bezierCurveTo(-.30, .32, .06, tip, sweep, tip);
    ctx.bezierCurveTo(sweep - .25, tip * .68, .17, .22, .68, .12);
    ctx.lineTo(.53, -.005);
    ctx.fill();
    ctx.strokeStyle = '#80e6e3ba';
    ctx.lineWidth = .018;
    ctx.beginPath();
    ctx.moveTo(-.59, .19);
    ctx.bezierCurveTo(-.30, .32, .06, tip, sweep, tip);
    ctx.stroke();
    ellipse(ctx, -.54, .18, .036, .016, '#c0faed');
    for (let i = 0; i < 32; i++) {
      const f = i / 32;
      ellipse(ctx, -.4 + f * .64, .105 + tip * (.49 * f + .09 * sin(i * 2.4)), .012, .009, '#6fe7e8bb');
    }
    ctx.restore();
  }
  ellipse(ctx, -.1, 0, .463, .114, '#031a2c');
  ctx.restore();
}
