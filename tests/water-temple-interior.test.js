import { CITY_COLS, CITY_EXITS, CITY_ROWS, MARBLE_CITY_ZONE } from '../src/world/marble-city.js';
import test from 'node:test';
import assert from 'node:assert/strict';

import { MATERIAL } from '../src/content.js';
import { PLAYER_SIZE, respawnPoint } from '../src/gameplay/player.js';
import { activateColiseumPedestal, activatePistonHelm, activateTelescope, activateTempleSign, advanceTempleSignAwakening, advanceTempleGate, beginClassStatueAwakening, coliseumPedestalAt, createGame, exitTelescope, exitTempleSign, nearestItem, stepGame, telescopeAt, templeDoorAt, templeSignAt, transitionZone } from '../src/gameplay/simulation.js';
import { damageMob } from '../src/gameplay/mobs.js';
import { connectRoom } from '../src/multiplayer/client.js';
import { editTile, solidAt, tileAt, waterTileAt } from '../src/world.js';
import { TILE, WEST_EXTENSION, WORLD_VERSION, groundAt } from '../src/world/generation.js';
import { waterTempleDoorBounds } from '../src/world/water-temple.js';
import { COLISEUM_PISTON_SECONDS, COLISEUM_TRIAL_AWAKEN_SECONDS, COLISEUM_TRIAL_TORCH_SECONDS, COLISEUM_TRIAL_WARDEN_DELAY, OVERWORLD_ZONE, SIGN_AWAKEN_SECONDS, SIGN_PART_1_DELAY_SECONDS, SIGN_PART_2_DELAY_SECONDS, TEMPLE_GATE_OPEN_SECONDS, TEMPLE_SIGN_PART_1, TEMPLE_SIGN_PART_2, TEMPLE_SIGN_TEXT, WATER_TEMPLE_INTERIOR, WATER_TEMPLE_ZONE, coliseumLightLevel, coliseumSymbolLevel, sanctuaryLightLevel, sanctuaryBrazierLevel, templeVictoryLightLevel } from '../src/world/water-temple-interior.js';
import { drawClassChamber } from '../src/class-chamber-art.js';
import { drawTelescopeScene } from '../src/telescope-view.js';

const NO_INPUT = {
  left: false,
  right: false,
  up: false,
  down: false,
  jump: false,
  holdingInteract: () => false,
};

test('Water Temple main door is interactable and transitions into the standalone temple interior', () => {
  const game = createGame();
  assert.equal(game.zone, OVERWORLD_ZONE);
  assert.ok(game.worlds[WATER_TEMPLE_ZONE]);

  const doorBounds = waterTempleDoorBounds(WEST_EXTENSION);
  game.player.x = doorBounds.x + doorBounds.width / 2;
  game.player.y = doorBounds.floor * TILE - game.player.height;

  const focused = nearestItem(game);
  assert.equal(focused?.kind, 'temple-door');
  assert.equal(focused?.targetZone, WATER_TEMPLE_ZONE);
  assert.equal(focused?.prompt, 'Enter Water Temple');

  const clicked = templeDoorAt(game, doorBounds.x + 12, doorBounds.y + 20);
  assert.equal(clicked?.id, 'water-temple-main-door');

  assert.equal(transitionZone(game, WATER_TEMPLE_ZONE), true);
  assert.equal(game.zone, WATER_TEMPLE_ZONE);
  assert.equal(game.world, game.worlds[WATER_TEMPLE_ZONE]);
  assert.equal(game.world.cols, WATER_TEMPLE_INTERIOR.cols);
  assert.equal(game.world.rows, WATER_TEMPLE_INTERIOR.rows);

  assert.equal(editTile(game.world, 10, 0, MATERIAL.air), false);
  assert.equal(tileAt(game.world, 0, 0), MATERIAL.stone);
  assert.equal(game.world.waterRow, game.world.rows);
  const floor = WATER_TEMPLE_INTERIOR.lowerFloorRow;
  for (let tx = 4; tx < WATER_TEMPLE_INTERIOR.mainRoomCols - 4; tx++) {
    assert.equal(tileAt(game.world, tx, floor), MATERIAL.stone);
    assert.equal(tileAt(game.world, tx, floor - 1), MATERIAL.air);
    assert.equal(waterTileAt(game.world, tx, floor - 1), false);
  }
  assert.equal(game.world.templeDoors.length, 1);
  assert.equal(game.chests.has('water-temple-sanctum-chest'), false);
  assert.equal(game.world.items.some(i => i.kind === 'chest'), false);
  assert.equal(game.world.items.some(i => i.kind === 'class-statue' && i.floor === floor), false);
  assert.equal(game.world.items.filter(i => i.kind === 'class-statue' && i.floor === WATER_TEMPLE_INTERIOR.upperFloorRow).length, 3);
  assert.equal(game.world.items.find(i => i.kind === 'temple-sign')?.inscription, TEMPLE_SIGN_TEXT);

});

