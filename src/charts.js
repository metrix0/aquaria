// A rolled chart can be traded. Once read it becomes a permanent page.
// Discovery order is shared by all saves of the same expedition.
export const MAP_ID = 'treasure-map';
export const SITES = [
  ['The Gull',-1240], ['North Star',-1865], ['Three Suns',950], ['The Scarab',-4530,true],
  ['Fallen Crown',-2230], ['Deep Lantern',-2530], ['Moonwake',-2910], ['Kite Rock',-4023,true],
  ['The Albatross',-3450], ['Silent Reef',-3770], ['Last Well',-5070,true],
  ['Old Anchor',-1480], ['Stormglass',-2740], ['The Maw',-2060], ['The Compass',-3650],
].map(([name,column,land=false],i)=>({ name,column,land,id:'cache-chart-'+i, index:i }));
export const MAP_CHANCE = .16;
export function mapDrop(item,seed) {
  if (item.treasure || item.id==='kraken-chest') return null;
  let n=seed>>>0;
  for(const ch of item.id) n=Math.imul(n^ch.charCodeAt(0),16777619);
  n=Math.imul(n^(n>>>16),0x45d9f3b);
  return (n>>>0)/4294967296<MAP_CHANCE ? {id:MAP_ID,count:1}:null;
}
export function mapFixtures(origin,tile,groundAt) {
  return SITES.map(site=>{
    const tx=site.column+origin, floor=groundAt(tx), ty=floor+(site.land?2:0);
    return { kind:'chest',id:site.id,name:site.name,lootArea:site.land?'Desert caches':'Sunken treasure',
      treasure:site, tx,ty, floor,x:(tx+.5)*tile,y:(ty+.5)*tile,
      loot:{id:'ancient-coins',count:6+site.index%6},
      bonusLoot:[{id:site.index%2?'cobalt':'iron',count:2},{id:'kelp-dressing',count:2}] };
  });
}
export function readChart(game) {
  const world=game.worlds?.overworld ?? game.world;
  const n=world.charts||0;
  if (n>=SITES.length || !game.inventory.count(MAP_ID)) return null;
  game.inventory.spend(MAP_ID,1);
  world.charts=n+1;
  game.dirty=true;
  return SITES[n];
}
export const WARES = [
  [MAP_ID,1,7],['kelp-dressing',3,3],['glowshroom-torch',2,4],['rope-bundle',4,4],
  ['cobalt',2,9],['breath-flask',1,24],['raft-reclaimer',1,32],
];
export function trade(game,index) {
  const vendor=game.world.items.find(o=>o.id==='marble-market');
  if (!vendor || game.player.downed || Math.hypot(game.player.x-vendor.x,game.player.y+game.player.height/2-vendor.y)>=35) return 'Too far from the stall.';
  if (!Number.isInteger(index) || !WARES[index]) return 'Unavailable.';
  const [id,count,cost]=WARES[index];
  const inv=game.inventory;
  if (inv.count('ancient-coins')<cost) return 'Not enough coins.';
  if (!inv.canAdd(id,count)) return 'Backpack full.';
  if (!inv.add(id,count)) return 'Backpack full.';
  inv.spend('ancient-coins',cost);
  game.dirty=true;
  return null;
}
