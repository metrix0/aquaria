import { preference, reducedEffects } from '../src/display-preferences.js';
import { renderRuins } from './ruins.js';
import { jellyfish, manta, school } from './wildlife.js';

const { sin, cos, min, max, PI } = Math;
const scene = document.querySelector('.start-scene');
const ruins = scene.querySelector('.ruins canvas');
const image = scene.querySelector('img');
const ocean = scene.querySelector('.ocean');
const ctx = ocean.getContext('2d');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const narrow = matchMedia('(max-width: 700px)');
let width, height, unit, mobile, render, frame, last;
let time = 0, cameraX = 0, cameraY = 0, targetX = 0, targetY = 0;
const wrap = value => value - Math.floor(value);

function resize() {
  width = scene.clientWidth;
  height = scene.clientHeight;
  mobile = narrow.matches;
  unit = min(height, width * .8);
  const scale = min(devicePixelRatio, 2, Math.sqrt(2200000 / (width * height)));
  for (const layer of [ruins, ocean]) {
    if (layer === ruins && !render) continue;
    const w = Math.max(1, Math.round(layer.clientWidth * scale));
    const h = Math.max(1, Math.round(layer.clientHeight * scale));
    if (layer.width !== w) layer.width = w;
    if (layer.height !== h) layer.height = h;
  }
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
}

// Backlit leaves move most at the free end, with a small delay between blades.
function kelp(x, side, size, phase) {
  ctx.save();
  ctx.translate(x, height + unit * .09);
  ctx.scale(side * size, -size);
  for (let i = 0; i < 9; i++) {
    const length = .44 + .52 * (.5 + .5 * cos(i * 4.4));
    const bend = .1 + .078 * i;
    const tip = sin(phase + i);
    const leaf = ctx.createLinearGradient(0, 0, 0, length);
    leaf.addColorStop(0, '#010b16');
    leaf.addColorStop(.56, i % 3 ? '#031924' : '#032632');
    leaf.addColorStop(.84, i % 3 ? '#063140' : '#094656');
    leaf.addColorStop(1, '#12717c');
    ctx.beginPath();
    for (let j = 0; j <= 48; j++) {
      const f = min(j, 48 - j) / 24;
      const wave = phase - 5 * f + i;
      const span = (.048 + .029 * cos(14 * f + i + phase)) * sin(PI * f) * (j < 24 ? 1 : -1);
      ctx.lineTo(i * .024 + f * (bend + .11 * sin(wave) + tip * .055) + span, f * length);
    }
    ctx.fillStyle = leaf;
    ctx.fill();
    ctx.strokeStyle = '#5bd5ca40';
    ctx.lineWidth = .002;
    ctx.stroke();
  }
  ctx.restore();
}

const motes = Array.from({ length: 200 }, () => ({
  x: Math.random(), y: Math.random(), depth: Math.random(), phase: Math.random() * 2 * PI,
}));

function bubble(px, py, r) {
  ctx.beginPath();
  ctx.arc(px, py, r, 0, 2 * PI);
  ctx.lineWidth = .65;
  ctx.strokeStyle = '#71c9e0a0';
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(px, py, r * .75, 3.7, 4.9);
  ctx.lineWidth = r * .29;
  ctx.strokeStyle = '#cdffff';
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(px + .36 * r, py + .58 * r, .16 * r, 0, 2 * PI);
  ctx.fillStyle = '#97fcff';
  ctx.fill();
}

function particles(x, y) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < (mobile ? 88 : motes.length); i++) {
    const { x: u, y: v, depth, phase } = motes[i];
    const bubbles = i % 13 === 0;
    const speed = bubbles ? .047 : .009;
    const wave = sin(phase + time * (bubbles ? 1.2 : .52));
    const px = wrap(u + .016 * wave - x * depth * .08) * (width + 32) - 16;
    const py = wrap(v - speed * (.35 + depth) * time - y * depth * .085) * (height + 94) - 64;
    const r = (.63 + depth ** 3 * 1.65) * max(.77, unit / 820);
    ctx.globalAlpha = (.52 + .28 * sin(time * 1.53 + phase)) * min(1, .31 + px / width);
    if (bubbles) {
      bubble(px, py, r * 3.9);
      bubble(px - 9 * wave, py + 12 * r, r * 1.84);
      bubble(px + 8 * cos(phase + time), py + 23 * r, r * 1.17);
      continue;
    }
    ctx.beginPath();
    ctx.arc(px, py, r, 0, 2 * PI);
    ctx.fillStyle = i % 5 ? '#76efff' : '#ffaf55';
    ctx.fill();
    if (depth > .78) {
      ctx.globalAlpha *= .13;
      ctx.beginPath();
      ctx.arc(px, py, r * 3, 0, 2 * PI);
      ctx.fill();
    }
  }
  ctx.restore();
}

