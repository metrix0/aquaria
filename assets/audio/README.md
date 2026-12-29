Local audio assets live in each agent's named directory. See ../../docs/audio/README.md for format, ownership and licensing requirements.

## Rebuilding the effects

The game plays the checked-in masters. To reproduce the current edits after rebuilding any of the original packs, run `python assets/audio/render-foley.py PATH_TO_SAMPLES` last. It reads the cue registry through Node, uses NumPy, SciPy and FFmpeg with libvorbis, and writes 48 kHz Vorbis files. Append one or more cue groups to limit the render, for example `creature boss` or `movement player items`. It leaves cues without a new arrangement untouched. Rebuild the gull passes, jungle and root grove with the separate [ambience renderer](ambience/render.py).

The samples directory holds the flat, original filenames from [world-ui/sources.csv](world-ui/sources.csv). The wood, stone, metal, cloth, water, chain, door hardware, page, glass, cannon and gong recordings are CC0. See [world and UI credits](world-ui/CREDITS.md) for authors and source collections. The renderer also reads the [creature source recordings](creatures/CREDITS.md) and the following existing Aquaria masters, which it never overwrites.

- [Movement](movement/CREDITS.md) supplies stone and wood footsteps, heavy landings, rope, swimming and water exits.
- [Combat](combat/CREDITS.md) supplies fist and sword swings, bow releases and morningstar chains.

Each take uses a seed based on its file path. The renderer layers these recordings with original filtered noise, damped impacts, glass tones and early reflections. It matches the strongest 100 ms of each take within a cue and caps peaks before encoding. Raft sounds wrap in stereo across the loop boundary. No sample downloads or processing tools are needed during gameplay.