test('Exiting Water Temple returns player outside the main door and overworld keeps running while inside', () => {
  const game = createGame();
  const doorBounds = waterTempleDoorBounds(WEST_EXTENSION);
  const outsideX = doorBounds.x + doorBounds.width / 2;
  const outsideY = doorBounds.floor * TILE - game.player.height;
  game.player.x = outsideX;
  game.player.y = outsideY;

  const overworldMob = game.worlds[OVERWORLD_ZONE].mobs.find(
    (mob) => mob.kind === 'fish' && mob.health > 0 && Math.abs(mob.x - outsideX) < 400,
  ) ?? game.worlds[OVERWORLD_ZONE].mobs.find((mob) => mob.kind === 'fish' && mob.health > 0);
  assert.ok(overworldMob);
  overworldMob.x = outsideX + 64;
  overworldMob.y = outsideY - 32;
  const initialX = overworldMob.x;

  assert.equal(transitionZone(game, WATER_TEMPLE_ZONE), true);

  // Step simulation while player is inside the Water Temple; overworld mob must continue moving.
  for (let i = 0; i < 10; i++) {
    stepGame(game, NO_INPUT, 0.05);
  }
  assert.notEqual(overworldMob.x, initialX);

  // Move to the interior exit door and return to overworld.
  const exitDoor = game.world.templeDoors[0];
  game.player.x = exitDoor.x;
  game.player.y = exitDoor.floor * TILE - game.player.height;

  const focusedExit = nearestItem(game);
  assert.equal(focusedExit?.kind, 'temple-door');
  assert.equal(focusedExit?.targetZone, OVERWORLD_ZONE);
  assert.equal(focusedExit?.prompt, 'Exit Water Temple');

  assert.equal(transitionZone(game, OVERWORLD_ZONE), true);
  assert.equal(game.zone, OVERWORLD_ZONE);
  assert.equal(game.world, game.worlds[OVERWORLD_ZONE]);
  assert.equal(game.player.x, outsideX);
  assert.equal(game.player.y, outsideY);
});

test('Multiplayer pose broadcasts include zone so players in different maps do not freeze or overlap', async () => {
  const listeners = new Map();
  const sent = [];
  const fakeChannel = {
    on(type, filter, handler) {
      listeners.set(`${type}:${filter.event}`, handler);
      return this;
    },
    subscribe(cb) {
      cb('SUBSCRIBED');
      return this;
    },
    async send(msg) {
      sent.push(msg);
    },
  };
  const fakeClient = {
    channel() { return fakeChannel; },
    async removeChannel() {},
    rpc() {
      return {
        abortSignal: async () => ({
          data: { id: 'room-1', topic: 'room-1', worldVersion: WORLD_VERSION, revision: 0, age: 0, tiles: [] },
          error: null,
        }),
      };
    },
  };
  const room = await connectRoom(
    { client: fakeClient },
    null,
    { status: () => {}, count: () => {}, terrain: () => {} },
  );

  const onPose = listeners.get('broadcast:pose');
  onPose({
    payload: {
      id: '11111111-1111-4111-8111-111111111112',
      zone: 'water-temple',
      x: 100,
      y: 200,
      dx: 0,
      dy: 0,
      facing: 1,
      grounded: true,
    },
  });

  const peers = Array.from(room.tick(2000, 0.016, { x: 500, y: 500, dx: 0, dy: 0, facing: 1, grounded: true }, null, null, null, 'water-temple'));
  assert.equal(peers.length, 1);
  assert.equal(peers[0].zone, 'water-temple');
  const lastPose = sent.findLast((m) => m.event === 'pose');
  assert.equal(lastPose.payload.zone, 'water-temple');

  // Loop a city pose back as a remote player changing scenes. No frame may
  // interpolate between the temple and city coordinate systems.
  const exit = CITY_EXITS[1];
  const visitor = {x:exit.x,y:exit.y-PLAYER_SIZE.height,dx:0,dy:0,facing:-1,grounded:true};
  const tickCity = () => Array.from(room.tick(2400,0.016,visitor,null,null,null,MARBLE_CITY_ZONE))[0];
  tickCity();
  const packet = { ...sent.findLast(m => m.event === 'pose').payload, id: peers[0].id };
  onPose({payload: packet});
  const cityPeer = tickCity();
  assert.equal(cityPeer.zone,MARBLE_CITY_ZONE);
  assert.equal(cityPeer.x,visitor.x);
  assert.equal(cityPeer.y,visitor.y);
  onPose({payload: {...packet,y:CITY_ROWS*TILE+1}});
  onPose({payload: {...packet,x:packet.x+CITY_COLS*TILE}});
  assert.equal(tickCity(),cityPeer);
  room.close();
});

