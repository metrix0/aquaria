# Aquaria combat audio — provenance and edit notes

Agent 08 created the 223 local, mono, 48 kHz Vorbis one-shots in this directory for the 68 combat cue IDs in `src/audio/packs/combat.js`. Each final cue is a custom layered edit. Variations change the source fragment, transient timing, playback speed, room texture and resonant accents. The Foley is deliberately close and dry for intelligibility under music. The spell and class sounds use longer, tuned resonances excited by recorded material.

The recordings and source packs below are CC0 1.0 Universal (https://creativecommons.org/publicdomain/zero/1.0/). No proprietary game recordings, voice models, paid APIs or runtime requests are used. The high-quality Freesound previews are the publicly served CC0 audio media. They are decoded to the same source format as the archival recordings before editing.

## Freesound source recordings

| Author | Recording and license page | Authoring source key / audio |
| --- | --- | --- |
| SamsterBirdies | [Sword Swings](https://freesound.org/people/SamsterBirdies/sounds/353708/) | `swing.wav` ([HQ preview](https://cdn.freesound.org/previews/353/353708_5487341-hq.mp3)) |
| loganzsound | [Light Metal Chain Shake](https://freesound.org/people/loganzsound/sounds/874471/) | `chain.wav` ([HQ preview](https://cdn.freesound.org/previews/874/874471_16682330-hq.mp3)) |
| Anthousai | [hit - metallic - metal pipe 01.wav](https://freesound.org/people/Anthousai/sounds/406556/) | `metal.wav` ([HQ preview](https://cdn.freesound.org/previews/406/406556_5923045-hq.mp3)) |
| jasonLON | [Metallic Clang.aif](https://freesound.org/people/jasonLON/sounds/125404/) | `metal2.wav` ([HQ preview](https://cdn.freesound.org/previews/125/125404_2279655-hq.mp3)) |
| Ali_6868 | [Bow Release (Bow and Arrow) 2](https://freesound.org/people/Ali_6868/sounds/384916/) | `bow.wav` ([HQ preview](https://cdn.freesound.org/previews/384/384916_984733-hq.mp3)) |
| calvarychurchatlanta | [Arrow Release and Hit.wav](https://freesound.org/people/calvarychurchatlanta/sounds/179996/) | `arrow.wav` ([HQ preview](https://cdn.freesound.org/previews/179/179996_3033176-hq.mp3)) |
| bmacphail | [Wooden Stick Whacks Medicine Ball.wav](https://freesound.org/people/bmacphail/sounds/569541/) | `body.wav` ([HQ preview](https://cdn.freesound.org/previews/569/569541_12816528-hq.mp3)) |
| Nox_Sound | [Foley_Leather_Stress_Mono.wav](https://freesound.org/people/Nox_Sound/sounds/559079/) | `leather.wav` ([HQ preview](https://cdn.freesound.org/previews/559/559079_9250976-hq.mp3)) |

The current melee, bow draw, spell, shield, impact and ability edits use the [shared Foley render](../README.md#rebuilding-the-effects) after this original session. It adds CC0 materials and existing Aquaria effects.

## Public-domain sample packs

Source mirror: [lavenderdotpet/CC0-Public-Domain-Sounds](https://github.com/lavenderdotpet/CC0-Public-Domain-Sounds). Its [CC0 license](https://github.com/lavenderdotpet/CC0-Public-Domain-Sounds/blob/main/LICENSE) and the two micro-pack license readmes identify these as public-domain material. Original pack credits:

- rubberduck, [40 CC0 water / splash / slime SFX](https://opengameart.org/content/40-cc0-water-splash-slime-sfx), 75 CC0 breaking / falling / hit SFX, 100 CC0 metal and wood SFX, and 80 CC0 RPG SFX, released through OpenGameArt.
- Benjamin Burnes (Abstraction), [Micro Pack — Organic Wooshes](https://github.com/lavenderdotpet/CC0-Public-Domain-Sounds/blob/main/Micro%20Pack%20-%20Organic%20Wooshes/_README.txt).
- NazdyNate and Benjamin Burnes, [Micro Pack — Electromagnetic Sounds](https://github.com/lavenderdotpet/CC0-Public-Domain-Sounds/blob/main/Micro%20Pack%20-%20NazdyNate%20-%20Electromagnetic%20Sounds/_README.txt).

| Authoring source key | Source file |
| --- | --- |
| `water.wav` | [bubble_02.ogg](https://github.com/lavenderdotpet/CC0-Public-Domain-Sounds/blob/main/40-cc0-water-splash-slime-sfx/bubble_02.ogg) |
| `splash.wav` | [splash_04.ogg](https://github.com/lavenderdotpet/CC0-Public-Domain-Sounds/blob/main/40-cc0-water-splash-slime-sfx/splash_04.ogg) |
| `splash2.wav` | [splash_11.ogg](https://github.com/lavenderdotpet/CC0-Public-Domain-Sounds/blob/main/40-cc0-water-splash-slime-sfx/splash_11.ogg) |
| `wet.wav` | [slime_06.ogg](https://github.com/lavenderdotpet/CC0-Public-Domain-Sounds/blob/main/40-cc0-water-splash-slime-sfx/slime_06.ogg) |
| `wet2.wav` | [slime_11.ogg](https://github.com/lavenderdotpet/CC0-Public-Domain-Sounds/blob/main/40-cc0-water-splash-slime-sfx/slime_11.ogg) |
| `ice.wav` | [bfh1_glass_breaking_02.ogg](https://github.com/lavenderdotpet/CC0-Public-Domain-Sounds/blob/main/75-cc0-breaking-falling-hit-sfx/bfh1_glass_breaking_02.ogg) |
| `ice2.wav` | [bfh1_glass_breaking_04.ogg](https://github.com/lavenderdotpet/CC0-Public-Domain-Sounds/blob/main/75-cc0-breaking-falling-hit-sfx/bfh1_glass_breaking_04.ogg) |
| `stone.wav` | [bfh1_rock_hit_01.ogg](https://github.com/lavenderdotpet/CC0-Public-Domain-Sounds/blob/main/75-cc0-breaking-falling-hit-sfx/bfh1_rock_hit_01.ogg) |
| `stone2.wav` | [bfh1_rock_breaking_03.ogg](https://github.com/lavenderdotpet/CC0-Public-Domain-Sounds/blob/main/75-cc0-breaking-falling-hit-sfx/bfh1_rock_breaking_03.ogg) |
| `wood.wav` | [wood_hit_03.ogg](https://github.com/lavenderdotpet/CC0-Public-Domain-Sounds/blob/main/100-CC0-wood-metal-SFX/wood_hit_03.ogg) |
| `wood2.wav` | [wood_hit_06.ogg](https://github.com/lavenderdotpet/CC0-Public-Domain-Sounds/blob/main/100-CC0-wood-metal-SFX/wood_hit_06.ogg) |
| `creak.wav` | [wood_cracking_03.ogg](https://github.com/lavenderdotpet/CC0-Public-Domain-Sounds/blob/main/100-CC0-wood-metal-SFX/wood_cracking_03.ogg) |
| `fire.wav` | [spell_fire_03.ogg](https://github.com/lavenderdotpet/CC0-Public-Domain-Sounds/blob/main/80-CC0-RPG-SFX/spell_fire_03.ogg) |
| `fire2.wav` | [spell_fire_06.ogg](https://github.com/lavenderdotpet/CC0-Public-Domain-Sounds/blob/main/80-CC0-RPG-SFX/spell_fire_06.ogg) |
| `whoosh.wav` | [Classic Swish 1.wav](https://github.com/lavenderdotpet/CC0-Public-Domain-Sounds/blob/main/Micro%20Pack%20-%20Organic%20Wooshes/Classic%20Swish%201.wav) |
| `whoosh2.wav` | [Classic Swish 3.wav](https://github.com/lavenderdotpet/CC0-Public-Domain-Sounds/blob/main/Micro%20Pack%20-%20Organic%20Wooshes/Classic%20Swish%203.wav) |
| `whoosh3.wav` | [Slash.wav](https://github.com/lavenderdotpet/CC0-Public-Domain-Sounds/blob/main/Micro%20Pack%20-%20Organic%20Wooshes/Slash.wav) |
| `static.wav` | [NazdyNate - Cell Phone 1.wav](https://github.com/lavenderdotpet/CC0-Public-Domain-Sounds/blob/main/Micro%20Pack%20-%20NazdyNate%20-%20Electromagnetic%20Sounds/NazdyNate%20-%20Cell%20Phone%201.wav) |
| `static2.wav` | [NazdyNate -Computer Tower 2.wav](https://github.com/lavenderdotpet/CC0-Public-Domain-Sounds/blob/main/Micro%20Pack%20-%20NazdyNate%20-%20Electromagnetic%20Sounds/NazdyNate%20-Computer%20Tower%202.wav) |
| `bell.wav` | [tools_03.ogg](https://github.com/lavenderdotpet/CC0-Public-Domain-Sounds/blob/main/100-CC0-wood-metal-SFX/tools_03.ogg) |

## Reproducing the edits

Decode the linked originals to the source keys above with FFmpeg, using `-ac 1 -ar 48000 -c:a pcm_f32le`. Keep the uncompressed source files in a separate working directory. Run `python render.py <source-directory>` with Python, NumPy, SciPy and FFmpeg available. It recreates the deterministic edits and encodes the final Ogg files. Source changes and credits are kept here; uncompressed intermediate media are excluded.

## Cue coverage and trigger ownership

- Fist, stone spear, copper spear, cobalt spear, iron sword, Captain's cutlass, Morningstar (including windup), bow draw, release and Wayfarer overdraw. Separate weapon-specific impacts, arrow hits, earth/wood/stone/metal contacts, armor, shield block, brace, parry, ward and resistance.
- Poison application and solo authoritative ticks, legacy combat snare, arrow terrain contact.
- Fireball, Frost Lance, Storm Arc (including chain jumps), Tidal Pulse, Mend self/ally and received heal.
- Warden Shield Rush and impact, Rage, Aegis Aura, Guardian Cry. Wayfarer Horizon Shot, Counterstance and counterstrike, Hunter Mark, ally catch. Scholar Hyper Beam, Beast Flask drink and transformation, Feast selection and all three effects, Confusing Touch. Legacy lifesteal.
- Root Ring cast, bind and squeeze, Kraken Heart ink burst.
- Critical and dodge cues are catalogued for those events. Current gameplay has no separate critical-hit or dodge rule. Counterstrike, shield-rush invulnerability, and Overdraw each have their own implemented cue.

Gameplay events originate in the local initiating simulation and spatial impacts are played at the contacted entity or terrain. Confirmed local damage with mitigation uses the shared audio engine and omits host shadow players. Host replay does not re-fire local weapon cues. Mend and Feast deliveries follow existing pulse deduplication. The director owns generic hurt, death and respawn.
