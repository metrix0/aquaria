import { OVERWORLD_ZONE } from './world/water-temple-interior.js';

/**
 * Draw the low, water-level first-person telescope view looking east from the
 * tip of the Water Temple. Features a full-horizon sea fog behind the sandy
 * first island, with a faint shrouded glimpse of the jungle island beyond.
 */
export function drawTelescopeScene(ctx, width, height, {
  time = 0,
  night = 0,
  tentPlaced = false,
  reducedMotion = false,
} = {}) {
  const cx = width * 0.5;
  const cy = height * 0.5;
  const radius = Math.min(width, height) * 0.44;
  const t = reducedMotion ? 0 : time;
  const nightMix = Math.max(0, Math.min(1, night));
  const horizonY = cy - radius * 0.04;

  ctx.save();
  ctx.clearRect(0, 0, width, height);

  // Dark interior backdrop around the brass eyepiece.
  ctx.fillStyle = '#050b10';
  ctx.fillRect(0, 0, width, height);

  // Clip everything to the circular telescope lens.
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.clip();

  // Sky gradient above the horizon.
  const skyGrad = ctx.createLinearGradient(0, cy - radius, 0, horizonY);
  if (nightMix > 0.5) {
    skyGrad.addColorStop(0, '#091526');
    skyGrad.addColorStop(0.55, '#13283d');
    skyGrad.addColorStop(1, '#264457');
  } else {
    skyGrad.addColorStop(0, '#4d9ec7');
    skyGrad.addColorStop(0.55, '#8ecbe0');
    skyGrad.addColorStop(1, '#d7eef0');
  }
  ctx.fillStyle = skyGrad;
  ctx.fillRect(cx - radius, cy - radius, radius * 2, horizonY - (cy - radius) + 2);

  // Sun / moon glow softly positioned above the eastern horizon.
  const orbX = cx + radius * 0.34;
  const orbY = horizonY - radius * 0.48;
  const orbGlow = ctx.createRadialGradient(orbX, orbY, radius * 0.03, orbX, orbY, radius * 0.32);
  if (nightMix > 0.5) {
    orbGlow.addColorStop(0, 'rgba(220, 238, 255, 0.72)');
    orbGlow.addColorStop(0.35, 'rgba(155, 195, 228, 0.25)');
    orbGlow.addColorStop(1, 'rgba(155, 195, 228, 0)');
  } else {
    orbGlow.addColorStop(0, 'rgba(255, 248, 214, 0.85)');
    orbGlow.addColorStop(0.38, 'rgba(255, 234, 178, 0.28)');
    orbGlow.addColorStop(1, 'rgba(255, 234, 178, 0)');
  }
  ctx.fillStyle = orbGlow;
  ctx.beginPath();
  ctx.arc(orbX, orbY, radius * 0.32, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = nightMix > 0.5 ? '#e4f0ff' : '#fff6d6';
  ctx.beginPath();
  ctx.arc(orbX, orbY, radius * 0.065, 0, Math.PI * 2);
  ctx.fill();

  // Subtle stars at night.
  if (nightMix > 0.5) {
    ctx.fillStyle = 'rgba(235, 245, 255, 0.7)';
    for (let s = 0; s < 18; s++) {
      const sx = cx + Math.sin(s * 19.3) * radius * 0.84;
      const sy = cy - radius * 0.16 - Math.abs(Math.cos(s * 7.7)) * radius * 0.7;
      const twinkle = reducedMotion ? 1 : 0.65 + Math.sin(t * 2.1 + s) * 0.35;
      ctx.save();
      ctx.globalAlpha = twinkle;
      ctx.fillRect(sx, sy, 2, 2);
      ctx.restore();
    }
  }

  // Soft distant clouds drifting across the sky.
  ctx.save();
  ctx.fillStyle = nightMix > 0.5 ? 'rgba(145, 175, 200, 0.16)' : 'rgba(255, 255, 255, 0.48)';
  for (let c = 0; c < 4; c++) {
    const cxOff = (((c * 0.54 + t * 0.012) % 1.8) - 0.9) * radius * 1.4;
    const cyOff = horizonY - radius * (0.34 + (c % 2) * 0.22);
    ctx.beginPath();
    ctx.ellipse(cx + cxOff, cyOff, radius * (0.2 + (c % 2) * 0.06), radius * 0.045, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Ocean surface below the horizon, stretching forward toward the temple tip.
  const seaGrad = ctx.createLinearGradient(0, horizonY, 0, cy + radius);
  if (nightMix > 0.5) {
    seaGrad.addColorStop(0, '#12384c');
    seaGrad.addColorStop(0.45, '#0b293b');
    seaGrad.addColorStop(1, '#051520');
  } else {
    seaGrad.addColorStop(0, '#3699b0');
    seaGrad.addColorStop(0.4, '#1b6d88');
    seaGrad.addColorStop(1, '#0d3e54');
  }
  ctx.fillStyle = seaGrad;
  ctx.fillRect(cx - radius, horizonY, radius * 2, cy + radius - horizonY);

  // Shimmering sun/moon reflection column on the water.
  ctx.save();
  for (let i = 0; i < 16; i++) {
    const frac = i / 16;
    const ry = horizonY + frac * radius * 0.85;
    const spread = radius * (0.04 + frac * 0.22);
    const waveShift = Math.sin(t * 2.0 + i * 1.3) * spread * 0.12;
    ctx.fillStyle = nightMix > 0.5
      ? `rgba(185, 220, 245, ${0.22 * (1 - frac * 0.55)})`
      : `rgba(255, 248, 212, ${0.34 * (1 - frac * 0.5)})`;
    ctx.fillRect(orbX - spread * 0.5 + waveShift, ry, spread, Math.max(1.5, 2 + frac * 2));
  }
  ctx.restore();

  // --- Distant Jungle Island silhouette (far right/east, behind the global horizon fog) ---
  const jx = cx + radius * 0.52;
  const jy = horizonY + radius * 0.015;
  ctx.save();
  ctx.fillStyle = nightMix > 0.5 ? '#162b26' : '#254a3a';
  ctx.beginPath();
  ctx.moveTo(jx - radius * 0.34, jy);
  ctx.quadraticCurveTo(jx - radius * 0.2, jy - radius * 0.12, jx - radius * 0.02, jy - radius * 0.1);
  ctx.quadraticCurveTo(jx + radius * 0.18, jy - radius * 0.17, jx + radius * 0.48, jy - radius * 0.13);
  ctx.lineTo(jx + radius * 0.52, jy + radius * 0.02);
  ctx.lineTo(jx - radius * 0.34, jy + radius * 0.02);
  ctx.closePath();
  ctx.fill();

  const jTrees = [
    [-0.18, 0.16, 0.075],
    [-0.08, 0.22, 0.095],
    [0.05, 0.2, 0.085],
    [0.16, 0.26, 0.105],
    [0.29, 0.23, 0.09],
  ];
  for (let i = 0; i < jTrees.length; i++) {
    const [dx, hFrac, rFrac] = jTrees[i];
    const tx = jx + radius * dx;
    const ty = jy - radius * hFrac;
    const tr = radius * rFrac;
    ctx.fillStyle = nightMix > 0.5 ? '#122620' : '#1f4232';
    ctx.fillRect(tx - radius * 0.014, ty, radius * 0.028, jy - ty);
    ctx.beginPath();
    ctx.ellipse(tx, ty, tr, tr * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = nightMix > 0.5 ? '#1d382d' : '#2e5d43';
    ctx.beginPath();
    ctx.ellipse(tx - tr * 0.2, ty - tr * 0.12, tr * 0.58, tr * 0.32, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // --- Full-horizon coastal sea fog EVERYWHERE behind the first island (smooth, no hard edges) ---
  const fogRgb = nightMix > 0.5 ? '36, 58, 72' : '218, 235, 236';
  const horizonFog = ctx.createLinearGradient(0, horizonY - radius * 0.42, 0, horizonY + radius * 0.22);
  horizonFog.addColorStop(0, `rgba(${fogRgb}, 0)`);
  horizonFog.addColorStop(0.32, `rgba(${fogRgb}, 0.22)`);
  horizonFog.addColorStop(0.62, `rgba(${fogRgb}, 0.62)`);
  horizonFog.addColorStop(0.82, `rgba(${fogRgb}, 0.56)`);
  horizonFog.addColorStop(1, `rgba(${fogRgb}, 0)`);
  ctx.fillStyle = horizonFog;
  ctx.fillRect(cx - radius, horizonY - radius * 0.42, radius * 2, radius * 0.64);

  // Soft billowing fog banks drifting across the entire width behind the first island.
  for (let f = 0; f < 10; f++) {
    const baseU = -0.95 + f * 0.21;
    const fx = cx + radius * baseU + Math.sin(t * 0.38 + f * 1.7) * radius * 0.04;
    const fy = horizonY - radius * (0.04 + (f % 3) * 0.065);
    const rx = radius * (0.28 + (f % 2) * 0.09);
    const ry = radius * (0.14 + (f % 3) * 0.03);
    const alpha = f >= 6 ? 0.58 : 0.44;
    const fGrad = ctx.createRadialGradient(fx, fy, radius * 0.02, fx, fy, rx);
    fGrad.addColorStop(0, `rgba(${fogRgb}, ${alpha})`);
    fGrad.addColorStop(0.6, `rgba(${fogRgb}, ${alpha * 0.55})`);
    fGrad.addColorStop(1, `rgba(${fogRgb}, 0)`);
    ctx.fillStyle = fGrad;
    ctx.beginPath();
    ctx.ellipse(fx, fy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // --- First Island (pure stepped golden sand mound, sitting crisp in FRONT of the fog) ---
  const islX = cx - radius * 0.14;
  const islY = horizonY + radius * 0.085;
  const stepW = radius * 0.055;
  const stepH = radius * 0.026;

  // Water reflection & surf foam beneath the sandy shoreline
  ctx.save();
  ctx.fillStyle = nightMix > 0.5 ? 'rgba(18, 52, 58, 0.42)' : 'rgba(105, 198, 200, 0.38)';
  ctx.beginPath();
  ctx.ellipse(islX, islY + radius * 0.03, stepW * 8.2, radius * 0.036, 0, 0, Math.PI * 2);
  ctx.fill();

  const foamPulse = Math.sin(t * 1.8) * radius * 0.008;
  ctx.strokeStyle = nightMix > 0.5 ? 'rgba(175, 224, 232, 0.38)' : 'rgba(242, 255, 255, 0.7)';
  ctx.lineWidth = Math.max(2, radius * 0.009);
  ctx.beginPath();
  ctx.moveTo(islX - stepW * 7.6 - foamPulse, islY + radius * 0.008);
  ctx.quadraticCurveTo(islX, islY + radius * 0.03, islX + stepW * 7.6 + foamPulse, islY + radius * 0.008);
  ctx.stroke();
  ctx.restore();

  // Stepped sandy island layers (matching the real game's terraced sand-only first island).
  const sandLight = nightMix > 0.5 ? '#8e7f5c' : '#e6c98a';
  const sandMid = nightMix > 0.5 ? '#75684b' : '#cfb070';
  const sandDark = nightMix > 0.5 ? '#594e38' : '#a88a52';
  const sandTopEdge = nightMix > 0.5 ? '#a3936c' : '#f2da9e';

  const tiers = [
    { halfCols: 7.4, yOff: 0 },
    { halfCols: 6.4, yOff: stepH },
    { halfCols: 5.4, yOff: stepH * 2 },
    { halfCols: 4.3, yOff: stepH * 3 },
    { halfCols: 3.1, yOff: stepH * 4 },
  ];

  // Fill tiered sand body from bottom to top.
  for (let i = 0; i < tiers.length; i++) {
    const tier = tiers[i];
    const tw = tier.halfCols * 2 * stepW;
    const tx = islX - tw * 0.5;
    const ty = islY - tier.yOff - stepH;
    ctx.fillStyle = i === tiers.length - 1 ? sandLight : (i % 2 === 0 ? sandDark : sandMid);
    ctx.fillRect(tx, ty, tw, stepH + 1);
    // Warm sunlit top edge on every sandy step.
    ctx.fillStyle = sandTopEdge;
    ctx.fillRect(tx, ty, tw, Math.max(2, stepH * 0.24));
  }

  // Subtle sand speckle shading across the island face.
  ctx.save();
  ctx.fillStyle = nightMix > 0.5 ? 'rgba(30, 24, 16, 0.26)' : 'rgba(120, 88, 42, 0.2)';
  for (let s = 0; s < 14; s++) {
    const sx = islX + Math.sin(s * 11.7) * stepW * 4.5;
    const sy = islY - stepH * (0.4 + (s % 4) * 1.1);
    ctx.fillRect(sx, sy, Math.max(2, stepW * 0.16), Math.max(1.5, stepH * 0.18));
  }
  ctx.restore();

  const plateauY = islY - tiers.length * stepH;

  // Small grey-green canvas A-frame tent on the first island if placed.
  if (tentPlaced) {
    const tx = islX - stepW * 0.85;
    const ty = plateauY;
    ctx.fillStyle = nightMix > 0.5 ? '#59635d' : '#7f8c84';
    ctx.beginPath();
    ctx.moveTo(tx - radius * 0.048, ty);
    ctx.lineTo(tx, ty - radius * 0.068);
    ctx.lineTo(tx + radius * 0.048, ty);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = nightMix > 0.5 ? '#2d3632' : '#4a5750';
    ctx.beginPath();
    ctx.moveTo(tx - radius * 0.015, ty);
    ctx.lineTo(tx, ty - radius * 0.042);
    ctx.lineTo(tx + radius * 0.015, ty);
    ctx.closePath();
    ctx.fill();
  }

  // Four curved palm trees matching the real first island layout (2 left, 2 right).
  const drawPalm = (px, py, h, lean) => {
    const sway = Math.sin(t * 1.6 + px * 0.03) * radius * 0.008;
    const topX = px + lean * h + sway;
    const topY = py - h;
    ctx.save();
    ctx.strokeStyle = nightMix > 0.5 ? '#5b442d' : '#9c6e42';
    ctx.lineWidth = Math.max(2.5, radius * 0.015);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.quadraticCurveTo(px + lean * h * 0.3, py - h * 0.55, topX, topY);
    ctx.stroke();

    const frondAngles = [-2.6, -2.05, -1.25, -0.65, -0.15, 0.38];
    for (let i = 0; i < frondAngles.length; i++) {
      const a = frondAngles[i] + sway * 0.012;
      const fl = h * (0.46 + (i % 2) * 0.14);
      ctx.strokeStyle = i % 2 === 0
        ? (nightMix > 0.5 ? '#214d33' : '#35733b')
        : (nightMix > 0.5 ? '#2f6842' : '#4e9149');
      ctx.lineWidth = Math.max(2, radius * 0.015);
      ctx.beginPath();
      ctx.moveTo(topX, topY);
      ctx.quadraticCurveTo(
        topX + Math.cos(a) * fl * 0.55,
        topY + Math.sin(a) * fl * 0.65 - h * 0.1,
        topX + Math.cos(a) * fl,
        topY + Math.sin(a) * fl * 0.45 + h * 0.18
      );
      ctx.stroke();
    }
    ctx.fillStyle = '#5c3c22';
    ctx.beginPath();
    ctx.arc(topX, topY + radius * 0.006, radius * 0.012, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  drawPalm(islX - stepW * 3.8, islY - stepH * 4, radius * 0.19, -0.2);
  drawPalm(islX - stepW * 1.9, plateauY, radius * 0.18, 0.12);
  drawPalm(islX + stepW * 1.1, plateauY, radius * 0.24, -0.1);
  drawPalm(islX + stepW * 2.5, plateauY, radius * 0.17, 0.18);

  // Foreground ocean wave crests skimming past the temple tip.
  ctx.save();
  ctx.strokeStyle = nightMix > 0.5 ? 'rgba(130, 198, 214, 0.24)' : 'rgba(220, 250, 252, 0.38)';
  for (let i = 0; i < 16; i++) {
    const depth = (i + 1) / 16;
    const wy = horizonY + radius * 0.14 + depth * depth * radius * 0.7;
    const wx = cx + (((i * 0.47 + t * (0.015 + depth * 0.02)) % 1.8) - 0.9) * radius * 1.1;
    const wLen = radius * (0.08 + depth * 0.14);
    ctx.lineWidth = 1.2 + depth * 2;
    ctx.beginPath();
    ctx.moveTo(wx - wLen * 0.5, wy);
    ctx.quadraticCurveTo(wx, wy - radius * 0.012, wx + wLen * 0.5, wy);
    ctx.stroke();
  }
  ctx.restore();

  // Foreground: low stone ledge / railing of the Water Temple tip just above the waterline.
  const ledgeY = cy + radius * 0.68;
  ctx.fillStyle = '#1c323b';
  ctx.fillRect(cx - radius, ledgeY, radius * 2, radius * 0.4);
  ctx.fillStyle = '#53767b';
  ctx.fillRect(cx - radius, ledgeY, radius * 2, radius * 0.045);
  ctx.fillStyle = '#c8aa71';
  ctx.fillRect(cx - radius, ledgeY + radius * 0.045, radius * 2, Math.max(2, radius * 0.014));

  // Soft edge vignette
  const vignette = ctx.createRadialGradient(cx, cy, radius * 0.62, cx, cy, radius);
  vignette.addColorStop(0, 'rgba(0, 0, 0, 0)');
  vignette.addColorStop(0.84, 'rgba(6, 20, 28, 0.28)');
  vignette.addColorStop(1, 'rgba(2, 10, 14, 0.78)');
  ctx.fillStyle = vignette;
  ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);

  // Brass reticle crosshairs
  ctx.save();
  ctx.strokeStyle = 'rgba(232, 206, 146, 0.36)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(cx - radius * 0.88, cy);
  ctx.lineTo(cx - radius * 0.08, cy);
  ctx.moveTo(cx + radius * 0.08, cy);
  ctx.lineTo(cx + radius * 0.88, cy);
  ctx.moveTo(cx, cy - radius * 0.88);
  ctx.lineTo(cx, cy - radius * 0.08);
  ctx.moveTo(cx, cy + radius * 0.08);
  ctx.lineTo(cx, cy + radius * 0.88);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, radius * 0.08, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Glass lens highlight arc
  ctx.save();
  ctx.strokeStyle = 'rgba(218, 255, 252, 0.22)';
  ctx.lineWidth = Math.max(4, radius * 0.025);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(cx, cy, radius * 0.88, Math.PI * 1.12, Math.PI * 1.38);
  ctx.stroke();
  ctx.restore();

  ctx.restore(); // End lens clip

  // Ornate brass telescope eyepiece bezel ring
  ctx.save();
  ctx.strokeStyle = '#3c2c18';
  ctx.lineWidth = Math.max(12, radius * 0.055);
  ctx.beginPath();
  ctx.arc(cx, cy, radius + Math.max(5, radius * 0.024), 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = '#b99352';
  ctx.lineWidth = Math.max(5, radius * 0.022);
  ctx.beginPath();
  ctx.arc(cx, cy, radius + Math.max(2, radius * 0.008), 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = '#f0d8a0';
  ctx.lineWidth = Math.max(1.5, radius * 0.006);
  ctx.beginPath();
  ctx.arc(cx, cy, radius + 1, 0, Math.PI * 2);
  ctx.stroke();

  // Compass degree ticks around the brass rim
  ctx.strokeStyle = 'rgba(242, 222, 168, 0.65)';
  ctx.lineWidth = 1.2;
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2;
    const inner = radius + radius * 0.018;
    const outer = radius + radius * (i % 9 === 0 ? 0.048 : 0.032);
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner);
    ctx.lineTo(cx + Math.cos(a) * outer, cy + Math.sin(a) * outer);
    ctx.stroke();
  }
  ctx.restore();

  ctx.restore();
}

/**
 * Create and manage the DOM overlay for the Water Temple telescope view.
 */
export function createTelescopeOverlay({ onClose } = {}) {
  const root = document.createElement('div');
  root.className = 'telescope-overlay hidden';
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  root.setAttribute('aria-label', 'Ocean Telescope View');

  const canvas = document.createElement('canvas');
  canvas.className = 'telescope-canvas';
  root.appendChild(canvas);

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'telescope-close telescope-close-floating';
  closeBtn.textContent = 'Close (Esc)';
  closeBtn.addEventListener('click', () => { onClose?.(); });
  root.appendChild(closeBtn);

  root.addEventListener('click', (event) => {
    if (event.target === root) onClose?.();
  });

  document.body.appendChild(root);

  let visible = false;

  function resize() {
    const w = Math.max(320, window.innerWidth || 960);
    const h = Math.max(240, window.innerHeight || 640);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    const ctx = canvas.getContext('2d');
    if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  return {
    isOpen() { return visible; },
    sync(game, { time = 0, night = 0, reducedMotion = false } = {}) {
      const shouldShow = Boolean(game?.usingTelescope);
      if (shouldShow !== visible) {
        visible = shouldShow;
        root.classList.toggle('hidden', !visible);
        if (visible) resize();
      }
      if (!visible) return;
      if (canvas.width === 0 || canvas.height === 0) resize();
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      const w = parseFloat(canvas.style.width) || window.innerWidth || 960;
      const h = parseFloat(canvas.style.height) || window.innerHeight || 640;
      const overworld = game.worlds?.[OVERWORLD_ZONE];
      const tentPlaced = Boolean(overworld?.tent?.placed);
      drawTelescopeScene(ctx, w, h, { time, night, tentPlaced, reducedMotion });
    },
    resize,
  };
}