test('Water Temple first room has no statues, few unlit torches, and an interactable glowing ancient sign', () => {
  const game = createGame();
  transitionZone(game, WATER_TEMPLE_ZONE);
  assert.equal(game.world.items.some(i => i.kind === 'class-statue' && i.floor === WATER_TEMPLE_INTERIOR.lowerFloorRow), false);
  const firstRoomBraziers = game.world.braziers.filter(b => b.tx < WATER_TEMPLE_INTERIOR.mainRoomCols);
  assert.ok(firstRoomBraziers.length >= 2 && firstRoomBraziers.length <= 4);
  assert.equal(sanctuaryLightLevel(game.world), 0);
  assert.ok(game.world.braziers.every(b => sanctuaryBrazierLevel(game.world, b.tx) === 0));

  const sign = game.world.items.find(i => i.kind === 'temple-sign');
  assert.ok(sign);
  assert.equal(sign.inscription, TEMPLE_SIGN_TEXT);

  // Distant sign interaction is rejected; nearby interaction lights torches and activates glowing text.
  assert.equal(activateTempleSign(game, sign), null);
  game.player.x = sign.x;
  game.player.y = sign.floor * TILE - game.player.height;
  assert.equal(nearestItem(game)?.id, sign.id);
  assert.equal(templeSignAt(game, sign.x, sign.floor * TILE - 32)?.id, sign.id);

  const outcome = activateTempleSign(game, sign);
  assert.equal(outcome?.part1, TEMPLE_SIGN_PART_1);
  assert.equal(outcome?.part2, TEMPLE_SIGN_PART_2);
  assert.equal(outcome?.inscription, TEMPLE_SIGN_TEXT);
  assert.equal(outcome?.alreadyLit, false);
  assert.equal(game.readingTempleSign, true);
  assert.equal(game.world.signActivated, true);

  // Player cannot move while reading the sign.
  stepGame(game, NO_INPUT, 0.05);
  const lockedX = game.player.x;
  const lockedY = game.player.y;
  stepGame(game, { left: true, right: false, up: false, down: false, jump: true, holdingInteract: () => false }, 0.05);
  assert.equal(game.player.x, lockedX);
  assert.equal(game.player.y, lockedY);

  // Part 1 arrives after delay while torches stay unlit until Part 2 arrives.
  assert.equal(sanctuaryLightLevel(game.world), 0);
  assert.equal(advanceTempleSignAwakening(game, 0.4), null);
  assert.equal(advanceTempleSignAwakening(game, SIGN_PART_1_DELAY_SECONDS), 'part1');
  assert.equal(sanctuaryLightLevel(game.world), 0);
  assert.ok(game.world.braziers.every(b => sanctuaryBrazierLevel(game.world, b.tx) === 0));

  // Part 2 triggers torch ignition wave and room lighting.
  assert.equal(advanceTempleSignAwakening(game, SIGN_PART_2_DELAY_SECONDS - SIGN_PART_1_DELAY_SECONDS), 'part2');
  assert.ok(sanctuaryLightLevel(game.world) > 0 && sanctuaryLightLevel(game.world) < 1);
  assert.ok(game.world.braziers.some(b => sanctuaryBrazierLevel(game.world, b.tx) > 0));
  advanceTempleSignAwakening(game, SIGN_AWAKEN_SECONDS);
  assert.equal(sanctuaryLightLevel(game.world), 1);
  assert.ok(firstRoomBraziers.every(b => sanctuaryBrazierLevel(game.world, b.tx) === 1));
});

test('sanctuary torches are dark again on entering a new visit', () => {
  const game = createGame();
  transitionZone(game, WATER_TEMPLE_ZONE);
  const sign = game.world.items.find(i => i.kind === 'temple-sign');
  game.player.x = sign.x;
  game.player.y = sign.floor * TILE - game.player.height;
  activateTempleSign(game, sign);
  advanceTempleSignAwakening(game, SIGN_AWAKEN_SECONDS);
  assert.equal(game.readingTempleSign, true);
  assert.equal(sanctuaryLightLevel(game.world), 1);
  transitionZone(game, OVERWORLD_ZONE);
  assert.equal(game.readingTempleSign, false);
  transitionZone(game, WATER_TEMPLE_ZONE);
  assert.equal(sanctuaryLightLevel(game.world), 0);
  assert.equal(game.world.signActivated, false);
  assert.equal(game.world.templeGate.status, 'closed');
  assert.equal(game.world.templeGate.progress, 0);
});

