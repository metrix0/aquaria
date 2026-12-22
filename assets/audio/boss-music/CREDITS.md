# Aquaria boss music — credits and score inventory

Original compositions, arrangements, performance sequencing, editing and mixes created for Aquaria by Audio Agent 04. All twenty masters use recorded acoustic instruments. The second phases are separately arranged and performed, with their own tempi, phrasing, additional interlocking rhythms, counterlines and orchestration. Both phases of each fight share the same original leitmotif.

## Recorded instrument provenance

- **Versilian Studios, VSCO 2 Community Edition**, recorded orchestral instruments and percussion. Creative Commons Zero 1.0 Universal (CC0), as stated by the creator at https://versilian-studios.com/vsco-community/ and https://github.com/sgossner/VSCO-2-CE. Exact source revision: `440300901dfe9275fd84e0b7763af1f8443ae62e`. License: https://creativecommons.org/publicdomain/zero/1.0/.
- The complete lists of the recordings used, including the articulations and velocities, are in `source/sample-manifest.json` and `source/wind-manifest.json`. Strings, winds, brass, harp, piano, wooden mallets, hand drums, concert percussion and resonant metal were played from these recordings. No other samples, tracks, generated commercial music or game audio were used.
- The original composition/arrangement source is in `source/scores.py`. The deterministic sample renderer is `source/render.py`. These are offline production files. To reproduce the Oggs, install Python 3, NumPy, SciPy and FFmpeg, then run `python source/fetch.py <external-cache>` and `python source/render.py <external-cache>` from this folder. The cache is approximately 194 MB and is intentionally external to the game assets. No paid or runtime service is required.

## Cue inventory

Each row has `music.boss.<id>` and `music.boss.<id>.phase2`, using `<id>.ogg` and `<id>-phase2.ogg`. The full-file loops have no baked fade-out. All are stereo Ogg Vorbis, 44.1 kHz, with a target of −18 LUFS-I.

| ID | Title | Primary musical character | I / II tempo |
| --- | --- | --- | --- |
| gatekeeper | The Weight of Ages | Stately five-beat, brass and low strings, stone-like drum and gong accents | 114 / 139 |
| kraken | The Maw Below | D minor with a Phrygian inflection, low strings, menacing horns, heavy drums and an intensified enrage orchestration | 110 / 136 |
| false-warden | Oath of the Hollow Shield | Ceremonial martial minor, trombone, horn, snare and answering strings | 120 / 146 |
| false-wayfarer | The Unerring Step | Swift triple-meter, agile violin/flute, plucked figures and wooden ticks | 92 / 112 |
| false-scholar | The Fractured Equation | Uneven five-beat arcane clarinet, ringing bells and harp figures | 115 / 140 |
| captain-ghost | The Lantern and the Wake | Haunted nautical triple-meter, poignant fiddle, clarinet and distant bells | 86 / 108 |
| bone-parasite | Marrow That Remembers | Diminished, disquieting low bassoon, brittle string gestures and bowed metal | 102 / 134 |
| temple-priest | Invocation of Green Fire | Ritual five-beat, oboe/flute and layered wooden and hand percussion | 119 / 145 |
| temple-guardian | Statues Beneath the Vines | Deliberate stone sentinel horn motive, tuba, mallets and gong | 108 / 132 |
| jade-serpent | Coils of Emerald | Winding semitonal flute/oboe, dancing triple pulse and hand drums | 96 / 118 |

## Director integration

The existing `src/audio/director.js` contains these ten boss IDs, maps resident `ghost` encounters to `captain-ghost`, and selects the matching phase cue at or below half health. The pack is imported by the existing catalog. No additional gameplay or network events are required for these cue registrations. The director currently recognizes Jade Serpent only during hurt, bite flash or retreat timer (as its active chase is a local variable within `stepJadeSerpent`); this is a potential engagement gap for a future coordinated director change. Existing phase selection is based on health rather than each boss's internal attack state. The director also handles score exit, crossfades and player-local selection.
