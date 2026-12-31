import { zoneAt, ZONES } from './world/zones.js';
import { TILE } from './world/generation.js';
import { GATEKEEPER_ARENA } from './world/island-cave.js';
import { gatekeeperBypass } from './gameplay/enemies/gatekeeper.js';

export const ENTRY_DELAY = 650;
export const GLOBAL_COOLDOWN = 6000;
export const ZONE_COOLDOWN = 30000;

// Use the same threshold as the Gatekeeper's grab. Both exits start level
// with the arena floor. Beyond them, swimming or digging between galleries
// must not count as leaving the dungeon. Audio still uses the terrain zone.
export function titleZoneAt(player, world) {
  const region = zoneAt(player);
  if (region === 'underground' || gatekeeperBypass(player)) {
    return world.gatekeeperDefeated ? 'underground' : null;
  }
  return region;
}

// A candidate must remain stable before becoming the current zone. A pending
// title is discarded when the player leaves; titles never queue up behind it.
export function createZoneTracker(initialZone) {
  let current = initialZone, candidate = initialZone, since = 0, pending = null;
  let lastTitle = -Infinity, silentEntry = false;
  const shownAt = new Map();
  return {
    update(zone, now, player) {
      if (zone !== candidate) {
        candidate = zone;
        since = now;
        // A warp straight to the lower rooms skips the gate. Check only at
        // crossing time, so a quick descent during the delay still announces.
        silentEntry = zone === 'underground' && player &&
          player.y > (GATEKEEPER_ARENA.floor + 12) * TILE; // Below the first cross gallery.
        pending = null;
      }
      if (candidate !== current && now - since >= ENTRY_DELAY) {
        current = candidate;
        pending = silentEntry || !Object.hasOwn(ZONES, current) || now - (shownAt.get(current) ?? -Infinity) < ZONE_COOLDOWN
          ? null : current;
      }
      if (pending && pending === candidate && now - lastTitle >= GLOBAL_COOLDOWN) {
        const title = pending;
        pending = null;
        lastTitle = now;
        shownAt.set(title, now);
        return title;
      }
      return null;
    },
  };
}

export function createZoneTitle(container) {
  const overlay = document.createElement('div');
  overlay.className = 'zone-title';
  overlay.setAttribute('role', 'status');
  overlay.setAttribute('aria-live', 'polite');
  overlay.hidden = true;
  const ornament = document.createElement('div');
  ornament.className = 'zone-title-ornament';
  ornament.setAttribute('aria-hidden', 'true');
  ornament.textContent = '◆';
  const name = document.createElement('div');
  name.className = 'zone-title-name';
  const subtitle = document.createElement('div');
  subtitle.className = 'zone-title-subtitle';
  subtitle.hidden = true;
  const rule = document.createElement('div');
  rule.className = 'zone-title-rule';
  overlay.append(ornament, name, rule, subtitle);
  container.append(overlay);
  let timer;
  function clear() {
    clearTimeout(timer);
    overlay.hidden = true;
    overlay.classList.remove('zone-title--persistent', 'zone-title--dramatic');
    name.textContent = '';
    subtitle.textContent = '';
    subtitle.hidden = true;
  }
  return {
    clear,
    show(zoneOrTitle, options = {}) {
      clear();
      const entry = Object.hasOwn(ZONES, zoneOrTitle)
        ? ZONES[zoneOrTitle]
        : { name: String(zoneOrTitle ?? ''), color: options.color ?? '#8de8dc' };
      overlay.style.setProperty('--zone-accent', entry.color);
      overlay.classList.toggle('zone-title--persistent', Boolean(options.persistent));
      overlay.classList.toggle('zone-title--dramatic', Boolean(options.dramatic));
      const hasTitle = entry.name.length > 0;
      ornament.hidden = !hasTitle;
      name.hidden = !hasTitle;
      rule.hidden = !hasTitle;
      name.textContent = entry.name;
      if (options.subtitle) {
        subtitle.textContent = options.subtitle;
        subtitle.hidden = false;
      }
      overlay.hidden = !hasTitle && !options.subtitle;
      if (!overlay.hidden && !options.persistent) {
        timer = setTimeout(clear, options.durationMs ?? 4800);
      }
    },
    revealSubtitle(text) {
      subtitle.textContent = String(text ?? '');
      subtitle.hidden = !subtitle.textContent;
      // Retrigger reveal animation cleanly
      subtitle.classList.remove('zone-title-subtitle--reveal');
      void subtitle.offsetWidth;
      subtitle.classList.add('zone-title-subtitle--reveal');
    },
  };
}
