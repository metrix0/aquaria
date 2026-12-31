import { motif, drawMotif } from './city-motif.js';

// These sit behind the arms and legs. The inner ends tuck under the body
// so the free edges can move even on the narrowest character.
const backs = {
  bunny: motif(-9, 13, [
    '...ttt',
    '..ttwtt',
    '.ttlwwtt',
    '.twwwwlt',
    '..ttllt',
    '...tt',
  ]),
  cat: motif(-13, 9, [
    '..llb',
    '.lbbbs',
    '.lb.ss',
    '.lb',
    '.lbb',
    '..lbb....bs',
    '...lbbbbbbbs',
    '....ssbbbbs',
  ]),
  moth: motif(-15, 5, [
    '.ss',
    'sllss',
    'slbtllss',
    'sbbbtllls',
    '.sbbbstlls',
    '.sblbbbstls',
    '..slttbbbbls',
    '...sllltbbbs',
    '....sssbbbbbs',
    '...slbbbltbbs',
    '..slbtbbblbs',
    '..sbtstbbls',
    '..slbtbbls',
    '...sllsss',
    '...sls',
    '..st',
  ]),
  honeybee: motif(-12, 7, [
    '...ttt',
    '..twwtt',
    '..twwltt',
    '...twwlt',
    'ttt.ttwlt',
    'twwttttwt',
    '.twwwwwttt',
    '..tttttttt',
  ]),
  fox: motif(-15, 9, [
    'tt',
    'tttt',
    'ttwttbs',
    '.tttbbbs',
    '.stbblbbs',
    '..sbblbbbs.bbs',
    '..sbbblbbbbbbs',
    '...sbbbllllbs',
    '....ssbbbbbs',
    '......sssss',
  ]),
  axolotl: motif(-14, 12, [
    'll..llll',
    '.lllbblbl',
    '.lbblllblbbll',
    '..sbbbbbbbbbb',
    '...ssbbbbbbb',
    '.....slllls',
  ]),
  duck: motif(-9, 13, ['tt..tt', '.tttlltt', '..tlllt', '...bbt']),
  rose: motif(-11, 12, [
    '..ssss',
    '..sllbs',
    '...sbbbls',
    '..sllbblls',
    '.sbbsssbs',
    'sbbbs.sbls',
    'sbs...sbs',
    'ss....ss',
  ]),
  swan: motif(-14, 8, [
    'll',
    'blll',
    '.bllll',
    'l.blllbl',
    '.llbbllbl',
    '..llllbllb',
    '.bbbbblllbl',
    '...lllllbbbl',
    '....bblllbbs',
    '......sbbbs',
  ]),
};

export function drawCostumeBack(rect, silk, flutter) {
  const back = backs[silk.id];
  if (back) drawMotif(rect, back, silk, 0, flutter);
  if (silk.id === 'witch') {
    const x = -10 + flutter;
    rect(-6, 10, 5, 9, silk.wet);
    rect(x + 2, 13, -x, 6, silk.base);
    rect(x, 16, -x, 4, silk.wet);
    rect(x, 20, 8, 1, silk.light);
    rect(x + 3, 16, 1, 3, silk.trim);
    rect(x + 2, 17, 3, 1, silk.trim);
  }
}

function bow(rect, color, knot) {
  rect(-3, 10, 2, 3, color);
  rect(0, 10, 2, 3, color);
  rect(-2, 12, 1, 2, color);
  rect(0, 12, 1, 2, color);
  rect(-1, 11, 1, 2, knot);
}

