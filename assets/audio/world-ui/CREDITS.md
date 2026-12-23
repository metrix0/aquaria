# World interaction and UI audio source ledger

The current helm, hull, sail, pirate, interaction and navigation edits use the [shared Foley render](../README.md#rebuilding-the-effects) after the original session below. The answering call layers the humpback recording from [creature sources](../creatures/CREDITS.md) with the gong and filtered surf.

Audio design and mix for Aquaria, Agent 10. All delivered audio is newly edited,
layered or arranged for this pack. The UI palette uses soft struck-shell modes
and recorded wood/glass/cloth transients. Mechanical and raft cues combine
recorded locks, chain, wood, stone, fabric and water. The Belfry combines
recorded orchestra gong with a pitched, layered creature response. The piratical
cannon, ship structure and water impacts use separately processed source layers.

The Ogg renders are 48 kHz Vorbis, mono for most one-shots and stereo for the rune awakening and the two
continuous onboard layers. The original edits, levels, arrangements and shell
mode synthesis are in render.py. No runtime network access or audio dependencies.

The rune-awakening cue is an original synthesized stereo performance with no samples. Run `python render-rune-awaken.py` in this directory to reproduce it.

## Source recordings

All recordings are CC0-1.0, from the following upstream pools:

- Rubberduck, OpenGameArt CC0 sound packs (100 CC0 wood metal SFX, 100 CC0 SFX 2,
  80 CC0 RPG SFX, 25 CC0 bang SFX, 40 CC0 water splash slime SFX, 80 CC0 creature
  SFX). Mirror: https://github.com/lavenderdotpet/CC0-Public-Domain-Sounds
- Kenney Vleugels, RPG Audio (CC0): https://kenney.nl/assets/rpg-audio
- JingleScript sample SFX (CC0): https://github.com/receptron/jinglescript
- Versilian Studios / Sam Gossner, VSCO 2 Community Edition percussion (CC0):
  https://versilian-studios.com/vsco-community/
  Distribution: https://github.com/stargatedaw/stargate-sample-pack

License: https://creativecommons.org/publicdomain/zero/1.0/

The source pool was retrieved from the indexed CC0 mirror
https://github.com/Robj1925/free-sfx-library/tree/813cc8a0956de622a273504a2d173e1462894e3b
and each download was checked against its SHA-256 catalog entry. The exact
original file paths, source pool and checksums are in sources.csv. Each edit's
source basename and processing settings are visible in render.py. Source pool
entries include a few alternate takes retained for possible future edits.

To reproduce, download each source path at the pinned revision of the mirror
into a single local directory (using basename, preserving extension), verify its
SHA-256, then run python render.py <source-directory> with Python, NumPy, SciPy and
ffmpeg on PATH. Source recordings and WAV intermediates are intentionally omitted
from the shipped pack.
