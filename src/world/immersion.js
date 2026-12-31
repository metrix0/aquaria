import { TILE, WATER, WEST_EXTENSION, JUNGLE_ISLAND, groundAt, clamp, noise } from './generation.js';
import { inRootGrove, ROOT_GROVE } from './island-cave.js';
import { tileAt, waterTileAt } from '../world.js';

const tau = 2 * Math.PI;

// The rain clock remains authoritative for strikes and sailing. Rain curtains
// and their shadows move through the weather window in world coordinates.
export function rainDensity(x, front) {
  if (!front) return 1;
  const phase = (x - front.center) * tau / 1430;
  return .28 + .72 * clamp(.48 + .65 * Math.cos(phase) + .16 * Math.sin(phase*3), 0, 1);
}

export function currentAt(x, y, time) {
  return .72 * Math.sin(time * .73 + y * .032 + x * .004)
    + .28 * Math.sin(time * 1.37 - x * .019 + y * .015);
}

const spacing = 222;
const speed = 7;
function cloudCenter(i, time) {
  return i * spacing + time * speed + noise(i, 813) * 104;
}

// The nearer bank casts a soft shadow, with a small offset away from the sun.
export function cloudShade(x, time, conditions) {
  const sun = conditions.night ? 0 : (conditions.skyProgress ?? .5);
  const projection = x - (sun - .5) * 132;
  const i = Math.floor((projection - time*speed) / spacing);
  let coverage = 0;
  for (let k = i-1; k <= i+1; k++) {
    const distance = Math.abs(projection - cloudCenter(k, time));
    const radius = 72 + 62 * noise(k, 814);
    if (distance < radius) coverage = Math.max(coverage, (1 - (distance/radius)**2)**2);
  }
  const front = (conditions.front?.cover ?? conditions.rain ?? 0) * rainDensity(x, conditions.front);
  const daylight = 1 - (conditions.darkness ?? 0);
  const mood = conditions.dayAtmosphere ?? conditions.atmosphere;
  const density = mood === 'sunny' ? .4 : mood === 'cloudy' ? 1.3 : 1;
  return daylight * (coverage * density * .115 + front * .19);
}

export function drawSkyBanks(ctx, rect, camera, surface, time, conditions) {
  const { darkness, rain, dayAtmosphere, front } = conditions;
  const reach = front?.cover ?? rain;
  const wind = camera.x - time * speed;
  ctx.save();
  if (reach > 0) {
    const bank = ctx.createLinearGradient(0, camera.insetY ?? 0, 0, surface);
    bank.addColorStop(0, '#172842bd');
    bank.addColorStop(.72, '#4055726a');
    bank.addColorStop(1, '#788b9f1f');
    ctx.fillStyle = bank;
    ctx.globalAlpha = reach * (.6 + .4 * rainDensity(camera.x + camera.width/2, front));
    ctx.fillRect(0,0,camera.width,surface);
  }
  // Backlit stepped banks. Derive the crest from overlapping lobes, then
  // draw each column once to avoid seams where translucent shapes overlap.
  for (let i = Math.floor(wind / spacing) - 1; i <= Math.ceil((wind+camera.width)/spacing); i++) {
    const wx = cloudCenter(i, time);
    const cx = wx - camera.x;
    const radius = 72 + 62 * noise(i, 814);
    const y = Math.round(surface - 80 - noise(i, 815) * 108);
    if (cx+radius < 0 || cx-radius > camera.width || y < 0 || y > camera.height+90) continue;
    const storm = reach * rainDensity(wx, front);
    const height = 13 + noise(i, 816) * 22 + storm * 44;
    const shade = Math.max(darkness, storm*.76);
    const base = `rgb(${193-155*shade},${218-167*shade},${224-143*shade})`;
    const rim = `rgb(${255-108*darkness},${246-93*darkness},${223-35*darkness})`;
    const opacity = (dayAtmosphere === 'sunny' ? .21 + .18 * darkness : .39) + storm*.47;
    const lean = noise(i, 817)*.62-.31;
    const lobes = Array.from({length:5}, (_,k) => ({
      center: (k-2)*.37 + (k===2 ? lean : noise(i,k,819)*.18-.09),
      rise: k===2 ? 1 : .36 + noise(i,k,820)*.47,
      span: .19 + noise(i,k,821)*.19,
    }));
    const step = 5;
    for (let dx = -Math.floor(radius/step)*step; dx < radius; dx += step) {
      const t = dx/radius;
      let peak = 0;
      for (const lobe of lobes) {
        const d = (t-lobe.center)/lobe.span;
        if (Math.abs(d)<1) peak = Math.max(peak,lobe.rise*Math.sqrt(1-d*d));
      }
      const h = Math.round((1-t**4)*(.18 + .82*peak + noise(i, dx, 818)*.055)*height/2)*2;
      if (h < 2) continue;
      const x = Math.round(cx)+dx;
      ctx.globalAlpha = opacity;
      const skirt = Math.round((1-t*t)*(2+2*Math.cos(i+dx*.09)));
      rect(x, y-h, step, h+skirt, base);
      ctx.globalAlpha = opacity * (1-storm*.76);
      rect(x, y-h, step, Math.min(h, 2+Math.floor(h*.13)), rim);
      ctx.globalAlpha = opacity*.6;
      rect(x, y-Math.ceil(h*.23), step, Math.ceil(h*.23)+skirt, '#425575');
    }
  }
  // After a shower, a brief rainbow or pale moonbow appears opposite the sun.
  if (front?.bow > 0) {
    ctx.beginPath();
    ctx.rect(0, 0, camera.width, surface);
    ctx.clip();
    const x = (camera.inset ?? 0) + (camera.viewWidth ?? camera.width) * (.25 + (conditions.skyProgress ?? .5)*.5);
    const radius = 147;
    ctx.globalAlpha = front.bow * (darkness > .5 ? .12 : .21);
    const colors = darkness > .5 ? ['#d3e5fb','#d5feff','#a4aeeb'] :
      ['#ffa67c','#ffdd82','#e7f599','#89efc0','#87d5ff','#b7a4ea'];
    ctx.lineWidth = 3;
    for (const [i, color] of colors.entries()) {
      ctx.strokeStyle = color;
      ctx.beginPath();
      ctx.arc(x, surface+34, radius-i*3, Math.PI, tau);
      ctx.stroke();
    }
  }
  ctx.restore();
}

