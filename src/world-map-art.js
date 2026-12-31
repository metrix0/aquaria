import { CHUNK_SIZE as SIZE, isTreeStanding } from './world.js';
import { DESERT, PYRAMIDS } from './world/western-reaches.js';
import { noise } from './world/generation.js';

function gradient(c, top, bottom, ...colors) {
  const g = c.createLinearGradient(0, top, 0, bottom);
  colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color));
  return g;
}

// Draw only already-loaded passages. No tileAt calls or chunk generation from map movement.
function passages(c, world, map, view, first, last, X, Y) {
  const { top, sy, height } = view;
  const start = Math.max(0, Math.floor(top)), end = Math.min(map.rows, Math.ceil(top + height / sy));
  for (let cy = Math.floor(start / SIZE); cy * SIZE < end; cy++) {
    for (let cx = Math.floor(first / SIZE); cx * SIZE < last; cx++) {
      const chunk = world.chunks.get(cx + ',' + cy);
      if (!chunk) continue;
      for (let x = cx * SIZE; x < (cx + 1) * SIZE; x++) {
        const bottom = Math.min(end, (cy + 1) * SIZE);
        for (let y = Math.max(start, cy * SIZE, map.surface[x]); y < bottom; y++) {
          let index = y % SIZE * SIZE + x % SIZE;
          if (chunk.tiles[index]) continue;
          const wet = chunk.flooded[index], from = y;
          while (y + 1 < bottom && !chunk.tiles[index + SIZE] && chunk.flooded[index + SIZE] === wet) {
            y++;
            index += SIZE;
          }
          c.fillStyle = wet ? '#145679' : '#0a1426';
          c.fillRect(X(x), Y(from), X(x + 1) - X(x), Y(y + 1) - Y(from));
        }
      }
    }
  }
}

function skyline(c, world, map, view, first, last, X, Y) {
  const { sx, sy } = view;
  for (const tree of world.trees) {
    if (tree.tx < first - 5 || tree.tx > last + 5 || !isTreeStanding(world, tree)) continue;
    const x = X(tree.tx + .5), y = Y(tree.ty), h = tree.height / map.tile * sy;
    const lean = tree.direction * sx * .7;
    c.strokeStyle = '#683a30';
    c.lineWidth = Math.max(1, sx * .45);
    c.beginPath(); c.moveTo(x, y); c.lineTo(x + lean, y - h); c.stroke();
    for (let k = -2; k <= 2; k++) {
      c.fillStyle = k % 2 ? '#266451' : '#368462';
      c.fillRect(x + lean + (k - 1) * sx, y - h + (Math.abs(k) - 2) * sy * .55, 2 * sx, sy * 1.1);
    }
  }
  for (const base of PYRAMIDS) {
    const x = base + map.origin;
    if (x < first - 20 || x > last + 20) continue;
    for (let i = 0; i < 19; i++) {
      c.fillStyle = '#e9a054'; c.fillRect(X(x - i), Y(i - 11), i * sx + 1, sy + 1);
      c.fillStyle = '#a95537'; c.fillRect(X(x), Y(i - 11), i * sx + 1, sy + 1);
    }
  }
  const city = map.origin + DESERT.city;
  if (city < first - 60 || city > last + 60) return;
  for (let i = -6; i <= 6; i++) {
    const x = X(city + 9 * i), h = i % 3 ? 6 : 12;
    c.fillStyle = '#fbdb9c'; c.fillRect(x - 4 * sx, Y(8 - h), sx * 8, h * sy);
    c.fillStyle = '#208483'; c.beginPath(); c.arc(x, Y(8 - h), sx * 3, Math.PI, 2 * Math.PI); c.fill();
  }
}