// Draw over the hips after both leg passes, under the armor and near arm.
// Keep skirt widths relative to the waist and leave moving feet exposed.
export function drawCostume(rect, silk, waist, flutter) {
  const { cut, id, base, wet, light, trim } = silk;
  const half = (waist - 1) / 2;
  const left = -half;
  const hem = left - 2;
  const billow = Math.sign(flutter);
  rect(left, 14, waist, 4, wet);
  rect(left + 1, 14, waist - 2, 3, base);

  if (cut === 'tutu') {
    rect(left - 1, 14, waist + 2, 3, base);
    rect(hem - 1, 16, waist + 6, 2, light);
    for (let x = hem - 1; x <= half + 2; x += 3) {
      rect(x, 17, 2, 2, trim);
      rect(x + 1, 16, 1, 1, base);
      if (id === 'jelly') rect(x + billow, 19, 1, 2, light);
    }
    rect(left, 14, waist, 1, trim);
    bow(rect, trim, wet);
  } else if (cut === 'pleats') {
    rect(left - 1, 15, waist + 2, 2, base);
    rect(hem, 17, waist + 4, 2, base);
    for (let x = hem + 1; x < half + 2; x += 3) {
      rect(x, 16, 1, 3, wet);
      rect(x + 1, 16, 1, 2, light);
    }
    rect(hem, 18, waist + 4, 1, id === 'cat' ? trim : light);
    rect(left, 14, waist, 1, wet);
    rect(left, 10, waist, 1, light);
    bow(rect, trim, '#ffe08e');
  } else if (cut === 'apron') {
    rect(left - 1, 14, waist + 2, 4, base);
    rect(hem, 16, waist + 4, 3, base);
    rect(hem, 19, waist + 4, 1, trim);
    for (let x = hem; x < half + 2; x += 3) {
      rect(x, 16, 1, 3, light);
      rect(x, 17, 1, 1, trim);
    }
    rect(-2, 10, 1, 5, trim);
    rect(1, 10, 1, 5, trim);
    rect(-2, 12, 4, 5, trim);
    rect(-3, 15, 6, 3, trim);
    rect(-2, 18, 4, 1, light);
    rect(-1, 15, 2, 2, id === 'strawberry' ? base : '#78ac51');
    rect(0, 14, 1, 1, '#388454');
  } else if (cut === 'coat') {
    const shell = id === 'frog' ? trim : base;
    const collar = id === 'duck' ? '#4c9dde' : id === 'frog' ? base : trim;
    rect(left - 1, 11, waist + 2, 7, wet);
    rect(left, 11, waist, 6, shell);
    rect(left - 1, 16, waist + 2, 2, shell);
    rect(left - 1, 18, waist + 2, 1, wet);
    rect(left, 15, 2, 1, wet);
    rect(0, 11, 1, 7, light);
    rect(0, 13, 1, 1, wet);
    rect(0, 16, 1, 1, wet);
    rect(left - 1, 9, waist + 2, 2, collar);
    rect(-2, 11, 3, 1, collar);
    rect(left - 3, 10 + billow, 3, 2, collar);
  } else if (cut === 'petals') {
    rect(left, 10, waist, 1, trim);
    rect(-1, 11, 2, 1, trim);
    rect(0, 12, 1, 1, light);
    rect(hem, 16, waist + 4, 2, wet);
    for (let x = hem; x < half + 1; x += 3) {
      rect(x, 15, 3, 3, base);
      rect(x, 16, 1, 2, light);
      rect(x + 1, 18, 1, 1, trim);
    }
    rect(left, 14, waist, 1, trim);
    rect(-1, 14, 2, 3, light);
    rect(-1, 17, 1, 2, trim);
  } else if (cut === 'gown') {
    rect(left - 1, 15, waist + 2, 4, base);
    rect(hem - 1, 17, waist + 6, 3, base);
    rect(hem - 2, 19, waist + 7, 2, wet);
    rect(hem - 2, 19, waist + 7, 1, trim);
    rect(left - 1, 16, 1, 3, wet);
    rect(left - 2, 17, 1, 2, light);
    rect(-1, 15, 2, 4, light);
    rect(0, 17, 2, 2, light);
    rect(left, 14, waist, 1, trim);
    rect(left, 10, waist, 1, trim);
    rect(-2, 11, 3, 1, light);
    rect(-1, 12, 1, 1, trim);
  } else if (cut === 'stripes') {
    const band = id === 'honeybee' ? wet : light;
    rect(left, 11, waist, 2, band);
    rect(left, 15, waist, 2, band);
    rect(-2, 13, 3, 1, trim);
    rect(-1, 12, 1, 3, trim);
  } else if (cut === 'romper') {
    rect(-2, 11, 4, 6, trim);
    rect(-3, 13, 6, 3, trim);
    rect(0, 13, 1, 1, wet);
    rect(0, 15, 1, 1, wet);
    rect(left, 10, waist, 1, light);
  } else if (cut === 'overalls') {
    const denim = id === 'clover' ? '#337892' : '#8c5444';
    rect(left, 10, waist, 4, trim);
    rect(-2, 10, 1, 4, denim);
    rect(1, 10, 1, 4, denim);
    rect(-2, 12, 4, 5, denim);
    rect(left, 14, waist, 4, denim);
    rect(-2, 12, 1, 1, '#ffca5f');
    rect(1, 12, 1, 1, '#ffca5f');
    rect(-2, 14, 3, 2, light);
    rect(-1, 15, 1, 1, wet);
  }
}
