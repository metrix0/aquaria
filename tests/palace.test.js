import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, nearestItem, stepGame, transitionZone } from '../src/gameplay/simulation.js';
import { palaceItem, ringPalaceChime } from '../src/gameplay/palace.js';
import { MARBLE_CITY_ZONE, CITY_SHOPS, CITY_COLS, cityStreetY } from '../src/world/marble-city.js';
import { TILE } from '../src/world/generation.js';
import { buyCityOffer } from '../src/city-shops.js';
import { encodeSave, decodeSave } from '../src/save.js';

test('anyone can ring the chime and a pair of defeated guardians unlocks a permanent silk', () => {
  let game = createGame();
  const x = CITY_COLS*TILE/2;
  function stand(tx) {
    const p = game.player;
    Object.assign(p, { x:tx, y:cityStreetY(tx)-p.height, grounded:true });
  }
  const wear = () => buyCityOffer(game,game.world.items.find(item=>item.shop==='tailor'),'eclipse');
  stand(x);
  assert.equal(ringPalaceChime(game),false);
  transitionZone(game,MARBLE_CITY_ZONE);
  assert.equal(palaceItem(game),undefined);
  const tailorX = CITY_SHOPS.find(s=>s.shop==='tailor').x;
  stand(tailorX);
  assert.equal(wear(),'Unavailable.');
  stand(x);
  game.worlds.overworld.harvested.add('pyramid-lotus');
  assert.equal(nearestItem(game)?.kind,'palace-chime');
  assert.ok(ringPalaceChime(game));
  assert.equal(ringPalaceChime(game),false);
  assert.deepEqual(game.progress.cityOutfits,[]);
  for(let i=0;i<365;i++) stepGame(game,{},1/30);
  game.worlds.overworld.harvested.add('pyramid-sun');
  game = createGame(decodeSave(encodeSave(game)));
  assert.ok(ringPalaceChime(game));
  stand(tailorX);
  assert.equal(wear(),null);
  game = createGame(decodeSave(encodeSave(game)));
  assert.equal(game.player.appearance.outfit,4);
  stand(x);
  assert.ok(ringPalaceChime(game));
  assert.deepEqual(game.progress.cityOutfits,[4]);
});