export function paintTerrain(c, world, map, view) {
  const { width, height, left, top, sx, sy } = view;
  const X = x => Math.round((x - left) * sx), Y = y => Math.round((y - top) * sy);
  const first = Math.max(0, Math.floor(left)), last = Math.min(map.cols, Math.ceil(left + width / sx));
  const sea = Y(map.waterRow);
  c.fillStyle = gradient(c, 0, Math.max(1, sea), '#142b4b', '#377597', '#ecad77');
  c.fillRect(0, 0, width, height);
  if (sea > 0) {
    c.fillStyle = '#fff3bcc4';
    for (let i = 0; i < width / 9; i++) {
      const x = Math.round(noise(i, 14) * width), y = Math.round(noise(i, 12) * sea * .78);
      c.fillRect(x, y, i % 6 ? 1 : 2, i % 6 ? 1 : 2);
      if (!(i % 14)) c.fillRect(x - 2, y, 6, 1);
    }
  }
  const deep = Y(map.waterRow + 72);
  c.fillStyle = gradient(c, sea, deep, '#3fb8ba', '#11648a', '#083555', '#071b33');
  c.fillRect(0, sea, width, height - sea);
  c.fillStyle = gradient(c, sea, deep, '#62c78e', '#105963', '#0a2330');
  c.fillRect(X(map.regions.green.left), sea, width, height - sea);
  c.fillStyle = '#b7f8df';
  c.fillRect(0, sea, width, 2);
  for (let i = first; i < last; i += Math.max(1, Math.floor(4 / sx))) {
    const depth = noise(i, 23);
    c.fillStyle = depth < .2 ? '#d9fff992' : '#81e5e431';
    c.fillRect(X(i), sea + Math.round(depth * depth * sy * 24), 2 + noise(i, 34) * 14, 1.5);
  }
  const rock = gradient(c, sea, deep + 150, '#9f5843', '#654257', '#343253', '#1e233b');
  const shelf = gradient(c, sea, deep, '#fac679', '#ac7967', '#4e4b67');
  for (let i = first; i < last; i++) {
    const x = X(i), row = map.surface[i], y = Y(row), w = X(i + 1) - x;
    if (w <= 0 || y > height) continue;
    c.fillStyle = rock; c.fillRect(x, y, w, height - y);
    c.fillStyle = shelf; c.fillRect(x, y, w, Math.max(2, (3 + noise(i, 5) * 3) * sy));
    c.fillStyle = row < map.waterRow ? (i >= map.regions.green.left ? '#83c479' : '#ffe19e') : '#f3d49c73';
    c.fillRect(x, y, w, Math.max(1, sy * .75));
  }
  if (sx >= 1) {
    passages(c, world, map, view, first, last, X, Y);
    skyline(c, world, map, view, first, last, X, Y);
  }
  // Global tile grid with signed east/west longitudes and a depth scale.
  c.textAlign = 'center'; c.font = '11px monospace';
  c.shadowColor = '#001020'; c.shadowBlur = 4;
  const step = [5, 10, 20, 50, 100, 200, 500, 1000, 2000].find(s => s * sx >= 76) ?? 2500;
  for (let i = map.origin + Math.ceil((first - map.origin) / step) * step; i < last; i += step) {
    const x = X(i);
    c.fillStyle = '#bfefea15'; c.fillRect(x, 0, 1, height);
    if (x > 38 && x < width - 38) {
      c.fillStyle = '#e6efdf';
      c.fillText(Math.abs(i - map.origin) + (i === map.origin ? '' : i < map.origin ? ' W' : ' E'), x, height - 10);
    }
  }
  const rows = [5, 10, 20, 50, 100, 200, 500].find(s => s * sy >= 55) ?? 500;
  for (let i = map.waterRow; i < map.rows; i += rows) {
    const y = Y(i);
    if (y < 16 || y > height - 26) continue;
    c.fillStyle = '#bfefea12'; c.fillRect(0, y, width, 1);
    c.fillStyle = '#f2f4e5'; c.fillText(i - map.waterRow + 'm', 25, y - 5);
  }
  c.font = 'bold 15px Georgia'; c.fillStyle = '#ffdf9e';
  c.fillText('W', 20, 24); c.fillText('E', width - 20, 24);
  c.shadowBlur = 0;
}
