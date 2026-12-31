import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, nearestItem, stepGame, transitionZone } from '../src/gameplay/simulation.js';
import { palaceItem, ringPalaceChime } from '../src/gameplay/palace.js';
import { MARBLE_CITY_ZONE, CITY_SHOPS, CITY_COLS, cityStreetY } from '../src/world/marble-city.js';
import { TILE, WEST_EXTENSION } from '../src/world/generation.js';
import { DESERT } from '../src/world/western-reaches.js';
import { drawPalaceFestival } from '../src/palace-festival.js';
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

test('the original street chime awards the same silk without a visit to the summit', () => {
  const game = createGame();
  const p = game.player;
  Object.assign(p, { x:(WEST_EXTENSION + DESERT.city + .5) * TILE, y:8*TILE - p.height, grounded:true });
  game.world.harvested.add('pyramid-sun');
  game.world.harvested.add('pyramid-lotus');
  assert.equal(nearestItem(game)?.kind, 'palace-chime');
  assert.ok(ringPalaceChime(game));
  assert.equal(ringPalaceChime(game), false);
  assert.deepEqual(game.progress.cityOutfits, [4]);
  const copy = createGame(decodeSave(encodeSave(game)));
  assert.equal(copy.zone, game.zone);
  assert.deepEqual(copy.progress.cityOutfits, [4]);
  for (let i=0; i<365; i++) stepGame(game, {}, 1/30);
  assert.equal(nearestItem(game)?.kind, 'palace-chime');
  p.x += 64;
  assert.equal(palaceItem(game), undefined);
});

test('the original facade stays untouched until the chime rings', () => {
  const center = (WEST_EXTENSION + DESERT.city + .5) * TILE;
  const cam = {x:center - 200, y:-100, width:400, height:380};
  const draw = (ctx, age) => drawPalaceFestival(ctx, cam, age, true, true, false, true);
  for (const age of [null, undefined, 12]) draw(null, age);
  let pixels = 0;
  draw({
    save(){}, restore(){},
    translate(x,y){ assert.equal(x, center); assert.equal(y, 8*TILE); },
    scale(x,y){ assert.ok(x > 0 && x < 1); assert.equal(x,y); },
    fillRect(){ pixels++; },
    createRadialGradient(){ return {addColorStop(){}}; },
  }, 2);
  assert.ok(pixels > 100);
});
