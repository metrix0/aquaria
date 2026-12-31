import { CITY_COLS } from './world/marble-city.js';
import { noise, TILE } from './world/generation.js';
import { box, medallion } from './desert-city-art.js';

// Each plane has its own fixed coordinate system. Move the plane as a unit,
// including its lights. Only the long, high clouds drift independently.
function band(c, width, offset, spacing, draw) {
  const origin = Math.round(offset);
  const first = Math.floor(-origin / spacing) - 1;
  const last = Math.ceil((width - origin) / spacing) + 1;
  for (let i = first; i <= last; i++) draw(origin + spacing * i, i);
}

function tint(day, night, dark) {
  const mix = shift => {
    const a = day >> shift & 255;
    return Math.round(a + dark * ((night >> shift & 255) - a));
  };
  return `rgb(${mix(16)},${mix(8)},${mix(0)})`;
}

function firmament(c, width, height, east, high, t, dark) {
  const horizon = Math.round(height / 2 + high * .048);
  const sky = c.createLinearGradient(0, horizon - 310, 0, horizon + 50);
  sky.addColorStop(0, tint(0x238abd, 0x0b1535, dark));
  sky.addColorStop(.44, tint(0x83d8e6, 0x203664, dark));
  sky.addColorStop(.81, tint(0xffebbe, 0x795684, dark));
  sky.addColorStop(1, tint(0xffc584, 0xed936b, dark));
  box(c, -24, -24, width + 48, height + 48, sky);

  if (dark) {
    band(c, width, width / 2 - east * .007, 108, (x, i) => {
      for (let j = 0; j < 18; j++) {
        const a = x + noise(i,j,1)*108, b = horizon - noise(i,j,2)*430 - 48;
        c.globalAlpha = dark * (.48 + .26 * Math.sin(t + i*7 + j));
        box(c,a,b,1,1,'#fffaff');
        if (j === 0) {
          box(c,a-1,b,3,1,'#bbfaff');
          box(c,a,b-2,1,5,'#ffffe1');
        }
      }
    });
    c.globalAlpha = 1;
  }

  const x = Math.round(width / 2 - east * .014 + Math.min(104,width * .17)), y = horizon - 148;
  const halo = c.createRadialGradient(x,y,19,x,y,112);
  halo.addColorStop(0, tint(0xffeca5,0x9bd7ff,dark));
  halo.addColorStop(1, '#fff2ab00');
  c.globalAlpha = .75 - dark * .43;
  box(c,x-112,y-112,224,224,halo);
  c.globalAlpha = 1;
  medallion(c,x,y,23,tint(0xfff7be,0xa3d2eb,dark));
  medallion(c,x,y,21,tint(0xfffee8,0xe5f7ff,dark));
  if (dark) {
    c.globalAlpha = dark * .58;
    medallion(c,x-5,y-5,16,'#7d9ccf');
  }

  c.globalAlpha = .72 - dark * .43;
  const cloud = tint(0xfffce6,0x5a6ca0,dark);
  const glow = tint(0xffe3ae,0xc999ac,dark);
  band(c,width,width / 2 - east * .038 + t * 2.7,194,(a,i) => {
    const b = horizon - 90 - Math.floor(noise(i,41)*145);
    box(c,a,b,91,3,cloud);
    box(c,a+24,b-3,48,3,cloud);
    box(c,a+31,b-6,19,3,cloud);
    box(c,a+43,b+3,75,2,glow);
    box(c,a+122,b+3,11,2,glow);
    box(c,a+79,b+12,64,1,cloud);
  });
  c.globalAlpha = 1;
}

// A stepped contour keeps the ridges crisp while scrolling. Sample in
// landscape coordinates, so the peaks cannot shift during a resize or zoom.
function ridge(c, width, height, origin, base, color, profile) {
  const left = Math.round(origin);
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(-24, height+24);
  for (let u = Math.floor((-24-left)/4)*4; u < width+24-left; u+=4) {
    const y = Math.round(base + profile(u));
    c.lineTo(left+u, y);
    c.lineTo(left+u+4, y);
  }
  c.lineTo(width+24, height+24);
  c.fill();
}