test('Right wall gate opens into extended corridor with proximity gate leading into the Ancient Coliseum', () => {
  const game = createGame();
  transitionZone(game, WATER_TEMPLE_ZONE);
  const { gateCol, gateWidthTiles, gateTopRow, gateHeightTiles, corridorCols, lowerFloorRow, cols } = WATER_TEMPLE_INTERIOR;
  const deadEndCol = gateCol + gateWidthTiles + corridorCols;

  // Before reading and exiting the sign, the right gate is closed and blocks entry into the corridor.
  const gate = game.world.templeGate;
  assert.equal(gate.status, 'closed');
  assert.equal(gate.progress, 0);
  assert.equal(solidAt(game.world, gateCol, lowerFloorRow - 1), true);
  assert.equal(solidAt(game.world, gateCol, gateTopRow), true);
  assert.equal(solidAt(game.world, gateCol, gateTopRow - 1), true);

  // Walking right stops at the closed gate.
  game.player.x = (gateCol - 1) * TILE;
  game.player.y = lowerFloorRow * TILE - game.player.height;
  for (let i = 0; i < 20; i++) {
    stepGame(game, { ...NO_INPUT, right: true }, 0.05);
  }
  assert.ok(game.player.x < gateCol * TILE);
  assert.equal(gate.status, 'closed');

  // Reading the sign alone keeps the gate closed until the player exits the sign after part 2 arrives.
  const sign = game.world.items.find(i => i.kind === 'temple-sign');
  game.player.x = sign.x;
  game.player.y = sign.floor * TILE - game.player.height;
  activateTempleSign(game, sign);
  assert.equal(exitTempleSign(game).exited, false);
  assert.equal(gate.status, 'closed');

  advanceTempleSignAwakening(game, SIGN_AWAKEN_SECONDS);
  assert.equal(gate.status, 'closed');

  // Exiting the sign starts the gate opening animation and emits a screen shake effect.
  game.effects.length = 0;
  const exited = exitTempleSign(game);
  assert.deepEqual(exited, { exited: true, gateOpened: true });
  assert.equal(game.readingTempleSign, false);
  assert.equal(gate.status, 'opening');
  assert.ok(game.effects.some(effect => effect.shake && effect.shake.intensity > 0 && effect.shake.duration >= TEMPLE_GATE_OPEN_SECONDS));

  // Animation progresses smoothly over time and unlocks collision once open.
  stepGame(game, NO_INPUT, TEMPLE_GATE_OPEN_SECONDS * 0.5);
  assert.equal(gate.status, 'opening');
  assert.ok(gate.progress > 0 && gate.progress < 1);
  assert.equal(solidAt(game.world, gateCol, lowerFloorRow - 1), true);

  stepGame(game, NO_INPUT, TEMPLE_GATE_OPEN_SECONDS);
  assert.equal(gate.status, 'open');
  assert.equal(gate.progress, 1);
  assert.equal(solidAt(game.world, gateCol, lowerFloorRow - 1), false);
  assert.equal(solidAt(game.world, gateCol + gateWidthTiles - 1, gateTopRow), false);

  // Corridor after the first gate is longer and leads to the closed Coliseum gate.
  const { coliseumGateCol, coliseumStartCol, coliseumCols } = WATER_TEMPLE_INTERIOR;
  assert.ok(corridorCols >= 24);
  assert.equal(coliseumGateCol, deadEndCol);
  for (let tx = gateCol + gateWidthTiles; tx < coliseumGateCol; tx++) {
    assert.equal(solidAt(game.world, tx, lowerFloorRow), true);
    assert.equal(solidAt(game.world, tx, lowerFloorRow - 1), false);
    assert.equal(solidAt(game.world, tx, gateTopRow), false);
    assert.equal(solidAt(game.world, tx, gateTopRow - 1), true);
  }
  const cGate = game.world.coliseumGate;
  assert.equal(cGate.status, 'closed');
  assert.equal(solidAt(game.world, coliseumGateCol, lowerFloorRow - 1), true);
  assert.ok(game.world.braziers.filter(b => b.tx >= coliseumStartCol).every(b => sanctuaryBrazierLevel(game.world, b.tx) === 0));

  // Walking down the corridor approaches the Coliseum gate, opening it automatically into the Ancient Coliseum, then closing behind the player.
  game.player.x = (gateCol - 1) * TILE;
  game.player.y = lowerFloorRow * TILE - game.player.height;
  for (let i = 0; i < 160; i++) {
    stepGame(game, { ...NO_INPUT, right: true }, 0.05);
  }
  for (let i = 0; i < 15; i++) {
    stepGame(game, NO_INPUT, 0.05);
  }
  assert.equal(cGate.status, 'closed');
  assert.equal(cGate.locked, true);
  assert.equal(solidAt(game.world, coliseumGateCol, lowerFloorRow - 1), true);
  assert.ok(game.player.x >= coliseumStartCol * TILE);
  assert.ok(game.player.x < (coliseumStartCol + coliseumCols) * TILE);

  // Entering the Ancient Coliseum keeps all Coliseum torches and hanging class symbols unlit until the middle pedestal ("Begin trial") is activated.
  const colCenterCol = coliseumStartCol + coliseumCols / 2;
  assert.equal(game.world.braziers.some(b => b.tx === colCenterCol), false);
  const { upperFloorRow, coliseumExitGateCol, corridor2StartCol, pistonRoomStartCol, pistonRoomCols, pistonLeftCol, pistonWidthTiles, lowerRowOffset } = WATER_TEMPLE_INTERIOR;
  assert.ok(game.world.braziers.filter(b => b.tx >= coliseumStartCol && b.tx < coliseumExitGateCol).every(b => sanctuaryBrazierLevel(game.world, b.tx) === 0));
  assert.equal(coliseumLightLevel(game.world), 0);
  assert.equal(coliseumSymbolLevel(game.world, 'warden'), 0);
  assert.equal(coliseumSymbolLevel(game.world, 'wayfarer'), 0);
  assert.equal(coliseumSymbolLevel(game.world, 'scholar'), 0);

  const colPedestal = game.world.items.find(i => i.kind === 'coliseum-pedestal');
  assert.ok(colPedestal);
  assert.equal(colPedestal.column, colCenterCol);
  assert.equal(colPedestal.x, colCenterCol * TILE);
  assert.equal(colPedestal.prompt, 'Begin trial');
  game.player.x = colPedestal.x;
  assert.equal(nearestItem(game)?.id, colPedestal.id);
  assert.equal(coliseumPedestalAt(game, colPedestal.x, colPedestal.y)?.id, colPedestal.id);

  // Activating the center pedestal lights the Coliseum torches, shakes the chamber, and then lights the leftmost hanging Warden symbol.
  game.effects.length = 0;
  assert.equal(activateColiseumPedestal(game, colPedestal), true);
  assert.equal(activateColiseumPedestal(game, colPedestal), false);
  assert.equal(nearestItem(game)?.id === colPedestal.id, false);
  assert.equal(coliseumPedestalAt(game, colPedestal.x, colPedestal.y), null);
  assert.ok(game.effects.some(e => e.shake && e.shake.intensity > 0 && e.shake.duration >= COLISEUM_TRIAL_TORCH_SECONDS));

  stepGame(game, NO_INPUT, COLISEUM_TRIAL_TORCH_SECONDS);
  assert.ok(game.world.braziers.filter(b => b.tx >= coliseumStartCol && b.tx < coliseumExitGateCol).every(b => sanctuaryBrazierLevel(game.world, b.tx) === 1));
  assert.equal(coliseumLightLevel(game.world), 1);
  assert.equal(coliseumSymbolLevel(game.world, 'warden'), 0);

  game.effects.length = 0;
  stepGame(game, NO_INPUT, COLISEUM_TRIAL_AWAKEN_SECONDS - COLISEUM_TRIAL_TORCH_SECONDS);
  assert.equal(game.world.coliseumTrial.status, 'active');
  assert.equal(coliseumSymbolLevel(game.world, 'warden'), 1);
  assert.equal(coliseumSymbolLevel(game.world, 'wayfarer'), 0);
  assert.equal(coliseumSymbolLevel(game.world, 'scholar'), 0);
  assert.ok(COLISEUM_TRIAL_WARDEN_DELAY > COLISEUM_TRIAL_TORCH_SECONDS);
  assert.ok(game.effects.some(e => e.color === '#e8ae88' && e.shake));
  assert.equal(game.world.coliseumTrial.wardenSpawned, true);
  const falseWarden = game.world.mobs.find(m => m.kind === 'false-warden');
  assert.ok(falseWarden);
  assert.equal(falseWarden.x, (colCenterCol - 12) * TILE);
  assert.equal(falseWarden.y, lowerFloorRow * TILE);
  assert.equal(falseWarden.health, 42);

  for (let tx = coliseumStartCol; tx < coliseumStartCol + coliseumCols; tx++) {
    assert.equal(solidAt(game.world, tx, lowerFloorRow), true);
    assert.equal(tileAt(game.world, tx, lowerFloorRow - 1), MATERIAL.air);
    assert.equal(tileAt(game.world, tx, lowerRowOffset + 2), MATERIAL.stone);
    assert.equal(tileAt(game.world, tx, 2), MATERIAL.stone);
  }
  const eGate = game.world.coliseumExitGate;
  assert.equal(eGate.status, 'closed');
  assert.equal(solidAt(game.world, coliseumExitGateCol, lowerFloorRow - 1), true);
  assert.ok(game.world.braziers.filter(b => b.tx >= corridor2StartCol).every(b => sanctuaryBrazierLevel(game.world, b.tx) === 0));

  // Approaching the Coliseum east gate before defeating all three False Champions keeps it closed.
  game.player.x = (coliseumExitGateCol - 2) * TILE;
  for (let i = 0; i < 20; i++) stepGame(game, NO_INPUT, 0.05);
  assert.equal(eGate.status, 'closed');
  assert.equal(solidAt(game.world, coliseumExitGateCol, lowerFloorRow - 1), true);

  // Once all three False Champions are defeated, approaching the Coliseum east gate opens it by proximity.
  game.world.mobs = game.world.mobs.filter(m => !m.kind?.startsWith('false-'));
  Object.assign(game.world.coliseumTrial, {
    wardenDefeated: true, wayfarerSpawned: true, wayfarerDefeated: true, scholarSpawned: true, scholarDefeated: true,
  });
  for (let i = 0; i < 160; i++) {
    stepGame(game, { ...NO_INPUT, right: true }, 0.05);
  }
  assert.equal(eGate.status, 'open');
  assert.equal(solidAt(game.world, coliseumExitGateCol, lowerFloorRow - 1), false);
  assert.ok(game.world.braziers.filter(b => b.tx >= corridor2StartCol).every(b => sanctuaryBrazierLevel(game.world, b.tx) === 1));
  assert.ok(game.player.x >= pistonRoomStartCol * TILE);
  assert.ok(game.player.x < (pistonRoomStartCol + pistonRoomCols) * TILE);

  const pistonRoomCenterCol = pistonRoomStartCol + pistonRoomCols / 2;
  for (let tx = pistonRoomStartCol; tx < pistonRoomStartCol + pistonRoomCols; tx++) {
    assert.equal(solidAt(game.world, tx, lowerFloorRow), true);
    assert.equal(tileAt(game.world, tx, lowerFloorRow - 1), MATERIAL.air);
    assert.equal(tileAt(game.world, tx, lowerRowOffset + 2), tx >= pistonLeftCol && tx < pistonLeftCol + pistonWidthTiles ? MATERIAL.air : MATERIAL.stone);
  }
  assert.equal(tileAt(game.world, pistonRoomStartCol + pistonRoomCols, lowerFloorRow - 1), MATERIAL.stone);
  assert.equal(gateHeightTiles, 6);
  assert.equal(solidAt(game.world, cols - 1, lowerFloorRow - 1), true);

  // Smaller ancient helm is mounted on the right side of the piston and moves with it.
  assert.equal(game.world.items.some(i => i.kind === 'piston-pedestal'), false);
  const helm = game.world.items.find(i => i.kind === 'piston-helm');
  assert.ok(helm);
  assert.equal(helm.column, pistonLeftCol + pistonWidthTiles - 1.25);
  assert.equal(helm.x, (pistonLeftCol + pistonWidthTiles - 1.25) * TILE);
  assert.ok(helm.x > (pistonLeftCol + pistonWidthTiles * 0.5) * TILE, 'helm sits on the right side of the piston');
  assert.ok(helm.bounds.width < 56 && helm.bounds.height < 56, 'helm is smaller than before');
  const startHelmY = helm.y;
  game.player.x = helm.x - 16;
  game.player.y = lowerFloorRow * TILE - game.player.height;
  assert.equal(nearestItem(game)?.id, helm.id);
  assert.equal(solidAt(game.world, pistonRoomCenterCol, upperFloorRow), false);

  game.effects.length = 0;
  assert.equal(activatePistonHelm(game, helm), true);
  const piston = game.world.coliseumPiston;
  assert.equal(piston.status, 'rising');
  assert.equal(piston.riding, false, 'using the piston does not lock the player into riding mode');
  assert.ok(game.effects.some(e => e.shake && e.shake.intensity > 0 && e.shake.duration >= COLISEUM_PISTON_SECONDS));

  // Player can move freely horizontally while riding the rising piston, and the helm rises attached to it.
  const startY = game.player.y;
  const startX = game.player.x;
  for (let i = 0; i < 6; i++) {
    stepGame(game, { ...NO_INPUT, left: true }, 0.05);
  }
  assert.equal(piston.status, 'rising');
  assert.equal(piston.riding, false);
  assert.ok(game.player.x < startX - 10, 'player can walk left while standing on the rising piston');
  assert.ok(game.player.y < startY, 'rising piston carries the player upward');
  assert.equal(helm.y, piston.y - 24, 'helm stays attached to the moving piston');
  assert.ok(helm.y < startHelmY, 'helm moves upward with the piston');
  assert.ok(Math.abs(helm.angle) > 1);

  // Piston docks into the upper chamber floor gap, solidifies the floor, and keeps helm mounted at the top.
  stepGame(game, NO_INPUT, COLISEUM_PISTON_SECONDS);
  assert.equal(piston.status, 'raised');
  assert.equal(piston.riding, false);
  assert.equal(piston.progress, 1);
  assert.equal(piston.y, upperFloorRow * TILE);
  assert.equal(helm.y, upperFloorRow * TILE - 24);
  assert.equal(game.player.y, upperFloorRow * TILE - game.player.height);
  assert.equal(solidAt(game.world, pistonRoomCenterCol, upperFloorRow), true);

  const upperStatues = game.world.items.filter(i => i.kind === 'class-statue');
  assert.equal(upperStatues.length, 3);
  game.player.x = upperStatues[1].x;
  assert.equal(nearestItem(game)?.id, upperStatues[1].id);
  assert.equal(beginClassStatueAwakening(game, upperStatues[1]), true);
  game.world.statueAwakening = null;

  // Lowering the piston again from the attached helm spins it in reverse and brings it back down to the lower floor.
  game.player.x = helm.x;
  game.player.y = upperFloorRow * TILE - game.player.height;
  assert.equal(activatePistonHelm(game, helm), true);
  assert.equal(piston.status, 'lowering');
  assert.ok(helm.spinSpeed < 0);
  stepGame(game, NO_INPUT, COLISEUM_PISTON_SECONDS);
  assert.equal(piston.status, 'idle');
  assert.equal(piston.y, lowerFloorRow * TILE);
  assert.equal(helm.y, lowerFloorRow * TILE - 24);

  // Re-reading and exiting an already-open sign does not restart the opening animation.
  assert.equal(advanceTempleGate(game, 0.05), false);
  game.player.x = sign.x;
  game.player.y = lowerFloorRow * TILE - game.player.height;
  activateTempleSign(game, sign);
  assert.deepEqual(exitTempleSign(game), { exited: true, gateOpened: false });
  assert.equal(gate.status, 'open');
});

