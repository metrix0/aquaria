# Movement sound credits

The current footstep, crawl, jump, light landing, water entry, respawn and grapple edits use the [shared Foley render](../README.md#rebuilding-the-effects) after the original session below.

The movement pack contains original Aquaria sound design and layered mixes of recorded foley and water. All underlying recordings are published under [CC0 1.0 Universal](https://creativecommons.org/publicdomain/zero/1.0/). No third-party audio is loaded at runtime.

## Recorded sources

BigSoundBank / LaSonotheque, founded by Joseph Sardin, and its credited contributors (including Denis Chardonnet for the water swirls and Joseph Sardin & Axeline T. for rope recordings). Each linked recording identifies its author and explicitly permits use, modification and redistribution under CC0. The source filenames below are the local input names for the included renderer.

| Source input | Recording and license page |
| --- | --- |
| `gravel.wav` | [footsteps on gravels 2](https://bigsoundbank.com/footsteps-on-gravels-2-s1117.html) |
| `stone.wav` | [step shoe on stone staircase](https://bigsoundbank.com/step-shoe-on-stone-staircase-s0606.html) |
| `wood.wav` | [steps on a wooden floor 1](https://bigsoundbank.com/steps-on-a-wooden-floor-1-s1515.html) |
| `wood2.wav` | [steps on a wooden floor 2](https://bigsoundbank.com/steps-on-a-wooden-floor-2-s1516.html) |
| `grass.wav` | [steps in the grass slow](https://bigsoundbank.com/steps-in-the-grass-slow-s1253.html) |
| `soiljump.wav` | [jumping on dirt road 1](https://bigsoundbank.com/jumping-on-dirt-road-1-s1837.html) |
| `soiljump2.wav` | [jumping on dirt road 2](https://bigsoundbank.com/jumping-on-dirt-road-2-s1838.html) |
| `rope.wav` | [big rope](https://bigsoundbank.com/big-rope-s3426.html) |
| `rope2.wav` | [rope](https://bigsoundbank.com/rope-s3417.html) |
| `cloth.wav` | [synthetic coat rubbed](https://bigsoundbank.com/synthetic-coat-rubbed-s1104.html) |
| `splash1.wav` | [splash small 1](https://bigsoundbank.com/splash-small-1-s1529.html) |
| `splash2.wav` | [splash small 2](https://bigsoundbank.com/splash-small-2-s1530.html) |
| `splash3.wav` | [splash small 3](https://bigsoundbank.com/splash-small-3-s1531.html) |
| `splash4.wav` | [splash small 4](https://bigsoundbank.com/splash-small-4-s1532.html) |
| `big1.wav` | [splash big 1](https://bigsoundbank.com/splash-big-1-s1519.html) |
| `big2.wav` | [splash big 2](https://bigsoundbank.com/splash-big-2-s1520.html) |
| `big3.wav` | [splash big 3](https://bigsoundbank.com/splash-big-3-s1521.html) |
| `swirl.wav` | [water swirls and flow](https://bigsoundbank.com/water-swirls-and-flow-s0245.html) |
| `hydro.wav` | [water blop 2](https://bigsoundbank.com/water-blop-2-s3428.html) |
| `bubbles.wav` | [water bubble 2](https://bigsoundbank.com/water-bubble-2-s0183.html) |
| `body1.wav` | [body fall 1](https://bigsoundbank.com/body-fall-1-s2452.html) |
| `body2.wav` | [body fall 2](https://bigsoundbank.com/body-fall-2-s2453.html) |
| `body3.wav` | [body fall 3](https://bigsoundbank.com/body-fall-3-s2454.html) |
| `metal.wav` | [anvil 1](https://bigsoundbank.com/anvil-1-s3589.html) |

Additional recorded inputs:

| Source input | Creator and recording |
| --- | --- |
| `sand.mp3` | YannSauvin, [Footsteps on beach, sand and water](https://freesound.org/people/YannSauvin/sounds/777609/), CC0. Edited from the publicly offered HQ MP3. |
| `sand_oga.mp3` | Peludo, [Water Splash and sand footsteps](https://opengameart.org/content/water-splash-and-sand-footsteps), CC0. Original sand_footsteps_0.mp3 file. |

## Production

The pack uses isolated attacks from the material recordings for the active footfalls and grounded impacts. Rope, fabric, wood, metal and water recordings add type-specific movement, grapple mechanics, submerged strokes, bubbles and player reactions. Deepstone uses lower resonances, reef combines coarse mineral and watery details, and crawling emphasizes fabric and abrasion. Running and recovery breaths use original, softly shaped airflow. Underwater oxygen warnings use original double heartbeat pulses. Hurt and death use recorded impact and fabric layers. Surfacing uses recorded water foley, and revival combines original glass-like tones with droplets.

The deterministic `build-foley.py` script preserves the edit and layering recipe. Place the source recordings in a separate folder with the filenames shown above, then run:

```sh
python assets/audio/movement/build-foley.py /path/to/source-recordings
# Re-render the character reaction, breathing and oxygen cues from shipped foley:
python assets/audio/movement/build-foley.py --character-only
```

The script uses Python with NumPy and SciPy, plus FFmpeg with libvorbis. These are offline production tools only. It writes 48 kHz mono Ogg Vorbis assets next to this file. The large source recordings are intentionally excluded from git and can be obtained from their linked providers. All shipped variants have individually rendered PCM, controlled peak and RMS, and short onset and tail fades. No looping files are used by this pack.
