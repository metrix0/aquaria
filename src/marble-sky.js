import { CITY_COLS } from './world/marble-city.js';
import { noise, TILE } from './world/generation.js';
import { box, medallion } from './desert-city-art.js';

// Each plane has its own fixed coordinate system. Move the plane as a unit,
// so rims, reflections and vegetation remain attached while riding the tram.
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

  const x = Math.round(width / 2 - east * .014 + 93), y = horizon - 144;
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

// The mesa crowns are cut in steps, with softer, scree-covered slopes
// beneath. Heights and widths are fixed in the desert's coordinate space.
const outcrops = [
  [-769,36,51], [-614,50,93], [-543,15,66], [-362,28,46], [-302,20,51],
  [-103,46,78], [-27,17,108], [14,12,86], [136,34,35],
  [324,16,56], [391,43,93], [452,22,74], [658,57,61], [763,18,42],
];

function mesas(c, left, base, width, dark) {
  const rock = tint(0xe7a384,0x514777,dark), cap = tint(0xffd9a2,0x78658f,dark);
  const shade = tint(0xd59079,0x393960,dark), seam = tint(0xf6b783,0x67537e,dark);
  // The low shelf is continuous under the broken upper cliffs, so a
  // passing dune cannot reveal a gap at the foot of an isolated butte.
  ridge(c,width,base+70,left,base-7,shade, u => 5*Math.sin(u*.027));
  for (const [u,r,h] of outcrops) {
    const x = left + u, top = base - h;
    if (x+r+78<0 || x-r-78>width) continue;
    for (let i=0;i<h;i+=3) {
      const spread = Math.floor(i/13)*2 + Math.max(0, i-h*.55)*1.27;
      const rim = i<6 ? 3 : 0;
      const a = Math.round(x-r-spread-rim + 2*noise(u,i));
      const b = Math.round(x+r+spread+rim - 2*noise(u,i,8));
      const face = Math.round(x+r*.24 + (i%18<6 ? 2 : 0) + spread*.33);
      box(c,a,top+i,face-a,3,i===0 ? cap : i%27===6 ? seam : rock);
      box(c,face,top+i,b-face,3,i===0 ? seam : shade);
    }
  }
}

function oasis(c, left, base, width, height, t, dark) {
  const water = c.createLinearGradient(0,base,0,base+35);
  water.addColorStop(0,tint(0xbee1c7,0x5e6481,dark));
  water.addColorStop(1,tint(0x6cb9ba,0x283954,dark));
  box(c,-24,base,width+48,Math.max(0,height+24-base),water);
  const light = tint(0xfff0c6,0x9396ba,dark);
  for (let i=Math.floor((-left-45)/18);i<=(width-left+18)/18;i++) {
    const x = left+i*18, phase = i*1.8+t*1.5;
    box(c,x,base+2+noise(i,86)*22,9+6*Math.cos(phase),1,light);
  }
  const frond = tint(0x778e79,0x272c4b,dark), trunk = tint(0xab7863,0x30294a,dark);
  for (const [u,h,lean] of [[-940,34,-1],[-909,42,1],[-563,23,1],[-137,26,-1],[-114,39,1],
                             [207,18,1],[493,34,-1],[519,22,1],[865,29,1]]) {
    const x = left+u;
    if (x < -26 || x > width+26) continue;
    for(let i=0;i<h;i+=2) box(c,x+lean*i*.2,base-h+i,3,3,trunk);
    for(let k=-2;k<=2;k++) {
      for(let j=0;j<8;j++) box(c,x+k*j,base-h-8*Math.sin(j*.35)+j*(Math.abs(k)-1),4,3,frond);
    }
    box(c,x-8,base-2,18,3,frond);
    box(c,x-5,base+2,11,1,light);
  }
}

function desert(c, width, height, east, high, t, dark) {
  const mid = width/2, horizon = height/2;
  ridge(c,width,height,mid-east*.063,horizon+high*.063-36,tint(0xf3c397,0x665383,dark),
    u => 16*Math.sin(u*.019) - 25*Math.abs(Math.sin(u*.026)) + 4*noise(u,45));
  mesas(c,Math.round(mid-east*.114),Math.round(horizon+high*.114+4),width,dark);
  ridge(c,width,height,mid-east*.149,horizon+high*.149-8,tint(0xffce8d,0x65537b,dark),
    u => 9*Math.cos(u*.018) - 12*Math.sin(u*.024));

  const shore = Math.round(horizon+high*.19+24);
  ridge(c,width,height,mid-east*.19,shore-13,tint(0xdf9462,0x413b61,dark),
    u => -12*Math.cos(u*.022)-6*Math.sin(u*.017));
  oasis(c,Math.round(mid-east*.19),shore,width,height,t,dark);
  const slope = c.createLinearGradient(0,shore,0,shore+96);
  slope.addColorStop(0,tint(0xffcb80,0x55436a,dark));
  slope.addColorStop(1,tint(0xc57458,0x272745,dark));
  ridge(c,width,height,mid-east*.254,horizon+high*.254+42,slope,
    u => 10*Math.sin(u*.025) + 6*Math.cos(u*.043));
  ridge(c,width,height,mid-east*.31,horizon+high*.31+74,tint(0xd88858,0x252944,dark),
    u => 18*Math.sin(u*.015) - 24*Math.cos(u*.021));
}

export function drawMarbleSky(c, camera, time, darkness = 0) {
  const {width, height} = camera;
  const east = camera.x + width/2 - CITY_COLS*TILE/2;
  const high = 102*TILE - camera.y - height/2;
  c.save();
  firmament(c,width,height,east,high,time,darkness);
  desert(c,width,height,east,high,time,darkness);
  c.restore();
}
