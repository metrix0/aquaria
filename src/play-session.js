import { config } from './config.js';
import { roomCode } from './multiplayer/client.js';
import { createBrowserSave } from './save.js';
import { consumeNewGame } from './start-flow.js';
import { account, active, deselectWorld, loseWorld, lostWorld, roomLost, saveKey, syncWorlds, worldInfo } from './world-library.js';

async function selectedWorld(worldId, invite) {
  if (lostWorld(worldId)) return null;
  const { owner } = worldInfo(worldId);
  if (owner) {
    if (!config.url) return null;
    const client = await account();
    const { data } = await client.auth.getSession();
    if (data.session?.user.id !== owner) return null;
  }

  const soloSave = createBrowserSave(saveKey(worldId));
  const { snapshot, migrated } = soloSave.load();
  if (snapshot?.player.lives === 0) {
    // Reloading while downed already costs one life in the save format.
    if (!invite) {
      loseWorld(worldId);
      void syncWorlds().catch(() => {});
    }
    return null;
  }
  if (snapshot) return { worldId, soloSave, snapshot, migrated };
  const newAppearance = !invite && consumeNewGame();
  return newAppearance ? { worldId, soloSave, newAppearance } : null;
}

async function openSession() {
  const invite = roomCode(location.hash);
  if (invite && (!config.url || !config.publishableKey || roomLost(invite))) return null;
  if (document.documentElement.classList.contains('dev-tools')) {
    const soloSave = createBrowserSave('aquaria.dev');
    const { snapshot, migrated } = soloSave.load();
    if (snapshot?.player.lives === 0) soloSave.clear();
    return { dev: true, invite, soloSave, migrated, snapshot: snapshot?.player.lives ? snapshot : null };
  }

  // A previous save is a Continue option, not an active session in a new tab.
  const worldId = active();
  if (worldId) {
    const world = await selectedWorld(worldId, invite);
    if (world) return { ...world, invite };
    deselectWorld(worldId);
  }
  // Joining from an invite does not require or create a personal world.
  return invite ? { invite } : null;
}

export const session = await openSession().catch(() => null);
