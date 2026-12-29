# Aquaria environmental soundscapes

Sound design, editing and mix for Aquaria by Audio Agent 05. These music-free arrangements use field recordings, Foley and modeled water. The source material is either CC0 or public domain. No external audio requests occur in the game.

## Source recordings

The **Freesound** entries below are [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). The offline edit used each original contributor's publicly available high-quality preview; the download filenames in the left column identify the inputs to `render.py`.

| Input | Recording and author | Used in |
|---|---|---|
| `pebbles.mp3` | [Slow Waves, Stony Beach, Kinoton](https://freesound.org/people/Kinoton/sounds/635917/) | Retired coastal layers |
| `wind.mp3` | [WIND - 1, SamuelGremaud](https://freesound.org/people/SamuelGremaud/sounds/547472/) | Jungle, root grove |
| `jungle.mp3` | [Jungle Sounds Background Ambience 1, paulprit](https://freesound.org/people/paulprit/sounds/724054/) | Jungle |
| `jungle2.mp3` | [More Jungle Sounds Background Ambience, paulprit](https://freesound.org/people/paulprit/sounds/724055/) | Jungle, jungle temple |
| `night.mp3` | [Amazon jungle night crickets awesome loop, kyles](https://freesound.org/people/kyles/sounds/450537/) | Jungle, root grove |
| `cave.mp3` | [Many drops of water in a big cave (Karstic system Ojo Guareña, Burgos, Spain), nomadas](https://freesound.org/people/nomadas/sounds/609161/) | Cave, underground, jungle temple, mermaid, water temple, shipwreck |

**Tree strain Foley** (CC0 1.0)

| Input | Recording and author | Used in |
|---|---|---|
| `creak.flac` | [Tree creaking, Department64, cleaned by AntumDeluge](https://opengameart.org/content/tree-creaking). [Original recording](https://freesound.org/s/95262/) | Root grove, shipwreck |

**Wikimedia Commons** / public domain as declared on each file page

| Input | Recording and author | Used in |
|---|---|---|
| `rain.ogg` | [Rain (1), ezwa / pdsounds.org](https://commons.wikimedia.org/wiki/File:Rain_(1).ogg) | Rain |
| `rain2.ogg` | [Rain, ジダネ](https://commons.wikimedia.org/wiki/File:Rain.ogg) | Rain |
| `thunder.ogg` | [Tonitrus, Mysid](https://commons.wikimedia.org/wiki/File:Tonitrus.ogg) | Near and distant thunder |
| `bird2.ogg` | [Birdsong mild sunny day, stephan / pdsounds.org](https://commons.wikimedia.org/wiki/File:Birdsong_mild_sunny_day.ogg) | Land bird calls and jungle canopy |

**United States National Park Service** / public domain NPS recordings (see [NPS copyright and usage policy](https://www.nps.gov/aboutus/disclaimer.htm))

| Input | Recording and author | Used in |
|---|---|---|
| `hydro.mp3` | [Light wind at the sea surface, hydrophone, NPS / C. Gabriele](https://www.nps.gov/media/video/view.htm?id=2073D665-525D-4616-A67D-DB4FEEA148AC) | Underwater |
| `hydro2.mp3` | [Moderate wind on the sea surface, hydrophone, NPS / C. Gabriele](https://www.nps.gov/media/video/view.htm?id=90FE7E1C-68D6-4F83-A73D-AA713159F926) | Underwater |
| `hydro3.mp3` | [Light rain on sea surface, hydrophone, NPS / C. Gabriele](https://www.nps.gov/media/video/view.htm?id=7BE54CDF-98E7-4366-B064-41C420D7B0AE) | Retired ocean and mermaid layers |
| `stream.mp3` | [Stream, Muir Woods, NPS](https://www.nps.gov/subjects/sound/sounds-stream.htm) | Jungle temple, root grove, mermaid, water temple |
| `stone.mp3` | [Rockfall, NPS](https://www.nps.gov/subjects/sound/rockfall.htm) | Underground, jungle temple, shipwreck |
| `thunderNPS.mp3` | [Thunder, NPS Natural Sounds and Night Skies Division](https://www.nps.gov/subjects/sound/sounds-thunder.htm) | Near and distant thunder |
| `thunderYellow.mp3` | [Thunder and American robin, NPS / Jennifer Jerrett](https://www.nps.gov/yell/learn/photosmultimedia/sounds-thunder.htm) | Near and distant thunder |
| `gull.mp3` | [Western gull, NPS](https://www.nps.gov/subjects/sound/sounds-western-gull.htm) | Gull calls |

## Editing and reproduction

`render.py` describes the full offline arrangement, EQ, source-speed modifications, overlapping field-recording edits, positional accents, chamber reflections, loudness normalization and Vorbis encoding. Supply the source files named above in a local directory and run `python render.py <directory>` with FFmpeg, NumPy and SciPy. The random edits use a fixed seed. Source files and PCM intermediates are intentionally excluded from the shipped pack.

Area and weather loops are stereo 48 kHz Ogg Vorbis, with circular edits and room tails. The field recordings target -24 LUFS-I. The modeled loops are quieter to leave space for music and gameplay. The event clips are mono 48 kHz Ogg Vorbis, mastered for the existing positional sound bus. The underwater layer uses a narrow, low hydrophone bed to complement area detail at its reduced catalog gain.

## Voice-free cave replacement

The original cave field recording was removed from all six soundscapes using it
after a player reported audible speech in the cave. The revised `cave`,
`underground`, `jungle-temple`, `mermaid`, `water-temple` and `shipwreck`
beds are newly authored nonverbal environments combining physically modeled
droplets, filtered air and diffuse circular chamber reflections with the
isolated water bubble/swim-stroke Foley documented in
[the movement source ledger](../movement/CREDITS.md). They contain no
location or vocal recordings and no music. Reproduce them with
`python assets/audio/ambience/render-voice-free-caves.py`.

## Coast and water

The old beach recording contained bystander conversations. The island
(`shore`), sailing (`open-sea`) and ocean (`currents`) loops use only
band-limited swells and synthesized ripples. The exposed coast has soft
breaking waves, the sailing loop has shorter intervals, and the submerged
mix omits spray. Run `python assets/audio/ambience/render-coast.py` to
rebuild these three stereo loops with NumPy, SciPy and FFmpeg.