test('Left coliseum gate stays open until all players inside the Water Temple pass the middle of the first two torches', () => {
  const game = createGame();
  assert.ok(transitionZone(game, WATER_TEMPLE_ZONE));
  const { coliseumGateCol, coliseumStartCol, lowerFloorRow } = WATER_TEMPLE_INTERIOR;
  const cGate = game.world.coliseumGate;
  cGate.status = 'open';
  cGate.progress = 1;

  // Local player is past the first two torches' midpoint (86.5), but a teammate is still before it.
  game.player.x = (coliseumStartCol + 14) * TILE;
  game.player.y = lowerFloorRow * TILE - game.player.height;
  game.wayfarerPeers = [{ id: 'ally-1', zone: WATER_TEMPLE_ZONE, x: (coliseumStartCol + 6) * TILE, y: game.player.y, downed: false }];
  stepGame(game, NO_INPUT, 0.05);
  assert.equal(cGate.status, 'open');
  assert.notEqual(cGate.locked, true);

  // Once the teammate also passes the midpoint of the first two torches, the left coliseum gate closes and locks.
  game.wayfarerPeers[0].x = (coliseumStartCol + 14) * TILE;
  for (let i = 0; i < 40; i++) stepGame(game, NO_INPUT, 0.05);
  assert.equal(cGate.status, 'closed');
  assert.equal(cGate.locked, true);
  assert.equal(solidAt(game.world, coliseumGateCol, lowerFloorRow - 1), true);
});

