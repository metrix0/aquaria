import { TILE } from './world/generation.js';
import { CITY_COLS, CITY_EXITS, CITY_ROADS, CITY_SHOPS, SILK_EXCHANGE } from './world/marble-city.js';
import { CITY_LIFTS } from './world/city-tram.js';

// An inset while following a visitor. The world map still shows both gates
// and the locations of friends outside. Pan or fit to see the chart alone.
export function cityInset(c, party, follow, {width, height}) {
  if (height < 228 || width < 294) return 0;
  const w = Math.min(740, width - 24), h = Math.round(Math.min(144, height * .36));
  const X = tx => 14 + tx / CITY_COLS * (w - 28);
  const Y = row => 23 + (row - 75) / (CITY_EXITS[0].floor - 75) * (h - 48);
  c.save();
  c.translate(Math.round((width - w) / 2), height - 12 - h);
  c.fillStyle = '#071929f5';
  c.strokeStyle = '#b18e53';
  c.lineWidth = 1;
  c.beginPath(); c.roundRect(0, 0, w, h, 7); c.fill(); c.stroke();
  c.fillStyle = '#f7d7a3';
  c.font = 'bold 12px sans-serif';
  c.textAlign = 'left';
  c.fillText('Marble City', 11, 17);
  c.textAlign = 'right';
  c.font = '11px sans-serif';
  c.fillStyle = '#90dbd8';
  c.fillText('Gondola', w - 11, 17);
  c.strokeStyle = '#90dbd8';
  c.setLineDash([4,3]);
  c.beginPath(); c.moveTo(w - 79,13); c.lineTo(w - 59,13); c.stroke();
  for (const ride of CITY_LIFTS) {
    c.beginPath();
    for (const {a,b,controlY} of ride.spans) {
      c.moveTo(X(a.x/TILE), Y(a.y/TILE));
      c.quadraticCurveTo(X((a.x+b.x)/(2*TILE)), Y(controlY/TILE), X(b.x/TILE), Y(b.y/TILE));
    }
    c.stroke();
  }
  c.setLineDash([]);
  c.beginPath();
  for (const [left,right,floor] of CITY_ROADS) {
    c.lineTo(X(left), Y(floor));
    c.lineTo(X(right+1), Y(floor));
  }
  c.lineWidth = 2;
  c.strokeStyle = '#e8bd76';
  c.stroke();
  c.lineTo(X(CITY_COLS), h-24); c.lineTo(X(0),h-24);
  c.fillStyle = '#524c47';
  c.fill();
  for (const {stops} of CITY_LIFTS) {
    for (const {tx,floor} of stops) {
      c.fillStyle = '#90dbd8';
      c.fillRect(X(tx)-3,Y(floor)-3,6,6);
    }
  }
  c.fillStyle = '#ebcc97';
  c.textAlign = 'center';
  c.fillText('Silk', X(SILK_EXCHANGE.tx), Y(SILK_EXCHANGE.floor)+16);
  if (w >= 360) c.fillText('Theatre', X(99), Y(CITY_ROADS[1][2])+16);
  if (w >= 380) c.fillText('Garden', X(163), Y(CITY_ROADS[2][2])+16);
  for (const gate of CITY_EXITS) {
    const x = X(gate.tx), y = Y(gate.floor);
    c.strokeStyle = '#e8bd76';
    c.beginPath(); c.moveTo(x-3,y); c.lineTo(x-3,y-5);
    c.arc(x,y-5,3,Math.PI,Math.PI*2); c.lineTo(x+3,y); c.stroke();
  }
  c.textAlign = 'center';
  c.fillText('Palace', w/2, Y(CITY_ROADS[4][2])+15);
  for (const {shop,tx,floor} of CITY_SHOPS) {
    const x = X(tx), y = Y(floor);
    c.fillStyle = '#edbb73';
    c.fillRect(x-2,y,4,5);
    c.textAlign = 'center';
    c.fillStyle = '#fff1c5';
    if (w >= 390 || shop !== 'tavern') c.fillText(({tailor:'Tailor',trader:'Trader',tavern:'Tavern'})[shop],x+2,y+16);
  }
  for (const player of party) {
    if (!player.street) continue;
    const {x,y} = player.street;
    c.fillStyle = player.color;
    c.strokeStyle = player.id === follow ? '#fff5df' : '#061522';
    c.lineWidth = 1.5;
    c.beginPath(); c.arc(X(x/TILE), Y(y/TILE)-3, 4, 0, Math.PI*2); c.fill(); c.stroke();
  }
  c.restore();
  return h+18;
}
