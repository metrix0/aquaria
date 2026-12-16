import { noise } from './world/generation.js';

const BARK_SHADOW = '#3a281f';
const BARK_DARK = '#4a3529';
const BARK_MID = '#6b4c35';
const BARK_LIGHT = '#8a6445';
const LEAF_ABYSS = '#143627';
const LEAF_SHADOW = '#1e4a35';
const LEAF_MID = '#2d6a47';
const LEAF_BRIGHT = '#438a55';
const LEAF_TIP = '#68b064';
const LEAF_SUN = '#8ac973';

function drawCanopyCluster(rect, cx, cy, halfW, halfH, leanDir) {
  const w = halfW * 2;
  // Stepped organic silhouette: deep underside shadow -> mid canopy -> sunlit upper fronds -> dappled tips.
  rect(cx - halfW, cy - Math.round(halfH * 0.45), w, Math.round(halfH * 0.95), LEAF_ABYSS);
  rect(cx - halfW + 3, cy - Math.round(halfH * 0.72), w - 6, Math.round(halfH * 1.1), LEAF_SHADOW);
  rect(cx - Math.round(halfW * 0.72), cy - halfH, Math.round(w * 0.72), Math.round(halfH * 1.15), LEAF_SHADOW);

  // Mid-tone leafy body with staggered edges
  rect(cx - halfW + 2, cy - Math.round(halfH * 0.55), w - 5, Math.round(halfH * 0.72), LEAF_MID);
  rect(cx - Math.round(halfW * 0.78), cy - Math.round(halfH * 0.85), Math.round(w * 0.78), Math.round(halfH * 0.75), LEAF_MID);
  rect(cx - Math.round(halfW * 0.48), cy - halfH - 2, Math.round(w * 0.48), 5, LEAF_MID);

  // Sunlit leaf puffs
  const shift = leanDir * 2;
  rect(cx - Math.round(halfW * 0.68) + shift, cy - Math.round(halfH * 0.78), Math.round(w * 0.62), Math.round(halfH * 0.54), LEAF_BRIGHT);
  rect(cx - halfW + 5, cy - Math.round(halfH * 0.42), Math.round(halfW * 0.65), Math.round(halfH * 0.35), LEAF_BRIGHT);
  rect(cx + 2, cy - Math.round(halfH * 0.46), Math.round(halfW * 0.62), Math.round(halfH * 0.36), LEAF_BRIGHT);

  // Crown highlights & protruding leaf tufts
  rect(cx - Math.round(halfW * 0.42) + shift, cy - halfH, Math.round(w * 0.38), 4, LEAF_TIP);
  rect(cx - Math.round(halfW * 0.62), cy - Math.round(halfH * 0.58), 9, 3, LEAF_TIP);
  rect(cx + Math.round(halfW * 0.18), cy - Math.round(halfH * 0.62), 8, 3, LEAF_TIP);
  rect(cx - Math.round(halfW * 0.22) + shift, cy - halfH - 2, Math.round(w * 0.2), 2, LEAF_SUN);

  // Side frond tips breaking up horizontal silhouette
  rect(cx - halfW - 3, cy - 2, 4, 4, LEAF_SHADOW);
  rect(cx - halfW - 2, cy - 3, 3, 2, LEAF_MID);
  rect(cx + halfW - 1, cy - 1, 4, 4, LEAF_SHADOW);
  rect(cx + halfW - 1, cy - 2, 3, 2, LEAF_BRIGHT);
}

function drawVine(rect, x, y, length, sway, blossomColor) {
  let vx = x;
  for (let seg = 0; seg < length; seg += 3) {
    const t = seg / Math.max(1, length);
    const offset = Math.round(sway * t * t);
    vx = x + offset;
    const shade = seg % 6 === 0 ? LEAF_BRIGHT : LEAF_MID;
    rect(vx, y + seg, 2, Math.min(3, length - seg), LEAF_SHADOW);
    rect(vx, y + seg, 1, Math.min(3, length - seg), shade);
    if (seg > 4 && seg % 9 === 0) {
      rect(vx + (seg % 2 ? 2 : -2), y + seg, 2, 2, LEAF_TIP);
    }
  }
  if (blossomColor) {
    rect(vx - 1, y + length - 1, 3, 3, blossomColor);
  }
}