test('Coliseum trial chains False Warden -> Wayfarer symbol & False Wayfarer -> Scholar symbol & False Scholar', () => {
  const game = createGame();
  assert.ok(transitionZone(game, WATER_TEMPLE_ZONE));
  const pedestal = game.world.items.find(i => i.kind === 'coliseum-pedestal');
  game.player.x = pedestal.x;
  game.player.y = WATER_TEMPLE_INTERIOR.lowerFloorRow * TILE - game.player.height;
  assert.equal(activateColiseumPedestal(game, pedestal), true);

  // Advance until False Warden spawns; Wayfarer and Scholar must still be dark and unspawned.
  for (let i = 0; i < 60; i++) stepGame(game, NO_INPUT, 0.1);
  assert.equal(coliseumSymbolLevel(game.world, 'warden'), 1);
  assert.equal(coliseumSymbolLevel(game.world, 'wayfarer'), 0);
  assert.equal(coliseumSymbolLevel(game.world, 'scholar'), 0);
  const warden = game.world.mobs.find(m => m.kind === 'false-warden');
  assert.ok(warden);
  assert.equal(game.world.mobs.some(m => m.kind === 'false-wayfarer'), false);
  assert.equal(game.world.mobs.some(m => m.kind === 'false-scholar'), false);

  // Defeat False Warden -> enters dissolve agony state, Wayfarer symbol glows and False Wayfarer spawns.
  damageMob(game.world, warden, warden.health + 10, game.player.x, game.effects);
  assert.equal(warden.dying, true);
  stepGame(game, NO_INPUT, 0.05);
  assert.equal(coliseumSymbolLevel(game.world, 'wayfarer'), 1);
  assert.equal(coliseumSymbolLevel(game.world, 'scholar'), 0);
  const wayfarer = game.world.mobs.find(m => m.kind === 'false-wayfarer');
  assert.ok(wayfarer);
  assert.equal(game.world.mobs.some(m => m.kind === 'false-scholar'), false);

  // After dissolve duration, defeated False Warden is removed from world.mobs.
  for (let i = 0; i < 30; i++) stepGame(game, NO_INPUT, 0.05);
  assert.equal(game.world.mobs.some(m => m.kind === 'false-warden'), false);

  // Defeat False Wayfarer -> Scholar symbol glows and False Scholar spawns; right gate still closed.
  damageMob(game.world, wayfarer, wayfarer.health + 10, game.player.x, game.effects);
  stepGame(game, NO_INPUT, 0.05);
  assert.equal(coliseumSymbolLevel(game.world, 'scholar'), 1);
  const scholar = game.world.mobs.find(m => m.kind === 'false-scholar');
  assert.ok(scholar);
  game.player.x = (WATER_TEMPLE_INTERIOR.coliseumExitGateCol - 2) * TILE;
  stepGame(game, NO_INPUT, 0.05);
  assert.equal(game.world.coliseumExitGate.status, 'closed');

  // Defeat False Scholar -> all three False Champions defeated, right gate can now open on proximity.
  damageMob(game.world, scholar, scholar.health + 10, game.player.x, game.effects);
  for (let i = 0; i < 40; i++) stepGame(game, NO_INPUT, 0.05);
  assert.equal(game.world.coliseumExitGate.status, 'open');
});

