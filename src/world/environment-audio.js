import { audio } from '../audio/engine.js';
import { areaFor } from '../audio/director.js';
import { playerHeadInWater } from '../gameplay/player.js';
import { distantThunderAt, lightningAt, playerSurfaceTileY } from '../lightning.js';
import { birdFlightsAt } from './birds.js';
import { WATER_ROW } from './generation.js';

// The sky's seeded events exist independently on every client. Observe them
// locally, once per event, even when the simulation is remote or paused.
export function createEnvironmentAudio(engine = audio) {
  let previousGame, lastLightning, lastDistant;
  const lastBirdPasses = new Map();

  return {
    update(game, conditions, { worldTime, playing }) {
      const player = game.player;
      const lightning = lightningAt(worldTime, game.weatherSeed, conditions);
      const distant = distantThunderAt(worldTime, game.weatherSeed, conditions);
      const birds = birdFlightsAt(worldTime, game.weatherSeed);
      if (previousGame !== game) {
        previousGame = game;
        lastLightning = lightning?.event;
        lastDistant = distant?.event;
        lastBirdPasses.clear();
        for (const bird of birds) lastBirdPasses.set(bird.seagull, bird.pass);
      }
      if ((!lightning || lightning.event === lastLightning) &&
          (!distant || distant.event === lastDistant) &&
          birds.every(bird => lastBirdPasses.get(bird.seagull) === bird.pass)) return;

      const underwater = playerHeadInWater(game.world, player);
      const area = areaFor(game, underwater);
      const exposed = !underwater && playerSurfaceTileY(player) < WATER_ROW &&
        ['island', 'sailing', 'jungle'].includes(area);
      const audible = playing && exposed && !player.downed;

      if (lightning && lightning.event !== lastLightning) {
        lastLightning = lightning.event;
        if (audible) {
          const strike = game.stormStrike;
          if (strike?.event === lightning.event && strike.surfaceStrike) {
            void engine.play('sfx.environment.thunder.near', {
              position: { x: strike.targetX, y: strike.surfaceY },
              emitter: 'surface-lightning',
            });
          } else {
            void engine.play('sfx.environment.thunder.distant', { gain: .85, emitter: 'weather-thunder' });
          }
        }
      }
      if (distant && distant.event !== lastDistant) {
        lastDistant = distant.event;
        if (audible) void engine.play('sfx.environment.thunder.distant', { gain: .64, emitter: 'weather-thunder' });
      }

      for (const bird of birds) {
        if (lastBirdPasses.get(bird.seagull) === bird.pass) continue;
        if (!audible || conditions.night || conditions.rain >= .7) {
          lastBirdPasses.set(bird.seagull, bird.pass);
        } else if (Math.hypot(bird.x - player.x, bird.y - player.y) < 440) {
          lastBirdPasses.set(bird.seagull, bird.pass);
          void engine.play(bird.seagull ? 'sfx.environment.bird.gull' : 'sfx.environment.bird.land', {
            position: { x: bird.x, y: bird.y }, emitter: 'sky-bird',
            gain: 1 - conditions.rain,
          });
        }
      }
    },
  };
}
