// The near arm covers the right of the torso. Offset collars, hems and buttons
// towards the exposed side so the details also read on the slim body.
function jacket(rect, item, left, waist, hem, lining) {
  const { wet, base, light } = item;
  rect(left - 1, 10, waist + 2, hem - 9, wet);
  rect(left, 10, waist, hem - 10, base);
  rect(-1, 10, 2, hem - 10, lining);
  rect(-2, 11, 1, hem - 11, light);
  rect(-3, 10, 2, 1, light);
  rect(1, 10, 2, 1, light);
}

function skirt(rect, left, waist, flutter, base, wet, light) {
  const side = left - 2 + Math.sign(flutter);
  rect(left, 14, waist, 2, wet);
  rect(left - 1, 15, waist + 2, 3, base);
  rect(side, 17, waist + 4, 2, base);
  rect(side, 19, waist + 4, 1, wet);
  rect(left - 1, 16, 1, 3, wet);
  rect(-1, 16, 1, 3, light);
}

export function drawEveryday(rect, item, waist, flutter, skin) {
  const { id, wet, base, light, trim, leggings: pants } = item;
  const left = -(waist - 1) / 2;
  // Cover the original belt and the tops of both legs in every pose.
  rect(left, 15, waist, 3, pants.back);
  rect(left + 1, 15, waist - 2, 3, pants.front);

  if (id === 'white-tee' || id === 'striped-tee') {
    rect(left, 10, waist, 6, base);
    rect(-2, 10, 3, 1, trim);
    rect(left, 11, 1, 4, wet);
    if (id === 'striped-tee') {
      rect(left - 1, 11, waist + 2, 1, trim);
      rect(left, 13, waist, 1, trim);
      rect(left, 15, waist, 1, trim);
    } else {
      rect(left + 1, 11, 2, 2, light);
      rect(left + 1, 13, 2, 1, trim);
      rect(left + 1, 16, 1, 2, pants.light);
      rect(-1, 16, 1, 1, '#ecb768');
    }
  } else if (id === 'rose-cardigan') {
    jacket(rect, item, left, waist, 16, trim);
    rect(-2, 10, 4, 1, trim);
    rect(-1, 13, 2, 3, base);
    rect(-1, 13, 1, 1, trim);
    rect(-1, 15, 1, 1, trim);
    rect(left - 1, 16, waist + 2, 1, light);
  } else if (id === 'denim-jacket') {
    jacket(rect, item, left, waist, 15, trim);
    rect(left - 1, 11, 2, 2, wet);
    rect(left - 1, 11, 2, 1, light);
    rect(left, 12, 1, 1, '#ffc875');
    rect(left - 1, 14, waist + 2, 1, light);
    rect(-1, 14, 2, 2, trim);
  } else if (id === 'black-dress') {
    rect(left, 10, waist, 5, base);
    rect(-2, 10, 3, 1, skin.face);
    rect(-1, 11, 1, 1, trim);
    rect(left - 1, 15, waist + 2, 4, base);
    rect(left, 15, 1, 3, light);
    rect(left - 1, 18, waist + 2, 1, wet);
    rect(left, 14, waist, 1, wet);
    rect(-1, 14, 2, 1, trim);
  } else if (id === 'sage-hoodie') {
    rect(left - 2, 9, waist + 3, 4, wet);
    rect(left - 2, 9, 4, 2, light);
    rect(left - 1, 11, waist + 2, 6, base);
    rect(left - 1, 17, waist + 2, 1, wet);
    rect(-2, 11, 1, 3, trim);
    rect(0, 11, 1, 2, trim);
    rect(left, 15, waist - 1, 2, wet);
    rect(left + 1, 15, waist - 3, 2, light);
  } else if (id === 'linen-shorts') {
    rect(-2, 10, 4, 1, light);
    rect(-1, 11, 1, 2, skin.shade);
    rect(left - 1, 15, waist + 2, 3, pants.front);
    rect(left, 14, waist, 1, pants.back);
    rect(-1, 14, 2, 1, trim);
    rect(left, 15, 1, 3, pants.light);
    rect(0, 17, 1, 2, pants.back);
    rect(left - 1, 18, waist + 2, 1, trim);
  } else if (id === 'sundress' || id === 'wrap-dress') {
    skirt(rect, left, waist, flutter, base, wet, light);
    if (id === 'sundress') {
      rect(-2, 10, 3, 1, skin.face);
      rect(left, 14, waist, 1, trim);
      rect(-1, 12, 1, 1, trim);
      for (let x = left - 1; x <= -left; x += 3) {
        rect(x, 16, 1, 1, trim);
        rect(x + 1, 18, 1, 1, trim);
      }
    } else {
      rect(-2, 10, 3, 1, skin.face);
      rect(-1, 11, 1, 1, skin.shade);
      for (let i = 0; i < 4; i++) rect(1 - i, 10 + i, 1, 1, light);
      rect(left, 14, waist, 1, trim);
      rect(left - 1, 14, 2, 2, wet);
      rect(left - 2, 16, 1, 2, light);
      rect(-2, 18, 4, 1, wet);
      rect(-1, 17, 3, 1, wet);
    }
  } else if (id === 'leather-jacket') {
    jacket(rect, item, left, waist, 14, '#a7394e');
    rect(left - 1, 9, 2, 2, wet);
    rect(1, 9, 2, 2, wet);
    rect(left, 10, 1, 1, trim);
    for (let i = 0; i < 4; i++) rect(1 - i, 11 + i, 1, 1, trim);
    rect(left, 15, waist, 1, wet);
    rect(-1, 15, 2, 1, trim);
  } else if (id === 'pleated-skirt') {
    rect(left, 10, waist, 4, base);
    rect(-3, 10, 5, 1, light);
    rect(-1, 11, 1, 2, trim);
    rect(left, 14, waist, 2, pants.back);
    rect(left - 1, 15, waist + 2, 4, pants.front);
    rect(left - 2, 17, waist + 4, 2, pants.front);
    for (let x = left - 1; x <= -left; x += 3) {
      rect(x, 16, 1, 3, pants.back);
      rect(x + 1, 16, 1, 3, pants.light);
    }
    rect(left - 2, 19, waist + 4, 1, pants.back);
  } else if (id === 'overalls') {
    rect(left, 10, waist, 5, base);
    rect(-2, 10, 1, 4, pants.front);
    rect(1, 10, 1, 4, pants.front);
    rect(-2, 12, 4, 4, pants.front);
    rect(-2, 12, 1, 1, trim);
    rect(1, 12, 1, 1, trim);
    rect(-2, 14, 3, 2, pants.back);
    rect(-2, 14, 3, 1, pants.light);
    rect(left, 16, waist, 1, pants.light);
  } else if (id === 'cable-knit') {
    rect(left - 1, 11, waist + 2, 6, base);
    rect(left, 9, waist, 2, light);
    rect(left, 11, waist, 1, trim);
    for (let x = left; x < -left; x += 3) {
      rect(x, 12, 1, 1, light);
      rect(x + 1, 13, 1, 1, light);
      rect(x, 14, 1, 1, light);
      rect(x, 16, 1, 1, wet);
    }
  } else if (id === 'blazer' || id === 'trench-coat') {
    const trench = id === 'trench-coat';
    const hem = trench ? 20 : 17;
    jacket(rect, item, left, waist, hem, trim);
    rect(-2, 11, 1, 1, light);
    rect(-1, 12, 1, 1, light);
    rect(0, 11, 1, 1, light);
    rect(-1, 13, 2, hem - 13, base);
    rect(-1, 14, 1, 1, trench ? wet : '#edbc65');
    if (trench) {
      rect(left - 1, 15, waist + 2, 1, wet);
      rect(-1, 15, 2, 1, trim);
      rect(0, 16, 1, 4, wet);
      rect(left - 1, 16, 2, 1, wet);
      rect(left - 1, 17, 1, 3, light);
      rect(left - 2, 19, 1, 2, wet);
    }
  } else if (id === 'plaid-shirt') {
    rect(left, 10, waist, 6, base);
    rect(left, 11, waist, 1, light);
    rect(left, 14, waist, 1, light);
    for (let x = left; x <= -left; x += 3) {
      rect(x, 10, 1, 6, wet);
      rect(x, 11, 1, 1, trim);
      rect(x, 14, 1, 1, trim);
    }
  } else if (id === 'track-set') {
    rect(left, 9, waist, 2, wet);
    rect(left - 1, 11, waist + 2, 5, base);
    rect(left - 1, 12, waist + 2, 1, trim);
    rect(-1, 10, 1, 6, light);
    rect(left, 16, waist, 1, wet);
    rect(left, 17, 1, 2, trim);
  } else if (id === 'cargo-pants') {
    rect(left, 10, waist, 4, base);
    rect(left, 14, waist, 1, pants.back);
    rect(-1, 14, 1, 1, trim);
    rect(left - 1, 15, waist + 2, 3, pants.front);
    rect(left - 2, 16, 3, 3, pants.back);
    rect(left - 2, 16, 3, 1, pants.light);
    rect(left - 1, 17, 1, 1, trim);
  }
}
