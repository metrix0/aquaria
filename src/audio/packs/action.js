const action = (name) => ({
  bus: 'music',
  files: [`action/${name}.ogg`],
  gain: 0.9,
});

export default {
  'music.action.default': action('default'),
  'music.action.ocean': action('ocean'),
  'music.action.cave': action('cave'),
  'music.action.underground': action('underground'),
  'music.action.jungle': action('jungle'),
  'music.action.sailing': action('sailing'),
  'music.action.shipwreck': action('shipwreck'),
  'music.action.water-temple': action('water-temple'),
  'music.action.jungle-temple': action('jungle-temple'),
  'music.action.mermaid': action('mermaid'),
  'music.action.boss': action('boss'),
};