function usePainting() {
  render = null;
  ruins.classList.remove('ready');
}

function draw(t, x, y) {
  if (render) {
    const verify = !ruins.classList.contains('ready');
    try {
      if (!render(t, x, y, mobile, verify)) usePainting();
      else if (verify) ruins.classList.add('ready');
    } catch {
      usePainting();
    }
  }
  if (!render) image.style.transform = `translate(${-1.5 * x}%, ${-1.5 * y}%) scale(1.06)`;
  ctx.clearRect(0, 0, width, height);
  ctx.save();
  ctx.translate(-x * width * .027, -y * unit * .034);
  ctx.globalAlpha = .94;
  const passage = wrap(.34 + t / 38);
  const mx = width * (1.27 - 1.74 * passage);
  const my = height * (mobile ? .119 : .18) + unit * .057 * sin(t * .51);
  manta(ctx, mx, my, unit * .106, t * 1.8);
  manta(ctx, mx + unit * .196, my - unit * .066, unit * .045, t * 2.3);
  ctx.globalAlpha = .79;
  school(ctx, width * (1.25 - 1.78 * wrap(.415 + t / 22)), height * .28 + unit * .047 * sin(t * .63), -unit * .009, t, 31);
  school(ctx, width * (1.6 * wrap(.53 + t / 18) - .22), height * .61 + unit * .06 * cos(t * .72), unit * .014, t, 19);
  ctx.restore();

  function drift(u, v, depth, phase, violet) {
    const beat = phase + t * (2.08 - depth * .25);
    const cx = width * u + unit * (.043 * sin(t * .29 + phase) - x * depth * .092);
    const cy = height * (1.4 * wrap(v - t * (.009 + .004 * depth)) - .31)
      + unit * (.008 * cos(beat) - y * depth * .074);
    ctx.globalAlpha = min(1, depth + .21);
    jellyfish(ctx, cx, cy, unit * .048 * depth, beat, violet);
  }
  ctx.save();
  const shoal = mobile ? .16 : max(.418, .09 + 413 / width);
  drift(shoal, mobile ? .40 : .55, 1, .48, false);
  drift(shoal + (mobile ? .1 : .052), mobile ? .35 : .49, .49, 2.25, false);
  drift(shoal + (mobile ? -.08 : .032), mobile ? .47 : .62, .31, 4.1, false);
  drift(mobile ? .79 : .56, .96, .77, 3.6, false);
  drift(mobile ? .87 : .53, .91, .41, 2.8, false);
  drift(.93, .48, .66, 4.4, true);
  drift(.855, .42, .29, 1.4, true);
  ctx.restore();

  kelp(-unit * (.16 + x * .088), 1, unit * .46, t * .74);
  kelp(width + unit * (.108 - x * .1), -1, unit * .315, t * .86 + 2);
  particles(x, y);
}

function animate(now) {
  frame = requestAnimationFrame(animate);
  if (last && now - last < 1000 / 60 - 1) return;
  const dt = last ? min((now - last) / 1000, .06) : 0;
  last = now;
  time += dt;
  const ease = 1 - Math.exp(-dt * 3.7);
  cameraX += (targetX - cameraX) * ease;
  cameraY += (targetY - cameraY) * ease;
  draw(time, .76 * cameraX + .24 * sin(time * .41), .76 * cameraY + .24 * sin(time * .53));
}

function sync() {
  cancelAnimationFrame(frame);
  last = 0;
  const still = reducedEffects() || preference('stillScene');
  document.documentElement.classList.toggle('still-scene', still);
  document.documentElement.classList.toggle('reduce-effects', reducedEffects());
  ruins.classList.remove('ready');
  if (still || document.hidden || !ctx) return;
  if (render === undefined && image.naturalWidth) {
    try { render = renderRuins(ruins, image); }
    catch { usePainting(); }
  }
  resize();
  frame = requestAnimationFrame(animate);
}

function follow(event) {
  if (reduced.matches || !width || !height) return;
  targetX = event.clientX / width * 2 - 1;
  targetY = event.clientY / height * 2 - 1;
}

function center() {
  targetX = targetY = 0;
}

window.addEventListener('pointermove', follow, { passive: true });
window.addEventListener('pointerdown', follow, { passive: true });
window.addEventListener('pointerup', event => { if (event.pointerType !== 'mouse') center(); });
window.addEventListener('pointercancel', center);
document.documentElement.addEventListener('pointerleave', center);
window.addEventListener('resize', sync);
window.addEventListener('aquaria-preferences', sync);
document.addEventListener('visibilitychange', sync);
reduced.addEventListener('change', sync);
ruins.addEventListener('webglcontextlost', event => {
  event.preventDefault();
  usePainting();
});
ruins.addEventListener('webglcontextrestored', () => { render = undefined; sync(); });
image.addEventListener('load', sync);
sync();
