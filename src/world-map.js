import { cityInset } from './world-map-city.js';
import { mapParty } from './world-map-peers.js';
import { mapTerrain } from './world-map-terrain.js';
import { paintTerrain } from './world-map-art.js';
import { WATER_TEMPLE_ZONE } from './world/water-temple-interior.js';

const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
const maxZoom = 15;
const ink = '#061522';

function label(player) {
  return player.name + (player.downed ? ' · Down' : '') + (player.zone === WATER_TEMPLE_ZONE ? ' · Water Temple' : player.street ? ' · Marble City' : '');
}

function markers(c, party, tile, { width, height, left, top, sx, sy }) {
  const boxes = [];
  c.textAlign = 'center';
  c.font = 'bold 13px sans-serif';
  c.lineWidth = 2;
  for (const player of party) {
    const px = (player.x / tile - left) * sx, py = (player.y / tile - top) * sy;
    const x = clamp(px, 10, width - 10), y = clamp(py, 11, height - 12);
    const arrow = px < 0 ? '‹ ' : py < 0 ? '↑ ' : '';
    const text = arrow + label(player) + (px > width ? ' ›' : py > height ? ' ↓' : '');
    const w = Math.ceil(c.measureText(text).width) + 16;
    const cx = clamp(x, w / 2 + 6, width - w / 2 - 6);
    let cy = clamp(y - 38, 18, height - 18);
    // Stack co-located nameplates, keeping the leader anchored at the true point.
    const crowded = () => boxes.some(b => Math.abs(b.cx - cx) < (w + b.w) / 2 + 3 && Math.abs(b.cy - cy) < 27);
    while (cy > 44 && crowded()) cy -= 28;
    if (crowded()) {
      cy = y + 34;
      while (cy < height - 18 && crowded()) cy += 28;
    }
    c.fillStyle = player.color;
    if (cy <= height - 18) {
      boxes.push({ cx, cy, w, id: player.id, text, color: player.color });
      c.strokeStyle = player.color;
      c.beginPath(); c.moveTo(cx, cy); c.lineTo(x, y); c.stroke();
    }
    c.strokeStyle = ink;
    c.beginPath();
    c.moveTo(x, y - 9); c.lineTo(x + 8, y); c.lineTo(x, y + 9); c.lineTo(x - 8, y);
    c.closePath(); c.fill(); c.stroke();
  }
  for (const { cx, cy, w, text, color } of boxes) {
    c.fillStyle = ink;
    c.strokeStyle = color;
    c.lineWidth = 1;
    c.beginPath(); c.roundRect(cx - w / 2, cy - 12, w, 24, 5); c.fill(); c.stroke();
    c.fillStyle = color;
    c.fillText(text, cx, cy + 4);
  }
  return boxes;
}

