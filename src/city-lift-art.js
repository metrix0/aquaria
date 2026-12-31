import { box, cornice, medallion, pier } from './desert-city-art.js';
import { CITY_LIFTS, cableY } from './world/city-tram.js';
import { TILE, clamp } from './world/generation.js';

const ink = '#20253c', bronze = '#934539', gold = '#ef9f39', light = '#ffe89b';
const lapis = '#174363', turquoise = '#13a4a3', vermilion = '#c23748', sides = [-1, 1];
const suspension = 92;

function line(c, x, y, endX, endY, color, width = 1) {
  c.strokeStyle = color;
  c.lineWidth = width;
  c.beginPath();
  c.moveTo(x, y);
  c.lineTo(endX, endY);
  c.stroke();
}

function pulley(c, x, y, r, angle) {
  medallion(c,x,y,r+1,ink);
  medallion(c,x,y,r,gold);
  medallion(c,x,y,r-2,bronze);
  for (let i=0; i<5; i++) {
    const a = angle+i*Math.PI*.4;
    box(c,x+Math.cos(a)*(r-2)-1,y+Math.sin(a)*(r-2)-1,2,2,light);
  }
  box(c,x-1,y-1,3,3,ink);
  box(c,x-1,y-1,2,2,light);
}

// Place the supports behind the buildings, with their sheaves and
// cables in front. Every tower top is an actual join in the ride path.
export function drawCityTowers(c, camera) {
  for (const route of CITY_LIFTS) {
    for (const { x, y, floor, station } of route.supports) {
      if (station || x+24<camera.x || x-24>camera.x+camera.width) continue;
      const top = y-suspension, base = floor*TILE;
      pier(c,x,base,base-top-21,7);
      for (const d of sides) {
        line(c,x,top+43,x+d*17,top+9,bronze,5);
        line(c,x,top+43,x+d*17,top+9,gold,2);
        box(c,x+d*16-2,top+8,4,13,lapis);
        box(c,x+d*16-2,top+21,4,4,gold);
      }
      box(c,x-6,top,12,23,lapis);
      box(c,x-4,top,2,23,turquoise);
      cornice(c,x,top+7,20);
    }
  }
}

function rails(c, route, camera) {
  for (const {a,b,controlY} of route.spans) {
    if (Math.max(a.x,b.x)<camera.x || Math.min(a.x,b.x)>camera.x+camera.width) continue;
    for (const [offset,color,width] of [[0,ink,3],[-.5,'#f6bc65',1],[5,bronze,1]]) {
      const h = offset-suspension;
      c.strokeStyle = color;
      c.lineWidth = width;
      c.beginPath();
      c.moveTo(a.x,a.y+h);
      c.quadraticCurveTo((a.x+b.x)/2,controlY+h,b.x,b.y+h);
      c.stroke();
    }
  }
}

function dock(c, stop, accent, buffer) {
  c.save();
  c.translate(stop.x,stop.y);
  if (buffer) {
    box(c,0,-suspension-1,buffer*16,3,ink);
    box(c,0,-suspension-1,buffer*16,1,gold);
    box(c,buffer*16-2,-suspension-8,4,13,bronze);
  }
  // Open loading bay, with the drive wheel held between two stone pylons.
  for (const d of sides) {
    const x = d*39;
    pier(c,x,0,72,6);
    for (let i=0; i<5; i++) {
      box(c,x-3,-58+i*10,6,8,accent);
      box(c,x-1,-56+i*10,2,4,light);
    }
    line(c,x,-71,0,-suspension,bronze,7);
    line(c,x,-73,0,-suspension-2,gold,3);
    box(c,x-8,-76,16,5,lapis);
    box(c,x-9,-77,18,2,light);
    medallion(c,x,-81,5,bronze);
    medallion(c,x,-82,4,gold);
    box(c,x-2,-85,4,4,light);
    box(c,x-7,-6,14,6,ink);
    box(c,x-9,-5,18,2,gold);
  }
  box(c,-42,-68,84,5,ink);
  box(c,-42,-68,84,2,light);
  box(c,-6,-suspension,12,25,lapis);
  box(c,-4,-suspension,8,25,accent);
  box(c,-48,-2,96,3,ink);
  box(c,-47,-2,94,1,light);
  c.restore();
}

