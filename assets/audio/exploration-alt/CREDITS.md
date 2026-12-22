# Exploration soundtrack

Eight original compositions and arrangements created for Aquaria. The motif,
harmony, orchestration, performed timing, mix and edits are original to this
pack. All files are stereo Ogg Vorbis at 44.1 kHz. Each uses the entire file as
its loop, with a circular render that carries note releases and reverb across
the boundary.

| Cue | Musical character | Score duration |
| --- | --- | ---: |
| island | Warm D-major harp and flute, answering clarinet and chamber strings | 75.79 s |
| island-night | Relative minor nocturne, quiet clarinet and glockenspiel | 75.00 s |
| ocean | Spacious E-minor/Dorian melody, bowed textures and distant mallets | 80.00 s |
| sailing | G-major sea-air melody with a compound pulse, harp, French horn and hand percussion | 77.14 s |
| cave | Sparse C-sharp minor in five, glockenspiel, clarinet and distant bells | 78.69 s |
| underground | F-minor/Dorian statement, bowed cello and low wooden mallets | 80.00 s |
| jungle | A-Dorian flute, marimba and syncopated recorded percussion | 68.57 s |
| jungle-night | A-minor nocturne, softer marimba and clarinet with nighttime bell accents | 72.73 s |

The final encoded files measure -18.75 to -17.95 LUFS-I and -4.98 to
-1.64 dBTP, using FFmpeg's loudness measurement. The decoded peak sample
step across each loop join is between -66.7 and -49.3 dBFS, below the 99th
percentile of adjacent ordinary sample steps in each loop boundary window.

## Recorded instrument source

Versilian Studios / Sam Gossner, *VSCO 2 Community Edition*, including the
legacy VSCO 1 and Miscellania percussion recordings distributed in the
community repository. All source recordings are CC0/public domain.

- [Official community library and CC0 terms](https://versilian-studios.com/vsco-community/)
- [Source repository, pinned tree](https://github.com/sgossner/VSCO-2-CE/tree/440300901dfe9275fd84e0b7763af1f8443ae62e)
- [CC0 1.0 legal dedication](https://creativecommons.org/publicdomain/zero/1.0/)

Recorded instruments are harp, glockenspiel, marimba, flute, clarinet, cello
section, viola section, violin section, solo contrabass, French horn, congo
drums, shaker, log drum and Nepalese bells. Only the mixed, original cues are
shipped. No pre-existing composition or commercially restricted recording is
included.

## Editable score and rebuild

`render.py` contains all original written melodies, chord voicings,
arrangements, deterministic performance variation, sample playback, mixing,
cyclic room response and mastering. `fetch_samples.py` identifies the exact
instrument directories, recording selections and immutable source revision.
Source WAV recordings are external to the repository to keep Git and the
browser payload small.

With Python 3, NumPy, SciPy and FFmpeg with libvorbis available, run from this
directory, choosing a sample cache outside the repository:

```sh
python fetch_samples.py /path/to/sample-cache
python render.py /path/to/sample-cache
```

To render a single cue, add its filename stem (such as `ocean`) as the final
argument. These scripts are offline production tools; the browser uses only
its local encoded cues.