// Short, independent events in the grove, canopy and open sea. A cell never
// changes identity when the viewport pans or the player changes zoom.
export function drawBiomeEvents(ctx, rect, world, camera, time, seed) {
  if (world.grid) return;
  const cycle = Math.floor(time/48);
  const phase = time/48-cycle;
  const cell = 64;
  ctx.save();
  for (let i=Math.floor((camera.x-40)/cell); i<=(camera.x+camera.width+40)/cell; i++) {
    const column = i*cell/TILE-WEST_EXTENSION;
    const jungle = Math.abs(column-JUNGLE_ISLAND.center) < JUNGLE_ISLAND.halfWidth;
    const zone = jungle ? 1 : Math.abs(column-ROOT_GROVE.column)<ROOT_GROVE.radius ? 2 : 3;
    const start = noise(cycle, zone, seed+902)*.56;
    const progress = (phase-start)/.44;
    if (progress <= 0 || progress >= 1) continue;
    const weight = Math.sin(progress*Math.PI)**2;
    for (let j=Math.floor(camera.y/cell)-1; j<=(camera.y+camera.height)/cell+1; j++) {
      const n = noise(i,j,seed+903);
      const age = (time*(.09+n*.09)+n*13)%1;
      const y0 = (j+n)*cell, x0 = (i+noise(i,j,seed+904))*cell;
      const underwater = y0 > WATER && waterTileAt(world, Math.floor(x0/TILE), Math.floor(y0/TILE));
      const x = x0 + (underwater ? currentAt(x0,y0,time)*28 : Math.sin(age*tau+n*21)*15);
      const y = y0 + (jungle && !underwater ? 1 : -1) * (age-.5)*62;
      const tx = Math.floor(x/TILE), ty = Math.floor(y/TILE);
      if (tileAt(world,tx,ty)) continue;
      ctx.globalAlpha = weight*Math.sin(age*Math.PI);
      if (underwater && waterTileAt(world,tx,ty)) {
        // A passing tide of luminous plankton.
        rect(x-3,y-2,7,5,'#55e7ff21');
        rect(x-1,y-1,3,3,'#34efdc77');
        rect(x,y,1,1,'#d2fff7');
        rect(x+5,y-3,1,1,'#93ffea');
      } else if (jungle && ty < groundAt(tx) && y < WATER) {
        rect(x,y,3,1,'#e79988');
        rect(x+Math.round(1+Math.sin(time*4+n*6)),y-1,2,1,'#ffdeaf');
      } else if (inRootGrove(tx-WEST_EXTENSION,ty)) {
        rect(x-4,y-3,9,7,'#ffc25c21');
        rect(x-2,y-1,5,3,'#ffb74562');
        rect(x,y-1,1,3,'#fff4ac');
        rect(x-1,y,3,1,'#fff4ac');
      }
    }
  }
  ctx.restore();
}
