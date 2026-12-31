// All chart coordinates are relative to the original island, including negative
// longitudes. Keep extension chunk-aligned to leave the old geology unchanged.
export const GREEN_WATER_START = 998;
export const WEST_EXPANSION = 4480;
export const DESERT = Object.freeze({ west: -5120, east: -3940, city: -4280, market: -4267, wreck: -4080 });
export const PYRAMIDS = [-4888, -4610];
export const OASES = [-5014, -4736, -4456, -4175];
export const DESERT_CLIMBS = [
  ...PYRAMIDS.flatMap(x => [[x-32,35,55,'rope'], [x-27,35,55,'rope'], [x+39,7,55,'ladder']]),
  [DESERT.wreck+32,8,32,'rope'],
];
export const ISLETS = [-1610, -3210];
export const TRAPS = PYRAMIDS.flatMap(x => [[x-22,36],[x-15,36]]);
export const clamp01 = t => Math.min(1,Math.max(0,t));
export function ease(t) { t=clamp01(t); return t*t*(3-2*t); }

export function seaWeight(col) {
  // Eastern transition to green starts at +998. Do not recolor that water.
  if (col > 880 && col < GREEN_WATER_START) return ease((col-880)/32)*ease((GREEN_WATER_START-col)/37);
  if (col >= -970 || col <= DESERT.east) return 0;
  let t = ease((-970-col)/210)*ease((col-DESERT.east)/250);
  for (const x of ISLETS) t *= ease((Math.abs(x-col)-12)/95);
  return t;
}
export function abyssWeight(col) {
  return ease((-1740-col)/390)*ease((col+3070)/350);
}
export function onDesert(col) { return col >= DESERT.west && col <= DESERT.east; }
export function desertFloor(col) {
  const coast = Math.min(col-DESERT.west, DESERT.east-col);
  if (coast < 0) return Math.round(15 - coast*.68);
  if (coast < 32) return Math.round(15 - coast*.25);
  const dune = Math.round(7+3*Math.sin(col/13)+2*Math.cos(col/5)+2*Math.sin(col/29));
  for (const [x,span] of [[DESERT.city,62],[DESERT.wreck,42],...PYRAMIDS.map(x=>[x,48])]) {
    const d = Math.abs(col-x);
    if (d <= span+18) return Math.round(8+(dune-8)*ease((d-span)/18));
  }
  for (const x of OASES) {
    const d = Math.abs(col-x);
    if (d <= 34) return Math.round(20+(dune-20)*ease((d-4)/30));
  }
  return dune;
}
export function westernFloor(col) {
  if (col < DESERT.west) return Math.min(desertFloor(col), Math.round(92+6*Math.sin(col*.06)));
  if (onDesert(col)) return desertFloor(col);
  for (const x of ISLETS) {
    const d = Math.abs(col-x);
    if (d < 96) return Math.round(18+Math.max(0,d-6)*.54+104*ease((d-10)/86));
  }
  const ridge = 8*Math.sin(col*.036)+5*Math.sin(col*.083)+12*Math.cos(col*.009);
  const depth = Math.round(162+ridge+103*abyssWeight(col));
  const shelf = 115+3*Math.sin((-108-col)*.12);
  return Math.min(desertFloor(col), Math.round(shelf+(depth-shelf)*ease((-970-col)/240)));
}

// Dry stairs lead to the reliquary. A gallery below the stairs connects
// both wells, with another way out to the surface on the east side.
// 0 = rock, 1 = dry chamber, 2 = flooded chamber.
export function desertCavity(x,y) {
  if (y<8 || y>66) return 0;
  for (const base of PYRAMIDS) {
    const u=x-base;
    if (u < -45 || u > 50) continue;
    if (u>=-10 && u<=21) {
      const stair=8+Math.min(28,Math.max(0,19-u));
      if (y>=stair-6 && y<stair) return 1;
    }
    if (u>=-37 && u<=-9 && y>=24+Math.floor(Math.abs(u+23)/4) && y<36) return 1;
    if (u>=-32 && u<=-27 && y>=36 && y<61) return y>46?2:1;
    if (u>=39 && u<=41 && y<56) return y>=47 ? 2 : 1;
    if (u>=-26 && u<39 && y<44) {
      if (y>=39) return 1;
      if (u>=6 && u<=36) {
        const d = Math.abs(u-21);
        const ceiling = base===PYRAMIDS[0]
          ? 22 + Math.floor(d*d/15)
          : 24 + Math.floor(d*d/21 + Math.sin(u*.8)*2 + Math.cos(u*.4));
        if (y>=ceiling) return 1;
      }
    }
    // A breathable pocket breaks up the swim between the wells.
    if (Math.abs(u)<=6 && y>=46+Math.floor(u*u/12) && y<55) return y>=50 ? 2 : 1;
    if (u>=-45 && u<=42 && y>=52+Math.floor(2*Math.sin(u*.26)) && y<=64+Math.round(2*Math.cos(u*.2))) return 2;
  }
  // The hull rests in an old limestone pocket, with a natural entrance on the bow.
  const u=x-DESERT.wreck;
  if (Math.abs(u)<=35 && y>=14+Math.floor((u/14)**2) && y<39-Math.floor((u/14)**2)) return 1;
  if (u>=32 && u<=35 && y<26 && y>=8) return 1;
  return 0;
}
export const desertCaches = [
  ['sun-quay','Harbor jar',-3964,desertFloor(-3964),'ancient-coins',4],
  ['lost-keel','Admiral’s strongbox',DESERT.wreck,39,'ancient-coins',12],
  ['sun-market','Caravan chest',DESERT.city-62,8,'ancient-coins',5],
  ...PYRAMIDS.flatMap((x,i)=>[
    ['gold-tomb-'+i,'Royal reliquary',x-34,36,'ancient-coins',14],
    ['underwell-'+i,'Cistern cache',x+30,65+Math.round(2*Math.cos(6)),'cobalt',2],
  ]),
  ...ISLETS.map((x,i)=>['castaway-'+i,'Driftwood crate',x,18,'wood',10]),
];