export function createWorldMap(panel, getGame) {
  const canvas = panel.querySelector('canvas'), c = canvas.getContext('2d');
  const backdrop = document.createElement('canvas');
  const list = panel.querySelector('#map-party');
  const zoomIn = panel.querySelector('#map-in'), zoomOut = panel.querySelector('#map-out');
  const pointers = new Map();
  let world, map, party, follow, view, zoom, boxes, tap;
  let lastPoll = 0, backgroundKey, signature, pose;
  const localZoom = () => Math.min(canvas.clientWidth / 155, canvas.clientHeight / 103);
  const fit = () => canvas.clientWidth / map.cols;

  function focus(id) {
    follow = id;
    zoom = localZoom();
    draw();
  }

  function draw(left, top) {
    const width = canvas.clientWidth, height = canvas.clientHeight;
    if (!width || !height) return;
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    const sx = clamp(zoom, fit(), maxZoom);
    const sy = Math.max(sx, height / (map.rows - map.topRow));
    const target = party.find(player => player.id === follow);
    if (target) {
      left = target.x / map.tile - width / (2 * sx);
      top = target.y / map.tile - height * .36 / sy;
    }
    left = clamp(left ?? view?.left ?? 0, 0, map.cols - width / sx);
    top = clamp(top ?? view?.top ?? 0, map.topRow, map.rows - height / sy);
    view = { width, height, sx, sy, left, top };
    const key = [width, height, ratio, left, top, sx, map.revision, world.chunks.size, world.harvested.size].join('/');
    if (key !== backgroundKey) {
      backgroundKey = key;
      if (canvas.width !== Math.round(width * ratio) || canvas.height !== Math.round(height * ratio)) {
        canvas.width = backdrop.width = Math.round(width * ratio);
        canvas.height = backdrop.height = Math.round(height * ratio);
      }
      const terrain = backdrop.getContext('2d');
      terrain.setTransform(ratio, 0, 0, ratio, 0, 0);
      paintTerrain(terrain, world, map, view);
    }
    c.setTransform(ratio, 0, 0, ratio, 0, 0);
    c.drawImage(backdrop, 0, 0, width, height);
    const inset = target?.street ? cityInset(c, party, follow, view) : 0;
    boxes = markers(c, party, map.tile, inset ? {...view, height:height-inset} : view);
    zoomIn.disabled = sx === maxZoom;
    zoomOut.disabled = sx === fit();
    for (const button of list.children) button.setAttribute('aria-pressed', button.dataset.id === follow);
  }

  function update(force = false) {
    const now = performance.now();
    if (!force && now - lastPoll < 65) return;
    lastPoll = now;
    const game = getGame();
    world = game.worlds.overworld;
    const terrain = mapTerrain(world);
    party = mapParty(game, now);
    const names = party.map(p => [p.id, label(p), p.color].join('/')).join('|');
    if (signature !== names) {
      signature = names;
      list.replaceChildren(...party.map(p => {
        const button = document.createElement('button');
        button.type = 'button';
        button.dataset.id = p.id;
        button.style.setProperty('--pin', p.color);
        button.textContent = label(p);
        button.title = 'Follow ' + (p.self ? 'your position' : p.name);
        button.addEventListener('click', () => focus(p.id));
        return button;
      }));
    }
    if (force || (follow && !party.some(p => p.id === follow))) {
      follow = party[0]?.id;
      zoom = localZoom();
      backgroundKey = null;
    }
    const positions = names + party.map(p => [p.x, p.y, p.street?.x, p.street?.y].join(',')).join('/');
    if (force || map !== terrain || positions !== pose ||
        view.width !== canvas.clientWidth || view.height !== canvas.clientHeight) {
      pose = positions;
      map = terrain;
      draw();
    }
  }

  function scale(factor, x = view.width / 2, y = view.height / 2, anchor = false) {
    if (anchor) follow = null;
    zoom = clamp(view.sx * factor, fit(), maxZoom);
    const sy = Math.max(zoom, view.height / (map.rows - map.topRow));
    draw(view.left + x / view.sx - x / zoom, view.top + y / view.sy - y / sy);
  }
  function pan(dx, dy) {
    follow = null;
    draw(view.left - dx / view.sx, view.top - dy / view.sy);
  }
  panel.querySelector('#map-fit').addEventListener('click', () => {
    follow = null;
    zoom = 0;
    draw(0, map.topRow);
  });
  zoomIn.addEventListener('click', () => scale(1.6));
  zoomOut.addEventListener('click', () => scale(1 / 1.6));
  canvas.addEventListener('wheel', event => {
    event.preventDefault();
    scale(Math.exp(-clamp(event.deltaY, -250, 250) * .003), event.offsetX, event.offsetY, true);
  }, { passive: false });
  panel.addEventListener('keydown', event => {
    const arrows = { ArrowLeft: [55, 0], ArrowRight: [-55, 0], ArrowUp: [0, 55], ArrowDown: [0, -55] };
    if (Object.hasOwn(arrows, event.key)) pan(...arrows[event.key]);
    else if (event.key === '=' || event.key === '+') scale(1.25);
    else if (event.key === '-') scale(.8);
    else return;
    event.preventDefault();
  });

  canvas.addEventListener('pointerdown', event => {
    if (event.button !== 0) return;
    canvas.setPointerCapture(event.pointerId);
    pointers.set(event.pointerId, event);
    tap = pointers.size === 1 ? event : null;
  });
  canvas.addEventListener('pointermove', event => {
    const prev = pointers.get(event.pointerId);
    if (!prev) return;
    if (tap && Math.hypot(event.clientX - tap.clientX, event.clientY - tap.clientY) < 5) return;
    tap = null;
    pointers.set(event.pointerId, event);
    if (pointers.size === 1) pan(event.clientX - prev.clientX, event.clientY - prev.clientY);
    if (pointers.size === 2) {
      const other = [...pointers.values()].find(p => p !== event);
      const distance = p => Math.max(1, Math.hypot(p.clientX - other.clientX, p.clientY - other.clientY));
      scale(distance(event) / distance(prev), (other.offsetX + event.offsetX) / 2, (other.offsetY + event.offsetY) / 2, true);
    }
  });
  canvas.addEventListener('pointerup', event => {
    if (tap?.pointerId === event.pointerId) {
      const box = boxes.find(b => Math.abs(b.cx - event.offsetX) <= b.w / 2 && Math.abs(b.cy - event.offsetY) <= 14);
      if (box) focus(box.id);
    }
    pointers.delete(event.pointerId);
    tap = null;
  });
  canvas.addEventListener('lostpointercapture', event => pointers.delete(event.pointerId));
  return {
    show() {
      pointers.clear();
      tap = null;
      update(true);
    },
    update,
  };
}
