# Aquaria audio production contract

Read AGENTS.md and this contract before editing. Aquaria is a 2D ocean-survival fantasy game. Goal: handcrafted, atmospheric, expressive, coherent audio, never stock-sounding or a pile of random beeps.

## Parallel workflow
- Work from the latest origin/main with the audio foundation present. Use a separate named git branch and worktree for your pack; never reset or overwrite another agent's work. One focused commit. Push your branch for orchestrator review; the orchestrator lands all packs on main under AGENTS.md. No production deploy.
- Own src/audio/packs/<your-pack>.js and assets/audio/<your-pack>/ only. For event wiring, prefer your own domain modules; if a shared file needs changes, make small additive edits and flag exact call sites in your handoff. Do not modify the mixer, director, other packs or gameplay rules. Propose shared engine changes separately.
- Create actual audio assets (original composition/recording or verifiably CC0/public-domain/appropriately licensed material). No unlicensed tracks, ripped game sounds, generic placeholders or undisclosed samples. Record provenance and licenses in assets/audio/<your-pack>/CREDITS.md. No requirement to use a paid API. RDC is allowed.
- Do not add npm dependencies or runtime external audio requests. Deliver local Ogg Vorbis files (44.1/48 kHz), mono positional SFX, stereo music/ambience; choose encoding compatible with target browsers, check decode. Preserve editable source when feasible, but don't commit huge intermediates.
- Music: actual evolving musical compositions, not repeated four-bar synth demos. 60–100s loopable cues; leave room for SFX. Loops must be gapless with no click or baked fade-out; use loopStart/loopEnd in seconds only when needed. Use Aquaria's sonic palette: aquatic glass/mallets, bowed strings, airy woodwinds, organic percussion, deep resonant textures, restrained synths. Distinct motifs, compatible harmonic language, no copying recognizable copyrighted music. Boss tracks more intense and distinctive. Avoid continuous walls of sound.
- SFX: 3–6 variations for common actions, rare actions distinct, pitch variation subtle; intelligible transients and tails, not fatiguing. Normalize comparable perceived loudness: music around -18 LUFS-I, ambience around -24 LUFS-I, peaks <= -1 dBTP; short effects use peak/listening comparisons (not integrated LUFS alone). Audition at default game mix, not solo only.
- Validate asset existence, loop boundaries, stereo/mono, clipping, browser decode, repeated actions, pause/mute, multiplayer locality and affected gameplay. Report exact files, cue inventory, provenance, actual test results and remaining gaps. Never claim listening if you did not listen.

## API
Your pack exports an object with stable names, e.g.
```js
export default {
  'sfx.items.pickup.wood': {
    bus: 'sfx', files: ['items/pickup-wood-1.ogg','items/pickup-wood-2.ogg'],
    gain: 0.75, pitchVariance: 0.04, cooldown: 0.08, radius: 320, priority: 1
  },
  'music.area.island': {
    bus: 'music', files: ['exploration/island.ogg'], gain: 0.8,
    loopStart: 0, loopEnd: 72
  }
};
```
Use IDs listed in your brief. files paths are relative to assets/audio/. bus is music, ambience, sfx or ui; gain default 1; radius is world pixels; cooldown seconds; pitchVariance fraction; priority higher protects important voices. IDs must not collide. Keep file sizes sensible; lazy decode, shared bounded cache. Use `import { playSound, audio } from '../audio/engine.js'` (adjust relative path). `playSound(id, {position:{x,y}, emitter:stableId, gain:0.8, pitch:1})` for one-shots; omit position for local UI/player cues. Call after confirmed gameplay success, not input attempts, not in rendering, not every frame. For item families, choose explicit item id then family then fallback via catalog presence, never fire all three. For continuous audio use `audio.setLoop('your-unique-layer', idOrNull, {fade:0.8,gain:0.8})`. Stop loops on state exit, world change and death. Don't replicate host-only event audio for remote clients; derive sound from authoritative state transitions or local confirmed actions, with deduplication. No new networking unless separately reviewed.

The director owns score/environment/underwater/weather layers and automatic player hurt/death/respawn, water enter/exit and boss intro cues. Don't double-trigger them. It chooses boss phase > boss > action > area, with death first, area hysteresis, combat hold and crossfades. Music packs register assets only unless a missing trigger is discovered; report it, do not edit director. If you need new area/boss states, specify existing source state and cue ID for coordinator. Each agent must inspect current game content; lists below are minimum coverage, not permission to omit newly added content.

The main menu automatically requests music.menu on user interaction; keep the same sonic identity across menu and world. Use audio.getState() for read-only diagnostics. Run node --test tests/audio-foundation.test.js and node scripts/smoke-audio.mjs after building; the smoke test uses a synthetic in-memory fixture only, not shipped audio. Testing actual delivered tracks and effects is still required.

## Assignments
1. [Exploration soundtrack](01-exploration.md)
2. [Special areas and narrative music](02-special.md)
3. [Adaptive action music](03-action.md)
4. [Boss and miniboss soundtrack](04-boss-music.md)
5. [Environmental soundscapes](05-ambience.md)
6. [Player movement and physical feedback](06-movement.md)
7. [Inventory, tools, gathering, crafting and consumables](07-items.md)
8. [Weapons, spells and class abilities](08-combat.md)
9. [Creature and boss sound design](09-creatures.md)
10. [World interactions, sailing, UI and feedback](10-world-ui.md)
