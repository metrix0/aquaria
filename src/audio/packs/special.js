// Provisional original scores from Audio Agent 02, who produced exploration
// instead of the assigned narrative pack. Replace with bespoke compositions
// when delivered; these recordings are distinct from Agent 01's area loops.
const score = (name, gain = .8) => ({ bus: 'music', files: ['exploration-alt/' + name + '.ogg'], gain });
export default {
  // Compensate for the music bus trim to retain the original menu volume.
  'music.menu': score('island', .85 / .65),
  'music.area.root-grove': { bus: 'music', files: ['special/beneath-the-boughs.ogg'], gain: .8 },
  'music.area.mermaid': score('ocean'),
  'music.area.shipwreck': score('cave'),
  'music.area.water-temple': score('underground'),
  'music.area.jungle-temple': score('jungle'),
  'music.area.jungle-temple.night': score('jungle-night'),
};
