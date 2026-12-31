import { CITY_LIFTS, liftPoint } from './world/marble-city.js';

// The rails share their path with the simulation. Quadratic curves let the
// camera zoom out to the full district without adding any extra segments.
function rails(c, route) {
  const { lower, upper } = route;
  const mid = liftPoint(route, .5);
  const control = 2 * mid.y - (lower.y + upper.y) / 2;
  for (const [dy, color, width] of [[-53,'#492e40',3],[-54,'#cf9952',1],[-49,'#7f5246',1]]) {
    c.strokeStyle = color;
    c.lineWidth = width;
    c.beginPath();
    c.moveTo(lower.x, lower.y + dy);
    c.quadraticCurveTo(mid.x, control + dy, upper.x, upper.y + dy);
    c.stroke();
  }
}

function gondola(c, camera, x, y) {
  if (x + 34 < camera.x || x - 34 > camera.x + camera.width ||
      y + 9 < camera.y || y - 60 > camera.y + camera.height) return;
  c.save();
  c.translate(Math.round(x), Math.round(y));
  const box = (x,y,w,h,color) => { c.fillStyle = color; c.fillRect(x,y,w,h); };
  const ink = '#3a2438', bronze = '#a55939', gold = '#edb655', light = '#fff3ab';
  // Brass hanger and the stepped crown of the travelling canopy.
  box(-3,-53,6,18,ink);
  box(-1,-52,2,16,gold);
  box(-5,-57,10,9,ink);
  box(-3,-56,6,6,gold);
  box(-1,-55,2,3,bronze);
  box(-19,-31,38,31,'#163348');
  for (let d = 0; d < 5; d++) {
    const radius = 6 + 5 * d;
    box(-radius,-43+d*2,2*radius,3,ink);
    box(1-radius,-43+d*2,2*radius-2,2,d === 0 ? gold : '#157675');
    box(2-radius,-43+d*2,4,2,'#5bb2a0');
    box(radius-6,-43+d*2,4,2,'#19475a');
  }
  box(-29,-34,58,4,ink);
  box(-28,-34,56,2,gold);
  box(-15,-30,30,30,'#255263');
  for (const d of [-1,1]) {
    const post = d*20;
    box(post-3,-31,6,31,ink);
    box(post-2,-30,4,30,bronze);
    box(post-2,-30,2,30,gold);
    for (const h of [-29,-6]) box(post-3,h,6,3,light);
    // Tied vermilion curtains and an amber lantern on either side.
    for (let i=0;i<9;i++) {
      const width = 9-Math.min(i,8-i)*2;
      box(d<0?-17:17-width,-30+i*3,width,3,i===4 ? gold : '#bd4541');
    }
    box(d*26-1,-31,2,9,ink);
    box(d*26-3,-25,6,9,bronze);
    box(d*26-2,-24,4,6,light);
    box(d*26-1,-16,2,3,gold);
  }
  box(-25,0,50,5,ink);
  box(-24,0,48,2,gold);
  box(-20,3,40,2,bronze);
  box(-14,5,28,2,ink);
  c.restore();
}

// Peer poses are already interpolated by the room client. Match feet to the
// local track rather than broadcasting a second stream of carriage positions.
export function drawCityLifts(c, camera, player, peers = []) {
  c.save();
  for (const route of CITY_LIFTS) {
    const { lower, upper } = route;
    if (Math.max(lower.x,upper.x)+34 < camera.x || Math.min(lower.x,upper.x)-34 > camera.x+camera.width) continue;
    rails(c, route);
    const moving = [];
    if (player.cityLift?.route === route) moving.push(player);
    for (const peer of peers) {
      const t = (peer.x-lower.x)/(upper.x-lower.x);
      if (t <= .003 || t >= .997 || Math.abs(peer.y+peer.height-liftPoint(route,t).y)>3) continue;
      if (!moving.some(rider => Math.abs(rider.x-peer.x)<36)) moving.push(peer);
    }
    for (const stop of [lower,upper]) {
      if (!moving.some(rider => Math.abs(rider.x-stop.x)<58)) gondola(c,camera,stop.x,stop.y);
    }
    for (const rider of moving) gondola(c,camera,rider.x,rider.y+rider.height);
  }
  c.restore();
}
