import test from 'node:test';
import assert from 'node:assert/strict';
import { STAGE, cityStageItem } from '../src/gameplay/city-stage.js';
import { drawStageEncore } from '../src/city-stage-art.js';
import { MARBLE_CITY_ZONE } from '../src/world/marble-city.js';

const world = { zone: MARBLE_CITY_ZONE };
const actor = { x: STAGE.x, y: STAGE.y - 11, height: 23 };

test('only an available visitor on the theatre floor can join the show', () => {
  assert.equal(cityStageItem(world, actor)?.kind, 'city-stage');
  assert.equal(cityStageItem({zone:'overworld'}, actor), undefined);
  for (const change of [{dancing:1}, {downed:{}}, {flightOrigin:{}}, {cityLift:{}},
    {x:actor.x+50}, {y:actor.y-16}]) {
    assert.equal(cityStageItem(world, {...actor, ...change}), undefined);
  }
});

test('the audience celebrates once for a whole party and respects reduced motion', () => {
  const dancer = {...actor, dancing:2};
  const draw = (t, player, peers, still) => {
    const pixels = [];
    const c = {save(){}, restore(){}, translate(){}, fillRect(...p){pixels.push(p);}};
    drawStageEncore(c, {x:actor.x-100, width:200}, t, player, peers, still);
    return pixels;
  };
  assert.deepEqual(draw(1, actor, [{...dancer,x:dancer.x+200}]), []);
  const solo = draw(1, dancer, []);
  assert.ok(solo.length);
  assert.deepEqual(solo, draw(1, actor, [dancer]));
  assert.deepEqual(solo, draw(1, dancer, [dancer]));
  assert.notDeepEqual(solo, draw(2, dancer, []));
  assert.deepEqual(draw(1, dancer, [], true), draw(2, dancer, [], true));
});
