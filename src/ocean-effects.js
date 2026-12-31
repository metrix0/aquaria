import { inWater, tileAt, waterTileAt } from "./world.js";
import { clamp, noise, TILE, WATER, WATER_ROW, WEST_EXTENSION } from "./world/generation.js";
import { CORAL_OPEN_ID } from "./world/ocean-layout.js";
import { oceanWave } from "./raft-motion-art.js";

const SUNLIT_DEPTH = 320;
const PERIOD = 320;
const TAU = 2 * Math.PI;

export function oceanLight({ darkness = 0, rain = 0, sunIntensity = 1 }) {
  return clamp((1 - darkness * .94) * (1 - rain * .66) * sunIntensity, 0, 1.25);
}

export function skyBodyX(width, progress) {
  return Math.round(width * (.86 - .72 * progress));
}

// Group equal brightness across all visible blocks so the draw count
// stays constant along a long shoreline.
function floorBands() {
  const count = TILE / 2;
  return Array.from({ length: count }, (_, i) => {
    const t = i / (count - 1);
    return { clip: new Path2D(), opacity: .22 * t * t * (3 - 2 * t) };
  });
}

// Even-odd clipping cuts each smaller rectangle out of the previous one.
// Taper into the ground and uphill edges, but keep flat seams continuous.
function addFloorFace(bands, x, y, span, uphillLeft, uphillRight) {
  for (let i = 0; i < bands.length; i++) {
    const left = uphillLeft ? i : 0;
    const width = span - left - (uphillRight ? i : 0);
    const height = TILE - 2 * i;
    bands[i].clip.rect(x + left, y, width, height);
    if (i) bands[i - 1].clip.rect(x + left, y, width, height);
  }
}

// Trace from the surface even when it is offscreen. Project onto the
// first solid face and keep the water beneath a roof in shadow.
export function sunlitClips(world, camera, surface, merge = true) {
  let open, floor, columns = 0, maxDepth = 0;
  const ox = Math.round(camera.x);
  const limit = Math.min(SUNLIT_DEPTH, camera.height - surface);
  // Coalesce level spans before building the nine masks. Only the two
  // outer corners of a continuous submerged ledge can face uphill.
  let start, end, runDepth, solid;
  function flush() {
    if (!runDepth) return;
    const x = start * TILE - ox, span = (end - start) * TILE;
    if (surface + runDepth > 0) {
      open ??= new Path2D();
      open.rect(x, surface, span, runDepth);
    }
    if (solid) {
      floor ??= floorBands();
      const above = WATER_ROW + runDepth / TILE - 1;
      addFloorFace(floor, x, surface + runDepth, span,
        !waterTileAt(world, start - 1, above), !waterTileAt(world, end, above));
    }
    maxDepth = Math.max(maxDepth, runDepth + (solid ? TILE : 0));
  }
  for (let tx = Math.floor(ox / TILE); tx * TILE < ox + camera.width; tx++) {
    let depth = 0;
    while (depth < limit && waterTileAt(world, tx, WATER_ROW + depth / TILE)) depth += TILE;
    if (!depth || surface + depth + TILE <= 0) continue;
    // One bit per tile column in the repeating 20-tile texture.
    columns |= 1 << (tx % (PERIOD / TILE));
    const face = depth < limit && Boolean(tileAt(world, tx, WATER_ROW + depth / TILE));
    if (!merge || tx !== end || depth !== runDepth || face !== solid) {
      flush();
      start = tx;
      runDepth = depth;
      solid = face;
    }
    end = tx + 1;
  }
  flush();
  return { open, floor, columns, maxDepth };
}

