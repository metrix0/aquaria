import { tileAt } from '../world.js';
import { JUNGLE_CAVE, TILE, WATER_ROW, WEST_EXTENSION, clamp, noise } from './generation.js';
import { ROOT_GROVE } from './island-cave.js';
import { shipwreckOrigin, WRECK_WIDTH, WRECK_HEIGHT } from './shipwreck.js';
import { WATER_TEMPLE_ZONE } from './water-temple-interior.js';
import { cloudShade } from './immersion.js';

// RGB overlay (128 is neutral), mist RGB and maximum mist opacity in bytes.
const coast = [162, 135, 101, 255, 222, 161, 34];
const jungle = [95, 160, 125, 171, 239, 186, 60];
const shallows = [75, 158, 170, 117, 239, 225, 43];
const reef = [75, 139, 179, 111, 202, 173, 38];
const deep = [69, 107, 198, 57, 132, 203, 44];
const abyss = [92, 75, 176, 71, 58, 155, 35];
const wreck = [126, 109, 151, 166, 166, 183, 39];
const cave = [108, 124, 158, 145, 173, 205, 29];
const grotto = [93, 145, 135, 135, 208, 165, 42];
const grove = [139, 156, 99, 248, 218, 128, 53];
const temple = [85, 163, 143, 121, 228, 199, 39];

function blend(out, a, b, weight) {
  const t = clamp(weight, 0, 1);
  const smooth = t*t*(3-2*t);
  for (let i = 0; i < 7; i++) out[i] = a[i] + (b[i]-a[i])*smooth;
}

// Sample in world space, including the transition across each coastline.
export function scenePalette(out, column, row, ground, green, inTemple) {
  if (inTemple) return temple;
  if (row >= ground) {
    const edge = JUNGLE_CAVE.halfSpan - Math.abs(column-JUNGLE_CAVE.center);
    if (edge > -8) {
      blend(out, cave, grotto, (edge+8)/16);
      return out;
    }
    const dx = column - ROOT_GROVE.column, dy = row - ROOT_GROVE.floor + 9;
    if (Math.abs(dx) > 48 || Math.abs(dy) > 48) return cave;
    blend(out, cave, grove, (48 - Math.hypot(dx, dy))/24);
    return out;
  }
  const depth = row - WATER_ROW;
  if (depth < 0) {
    blend(out, coast, jungle, green);
  } else {
    blend(out, shallows, reef, green);
    if (depth > 6) blend(out, out, deep, (depth-6)/33);
    if (depth > 39) blend(out, out, abyss, (depth-39)/48);
    const dx = Math.max(0, shipwreckOrigin.column-column, column-shipwreckOrigin.column-WRECK_WIDTH);
    const dy = Math.max(0, shipwreckOrigin.row-row, row-shipwreckOrigin.row-WRECK_HEIGHT);
    if (dx < 12 && dy < 12) blend(out, out, wreck, 1-Math.hypot(dx,dy)/12);
  }
  return out;
}

// Two elongated noise layers drift independently. Sampling only once per
// visible tile keeps the cost independent of device pixel ratio.
function mist(x, y) {
  const u = Math.floor(x), v = Math.floor(y);
  const fx = x-u, fy = y-v;
  const a = fx*fx*(3-2*fx), b = fy*fy*(3-2*fy);
  const top = noise(u,v,601)*(1-a) + noise(u+1,v,601)*a;
  const bottom = noise(u,v+1,601)*(1-a) + noise(u+1,v+1,601)*a;
  return top + (bottom-top)*b;
}

