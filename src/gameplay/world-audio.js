import { audio, playSound } from '../audio/engine.js';
import { playerRaft } from './raft.js';
import { raftWindStatus } from './raft-weather.js';
import { TILE } from '../world/generation.js';

const position = (entity) => ({ x: entity.x, y: entity.y });
const shipPosition = ship => ({ id: ship.id, x: ship.x + 5 * TILE, y: ship.y });
const blastKey = blast => [blast.kind, blast.x, blast.y].join(':');

/** Reads confirmed world state for locally simulated and replicated encounters. */
export function createWorldAudio(engine = audio, play = playSound) {
  let previous;
  const emit = (id, entity) => play(id, { position: position(entity), emitter: entity.id });
  return function updateWorldAudio(game, playing) {
    const { world, player } = game;
    const raft = !player.downed && (player.onRaft || player.isSailingOnRaft) ? playerRaft(game) : null;
    const aboard = Boolean(playing && raft);
    const speed = Math.abs(raft?.vx ?? 0);
    const leaks = raft?.leaks ?? [];
    engine.setLoop('world-ui.raft.creaks', aboard ? 'sfx.raft.creaks' : null,
      { fade: .6, gain: Math.round((.23 + .77 * Math.min(1, speed / 55)) * 20) / 20 });
    engine.setLoop('world-ui.raft.leaks', aboard && leaks.length ? 'sfx.raft.leak.loop' : null,
      { fade: .45, gain: Math.min(1, .4 + leaks.length * .17) });

    const ship = world.pirates?.ship;
    // One observer owns the fuse, shot and landing, including replicated
    // blasts. A captain changes the timbre without adding a second cannon.
    const captain = ship && world.mobs?.find(m => m.kind === 'pirate-captain' && m.pirateShipId === ship.id);
    const pirate = captain ? 'sfx.boss.pirate-captain.' : 'sfx.world.pirate.';
    const blasts = world.pirates?.blasts ?? [];
    const gates = [world.templeGate, world.coliseumGate, world.coliseumExitGate].filter(Boolean);
    const current = {
      world, player, playing, raft: raft?.id, wind: raft && raftWindStatus(raft),
      leaks: new Set(leaks),
      ship: ship && { ...ship }, blasts: new Map(blasts.map(b => [blastKey(b), b.age])),
      gates: new Map(gates.map(g => [g.id, g.status])),
    };
    const old = previous;
    previous = current;
    if (!playing || !old || old.world !== world || old.player !== player || !old.playing) return;

    if (raft && old.raft === raft.id) {
      if (current.wind !== old.wind && current.wind !== 'wind') {
        play('sfx.raft.wind.' + current.wind);
      }
      for (const leak of leaks) if (!old.leaks.has(leak)) {
        emit('sfx.raft.leak', { id: raft.id + ':' + leak, x: raft.x + (leak + .5) * TILE, y: raft.y });
      }
    }
    for (const gate of gates) if (['opening', 'open'].includes(gate.status) && old.gates.get(gate.id) === 'closed') {
      emit('sfx.world.door', { id: gate.id, x: (gate.tx + gate.widthTiles * .5) * TILE, y: gate.floor * TILE });
    }
    if (ship) {
      const p = shipPosition(ship);
      const prior = old.ship?.id === ship.id ? old.ship : null;
      if (!prior && !ship.sinking) emit('sfx.world.pirate.approach', p);
      if (prior) {
        if (ship.fuse > 0 && prior.fuse <= 0) emit(pirate + 'fuse', p);
        if (ship.recoil > (prior.recoil ?? 0) + .08) emit(pirate + 'cannon', p);
        if (ship.boarding && !prior.boarding) emit('sfx.world.pirate.board', p);
        if (ship.sinking && !prior.sinking) emit(pirate + 'sink', p);
      }
    }
    for (const blast of blasts) {
      const key = blastKey(blast);
      const age = old.blasts.get(key);
      if ((age == null || blast.age < age) && blast.age <= .4) {
        const action = blast.kind === 'fire' ? 'impact' : 'splash';
        emit(pirate + (captain ? 'cannon-' : '') + action, { ...blast, id: key });
      }
    }
  };
}
