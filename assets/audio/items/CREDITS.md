# Aquaria item audio

The current material, crafting and inventory edits use the [shared Foley render](../README.md#rebuilding-the-effects) after the original session documented below. The shared session adds CC0 field recordings and existing Aquaria effects.

The Ogg Vorbis masters in this directory are newly authored sound designs for Aquaria, made from recorded close-miked Foley and custom resonant, granular and room-response layers. Each variation has independent selection of recording takes, timing, pitch, spectrum and microtextures. No runtime synthesis, audio service or additional game dependency is needed.

## Recorded source and license

- **Tinysized SFX Library / Fantasy Sound Effects (Tinysized SFX)** — Vehicle (Jan Schupke). [Original release](https://opengameart.org/content/fantasy-sound-effects-tinysized-sfx), [source archive](https://opengameart.org/sites/default/files/tinysized.zip). The release and its bundled readme identify [CC0 1.0 Universal](https://creativecommons.org/publicdomain/zero/1.0/). Archive SHA-256 `7f00e2b1dae15e68db0e1d6096767f03755e9e7c247128afc3e935e63774d7db`.
- Recorded sources include wood bowls, twigs, drawers, saws, floor creaks, hammer strikes, knives, coins, cuffs and lockboxes, quiver and cloth handling, pages, apple cuts, bottles and glass vials, water and air flows, soil and mud, feathers, whistle whooshes and match ignition. All source-name prefixes, selection, processing and mix recipes are preserved in `render_items.py`. No other external samples are used.
- The edits, original modal resonances, crystal partials, debris and fantasy motifs are authored for Aquaria. The resulting item effects and offline render code are supplied for use and modification with the game.

## Sound design and reproduction

- Mono 48 kHz Vorbis, individually peak managed with headroom for the game mixer. A deliberate dry-to-resonant progression separates a mining impact from the final break or placement. Tool handling, material weight, wet/dry food and crafting gestures use different combinations of recorded sources.
- Ore and crystal families differ by resonance, acoustic weight and rasp. Named magical items have individual pitches and gestures embedded in the recorded object handling. Food, dressings, flame, breathing, heart restoration, soul attunement and recipe learning have dedicated compositions.
- To regenerate from the repository root, unpack `tinysized.zip`, install NumPy and SciPy in an offline authoring environment with FFmpeg/Vorbis on PATH, then run `python assets/audio/items/render_items.py PATH_TO_UNPACKED_ARCHIVE`. The deterministic seed is derived from each target filename. Original recordings are archived upstream, and editable processing instructions are committed here. Only the local Ogg files are requested by the game.

The cue and item mapping lives in `src/audio/packs/items.js`. The included `CUE-MAP.md` lists the concrete item catalog mapping and gameplay entry points.

After building, run node assets/audio/items/validate_items.mjs to reproduce the catalog, real gameplay-event, browser decoder, mixer and oversampled peak checks.
