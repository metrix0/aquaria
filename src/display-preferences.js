export function preference(name) {
  try { return localStorage.getItem('aquaria.preference.' + name) === 'true'; }
  catch { return false; }
}

export function setPreference(name, enabled) {
  try { localStorage.setItem('aquaria.preference.' + name, String(enabled)); }
  catch {}
}

export function reducedEffects() {
  return preference('reduceMotion') || matchMedia('(prefers-reduced-motion: reduce)').matches;
}