// A seamless, world-anchored field. Two crossing wave trains bend each
// other's crests. Calculate one repeat, then attenuate each copy with depth.
function createCaustics(canvas, step = 1) {
  const tile = canvas.ownerDocument.createElement("canvas");
  tile.width = PERIOD / step;
  tile.height = SUNLIT_DEPTH / step;
  const paint = tile.getContext("2d");
  const pixels = paint.createImageData?.(tile.width, tile.height);
  if (pixels) {
    for (let i = 0; i < pixels.data.length; i += 4) {
      pixels.data[i] = 182;
      pixels.data[i + 1] = 255;
      pixels.data[i + 2] = 229;
    }
  }
  const bend = new Float32Array(PERIOD);
  const phaseSin = new Float64Array(PERIOD);
  const phaseCos = new Float64Array(PERIOD);
  const falloff = Float64Array.from({length: SUNLIT_DEPTH}, (_, depth) => (1 - depth / SUNLIT_DEPTH) ** 2);
  const stride = tile.width * 4;
  const rows = 112;
  const repeat = rows / step * stride;
  let lastFrame;
  const painted = new Uint32Array(SUNLIT_DEPTH / TILE);
  return function texture(time, columns, top, bottom) {
    if (!pixels) return null;
    const frame = Math.floor(time * 16);
    if (lastFrame !== frame) painted.fill(0);
    lastFrame = frame;
    // Track the visible columns per 16px row so vertical pans can expose
    // more water within a single 16 Hz texture frame.
    let needed = 0, from = bottom, to = top;
    for (let row = top; row < bottom; row++) {
      const missing = columns & ~painted[row];
      if (!missing) continue;
      needed |= missing;
      painted[row] |= missing;
      from = Math.min(from, row);
      to = row + 1;
    }
    if (!needed) return tile;
    from *= TILE;
    to *= TILE;
    const t = frame / 16;
    const data = pixels.data;
    const first = (31 - Math.clz32(needed & -needed)) * TILE;
    const end = (32 - Math.clz32(needed)) * TILE;
    for (let x = first; x < end; x += step) {
      const u = x * TAU / PERIOD;
      const phase = Math.fround(u * 7 + .8 * Math.sin(u * 3 + t) + .45 * Math.sin(u * 9 - t * .8));
      phaseSin[x] = Math.sin(phase);
      phaseCos[x] = Math.cos(phase);
      bend[x] = 1.4 * Math.sin(u * 4 - t * .6) + .5 * Math.sin(u * 9 + t);
    }
    const last = Math.min(from + rows, to);
    for (let depth = from; depth < last; depth += step) {
      const y = depth % rows;
      const v = y * TAU / rows;
      const drift = 1.1 * Math.sin(2 * v + t * .7) + .45 * Math.sin(5 * v - t);
      const cross = 4 * v + .6 * Math.sin(v - t * .8);
      // sin(column + row) needs only two products per pixel.
      const row = drift + v + t * .4;
      const rowSin = Math.sin(row), rowCos = Math.cos(row);
      // The wave repeats before the sunlight fades. Write all three
      // depths together without reading DOM canvas properties per pixel.
      let i = depth / step * stride + first / step * 4 + 3;
      const near = falloff[depth];
      const mid = depth + rows < to ? falloff[depth + rows] : 0;
      const far = depth + rows * 2 < to ? falloff[depth + rows * 2] : 0;
      for (let x = first; x < end; x += step, i += 4) {
        const a = phaseSin[x] * rowCos + phaseCos[x] * rowSin;
        const b = Math.sin(cross + bend[x] + a * .65 - t * .55);
        const ridge = 255 * Math.max(0, 1 - Math.abs(a + b * .87) * 4);
        data[i] = ridge * near;
        if (mid) data[i + repeat] = ridge * mid;
        if (far) data[i + 2 * repeat] = ridge * far;
      }
    }
    paint.putImageData(pixels, 0, 0, first / step, from / step, (end - first) / step, (to - from) / step);
    return tile;
  };
}

