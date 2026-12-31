function sameKeys(a, b) {
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

// Most creatures in a snapshot share the same fields. Send each layout
// once per packet so no previous packet is needed to decode a movement.
export function statePacket(seq, mobs, compact) {
  if (!compact || mobs.length < 4) return { type: 'state', seq, mobs };
  const byLength = new Map(), layouts = [], rows = [];
  for (const mob of mobs) {
    const keys = Object.keys(mob);
    if (keys.length > 256) return { type: 'state', seq, mobs };
    // Compare the few layouts of this length without serializing every key list.
    const candidates = byLength.get(keys.length);
    let index = candidates?.find(i => sameKeys(keys, layouts[i]));
    if (index === undefined) {
      index = layouts.length;
      if (candidates) candidates.push(index);
      else byLength.set(keys.length, [index]);
      layouts.push(keys);
      // Heterogeneous packets can be smaller as objects.
      if (layouts.length > mobs.length / 2) return { type: 'state', seq, mobs };
    }
    const row = Object.values(mob);
    row.unshift(index);
    rows.push(row);
  }
  return { type: 'state', seq, layouts, rows };
}

export function stateMobs(packet) {
  if (Array.isArray(packet.mobs)) return packet.mobs.slice(0, 400);
  const { layouts, rows } = packet;
  if (!Array.isArray(layouts) || !Array.isArray(rows) || layouts.length > 400 || rows.length > 400) return [];
  for (const keys of layouts) {
    if (!Array.isArray(keys) || keys.length > 256 ||
        keys.some(key => typeof key !== 'string' || key === '__proto__' || key === 'constructor' || key === 'prototype')) return [];
  }
  const mobs = [];
  for (const row of rows) {
    if (!Array.isArray(row) || !Number.isInteger(row[0])) continue;
    const keys = layouts[row[0]];
    if (!keys || row.length !== keys.length + 1) continue;
    const mob = {};
    for (let i = 0; i < keys.length; i++) mob[keys[i]] = row[i + 1];
    mobs.push(mob);
  }
  return mobs;
}
