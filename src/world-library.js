import { config } from './config.js';
import { getClient } from './multiplayer/client.js';

const prefix = 'aquaria.world.';
export const active = () => sessionStorage.getItem('aquaria.active') || localStorage.getItem('aquaria.last') || 'legacy';
export const saveKey = id => id === 'legacy' ? 'aquaria.save' : 'aquaria.slot.' + id;
export const selectWorld = id => {
  sessionStorage.setItem('aquaria.active', id);
  localStorage.setItem('aquaria.last', id);
};
export function worlds() {
  if (localStorage.getItem('aquaria.save') && !localStorage.getItem(prefix + 'legacy'))
    record('legacy', {name:'Original world'});
  return Object.keys(localStorage).filter(k => k.startsWith(prefix)).map(k => JSON.parse(localStorage[k]));
}
export function record(id, fields) {
  const key = prefix + id;
  const row = {...JSON.parse(localStorage.getItem(key) || '{}'), id, ...fields};
  localStorage.setItem(key, JSON.stringify(row));
  return row;
}
export const account = () => getClient(config);
let syncing;
export function syncWorlds() {
  if (!config.url) return Promise.resolve();
  syncing ??= sync().finally(() => { syncing = null; });
  return syncing;
}
async function sync() {
  const client = await account();
  const user = (await client.auth.getSession()).data.session?.user;
  if (!user) return;
  const table = client.from('aquaria_saved_worlds');
  const {data, error} = await table.select('*').eq('owner', user.id);
  if (error) throw error;
  const remote = new Map(data.map(row => [row.id,row]));
  for (const world of worlds()) {
    if (world.owner && world.owner !== user.id) continue;
    const snapshot = localStorage.getItem(saveKey(world.id));
    if (!snapshot) continue;
    const upstream = remote.get(world.id);
    if (upstream && upstream.modified >= (world.modified || 0)) continue;
    const result = await table.upsert({owner:user.id,id:world.id,name:world.name,modified:world.modified || 1,snapshot:JSON.parse(snapshot)});
    if (result.error) throw result.error;
    record(world.id,{owner:user.id});
    remote.delete(world.id);
  }
  for (const row of remote.values()) {
    const local = JSON.parse(localStorage.getItem(prefix + row.id) || '{}');
    if (local.modified === row.modified && local.owner === user.id) continue;
    localStorage.setItem(saveKey(row.id), JSON.stringify(row.snapshot));
    record(row.id,{name:row.name,modified:row.modified,owner:user.id});
  }
}