function cabin(c, route, x, y, accent, time, stopping) {
  c.save();
  c.translate(Math.round(x),Math.round(y));
  // Twin rollers follow the slope independently while the cabin stays
  // level. Spring arms meet at the pivot above the enamel canopy.
  const left = Math.min(route.lower.x,route.upper.x), right = Math.max(route.lower.x,route.upper.x);
  for (const d of sides) {
    const dx = d*10;
    const wheelY = Math.round(cableY(route,clamp(x+dx,left,right))-suspension-y-4);
    line(c,0,-59,dx,wheelY,ink,5);
    line(c,0,-59,dx,wheelY,gold,2);
    pulley(c,dx,wheelY,5,x/5);
    line(c,0,-57,d*20,-37,ink,4);
    line(c,0,-57,d*20,-37,gold,2);
  }
  box(c,-3,-59,6,17,ink);
  box(c,-1,-59,2,17,gold);
  medallion(c,0,-57,5,ink);
  medallion(c,0,-57,4,stopping ? '#55ffc7' : gold);
  box(c,-2,-60,3,3,'#fff8bf');

  box(c,-22,-32,44,32,ink);
  box(c,-17,-30,34,28,lapis);
  box(c,-15,-28,30,18,'#265c74');
  box(c,-18,-10,36,3,bronze);
  box(c,-18,-10,36,1,gold);
  for (let i=0; i<6; i++) {
    const r = 6+i*4;
    box(c,-r,-46+i*2,2*r,4,ink);
    box(c,1-r,-46+i*2,2*r-2,2,i===0 ? gold : accent);
    box(c,2-r,-46+i*2,5,2,'#fffacb86');
    box(c,r-8,-46+i*2,6,2,'#32163274');
  }
  box(c,-30,-35,60,5,ink);
  box(c,-29,-34,58,2,gold);
  for (let i=-24; i<=24; i+=8) box(c,i-2,-33,4,2,light);
  for (const d of sides) {
    const post = d*21;
    box(c,post-3,-31,6,31,ink);
    box(c,post-2,-30,4,30,bronze);
    box(c,post-2,-30,2,30,gold);
    for (const h of [-29,-6]) box(c,post-3,h,6,3,light);
    // Gathered drapes leave the rider's silhouette clear in the centre.
    for (let i=0; i<9; i++) {
      const w = 9-2*Math.min(i,8-i);
      box(c,d<0?-18:18-w,-30+i*3,w,3,i===4 ? gold : vermilion);
      box(c,d*(18-w)-1,-30+i*3,2,3,i===4 ? light : '#f18558');
    }
    const lantern = d*27+Math.round(2*Math.sin(time*3+d));
    line(c,d*27,-31,lantern,-21,ink,2);
    box(c,lantern-3,-23,7,10,bronze);
    box(c,lantern-2,-22,5,7,stopping ? '#55ffc7' : light);
    box(c,lantern-1,-13,3,3,gold);
  }
  box(c,-26,0,52,5,ink);
  box(c,-25,0,50,2,gold);
  box(c,-21,3,42,2,bronze);
  box(c,-15,5,30,2,ink);
  c.restore();
}

// Peer poses are interpolated by the room client. Match feet to the same
// cable instead of broadcasting a second stream of carriage positions.
export function drawCityLifts(c, camera, player, peers = [], time = 0) {
  c.save();
  for (const route of CITY_LIFTS) {
    const { lower, upper } = route;
    if (Math.max(lower.x,upper.x)+50<camera.x || Math.min(lower.x,upper.x)-50>camera.x+camera.width) continue;
    const accent = upper.x>lower.x ? turquoise : vermilion;
    const riders = player.cityLift?.route === route ? [player] : [];
    for (const peer of peers) {
      if (peer.cityLift?.route !== route) continue;
      if (!riders.some(rider => Math.abs(rider.x-peer.x)<44)) riders.push(peer);
    }
    const visible = x => x+52>=camera.x && x-52<=camera.x+camera.width;
    for (const stop of route.stops) {
      if (!visible(stop.x)) continue;
      const end = stop === lower ? -1 : stop === upper ? 1 : 0;
      dock(c,stop,accent,end*Math.sign(upper.x-lower.x));
    }
    rails(c,route,camera);
    for (const point of route.supports) {
      if (!visible(point.x)) continue;
      const r = point.station ? 10 : 6;
      pulley(c,point.x,point.y-suspension,r,(riders[0]?.x ?? 0)/r);
      if (point.station && !riders.some(rider => Math.abs(rider.x-point.x)<camera.width)) {
        cabin(c,route,point.x,point.y,accent,time,false);
      }
    }
    for (const rider of riders) {
      if (visible(rider.x)) cabin(c,route,rider.x,rider.y+rider.height,accent,time,rider.cityLift?.requestStop);
    }
  }
  c.restore();
}
