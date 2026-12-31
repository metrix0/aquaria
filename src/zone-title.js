import { ZONES } from './world/zones.js';

const titles = {
  ...ZONES,
  underground: { ...ZONES.underground, subtitle: 'The Forgotten Halls' },
  'crystal-abyss': { name: 'The Crystal Abyss', color: '#ffbc85' },
};

export const ENTRY_DELAY = 650;
export const GLOBAL_COOLDOWN = 6000;
export const ZONE_COOLDOWN = 30000;

// A candidate must remain stable before becoming the current zone. A pending
// title is discarded when the player leaves; titles never queue up behind it.
export function createZoneTracker(initialZone) {
  let current = initialZone, candidate = initialZone, since = 0, pending = null;
  let lastTitle = -Infinity;
  const shownAt = new Map();
  return {
    update(zone, now) {
      if (zone !== candidate) {
        candidate = zone;
        since = now;
        pending = null;
      }
      if (candidate !== current && now - since >= ENTRY_DELAY) {
        current = candidate;
        pending = !Object.hasOwn(titles, current) || now - (shownAt.get(current) ?? -Infinity) < ZONE_COOLDOWN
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
      const entry = Object.hasOwn(titles, zoneOrTitle)
        ? titles[zoneOrTitle]
        : { name: String(zoneOrTitle ?? ''), color: options.color ?? '#8de8dc' };
      overlay.style.setProperty('--zone-accent', entry.color);
      overlay.classList.toggle('zone-title--persistent', Boolean(options.persistent));
      overlay.classList.toggle('zone-title--dramatic', Boolean(options.dramatic));
      const hasTitle = entry.name.length > 0;
      ornament.hidden = !hasTitle;
      name.hidden = !hasTitle;
      rule.hidden = !hasTitle;
      name.textContent = entry.name;
      const caption = options.subtitle ?? entry.subtitle;
      if (caption) {
        subtitle.textContent = caption;
        subtitle.hidden = false;
      }
      overlay.hidden = !hasTitle && !caption;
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
