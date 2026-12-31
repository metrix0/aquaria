// Match the four shades of the outfit, plus shared colors for petals, gold and leaves.
const details = {
  w: '#fff8e8', p: '#ff9db0', i: '#302438', y: '#ffc349',
  a: '#e87f32', g: '#28795a', m: '#9fe261',
};
const thread = { b: 'base', s: 'wet', l: 'light', t: 'trim' };

// Group adjacent pixels once and batch by color to minimize canvas state changes.
// The loose end of a wing or ribbon can sway independently of its anchor.
export function motif(x, y, rows, looseFrom = Infinity) {
  const colors = {};
  rows.forEach((row, j) => {
    for (let i = 0; i < row.length;) {
      const color = row[i];
      let end = i + 1;
      while (row[end] === color) end++;
      if (color !== '.') (colors[color] ??= []).push({ x: x + i, y: y + j, width: end - i });
      i = end;
    }
  });
  return { colors: Object.entries(colors), looseFrom };
}

export function drawMotif(rect, piece, silk, sway = 0, dy = 0) {
  for (const [key, runs] of piece.colors) {
    const color = details[key] ?? silk[thread[key]];
    for (const run of runs) {
      const dx = run.y >= piece.looseFrom ? sway : 0;
      rect(run.x + dx, run.y + dy, run.width, 1, color);
    }
  }
}
