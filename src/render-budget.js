// Measure actual presentation gaps as well as CPU time. Compositing may
// finish after draw() returns, particularly on software-rendered canvases.
export function createRenderBudget() {
  let level = 0, misses = 0, spare = 0;
  const target = 1000 / 60;
  return function sample(interval, work, playing) {
    if (!playing || interval > 500 || interval <= 0) {
      misses = spare = 0;
    } else if (interval > target * 1.25 || work > target * .95) {
      spare = Math.max(0, spare - 12);
      // Four consecutive misses or recurring stalls in a run of otherwise
      // smooth frames both warrant a lower rendering cost.
      misses += 12;
      if (misses >= 40) {
        level = Math.min(2, level + 1);
        spare = misses = 0;
      }
    } else {
      misses = Math.max(0, misses - 1);
      // Leave enough headroom to restore the extra passes without bouncing
      // between settings while the camera is near a busy shoreline.
      if (level && work < target * .55) spare++;
      else spare = Math.max(0, spare - 2);
      if (spare >= 180) {
        level = Math.max(0, level - 1);
        spare = 0;
      }
    }
    return level;
  };
}

// Only the distant scenery is buffered. The current water silhouette clips
// the result on every frame, so edits and the tide never wait for a repaint.
export function createSceneryLayer(canvas, parallax) {
  const padX = 12, padY = 32;
  let layer, brush, last;
  return function draw(ctx, world, camera, surface, clip, stamp, paint, budget, weatherKey) {
    const width = Math.ceil(camera.width) + 2 * padX;
    const height = Math.ceil(camera.height) + 2 * padY;
    ctx.save();
    if (clip) ctx.clip(clip);
    else {
      ctx.beginPath();
      ctx.rect(0, 0, camera.width, surface);
      ctx.clip();
    }
    const paintView = target => paint(target, {
      x: camera.x - padX, y: camera.y - padY, width, height,
      inset: padX, insetY: padY, viewWidth: camera.width,
    }, surface + padY);
    // A live ocean needs the same parallax origin as its buffered version.
    if (stamp === null) {
      ctx.translate(-padX, -padY);
      paintView(ctx);
      ctx.restore();
      return;
    }
    const offset = () => Math.round((last.x - camera.x) * parallax);
    const invalid = !last || last.world !== world || last.weatherKey !== weatherKey ||
      layer.width !== width || layer.height !== height ||
      Math.abs(offset()) > padX || Math.abs(surface - last.surface) > padY;
    // After a missed frame, staggered animation clocks can all tick at
    // once. Defer a cosmetic refresh by at most one draw. Movement beyond
    // the overscan, a jump in world time and resizing always repaint now.
    if (!invalid && budget?.busy && stamp === last.stamp + 1 && !last.deferred) {
      last.deferred = true;
    } else if (invalid || last.stamp !== stamp) {
      if (budget) budget.busy = true;
      layer ??= canvas.ownerDocument.createElement('canvas');
      if (layer.width !== width) layer.width = width;
      if (layer.height !== height) layer.height = height;
      brush ??= layer.getContext('2d');
      brush.clearRect(0, 0, width, height);
      paintView(brush);
      last = { stamp, world, weatherKey, x: camera.x, surface };
    }
    const x = offset() - padX, y = surface - last.surface - padY;
    ctx.drawImage(layer, x, y);
    ctx.restore();
    return { layer, x, y };
  };
}
