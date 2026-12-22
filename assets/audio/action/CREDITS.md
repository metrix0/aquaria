# Aquaria — Adaptive action suite

Eleven original compositions, arranged and produced for Aquaria. Each is a
32-bar chamber score with four eight-bar passages, a distinct melodic identity,
and an evolving harmonic and rhythmic contour. The scores are written in Python
as editable note and duration sequences (`scores.py`).

| Cue suffix | Title | Meter | Character | Seconds | LUFS-I | dBTP |
|---|---|---|---|---:|---:|---:|
| default | A Blade at the Tide | 4/4 | Dorian strings, hand drum and harp | 71.11 | -18.00 | -1.59 |
| ocean | Undercurrent | 3/4 | Fluid marimba, low bowed notes, clarinet and flute | 68.57 | -17.98 | -3.18 |
| cave | Echoes in the Fissure | 7/8 | Phrygian bassoon, wood, short bows and distant bells | 70.00 | -17.98 | -2.07 |
| underground | Stone Below Stone | 5/4 | Low strings, timpani and hunting horn | 76.19 | -17.99 | -2.58 |
| jungle | Through the Canopy | 4/4 | Offbeat marimba, flute, conga and shaker | 65.64 | -17.98 | -1.87 |
| sailing | Against the Gale | 6/8 feel | Horn calls, rolling violas, marching snare and harp | 70.24 | -17.99 | -2.68 |
| shipwreck | Splintered Keel | 4/4 | Harmonic minor, hollow wood, bells and uneasy clarinet | 71.78 | -17.98 | -1.93 |
| water-temple | The Sapphire Trial | 4/4 | Harp arpeggios, flute, bright bells and strings | 68.57 | -17.99 | -2.68 |
| jungle-temple | Steps of the Jade Idol | 7/8 | Bassoon, syncopated viola, drums and marimba | 73.04 | -17.99 | -1.81 |
| mermaid | The Siren’s Spear | 3/4 | Flowing harp, flute and high bowed counterpoint | 69.40 | -17.99 | -4.07 |
| boss | A Vast Shadow | 4/4 | Broad horn and strings over a heavier drum pulse | 67.37 | -17.98 | -2.50 |

These are measurements of the finished Ogg files, using FFmpeg's EBU R128
loudness and true-peak analysis.

## Source recordings and permissions

The instrument recordings used to perform the original compositions come from
**VS Chamber Orchestra 2 — Community Edition**, by Versilian Studios, recorded
by Sam Gossner and Simon Dalzell (Ivy Audio), with sample cutting by Elan
Hickler (Soundemote). The library is released under [CC0 1.0 Universal](https://creativecommons.org/publicdomain/zero/1.0/).
The publisher confirms unrestricted use of the community recordings at
[VSCO 2 Community Edition](https://versilian-studios.com/vsco-community/).
The pinned [source library revision](https://github.com/sgossner/VSCO-2-CE/tree/440300901dfe9275fd84e0b7763af1f8443ae62e)
includes legacy VSCO 1 percussion; its accompanying [readme and terms](https://github.com/sgossner/VSCO-2-CE/blob/440300901dfe9275fd84e0b7763af1f8443ae62e/Readme.txt)
permit free educational and commercial use. `samples.json` lists every exact
source recording and Git revision. The composition, arrangement, sequencing,
mixing, and reverb design are original to this pack. No pre-existing soundtrack,
melodic loop, stock production track or undisclosed sample was used.

## Reproduction

The Ogg assets are the runtime deliverables. To reproduce or edit a cue offline,
use Python 3 with NumPy/SciPy, curl and FFmpeg (libvorbis), then run from this folder:

```sh
python fetch_samples.py /path/to/sample-cache
python render.py /path/to/sample-cache
python render.py /path/to/sample-cache --cue ocean
```

Keep the WAV cache outside the repository. The renderer selects multisamples
and alternate takes, shapes note articulation and phrasing, positions the
players in stereo, wraps room reverberation through the loop seam, and masters
at approximately -18 LUFS-I with true-peak headroom. The output is 44.1 kHz
stereo Ogg Vorbis with full-file looping, so no encoded fade-out is required.

## Director integration

The existing catalog imports the action pack. `musicFor()` selects the matching
area cue during its eight-second combat hold, default for island/other unmapped
areas, and boss fallback if a boss-specific cue is absent. Existing crossfades,
area hysteresis, pause gain and master/music controls apply automatically.

The current combat serial is incremented in `simulation.js` for successful
ordinary melee/flail attacks, released arrows and non-healing spells. Horizon
Shot also sets `game.attack`. The local health delta detects cannon or mob
damage, including replicated damage. Potential coverage improvements for the
coordinator are a confirmed aggressive skill serial at Scholar Hyper Beam and
Warden Shield Rush contact, Morningstar's pre-release spin hits in
`stepMorningstarSpinHits`, and local hostile engagement detection during pirate
pursuit or a trap/mob ambush before the player's first attack or damage. A local-only
engagement signal should consider nearby threats and ongoing pursuit without
retriggering for distant multiplayer encounters. These are existing director
trigger gaps. This pack registers cues for the director contract.
