import test from 'node:test';
import assert from 'node:assert/strict';
import { connectRoom } from '../src/multiplayer/client.js';
import { WORLD_VERSION } from '../src/world/generation.js';
import { MARBLE_CITY_ZONE } from '../src/world/marble-city.js';
import { CITY_LIFTS, boardCityLift, cableY, stepCityLift } from '../src/world/city-tram.js';

test('sparse multiplayer poses keep the rider on the cable between updates, then release them', async t => {
  const id = crypto.randomUUID();
  let receive, packet;
  const channel = {
    on(_, filter, fn) { if (filter.event === 'pose') receive = fn; return this; },
    subscribe(fn) { fn('SUBSCRIBED'); },
    async send({event, payload}) {
      if (event !== 'pose') return;
      packet = { ...payload, id };
      receive({payload: packet});
    },
  };
  const client = {
    channel: () => channel,
    async removeChannel() {},
    rpc: () => ({abortSignal: async () => ({data: {
      id, topic: id, worldVersion: WORLD_VERSION, tiles: [], revision: 0,
    }})}),
  };
  const room = await connectRoom({client}, null, {count() {}, status() {}});
  t.after(() => room.close());
  let now = 1000;
  t.mock.method(performance, 'now', () => now);
  const tick = player => [...room.tick(now, 1/60, player, null, null, null, MARBLE_CITY_ZONE)][0];
  for (const route of CITY_LIFTS) {
    for (const start of [route.lower, route.upper]) {
      const p = { x:start.x, y:start.y-23, height:23, facing:1, grounded:true };
      assert.ok(boardCityLift(p));
      while (p.cityLift) {
        const peer = tick(p);
        assert.equal(peer.cityLift?.route, route);
        assert.equal(peer.y + peer.height, cableY(route, peer.x));
        stepCityLift(p, 1/60);
        now += 1000/60;
      }
      now += 150;
      assert.equal(tick(p).cityLift, null);
      // Crossing the cable during an ordinary jump cannot call a cabin.
      now += 150;
      p.grounded = false;
      assert.equal(tick(p).cityLift, null);
      receive({payload:{...packet, onCityLift:true, y:packet.y-100}});
      assert.equal(tick(p).cityLift, null);
      now += 150;
    }
  }
});