// Use a single snapshot for all displaced strips. Reading directly from
// the destination for every strip can feed already shifted pixels back in.
function drawOptics(ctx, canvas, snapshot, { camera, surface, conditions, shake, reducedMotion, world, playerArrows, reflection, economy, water }, time) {
  const { width, height } = camera;
  const reflected = Math.min(48, Math.floor(surface / 2), Math.floor(height - surface));
  const blasts = world.pirates?.blasts ?? [];
  const burst = fx => fx.spellFx === "firebolt" || fx.spellFx === "tidal-pulse";
  function visible(fx, radius) {
    const x = Math.round(fx.x) - Math.round(camera.x);
    const y = Math.round(fx.y) - Math.round(camera.y);
    return x >= -radius && x <= width + radius && y >= -radius && y <= height + radius &&
      inWater(world, fx.x, fx.y);
  }
  const impacts = !reducedMotion && (
    blasts.some(fx => fx.age < fx.life && visible(fx, 42)) ||
    playerArrows.some(fx => burst(fx) && fx.life > 0 && visible(fx, fx.radius))
  );
  if (reducedMotion ? reflected <= 0 : surface <= -SUNLIT_DEPTH && !impacts) return;
  const sx = canvas.width / width, sy = canvas.height / height;
  // Avoid forcing the GPU to finish the scene mid-frame under load.
  // Reuse the sky for the reflected bands. Impacts still sample the live scene.
  if (economy && !impacts && reflected <= 0) return;
  const reuse = economy && !impacts && reflection;
  if (!reuse) {
    if (snapshot.width !== canvas.width) snapshot.width = canvas.width;
    if (snapshot.height !== canvas.height) snapshot.height = canvas.height;
    const start = impacts ? 0 : Math.max(0, Math.floor((surface + shake.y - 96) * sy));
    const end = impacts ? canvas.height : Math.min(canvas.height, Math.ceil((surface + shake.y + SUNLIT_DEPTH) * sy));
    if (end <= start) return;
    snapshot.getContext("2d").drawImage(canvas, 0, start, canvas.width, end - start, 0, start, canvas.width, end - start);
  }
  const copy = (x, y, w, h, dx, dy) => ctx.drawImage(snapshot,
    (x + shake.x) * sx, (y + shake.y) * sy, w * sx, h * sy, dx, dy, w, h);

  // The water silhouette may be complex. Only clip if something will draw.
  ctx.clip(water);
  if (reflected > 0) {
    ctx.save();
    ctx.translate(0, surface);
    ctx.scale(1, -1);
    const phase = Math.round(camera.x) - WEST_EXTENSION * TILE;
    const bodyX = skyBodyX(width, conditions.skyProgress);
    // The reflection disappears below the horizon before the sun and moon swap sides.
    const altitude = Math.sin(Math.PI * (conditions.skyProgress ?? .5));
    const sparkle = (conditions.night ? .42 : .68) * (1 - conditions.rain) *
      (conditions.sunIntensity ?? 1) * clamp(altitude * 8, 0, 1);
    ctx.fillStyle = conditions.night ? "#cceaff" : "#fff1b9";
    for (let d = 0; d < reflected; d += 2) {
      const wave = oceanWave(phase + d * 11, time);
      const shift = Math.round(wave * (.6 + d * .06) * (1 + conditions.rain * .5));
      const fade = (1 - d / 48) ** 2;
      ctx.globalAlpha = .38 * fade * (.8 + .2 * Math.sin(d * 2 + time * 3));
      const y = surface - d * 2 - 4;
      if (reuse) ctx.drawImage(reflection.layer, -reflection.x, y - reflection.y,
        width, 4, shift, -d - 2, width, 2);
      else ctx.drawImage(snapshot, shake.x * sx, (y + shake.y) * sy,
        canvas.width, 4 * sy, shift, -d - 2, width, 2);
      if (sparkle > 0 && Number.isFinite(bodyX)) {
        const glint = oceanWave(phase + bodyX + d * 23, time);
        ctx.globalAlpha = sparkle * fade * Math.abs(glint / 3);
        ctx.fillRect(bodyX + Math.round(glint * (5 + d / 4)), -d - 2, 4 + Math.round(12 * noise(d, 21)), 1);
      }
    }
    ctx.restore();
  }
  if (reducedMotion || reuse) return;

  // Refract sparse bands by a single game pixel, leaving silhouettes legible.
  const top = Math.max(0, -surface);
  for (let d = Math.floor(top / 13) * 13; d < Math.min(SUNLIT_DEPTH - 9, height - surface); d += 13) {
    const y = surface + d + 4 + Math.round(3 * Math.sin(d * .12 + time * 1.3));
    const wave = Math.sin(d * .43 + time * 1.8);
    ctx.globalAlpha = .42 * (1 - d / SUNLIT_DEPTH) * Math.abs(wave);
    copy(0, y, width, 2, Math.sign(wave), y);
  }

  if (!impacts) return;
  // Displace only the advancing ring, keeping the center and aim markers stable.
  function pressureFront(fx, progress, radius) {
    const x = Math.round(fx.x) - Math.round(camera.x);
    const y = Math.round(fx.y) - Math.round(camera.y);
    if (progress >= 1 || !visible(fx, radius)) return;
    const r = Math.round(radius * Math.sqrt(progress));
    ctx.globalAlpha = .78 * (1 - progress);
    for (let dy = -r; dy <= r; dy += 3) {
      const dx = Math.round(Math.sqrt(r * r - dy * dy));
      for (const dir of [-1, 1]) {
        const left = x + dir * dx - 4;
        copy(left - dir * 2, y + dy - Math.sign(dy), 8, 3, left, y + dy);
      }
    }
  }
  for (const fx of playerArrows) {
    if (burst(fx)) pressureFront(fx, 1 - fx.life / fx.duration, fx.radius);
  }
  for (const blast of blasts)
    pressureFront(blast, blast.age / blast.life, 42);
}

