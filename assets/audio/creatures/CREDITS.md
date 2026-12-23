# Creature and boss sound effects

Audio Agent 09 — Aquaria. The finished effects are original sound designs made by extracting, repitching, reversing, layering and reshaping public-domain acoustic recordings alongside original modal impacts, resonant bubbles, filtered turbulence and short spatial reflections. Each variation is rendered independently from a deterministic seed, using different passages of the original recordings and different timing and articulation. The resulting sounds are local mono 48 kHz Ogg Vorbis, designed for the existing positional SFX bus.

## Recording sources

The Kraken layers the whale call and synthesized sounds with water, landing and rope foley from the [Aquaria movement pack](../movement/CREDITS.md) using BigSoundBank / LaSonotheque CC0 recordings.

The following six recordings are sampled directly by the creature renderer. Original copies and the offline rendering script are retained in `source/` for reproducibility. All source licenses permit modification and commercial redistribution.

| Source file | Recording and author | License | Use |
| --- | --- | --- | --- |
| `bat.wav` | [Hoary bat chirp recording](https://commons.wikimedia.org/wiki/File:Hoary_bat_chirp_recording.wav), Kaldari | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | Audible time-expanded echolocation, bat cries, insect and dolphin textures |
| `frog.ogg` | [Grasfrosch Paarungsrufe](https://commons.wikimedia.org/wiki/File:Grasfrosch_Paarungsrufe.OGG), Rabe19 | Public domain, released by the copyright holder | Amphibian throats, wet creature textures, suction |
| `whale.ogg` | [Humpbackwhale2](https://commons.wikimedia.org/wiki/File:Humpbackwhale2.ogg), Spyrogumas | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | Aquatic vocalizations, Kraken and spirits |
| `stone.ogg` | [Grinding and tapping Rocks](https://commons.wikimedia.org/wiki/File:Grinding_and_tapping_ro.ogg), stilgar / PDSounds | Public domain, released by the copyright holder | Rock, bone, rubble, weapon and creature impacts |
| `clasp.ogg` | [Rusty metal door clasp 02](https://commons.wikimedia.org/wiki/File:Rusty_metal_door_clasp_02.ogg), stephan / PDSounds | Public domain, released by the copyright holder | Chitin, old armor, skeletons, claws, jaws and metallic strikes |
| `breath.ogg` | [Breathing man](https://commons.wikimedia.org/wiki/File:Breathing_man.ogg), hugh / PDSounds | Public domain, released by the copyright holder | Creature breath, exertion, wind, spectral and wet textures |

The six source recordings were obtained from Wikimedia Commons. Their respective licenses continue to apply to the unchanged source files. New editing, original synthesis and resulting Aquaria cue assets are contributed to this repository for use in Aquaria.

## Editable production

For the current masters, follow the original session below with the [shared Foley render](../README.md#rebuilding-the-effects) using the groups `creature boss`. It retains the original Kraken entrance, enrage, death, implosion and close tentacle recordings.

From the repository root, run `python assets/audio/creatures/source/render.py` with Python, NumPy, SciPy and FFmpeg (including libvorbis) installed. This is offline tooling and no game runtime dependency. The renderer regenerates the Ogg assets and the creature cue registry. Common actions use three recordings per cue. Unique, infrequent boss moments use single takes. Source recordings are not requested by the browser.

## Cue inventory

- Aquatic wildlife and enemies include ordinary fish, reef snapper, lanternfish, crab, mermaid, jellyfish, squid, shark, pink dolphin, lionfish, pufferfish and bone parasite.
- Cave wildlife includes ambient ant, spider and bat, cave spider, archer, skeletal miner, scorpion, hammer skeleton, greatsword skeleton, armored skeleton, mimic and blood bat.
- Jungle and temple include spear and bow cannibals, shaman, cave frog, frog cultist, jungle worm, giant spider, tribal brute, jade serpent, temple guardian and temple priest.
- The remaining combatants include ghost and captain ghost, pirate captain and skeleton crew, the three false champions, Gatekeeper and Kraken.
- Each hostile has its own idle, alert, attack telegraph, attack, hit and death cues. Friendly creatures receive noncombat idle, alert, hit and death cues. The pack also covers state-specific creature effects and boss moments, including devour stages, cannon fire and impacts, Gatekeeper attack types, champion powers and transformations.

The authoritative inventory of individual cue IDs, file paths, variations and mix parameters is `src/audio/packs/creatures.js`.
