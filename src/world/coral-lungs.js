// Shared timing and geometry for the simulation and artwork.
export const CORAL_LUNG_PERIOD = 8;
export const CORAL_LUNG_RADIUS = 43;
export const CORAL_LUNG_CENTER = 42;
export const CORAL_LUNG_REFILL = 14;

export function coralLungBreath(lung, elapsed) {
  const phase = ((elapsed + lung.phase) % CORAL_LUNG_PERIOD + CORAL_LUNG_PERIOD) % CORAL_LUNG_PERIOD;
  const swell = phase < 2 ? phase / 2 : phase < 5.8 ? 1 : Math.max(0, (8 - phase) / 2.2);
  return { swell: swell * swell * (3 - 2 * swell), active: phase >= 2 && phase < 5.8, phase };
}

export function coralLungContains(lung, x, y) {
  return Math.hypot(x - lung.x, y - (lung.y - CORAL_LUNG_CENTER)) < CORAL_LUNG_RADIUS;
}

export function coralLungIntact(lung, wet, solid) {
  return solid(lung.x, lung.y) && wet(lung.x, lung.y - 8)
    && wet(lung.x, lung.y - CORAL_LUNG_CENTER);
}

// Sparse deterministic sites on both approaches, separate from existing vents.
export function generateCoralLungs({ tile, westExtension, groundAt, wet, solid, vents }) {
  const columns = [-135,-215,-285,-365,-445,-525,-605,-685,-765,
    175,315,440,580,720,860,1000,1140,1280,1410];
  const lungs = [];
  for (const [index, column] of columns.entries()) {
    for (const shift of [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5]) {
      const tx = westExtension + column + shift;
      const x = (tx + .5) * tile, y = groundAt(tx) * tile;
      if (vents.some(v => Math.abs(v.x - x) < 7 * tile)) continue;
      if (!solid(x, y)) continue;
      // A clear footprint and a fully submerged breathing chamber.
      if (![-24,-12,0,12,24].every(dx =>
        [8,24,40,56,72,84].every(dy => wet(x + dx, y - dy)))) continue;
      lungs.push({ x, y, phase: (index * 2.37) % CORAL_LUNG_PERIOD, variant: index % 3 });
      break;
    }
  }
  return lungs;
}