// Only the renderer owns this short-lived history. A new world, teleport,
// paused clock or reduced motion must never synthesize an entry splash.
export function createSwimmerWake() {
  let last;
  let ripples = [];
  return function update(world, player, time, enabled) {
    const x = player.x, feet = player.y + player.height;
    const dt = time - last?.time;
    if (!enabled || !last || last.world !== world || dt < 0 || dt > .25 ||
        Math.abs(x - last.x) > 48 || Math.abs(feet - last.feet) > 64) {
      ripples = [];
    } else if (dt > 0) {
      ripples = ripples.filter(r => time - r.born < .8);
      const crossed = (last.feet < WATER) !== (feet < WATER);
      const gliding = feet >= WATER && player.y <= WATER &&
        Math.abs(player.dx) > 12 && time - (ripples.at(-1)?.born ?? -1) > .15;
      if ((crossed || gliding) && waterTileAt(world, Math.floor(x / TILE), WATER_ROW)) {
        const speed = crossed ? Math.abs(feet - last.feet) / dt : Math.abs(player.dx) * .45;
        ripples.push({ x, born: time, strength: clamp(speed / 220, .12, 1), crossed });
      }
    }
    last = enabled ? { world, x, feet, time } : null;
    return ripples;
  };
}

function drawWake(ctx, ripples, camera, surface, time, world) {
  for (const { x, born, strength, crossed } of ripples) {
    const age = time - born;
    ctx.globalAlpha = (1 - age / .8) * .9;
    ctx.fillStyle = "#d1fff2";
    for (const dir of [-1, 1]) {
      const edge = Math.round(x + dir * (4 + age * (19 + strength * 27)));
      if (!waterTileAt(world, Math.floor(edge / TILE), WATER_ROW)) continue;
      const wave = Math.round(oceanWave(edge - WEST_EXTENSION * TILE, time));
      ctx.fillRect(edge - Math.round(camera.x) - 3, surface + wave + 1, 6, 1);
      if (!crossed) continue;
      for (let i = 1; i <= 2 + strength * 4; i++) {
        const rise = age * ((42 + i * 12) * strength - 146 * age);
        if (rise <= 0) continue;
        const px = Math.round(x + dir * (3 + age * (65 - i * 8)));
        ctx.fillRect(px - Math.round(camera.x), surface - Math.round(rise), 1, i % 2 + 1);
      }
    }
  }
}