/** Render a multi-tiered tropical jungle tree with buttress roots, forked limbs, epiphytes, and draping lianas. */
export function drawJungleTree(rect, polygon, tree, time = 0, reducedMotion = false) {
  const seedA = noise(tree.tx, tree.ty, 301);
  const seedB = noise(tree.tx, tree.ty, 307);
  const dir = tree.direction || 1;
  const tall = tree.height >= 96;

  // 1. Sweeping buttress roots anchored into the jungle soil.
  const rootSpan = tall ? 11 : 8;
  const rootHeight = tall ? 13 : 9;
  polygon(
    [
      [tree.x - rootSpan, tree.y],
      [tree.x - 4, tree.y - rootHeight],
      [tree.x - 1, tree.y],
    ],
    BARK_DARK,
  );
  polygon(
    [
      [tree.x + 1, tree.y],
      [tree.x + 4, tree.y - rootHeight + 1],
      [tree.x + rootSpan, tree.y],
    ],
    BARK_SHADOW,
  );
  rect(tree.x - 6, tree.y - 5, 3, 5, BARK_MID);
  rect(tree.x + 3, tree.y - 4, 2, 4, BARK_MID);
  rect(tree.x - rootSpan + 2, tree.y - 2, 3, 2, LEAF_MID);
  rect(tree.x + rootSpan - 4, tree.y - 2, 3, 2, LEAF_SHADOW);

  // 2. Textured trunk strips with moss patches and bark ridges.
  for (const [i, strip] of tree.trunk.entries()) {
    rect(strip.x, strip.y, strip.width, 2, i % 5 === 0 ? BARK_DARK : BARK_MID);
    rect(strip.x + 1, strip.y, 2, 2, BARK_LIGHT);
    rect(strip.x + strip.width - 1, strip.y, 1, 2, BARK_SHADOW);
    if (i % 7 === 0) rect(strip.x, strip.y, 2, 2, LEAF_MID);
  }

  // Trunk epiphytes / bromeliad rosettes clinging to bark.
  if (tree.trunk.length > 14) {
    const epiIdx = Math.floor(tree.trunk.length * (0.42 + seedA * 0.14));
    const epiStrip = tree.trunk[epiIdx];
    if (epiStrip) {
      const side = dir * -1;
      const ex = epiStrip.x + (side > 0 ? epiStrip.width - 1 : -5);
      const ey = epiStrip.y - 2;
      rect(ex, ey, 6, 3, LEAF_MID);
      rect(ex + 1, ey - 2, 4, 2, LEAF_TIP);
      if (seedB > 0.45) rect(ex + 2, ey - 3, 2, 2, '#e07b53');
    }
  }

  const topStrip = tree.trunk[tree.trunk.length - 1];
  const topX = topStrip ? topStrip.x + Math.floor(topStrip.width / 2) : tree.x;
  const topY = tree.y - tree.height;

  // 3. Forked structural limbs connecting the upper trunk to flanking sub-crowns.
  const forkIdx = Math.max(2, Math.floor(tree.trunk.length * 0.72));
  const forkStrip = tree.trunk[forkIdx] ?? { x: topX - 3, y: topY + 20, width: 6 };
  const forkX = forkStrip.x + Math.floor(forkStrip.width / 2);
  const forkY = forkStrip.y;
  const leftCrownX = topX - (17 + Math.round(seedA * 6));
  const leftCrownY = topY - (dir < 0 ? 5 : 1);
  const rightCrownX = topX + (17 + Math.round(seedB * 6));
  const rightCrownY = topY - (dir > 0 ? 5 : 1);

  polygon(
    [
      [forkX - 3, forkY + 3],
      [leftCrownX + 4, leftCrownY + 4],
      [leftCrownX + 6, leftCrownY + 8],
      [forkX - 1, forkY + 8],
    ],
    BARK_DARK,
  );
  polygon(
    [
      [forkX + 1, forkY + 3],
      [rightCrownX - 4, rightCrownY + 4],
      [rightCrownX - 6, rightCrownY + 8],
      [forkX + 3, forkY + 8],
    ],
    BARK_SHADOW,
  );

  // Lower understory branch & foliage cluster on tall emergent trees.
  const sway = reducedMotion ? 0 : Math.sin(time * 1.45 + tree.tx * 0.7) * 1.4;
  if (tall && tree.trunk.length > 22) {
    const lowIdx = Math.floor(tree.trunk.length * (0.52 + seedB * 0.08));
    const lowStrip = tree.trunk[lowIdx];
    if (lowStrip) {
      const lx = lowStrip.x + Math.floor(lowStrip.width / 2);
      const ly = lowStrip.y;
      const bDir = -dir;
      const bx = lx + bDir * 17;
      const by = ly - 6;
      polygon(
        [
          [lx, ly],
          [bx, by + 2],
          [bx, by + 6],
          [lx, ly + 4],
        ],
        BARK_DARK,
      );
      drawCanopyCluster(rect, bx, by, 14, 9, bDir);
      drawVine(rect, bx + bDir * 8, by + 5, 14 + Math.round(seedA * 8), sway, null);
    }
  }

  // 4. Draping lianas & aerial vines behind/beneath the upper crowns.
  const blossoms = ['#e07b53', '#f0c88b', '#d86a8c'];
  const blossomA = blossoms[Math.abs(tree.tx) % blossoms.length];
  const blossomB = blossoms[Math.abs(tree.tx + 1) % blossoms.length];
  const vineSpecs = [
    [leftCrownX - 11, leftCrownY + 6, 16 + Math.round(seedA * 14), seedA > 0.55 ? blossomA : null],
    [leftCrownX + 3, leftCrownY + 8, 22 + Math.round(seedB * 12), null],
    [topX - 4, topY + 6, 14 + Math.round(seedB * 10), null],
    [rightCrownX - 3, rightCrownY + 8, 20 + Math.round(seedA * 14), seedB > 0.5 ? blossomB : null],
    [rightCrownX + 10, rightCrownY + 6, 15 + Math.round(seedB * 10), null],
  ];
  for (const [vx, vy, vlen, bColor] of vineSpecs) {
    drawVine(rect, vx, vy, vlen, sway, bColor);
  }

  // 5. Multi-tiered tropical canopy: flanking sub-crowns + towering central emergent crown.
  drawCanopyCluster(rect, leftCrownX, leftCrownY, 17 + Math.round(seedB * 3), 12, -1);
  drawCanopyCluster(rect, rightCrownX, rightCrownY, 17 + Math.round(seedA * 3), 12, 1);
  drawCanopyCluster(rect, topX + dir * 2, topY - 11, 20 + Math.round(seedA * 4), 14, dir);

  // 6. Canopy orchids / tropical fruits nestled in the sunlit leaves.
  rect(leftCrownX - 4, leftCrownY - 5, 3, 3, blossomA);
  rect(topX + dir * 5, topY - 15, 3, 3, blossomB);
  rect(rightCrownX + 3, rightCrownY - 4, 2, 2, blossomA);
}
