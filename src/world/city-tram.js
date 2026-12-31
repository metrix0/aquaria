import { TILE, clamp } from './generation.js';
import { cityFloor } from './marble-city.js';

// Each pair is a mast's tile and the height of the passing cabin above
// the street. A lone tile is a station. Keep the cables, car and map on
// one survey, including the return trip in the opposite direction.
function line(name, survey) {
  const supports = survey.map(([tx, height = 0]) => {
    const floor = cityFloor(tx);
    return { tx, floor, x: (tx + .5)*TILE, y: (floor-height)*TILE, station: !height };
  });
  const stops = supports.filter(point => point.station);
  const [lower, , upper] = stops;
  const spans = supports.slice(1).map((b, i) => {
    const a = supports[i];
    // Ease into the crown at the top of each climb. The long cable runs
    // between towers bow slightly under their own weight.
    const controlY = a.station ? b.y : b.station ? a.y : (a.y+b.y)/2 + Math.abs(b.x-a.x)*.045;
    return { a, b, controlY };
  });
  return { name, lower, upper, stops, supports, spans };
}

export const CITY_LIFTS = [
  line('garden', [
    [32], [55,16], [79,14], [120,14], [129,12], [147],
    [165,16], [185,15], [211,13], [244,15], [263,11], [281],
  ]),
  line('tailor', [
    [560], [543,12], [526,14], [487,14], [478,16], [460],
    [442,16], [424,15], [397,14], [362,15], [348,13], [326],
  ]),
];

export function cableY(route, x) {
  const { a, b, controlY } = route.spans.find(({a,b}) => (x-a.x)*(x-b.x) <= 0);
  const t = (x-a.x)/(b.x-a.x);
  return (1-t)*(1-t)*a.y + 2*t*(1-t)*controlY + t*t*b.y;
}

export function liftPoint(route, progress) {
  const x = route.lower.x + (route.upper.x-route.lower.x)*clamp(progress, 0, 1);
  return { x, y: cableY(route, x) };
}

export function cityLiftItem(player) {
  if (player.downed || player.flightOrigin) return;
  const ride = player.cityLift;
  if (ride) {
    // Debounce boarding. On a through journey ring once to get off at
    // the intermediate station. The normal interact button works on touch.
    if (ride.index === 1 || ride.elapsed < .35 || ride.requestStop) return;
    return {
      kind: 'city-lift', x: player.x, y: player.y+player.height-12,
      requestStop: true, prompt: 'Stop at the ' + ride.route.name,
    };
  }
  for (const route of CITY_LIFTS) {
    const index = route.stops.findIndex(stop => Math.abs(stop.x-player.x) <= 2.5*TILE &&
      Math.abs(stop.y-player.y-player.height) < TILE);
    if (index === -1) continue;
    // At a neighbourhood platform turn to face the desired terminus.
    const uphill = Math.sign(route.upper.x-route.lower.x);
    const step = index === 1 ? (player.facing === uphill ? 1 : -1) : 1-index;
    const stop = route.stops[index];
    const destination = step === 1 ? 'palace' : 'gates';
    const arrow = step*uphill > 0 ? ' →' : ' ←';
    return {
      ...stop, y: stop.y-12, kind: 'city-lift', route, index, step,
      prompt: 'Ride to the ' + destination + (index === 1 ? arrow : ''),
    };
  }
}

export function boardCityLift(player) {
  const item = cityLiftItem(player);
  if (!item) return false;
  if (item.requestStop) {
    player.cityLift.requestStop = true;
    return true;
  }
  const { route, index, step } = item;
  player.cityLift = { route, index, step, elapsed: 0 };
  player.x = item.x;
  player.y = item.floor*TILE - player.height;
  player.hook = player.climb = null;
  player.dx = player.dy = player.fallDistance = player.momentum = 0;
  player.grounded = false;
  return true;
}

export function stepCityLift(player, dt) {
  const ride = player.cityLift;
  const { route, step } = ride;
  ride.elapsed += dt;
  // Ease into each station even on a through service. Carry the unused
  // frame time over to the second leg to keep both directions in sync.
  while (player.cityLift) {
    const a = route.stops[ride.index], b = route.stops[ride.index+step];
    const duration = Math.abs(b.x-a.x)/(32*TILE);
    const t = Math.min(1, ride.elapsed/duration);
    player.x = a.x + (b.x-a.x)*t*t*(3-2*t);
    player.y = cableY(route, player.x) - player.height;
    player.dx = player.dy = player.fallDistance = 0;
    player.facing = Math.sign(b.x-a.x);
    if (t < 1) return;
    ride.index += step;
    ride.elapsed -= duration;
    if (ride.index !== 1 || ride.requestStop) {
      player.grounded = true;
      player.cityLift = null;
    }
  }
}
