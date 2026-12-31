import { TILE } from './world/generation.js';
import { CITY_COLS, CITY_EXITS, CITY_ROADS, CITY_SHOPS, SILK_EXCHANGE } from './world/marble-city.js';
import { CITY_WALKS } from './world/city-walks.js';

function district(road, label) {
  const [left, right, floor] = CITY_ROADS[road];
  return { tx: (left + right) / 2, floor, label };
}

// Place the palace and shops first so they stay readable on narrow maps.
const landmarks = [
  district(4, 'Palace'),
  ...CITY_SHOPS.map(({tx,floor,shop}) => ({tx, floor, label: shop[0].toUpperCase() + shop.slice(1)})),
  { ...SILK_EXCHANGE, label: 'Silk' },
  district(1, 'Theatre'), district(2, 'Garden'), district(3, 'Observatory'), district(5, 'Baths'),
];
const summit = Math.min(...CITY_ROADS.map(road => road[2]));
const ground = Math.max(...CITY_ROADS.map(road => road[2]));

// An inset while following a visitor. Pan or fit to see the chart alone.
export function cityInset(c, party, follow, {width, height}) {
  if (height < 228 || width < 294) return 0;
  const w = Math.min(740, width - 24), h = Math.round(Math.max(92, Math.min(120, height * .36)));
  const X = tx => 14 + tx / CITY_COLS * (w - 28);
  const Y = row => 28 + (row - summit) / (ground - summit) * (h - 54);
  c.save();
  c.translate(Math.round((width - w) / 2), height - 12 - h);
  c.fillStyle = '#071929';
  c.strokeStyle = '#b18e53';
  c.lineWidth = 1;
  c.beginPath(); c.roundRect(0, 0, w, h, 7); c.fill(); c.stroke();
  c.fillStyle = '#f7d7a3';
  c.font = 'bold 12px sans-serif';
  c.textAlign = 'left';
  c.fillText('Marble City', 11, 17);

  c.beginPath();
  for (const [left,right,floor] of CITY_ROADS) {
    c.lineTo(X(left + .5), Y(floor));
    c.lineTo(X(right + .5), Y(floor));
  }
  c.lineWidth = 2;
  c.strokeStyle = '#ffe0a3';
  c.stroke();
  c.lineTo(X(CITY_COLS), h-6); c.lineTo(X(0),h-6);
  const stone = c.createLinearGradient(0, 30, 0, h-6);
  stone.addColorStop(0, '#805854');
  stone.addColorStop(1, '#071929');
  c.fillStyle = stone;
  c.fill();

  for (const walk of CITY_WALKS) {
    if (walk.kind !== 'roof') continue;
    const x = X(walk.left/TILE), y = Y(walk.y/TILE), span = X(walk.right/TILE)-x;
    c.fillStyle = '#245363';
    c.fillRect(x, y, span, Y(CITY_ROADS[walk.road][2])-y-1);
    c.fillStyle = '#80cfc9';
    c.fillRect(x, y, span, 2);
  }
  for (const gate of CITY_EXITS) {
    const x = X(gate.x/TILE), y = Y(gate.floor);
    c.beginPath(); c.moveTo(x-3,y); c.lineTo(x-3,y-5);
    c.arc(x,y-5,3,Math.PI,Math.PI*2); c.lineTo(x+3,y); c.stroke();
  }

  c.textAlign = 'center';
  c.font = '11px sans-serif';
  const labels = [];
  for (const {tx,floor,label} of landmarks) {
    const x = X(tx+.5), y = Y(floor);
    const radius = c.measureText(label).width / 2 + 1.5;
    // Allow a second row for adjacent shops, then omit crowded landmarks.
    const baseline = [y+16, y+29].find(b => b <= h-8 && !labels.some(other =>
      Math.abs(b-other.b) < 13 && Math.abs(x-other.x) < radius+other.radius));
    if (!baseline) continue;
    labels.push({x, b:baseline, radius});
    c.fillStyle = '#efc078';
    c.fillRect(x-1,y,2,baseline-y-11);
    c.fillStyle = '#fff1c5';
    c.fillText(label, x, baseline);
  }

  for (const player of party) {
    if (!player.street) continue;
    const {x,y} = player.street;
    c.fillStyle = player.color;
    c.strokeStyle = player.id === follow ? '#fff5df' : '#061522';
    c.lineWidth = 1.5;
    c.beginPath(); c.arc(X(x/TILE), Math.max(7,Y(y/TILE)-3), 4, 0, Math.PI*2); c.fill(); c.stroke();
  }
  c.restore();
  return h+18;
}