function terraces(c, width, height, east, high, dark) {
  const mid = width/2, horizon = height/2;
  ridge(c,width,height,mid-east*.067,horizon+high*.058-25,tint(0xe5b392,0x534c77,dark),
    u => 27*Math.sin(u*.011) - 35*Math.abs(Math.sin(u*.027)) + 3*noise(u,45));
  ridge(c,width,height,mid-east*.096,horizon+high*.082-8,tint(0xffcf93,0x65557b,dark),
    u => 17*Math.cos(u*.019) - 11*Math.sin(u*.011));

  const stone = tint(0xe5a67e,0x423f6a,dark), shade = tint(0xd79279,0x30365f,dark);
  const cap = tint(0xffd59b,0x74658a,dark), slit = tint(0xcb8a70,0xffbf76,dark);
  const street = Math.round(horizon + high*.112 + 49);
  band(c,width,mid-east*.158,38,(x,i) => {
    const y = street - Math.round(20 + 47*noise(i,82) + 12*Math.cos(i*.48));
    if (i%5 === 0) {
      const top = y - 36 - Math.floor(36 * noise(i,83));
      box(c,x+4,top,12,y-top,stone);
      box(c,x+11,top,5,y-top,shade);
      box(c,x+1,top+8,18,4,shade);
      box(c,x+1,top+8,18,1,cap);
      medallion(c,x+10,top,6,stone);
      box(c,x+10,top-16,1,11,cap);
      box(c,x+9,top-13,3,3,cap);
    } else if (noise(i,84)>.62) {
      medallion(c,x+19,y,16,shade);
      medallion(c,x+16,y-2,13,stone);
      box(c,x+19,y-22,1,8,cap);
    }
    box(c,x,y,38,street-y+15,stone);
    box(c,x+26,y,12,street-y+15,shade);
    box(c,x-1,y,40,2,cap);
    for (let k=0;k<4;k++) {
      if (noise(i,k,85)>.53) box(c,x+4+k*6,y+6,2,4,slit);
    }
  });
  const slope = c.createLinearGradient(0,street-20,0,street+133);
  slope.addColorStop(0,tint(0xd48868,0x2e345a,dark));
  slope.addColorStop(1,tint(0xf8c087,0x645275,dark));
  ridge(c,width,height,mid-east*.206,street-13,slope,
    u => 11*Math.sin(u*.018) + 8*Math.cos(u*.039));

  // Nearest roofline catches the light in the gaps between the stairways.
  const lower = Math.round(horizon + high*.163 + 149);
  const clay = tint(0xb97062,0x232946,dark), trim = tint(0xe8a877,0x595074,dark);
  const window = tint(0x985d59,0xffb669,dark);
  band(c,width,mid-east*.252,68,(x,i) => {
    const y = lower - Math.round(63*noise(i,22));
    const base = Math.max(0,height-y+24);
    if (y > height+56) return;
    if (noise(i,19) > .56) {
      medallion(c,x+34,y,23,clay);
      box(c,x+34,y-31,1,9,trim);
    }
    box(c,x,y,68,base,clay);
    box(c,x,y,68,3,trim);
    box(c,x,y+4,68,2,shade);
    for (let k=0;k<5;k++) {
      if (noise(i,k,56) > .62) box(c,x+8+k*12,y+12,4,9,window);
      else box(c,x+8+k*12,y+12,4,9,shade);
    }
  });
}

export function drawMarbleSky(c, camera, time, darkness = 0) {
  const {width, height} = camera;
  const east = camera.x + width/2 - CITY_COLS*TILE/2;
  const high = 1240 - camera.y - height/2;
  c.save();
  firmament(c,width,height,east,high,time,darkness);
  terraces(c,width,height,east,high,darkness);
  c.restore();
}