test('Glass dome telescope replaces return orb and shows horizon view of first island and fogged jungle island', () => {
  const game = createGame();
  const overworld = game.worlds[OVERWORLD_ZONE];
  const expectedSpawn = respawnPoint(overworld);

  assert.equal(transitionZone(game, WATER_TEMPLE_ZONE), true);
  assert.equal(game.world.items.find(i => i.kind === 'dome-orb'), undefined);
  const scope = game.world.items.find(i => i.kind === 'telescope');
  const statues = game.world.items.filter(i => i.kind === 'class-statue');
  assert.ok(scope);
  assert.equal(scope.floor, WATER_TEMPLE_INTERIOR.upperFloorRow);
  assert.ok(scope.x > statues[2].x);
  assert.ok(scope.y < scope.floor * TILE - 16);

  const startY = scope.floor * TILE - game.player.height;
  game.player.x = scope.x - 10;
  game.player.y = startY;
  const focused = nearestItem(game);
  assert.equal(focused?.kind, 'telescope');
  assert.equal(focused?.prompt, 'Look through telescope');
  assert.equal(telescopeAt(game, scope.x, scope.y)?.id, scope.id);

  assert.equal(activateTelescope(game, scope), true);
  assert.equal(game.usingTelescope, true);
  assert.equal(game.world.usingTelescope, true);

  // Movement input is locked while looking through the telescope.
  const lockedX = game.player.x;
  stepGame(game, { ...NO_INPUT, left: true, right: true, jump: true }, 0.35);
  assert.equal(game.player.x, lockedX);
  assert.equal(game.zone, WATER_TEMPLE_ZONE);
  assert.equal(game.usingTelescope, true);

  // Closing the telescope releases the view cleanly.
  assert.equal(exitTelescope(game), true);
  assert.equal(game.usingTelescope, false);
  assert.equal(game.world.usingTelescope, false);

  // Zone transitions also close an active telescope view.
  assert.equal(activateTelescope(game, scope), true);
  assert.equal(transitionZone(game, OVERWORLD_ZONE), true);
  assert.equal(game.usingTelescope, false);

  // Horizon telescope scene renders FIRST ISLAND and fogged JUNGLE ISLAND, without the Kraken.
  const makeMockCtx = () => {
    const labels = [];
    const noop = () => {};
    const grad = { addColorStop: noop };
    return {
      labels,
      ctx: {
        save: noop, restore: noop, clearRect: noop, fillRect: noop,
        beginPath: noop, closePath: noop, clip: noop, fill: noop, stroke: noop,
        arc: noop, ellipse: noop, moveTo: noop, lineTo: noop, quadraticCurveTo: noop, bezierCurveTo: noop,
        translate: noop, rotate: noop,
        createLinearGradient: () => grad,
        createRadialGradient: () => grad,
        fillText: (text) => labels.push(String(text)),
        set fillStyle(_) {}, set strokeStyle(_) {}, set lineWidth(_) {}, set lineCap(_) {},
        set globalAlpha(_) {}, set font(_) {}, set textAlign(_) {}, set textBaseline(_) {},
      },
    };
  };

  const dayDraw = makeMockCtx();
  drawTelescopeScene(dayDraw.ctx, 960, 640, { time: 1.5, night: 0, tentPlaced: true });
  assert.equal(dayDraw.labels.length, 0);

  const nightDraw = makeMockCtx();
  drawTelescopeScene(nightDraw.ctx, 960, 640, { time: 1.5, night: 0.8, tentPlaced: false });
  assert.equal(nightDraw.labels.length, 0);
});

