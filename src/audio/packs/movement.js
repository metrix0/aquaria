const files = (name, count) => Array.from({ length: count }, (_, i) =>
  'movement/' + name + '-' + String(i + 1).padStart(2, '0') + '.ogg');

const cue = (name, count, gain, cooldown, pitchVariance = .035, priority = 1, radius = 320) => ({
  bus: 'sfx', files: files(name, count), gain, cooldown, pitchVariance, priority, radius,
});

const surfaces = ['sand', 'stone', 'wood', 'soil', 'reef', 'deepstone'];
const steps = Object.fromEntries(surfaces.flatMap(surface => [
  ['sfx.movement.footstep.' + surface, cue('footstep-' + surface, 4, .67, .13)],
  ['sfx.movement.run.' + surface, cue('run-' + surface, 4, .70, .11)],
  ['sfx.movement.crawl.' + surface, cue('crawl-' + surface, 4, .66, .20)],
]));

export default {
  ...steps,
  'sfx.movement.climb.rope': cue('climb-rope', 4, .66, .20),
  'sfx.movement.climb.ladder': cue('climb-ladder', 4, .66, .20),
  'sfx.movement.jump': cue('jump', 4, .70, .12),
  'sfx.movement.jump.water': cue('jump-water', 4, .45, .16),
  'sfx.movement.flutter': cue('flutter', 3, .63, .16),
  'sfx.movement.land.light': cue('land-light', 4, .67, .14),
  'sfx.movement.land.medium': cue('land-medium', 4, .78, .16),
  'sfx.movement.land.heavy': cue('land-heavy', 4, .83, .26, .025, 3),
  'sfx.movement.swim.stroke': cue('swim-stroke', 4, .23, .31),
  'sfx.movement.swim.surface': cue('swim-surface', 4, .20, .31),
  'sfx.movement.bubbles': cue('bubbles', 4, .21, .32),
  'sfx.movement.water-enter': cue('water-enter', 4, .30, .28, .025, 2),
  'sfx.movement.water-exit': cue('water-exit', 4, .32, .28, .025, 2),
  'sfx.movement.grapple.launch': cue('grapple-launch', 4, .72, .13, .035, 2),
  'sfx.movement.grapple.attach': cue('grapple-attach', 4, .86, .13, .025, 2, 650),
  'sfx.movement.grapple.release': cue('grapple-release', 4, .73, .13),
  'sfx.movement.grapple.reel': cue('grapple-reel', 4, .60, .12),
  'sfx.movement.breath.exertion': cue('breath-exertion', 4, .38, 4.5, .015),
  'sfx.movement.breath.recovery': cue('breath-recovery', 4, .56, .8, .015, 2),
  'sfx.movement.oxygen.low': cue('oxygen-low', 4, .67, 2.3, .02, 3),
  'sfx.movement.oxygen.critical': cue('oxygen-critical', 4, .80, 1.0, .02, 4),
  'sfx.player.hurt': cue('hurt', 4, .65, .27, .025, 3),
  'sfx.player.death': cue('death', 3, .78, .70, .01, 5),
  'sfx.player.respawn': cue('respawn', 3, .72, .70, .01, 4),
};
