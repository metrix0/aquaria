import { createWildChest } from './wild-chest.js';

// Hand-placed silhouettes with swimmable gaps. Coordinates are anchored to the
// original island, not screen pixels, so chunk boundaries and saves are stable.
const WEST = [
  [-213,'reef'],[-260,'ruin',0.8,2],[-241,'bones',.66,0],[-284,'kelp'],[-332,'ruin',1.45,0],
  [-390,'reef'],[-443,'bones',2.85,1],[-492,'ruin',1.1,2],[-550,'kelp'],[-602,'ruin',2.1,1],
  [-655,'bones',1.45,2],[-677,'reef'],[-750,'ruin',1.35,0],
  [-626,'sun-barque'],
];
const EAST = [
  [185,'reef'],[245,'ruin',0.8,2],[294,'belfry',3.1,1],[350,'kelp'],[408,'ruin',1.6,0],
  [465,'reef'],[518,'bones',1.8,0],[572,'ruin',1.15,1],[628,'kelp'],[682,'ruin',1.8,2],
  [738,'bones',3.2,1],[789,'reef'],[820,'ruin',1.35,0],
];
export const oceanVentColumns = Object.freeze([
  -178,-245,-320,-400,-480,-560,-640,-720,-780,
  200,265,335,405,475,545,615,685,755,825,
]);

export function oceanLandmarks({ groundAt, westExtension, tile }) {
  const result = [];
  for (const [side, sites] of [['west', WEST], ['east', EAST]]) {
    sites.forEach(([column, style, scale = 1, form], index) => {
      const id = 'ocean-' + side + '-' + index;
      const tx = column + westExtension;
      const radius = Math.ceil((style === 'belfry' ? 237 : style === 'bones' ? 205 : style === 'ruin' ? 158 : style === 'sun-barque' ? 170 : 125) * scale);
      const nominalHeight = (style === 'belfry' ? 224 : style === 'bones' ? 170 : style === 'ruin' ? 222 : 148) * scale;
      const extent = Math.ceil(radius / tile) + 2;
      const floorStart = tx - extent;
      const floorProfile = Array.from({length: extent * 2 + 1}, (_, i) => groundAt(floorStart + i) * tile);
      const x = (tx + .5) * tile;
      const y = groundAt(tx) * tile;
      const topY = Math.min(...floorProfile) - nominalHeight;
      const bottomY = Math.max(...floorProfile);
      result.push({ id, kind: 'ocean-landmark', style, variant: form ?? index % 3,
        x, y, radius, scale, height: y - topY, topY, bottomY,
        floorStart, floorProfile, tile });
      if (style === 'belfry') {
        const bellY = y - 83 * scale;
        result.push({ id:'leviathan-bell', kind:'leviathan-bell', name:'Drowned bell', prompt:'Ring the drowned bell', x, y:bellY,
          bounds:{x:x-32*scale,y:bellY-26*scale,width:64*scale,height:62*scale} });
        for (const [suffix, offset] of [['skull', 123], ['ribs', -77]]) {
          const cx=x+offset*scale;
          result.push(createWildChest({id:'leviathan-'+suffix+'-chest',name:'Leviathan wreck chest',
            x:cx,y:groundAt(Math.floor(cx/tile))*tile-8,lootTable:'sunken-ruins'}));
        }
      }
      if (style === 'ruin') {
        result.push(createWildChest({ id: id + '-chest', name: 'Sunken ruin chest',
          x, y: groundAt(tx) * tile - 8, lootTable: 'sunken-ruins' }));
      }
      // Harvestable kelp at the fringes of the scenery, kept away from chests.
      if (style === 'kelp' || style === 'reef') {
        for (const dx of [-5,-2,2,5]) {
          const kx = tx + dx, ty = groundAt(kx);
          result.push({id: id + '-kelp-' + dx, kind:'kelp', amount:1, tx:kx, ty,
            x:(kx + .5)*tile, y:ty*tile - 12});
        }
      }
    });
  }
  // Only fossils on the eastern trail: isolated teeth near the beach,
  // increasingly monumental vertebrae, tusks and broken ribs toward the skeleton.
  const fossilSites=[
    [117,'teeth',.55],[128,'splinters',.75],[143,'vertebrae',.92],
    [157,'rib',1.25],[173,'teeth',1.4],[196,'vertebrae',1.65],
    [218,'tusk',1.9],[237,'ribs',2.15],[258,'ribs',2.45],
  ];
  for (const [index,[column,variant,scale]] of fossilSites.entries()) {
    const tx=column+westExtension, radius=Math.ceil(85*scale), extent=Math.ceil(radius/tile)+2;
    const floorStart=tx-extent, floorProfile=Array.from({length:extent*2+1},(_,i)=>groundAt(floorStart+i)*tile);
    const y=groundAt(tx)*tile, topY=Math.min(...floorProfile)-106*scale;
    result.unshift({id:'east-fossil-'+index,kind:'ocean-landmark',style:'fossil-fragment',variant,seed:70+index,
      x:(tx+.5)*tile,y,scale,radius,topY,bottomY:Math.max(...floorProfile),height:y-topY,floorStart,floorProfile,tile});
  }
  // All scenery is rendered before loot, keeping the chest in the foreground.
  return result;
}