test('Upper Class Chamber does not draw dangling exterior pillars outside tower walls around y = 33', () => {
  const game = createGame();
  assert.equal(transitionZone(game, WATER_TEMPLE_ZONE), true);
  const world = game.world;
  const uStartX = WATER_TEMPLE_INTERIOR.pistonRoomStartCol * TILE;
  const uEndX = (WATER_TEMPLE_INTERIOR.pistonRoomStartCol + WATER_TEMPLE_INTERIOR.pistonRoomCols) * TILE;
  const upperFloorY = WATER_TEMPLE_INTERIOR.upperFloorRow * TILE;
  const rects = [];
  const ctx = {
    fillStyle: '',
    strokeStyle: '',
    globalAlpha: 1,
    lineWidth: 1,
    save() {},
    restore() {},
    beginPath() {},
    closePath() {},
    moveTo() {},
    lineTo() {},
    arc() {},
    rect() {},
    clip() {},
    fill() {},
    stroke() {},
    fillRect(x, y, w, h) {
      rects.push({ x, y, w, h });
    },
  };
  const bounds = { left: 130, right: 200, top: 21, bottom: 48 };
  drawClassChamber(ctx, world, bounds, 0, null, true);

  const outsideTowerBelowTerrace = rects.filter(r =>
    r.y >= upperFloorY - 14 &&
    r.y < WATER_TEMPLE_INTERIOR.lowerRowOffset * TILE &&
    ((r.x <= uStartX && r.x + r.w <= uStartX + 2 && r.h >= 100) ||
      (r.x >= uEndX && r.h >= 100))
  );
  assert.deepEqual(outsideTowerBelowTerrace, []);
});

test('Water Temple full-temple lighting remains dark until False Scholar is defeated and right coliseum gate opens', () => {
  const game = createGame();
  assert.equal(transitionZone(game, WATER_TEMPLE_ZONE), true);
  const world = game.world;

  // Reading the first sign lights sanctuary torches, but does not brighten the whole temple.
  world.sanctuaryLit = true;
  assert.equal(templeVictoryLightLevel(world), 0);

  // Defeating False Scholar alone keeps full-temple lighting off while the right coliseum gate is closed.
  world.coliseumTrial.scholarDefeated = true;
  assert.equal(templeVictoryLightLevel(world), 0);

  // As the right coliseum gate opens, full-temple lighting ramps smoothly to 1.
  world.coliseumExitGate.status = 'opening';
  world.coliseumExitGate.progress = 0.5;
  assert.equal(templeVictoryLightLevel(world), 0.5);

  world.coliseumExitGate.status = 'open';
  world.coliseumExitGate.progress = 1;
  assert.equal(templeVictoryLightLevel(world), 1);
});
