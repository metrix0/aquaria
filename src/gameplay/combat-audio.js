import { MATERIAL } from '../content.js';
import { playSound } from '../audio/engine.js';

// Initiating clients own their attack cues. Host replay deliberately bypasses
// these gameplay hooks, and incoming player damage uses the local player only.
export function combatSound(name, point = null, options = {}) {
  if (!name) return;
  const position = point && Number.isFinite(point.x) && Number.isFinite(point.y)
    ? { x: point.x, y: point.y } : undefined;
  playSound('sfx.combat.' + name, { position, emitter: point?.id, ...options });
}

const meleeWeapons = new Set(['spear', 'copper-spear', 'cobalt-spear', 'iron-sword', 'sunforged-scimitar', 'captains-cutlass', 'morningstar']);
export function meleeCue(weapon, action) {
  return 'melee.' + (meleeWeapons.has(weapon) ? weapon : 'fist') + '.' + action;
}

export function combatSurfaceSound(material, position) {
  let surface = 'stone';
  if ([MATERIAL.wood, MATERIAL.door, MATERIAL.workbench].includes(material)) surface = 'wood';
  else if ([MATERIAL.sand, MATERIAL.soil, MATERIAL.air].includes(material)) surface = 'earth';
  else if ([MATERIAL.copper, MATERIAL.iron, MATERIAL.cobalt, MATERIAL.cauldron].includes(material)) surface = 'metal';
  combatSound('impact.' + surface, position);
}
