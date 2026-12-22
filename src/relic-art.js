// The split diamond is repeated on the old gates, the temple and its guardians.
export function drawSeal(rect, x, y, stone, trim, core) {
  rect(x - 3, y - 1, 7, 3, stone);
  rect(x - 1, y - 3, 3, 7, stone);
  for (const side of [-1, 1]) {
    rect(x - 1, y + side * 2, 3, 1, trim);
    rect(x + side * 2, y - 1, 1, 3, trim);
  }
  rect(x, y - 1, 1, 3, core);
}

// The lower strips drift independently where the fabric has torn.
export function drawPennant(rect, x, y, time, side, cloth, fold, trim) {
  rect(x - 6, y, 13, 2, '#493b42');
  rect(x - 6, y, 13, 1, trim);
  let dx = x;
  for (let i = 0; i < 5; i++) {
    dx = x + Math.round(i * .54 * Math.sin(time * 2 + side - i * .4));
    const top = y + 2 + i * 4;
    rect(dx - 4, top, 9, 4, cloth);
    rect(dx + 2, top, 2, 4, fold);
    rect(dx - 4, top, 1, 4, fold);
  }
  drawSeal(rect, x, y + 7, fold, trim, '#ffe3a7');
  rect(dx - 4, y + 22, 2, 3, cloth);
  rect(dx, y + 22, 3, side > 0 ? 2 : 5, cloth);
  rect(dx + 2, y + 22, 1, side > 0 ? 4 : 7, fold);
}

export function drawMinerLamp(rect, x, y, lit) {
  rect(x - 2, y - 1, 5, 3, '#49363a');
  rect(x - 1, y - 2, 3, 5, '#c2874c');
  rect(x - 1, y - 1, 3, 3, lit ? '#ffbd5a' : '#696267');
  rect(x, y - 1, 1, 2, lit ? '#ffface' : '#b3a598');
}

export function drawShellFossil(rect, x, y, deep) {
  const edge = deep ? '#ad9eb54a' : '#ccb69055';
  const shade = '#17152360';
  rect(x + 3, y + 4, 9, 8, shade);
  rect(x + 5, y + 3, 5, 1, edge);
  rect(x + 3, y + 4, 2, 1, edge);
  rect(x + 2, y + 5, 1, 5, edge);
  rect(x + 3, y + 10, 2, 1, edge);
  rect(x + 5, y + 11, 6, 1, edge);
  rect(x + 10, y + 4, 2, 1, edge);
  rect(x + 12, y + 5, 1, 6, edge);
  rect(x + 13, y + 10, 2, 3, edge);
  rect(x + 5, y + 7, 1, 4, edge);
  rect(x + 6, y + 6, 4, 1, edge);
  rect(x + 9, y + 7, 1, 2, edge);
  rect(x + 7, y + 9, 2, 1, edge);
}
