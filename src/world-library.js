import { config } from './config.js';
import { getClient } from './multiplayer/client.js';
import { normalizeLives } from './lives.js';

const prefix = 'aquaria.world.';
const lostPrefix = 'aquaria.lost.';
export const active = () => sessionStorage.getItem('aquaria.active');
export const saveKey = id => id === 'legacy' ? 'aquaria.save' : 'aquaria.slot.' + id;
export const roomKey = id => 'aquaria.room.' + id;
export const lostWorld = id => localStorage.getItem(lostPrefix + id) !== null;
export const worldInfo = id => JSON.parse(localStorage.getItem(prefix + id) || '{}');
export const selectWorld = id => {
  sessionStorage.setItem('aquaria.active', id);
  localStorage.setItem('aquaria.last', id);
};

export function deselectWorld(id) {
  if (id && active() === id) sessionStorage.removeItem('aquaria.active');
}

function exhausted(snapshot) {
  return snapshot?.deleted === true || normalizeLives(snapshot?.player?.lives ?? snapshot?.lives) === 0;
}

export const eliminated = id => localStorage.getItem('aquaria.eliminated.' + id) !== null;

export function loseRoom(id) {
  localStorage.removeItem(roomKey(id));
  localStorage.setItem('aquaria.eliminated.' + id, '1');
}

export function roomLost(id) {
  if (eliminated(id)) return true;
  try { return exhausted(JSON.parse(localStorage.getItem(roomKey(id)))); }
  catch { return false; }
}

export function worlds() {
  if (localStorage.getItem('aquaria.save') && !localStorage.getItem(prefix + 'legacy') && !lostWorld('legacy'))
    record('legacy', {name:'Original world'});
  return Object.keys(localStorage).filter(k => k.startsWith(prefix)).flatMap(key => {
    try {
      const world = JSON.parse(localStorage.getItem(key));
      const snapshot = JSON.parse(localStorage.getItem(saveKey(world.id)));
      return !lostWorld(world.id) && snapshot && !exhausted(snapshot) ? [world] : [];
    } catch {
      return []; // A damaged slot must not hide other worlds.
    }
  });
}

export function record(id, fields) {
  if (lostWorld(id)) return;
  const row = {...worldInfo(id), id, ...fields};
  localStorage.setItem(prefix + id, JSON.stringify(row));
  return row;
}

// Saved-world IDs are never reused. Keep only an owner-scoped deletion marker
// so an offline device, an old tab or a late sync cannot restore a lost world.
export function loseWorld(id, owner = worldInfo(id).owner, pending = true) {
  localStorage.removeItem(saveKey(id));
  localStorage.removeItem(prefix + id);
  localStorage.setItem(lostPrefix + id, JSON.stringify({owner, modified: Date.now(), pending: !!owner && pending}));
  if (localStorage.getItem('aquaria.last') === id) localStorage.removeItem('aquaria.last');
  deselectWorld(id);
}

export function pendingLosses(owner) {
  return Object.keys(localStorage).some(key => {
    if (!key.startsWith(lostPrefix)) return false;
    const lost = JSON.parse(localStorage.getItem(key));
    return lost?.pending && lost.owner === owner;
  });
}

export const account = () => getClient(config);

export async function sendSignInLink(email, action = 'load-game') {
  const redirect = new URL('/start/', location.origin);
  redirect.searchParams.set('continue', action);
  return (await account()).auth.signInWithOtp({ email, options: { emailRedirectTo: redirect.href } });
}

let syncing;
export function syncWorlds() {
  if (!config.url) return Promise.resolve();
  syncing ??= sync().finally(() => { syncing = null; });
  return syncing;
}

// A background pass may already have read the previous snapshot. Only
// confirm the revision saved by this pause, even if another tab is playing.
export async function syncSavedWorld(id) {
  const { modified } = worldInfo(id);
  if (syncing) await syncing.catch(() => {});
  const result = await syncWorlds();
  if (!result) return 'device';
  const current = worldInfo(id);
  if (current.modified !== modified || result.versions.get(id) > modified) return 'changed';
  if (!modified || current.owner !== result.owner ||
      result.versions.get(id) !== modified) throw new Error('World save was not confirmed.');
  return 'account';
}

async function sync() {
  const client = await account();
  const session = await client.auth.getSession();
  if (session.error) throw session.error;
  const user = session.data.session?.user;
  if (!user) return;
  const table = client.from('aquaria_saved_worlds');
  const {data, error} = await table.select('*').eq('owner', user.id);
  if (error) throw error;
  const remote = new Map(data.map(row => [row.id, row]));
  const versions = new Map();
  for (const row of data) {
    const local = worldInfo(row.id);
    if (local.owner && local.owner !== user.id) {
      remote.delete(row.id);
      continue;
    }
    if (row.snapshot?.deleted === true && !lostWorld(row.id)) loseWorld(row.id, user.id, false);
  }
  for (const world of worlds()) {
    if (world.owner && world.owner !== user.id) continue;
    const snapshot = localStorage.getItem(saveKey(world.id));
    if (!snapshot || lostWorld(world.id)) continue;
    const upstream = remote.get(world.id);
    if (upstream && upstream.modified >= (world.modified || 0)) {
      if (!exhausted(upstream.snapshot)) versions.set(world.id, upstream.modified);
      continue;
    }
    // Another device may have retired the slot since our SELECT. Never replace
    // an unseen row or a snapshot that changed while this upload was in flight.
    const values = { name: world.name, modified: world.modified || 1, snapshot: JSON.parse(snapshot) };
    const result = upstream
      ? await table.update(values, { count: 'exact' }).eq('owner', user.id).eq('id', world.id)
          .eq('modified', upstream.modified).is('snapshot->>deleted', null)
      : await table.upsert({ owner: user.id, id: world.id, ...values }, { ignoreDuplicates: true, count: 'exact' });
    if (result.error) throw result.error;
    if (result.count !== 1) {
      // The tab that opened the sign-in link may have saved the same revision.
      // Read it back without retrying a write over a changed or deleted world.
      const check = await table.select('modified').eq('owner', user.id).eq('id', world.id)
        .is('snapshot->>deleted', null);
      if (check.error) throw check.error;
      const latest = check.data?.[0]?.modified;
      if (latest !== values.modified) {
        if (latest) versions.set(world.id, latest);
        continue;
      }
    }
    versions.set(world.id, values.modified);
    if (lostWorld(world.id)) loseWorld(world.id, user.id);
    else record(world.id, { owner: user.id });
    remote.delete(world.id);
  }
  // RLS allows upserts, not DELETE. The marker replaces the entire snapshot.
  for (const key of Object.keys(localStorage).filter(k => k.startsWith(lostPrefix))) {
    const id = key.slice(lostPrefix.length);
    const lost = JSON.parse(localStorage.getItem(key));
    if (lost?.owner !== user.id) continue;
    if (!remote.get(id)?.snapshot?.deleted) {
      const result = await table.upsert({ owner: user.id, id, name: '', modified: lost.modified, snapshot: { deleted: true } });
      if (result.error) throw result.error;
    }
    if (lost.pending) localStorage.setItem(key, JSON.stringify({ ...lost, pending: false }));
  }
  for (const row of remote.values()) {
    const local = worldInfo(row.id);
    if (lostWorld(row.id) || exhausted(row.snapshot) || (local.modified || 0) > row.modified) continue;
    if (local.modified === row.modified && local.owner === user.id) continue;
    localStorage.setItem(saveKey(row.id), JSON.stringify(row.snapshot));
    record(row.id,{name:row.name,modified:row.modified,owner:user.id});
  }
  return { owner: user.id, versions };
}
