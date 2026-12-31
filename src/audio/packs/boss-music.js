import action from './action.js';

// Original boss scores. The director handles engagement, phase changes and
// score crossfades for each player. Source files are naturally looping stereo Oggs.
const bosses = [
  'gatekeeper',
  'kraken',
  'false-warden',
  'false-wayfarer',
  'false-scholar',
  'captain-ghost',
  'bone-parasite',
  'temple-priest',
  'temple-guardian',
  'jade-serpent',
];

const scores = Object.fromEntries(bosses.flatMap(id => [
  [`music.boss.${id}`, {
    bus: 'music', files: [`boss-music/${id}.ogg`], gain: 0.9,
  }],
  [`music.boss.${id}.phase2`, {
    bus: 'music', files: [`boss-music/${id}-phase2.ogg`], gain: 0.9,
  }],
]));

// Give the royal encounter its own score transitions on the same mixer layer.
export default {
  ...scores,
  'music.boss.hollow-king': action['music.action.underground'],
  'music.boss.hollow-king.phase2': action['music.action.boss'],
};
