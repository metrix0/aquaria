const bed = (name, gain = 1) => ({
  bus: 'ambience', files: [`ambience/${name}.ogg`], gain,
});

export default {
  'ambience.area.island': bed('shore', .36),
  'ambience.area.ocean': bed('currents', .36),
  'ambience.area.sailing': bed('open-sea', .34),
  'ambience.area.cave': bed('cave', .93),
  'ambience.area.underground': bed('underground', .94),
  'ambience.area.jungle': bed('jungle', .68),
  'ambience.area.jungle-temple': bed('jungle-temple', .92),
  'ambience.area.mermaid': bed('mermaid', .83),
  'ambience.area.water-temple': bed('water-temple', .93),
  'ambience.area.shipwreck': bed('shipwreck', .93),
  'ambience.area.root-grove': bed('root-grove', .48),
  'ambience.underwater': bed('underwater', .60),
  'ambience.rain': bed('rain', .40),
  'sfx.environment.thunder.near': {
    bus: 'sfx', files: ['ambience/thunder-near-1.ogg', 'ambience/thunder-near-2.ogg', 'ambience/thunder-near-3.ogg'],
    gain: .63, radius: 900, cooldown: .7, pitchVariance: .025, priority: 3,
  },
  'sfx.environment.thunder.distant': {
    bus: 'sfx', files: ['ambience/thunder-distant-1.ogg', 'ambience/thunder-distant-2.ogg', 'ambience/thunder-distant-3.ogg'],
    gain: .47, cooldown: .9, pitchVariance: .025, priority: 1,
  },
  'sfx.environment.bird.gull': {
    bus: 'sfx', files: ['ambience/gull-1.ogg', 'ambience/gull-2.ogg', 'ambience/gull-3.ogg'],
    gain: .62, radius: 680, cooldown: 4, pitchVariance: .035, priority: 0,
  },
  'sfx.environment.bird.land': {
    bus: 'sfx', files: ['ambience/bird-1.ogg', 'ambience/bird-2.ogg', 'ambience/bird-3.ogg'],
    gain: .54, radius: 680, cooldown: 4, pitchVariance: .035, priority: 0,
  },
};