export function createSceneAtmosphere(canvas, firstCaveRows, jungleMixAt) {
  const layer = canvas.ownerDocument.createElement('canvas');
  const paint = layer.getContext('2d');
  const scratch = new Float32Array(7);
  let pixels, colors, solids;

  // Record terrain as it is drawn, sampling just a one-tile border beyond
  // the viewport to keep occlusion stable during scrolling.
  function begin(world, bounds) {
    const {left, top, right, bottom} = bounds;
    const width = right-left, height = bottom-top;
    const stride = width+2;
    if (width <= 0 || height <= 0) return;
    if (!pixels || pixels.width !== width || pixels.height !== height) {
      layer.width = width;
      layer.height = height;
      pixels = paint.createImageData(width, height);
      colors = new Uint8ClampedArray(width*height*4);
      solids = new Uint8Array(stride*(height+2));
    }
    for (let x = left-1; x <= right; x++) {
      const i = x-left+1;
      solids[i] = !!tileAt(world, x, top-1);
      solids[i + stride*(height+1)] = !!tileAt(world, x, bottom);
    }
    for (let y = top; y < bottom; y++) {
      const i = (y-top+1)*stride;
      solids[i] = !!tileAt(world, left-1, y);
      solids[i + width+1] = !!tileAt(world, right, y);
    }
    return (x, y, material) => {
      solids[(y-top+1)*stride + x-left+1] = !!material;
    };
  }

  function backdrop(ctx, world, bounds, time, conditions) {
    const {left, top, right, bottom} = bounds;
    const width = right-left, height = bottom-top;
    if (width <= 0 || height <= 0) return;
    const stride = width+2;
    const inTemple = world.zone === WATER_TEMPLE_ZONE;
    const data = pixels.data;
    for (let x = left; x < right; x++) {
      const ground = firstCaveRows[x];
      const green = jungleMixAt((x+.5)*TILE);
      const shade = inTemple || top >= ground ? 0 : cloudShade((x+.5)*TILE, time, conditions);
      let index = stride + x-left+1;
      for (let y = top, p = 4*(x-left); y < bottom; y++, p += 4*width, index += stride) {
        const below = inTemple || y >= ground;
        const sky = !below && y < WATER_ROW;
        const palette = scenePalette(scratch, x-WEST_EXTENSION, y, ground, green, inTemple);
        const air = sky ? clamp(1-(Math.min(ground,WATER_ROW)-y-1)/12, 0, 1) : 1;
        colors[p] = palette[0];
        colors[p+1] = palette[1];
        colors[p+2] = palette[2];
        colors[p+3] = sky ? air*53*(1-conditions.darkness) : below ? 78 : 112;
        if (shade && !below) {
          const depth = Math.max(0,y-WATER_ROW);
          const shadow = shade * (sky ? air*air : clamp(1-depth/12,0,1));
          colors[p] -= shadow*275;
          colors[p+1] -= shadow*205;
          colors[p+2] -= shadow*95;
          colors[p+3] += shadow*165;
        }
        if (solids[index] || !air) {
          data[p+3] = 0;
          continue;
        }
        // Recessed corners and the undersides of overhangs collect shadow.
        const sides = solids[index-1] + solids[index+1];
        const ceiling = solids[index-stride], floor = solids[index+stride];
        // Open sky has no receiving surface. Otherwise the stepped shoreline
        // casts a dark halo above the sand, especially at sunset.
        const occlusion = sky ? 0 : (below ? 1 : .35) *
          (sides*19 + ceiling*39 + floor*9 + sides*(ceiling+floor)*22);
        const density = .64*mist(x*.09-time*.046,y*.27) + .36*mist(x*.21+time*.066,y*.49);
        const haze = Math.max(0, density-.25) * 1.5 * air * palette[6] *
          (sky ? 1+conditions.rain*.65 : 1);
        const alpha = haze+occlusion;
        const mix = haze / Math.max(1, alpha);
        data[p] = 6 + (palette[3]-6)*mix;
        data[p+1] = 13 + (palette[4]-13)*mix;
        data[p+2] = 32 + (palette[5]-32)*mix;
        data[p+3] = alpha;
      }
    }
    paint.putImageData(pixels, 0, 0);
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(layer, left*TILE, top*TILE, width*TILE, height*TILE);
    ctx.restore();
  }

  // Fold grading into the existing colored lightmap so a bright emitter
  // takes precedence and there is no additional full-screen overlay pass.
  function grade(data, p) {
    const light = data[p+3];
    const weight = colors[p+3]*(1-light/150);
    const total = light + weight;
    if (total <= 0) return;
    for (let i = p; i < p+3; i++) data[i] = (data[i]*light + colors[i]*weight)/total;
    data[p+3] = total;
  }
  return { begin, backdrop, grade };
}