export function createOceanEffects(canvas, ctx) {
  const snapshot = canvas.ownerDocument.createElement("canvas");
  const texture = createCaustics(canvas);
  let coarseTexture;
  const updateWake = createSwimmerWake();
  let lastSunlight;
  return function draw(frame) {
    const { world, player, camera, surface, water, time, elapsed, conditions, reducedMotion, enabled } = frame;
    const ripples = updateWake(world, player, elapsed, enabled && !!water && !reducedMotion && !player.flightOrigin);
    if (!enabled || !water) return;
    const t = reducedMotion ? 0 : time;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.save();
    drawOptics(ctx, canvas, snapshot, frame, t);
    ctx.restore();
    if (surface + SUNLIT_DEPTH > 0) {
      // Retain individual antialiased edges at full quality and fractional
      // zoom. A scaled or subpixel clip can sample across column boundaries.
      const aligned = camera.width === canvas.width && Number.isInteger(frame.shake.x);
      const alignedY = camera.height === canvas.height && Number.isInteger(frame.shake.y);
      const merge = !!frame.economy && aligned && alignedY;
      // The water path moves every pixel, but the sunlight trace only changes
      // when a column or a whole row of water enters or leaves the view.
      const ox = Math.round(camera.x);
      const left = Math.floor(ox / TILE), right = Math.ceil((ox + camera.width) / TILE);
      const firstRow = Math.max(0, Math.floor(-surface / TILE));
      const lastRow = Math.ceil(Math.min(SUNLIT_DEPTH, camera.height - surface) / TILE);
      const coral = world.harvested?.has(CORAL_OPEN_ID);
      let sunlight = lastSunlight;
      if (world.grid || sunlight?.world !== world || sunlight.revision !== world.terrainRevision ||
          sunlight.coral !== coral || sunlight.merge !== merge || sunlight.left !== left ||
          sunlight.right !== right || sunlight.firstRow !== firstRow || sunlight.lastRow !== lastRow) {
        sunlight = { world, revision: world.terrainRevision, coral, merge, left, right, firstRow, lastRow, ox, surface,
          ...sunlitClips(world, camera, surface, merge) };
        lastSunlight = world.grid ? null : sunlight;
      }
      const { open, floor, columns, maxDepth } = sunlight;
      // Sample the moving light field more sparsely under pressure. Keep
      // the world-space period, temporal rate and floor-edge masks intact.
      const light = oceanLight(conditions);
      const field = frame.economy ? (coarseTexture ??= createCaustics(canvas, 2)) : texture;
      const horizon = surface + frame.shake.y;
      const top = Math.max(0, Math.floor(-horizon / TILE));
      // A partially covered floor edge can sample just past the last tile.
      const pad = alignedY ? 0 : TILE;
      const bottom = Math.min(SUNLIT_DEPTH / TILE, (maxDepth + pad) / TILE, Math.ceil((camera.height - horizon) / TILE));
      const tile = light && top < bottom && (open || floor) &&
        field(t, aligned ? columns : (1 << (PERIOD / TILE)) - 1, top, bottom);
      const start = -(ox % PERIOD);
      const dx = sunlight.ox - ox, dy = surface - sunlight.surface;
      function project(clip, opacity, rule = "nonzero") {
        if (!clip || !tile || !opacity) return;
        ctx.save();
        // Draw in the original mask's coordinates, keeping the wave phase
        // anchored to the world even across a texture repeat.
        if (dx || dy) ctx.translate(dx, dy);
        ctx.clip(clip, rule);
        ctx.globalAlpha = opacity * light;
        for (let x = start; x < camera.width; x += PERIOD) ctx.drawImage(tile, x - dx, sunlight.surface, PERIOD, SUNLIT_DEPTH);
        ctx.restore();
      }
      project(open, .13);
      floor?.forEach(({ clip, opacity }) => project(clip, opacity, "evenodd"));
    }
    drawWake(ctx, ripples, camera, surface, elapsed, world);
    ctx.restore();
  };
}
