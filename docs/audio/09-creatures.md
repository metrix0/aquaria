# Agent 9 — Creature and boss sound design

You are audio agent 9 of 10 for Aquaria (metrix0/aquaria). Read AGENTS.md and docs/audio/README.md and follow the complete production contract. Work in your own branch/worktree. Your pack is `creatures`, and only you own `src/audio/packs/creatures.js` and `assets/audio/creatures/`.

## Mission
Every actual creature, enemy and boss gets meaningful unique SFX: idle where appropriate, alert, attack telegraph, attack, hit reaction and death. Boss cues sfx.boss.<id>.intro (director owns trigger), sfx.boss.<id>.<action> for unique attacks and enrages, plus creature IDs sfx.creature.<kind>.<action>. Inspect all current src/gameplay/enemies and friends, including giant spider, pink dolphin, kraken tentacle/ink/devour, Gatekeeper stone/hand/grab/phase change, false champions, ghost, temple enemies, mermaids and pirates. Spatial, limited cadence, no obnoxious creature spam. Own enemy/friend modules; coordinate shared mobs.js damage hooks with agent 8. Boss music belongs to agent 4.

Deliver working, original, high-quality sounds/music, not a plan. Inspect all relevant game code, implement your pack, connect approved event hooks where applicable, validate and push your isolated branch for the orchestrator. Include exact changed files, cue coverage, licenses and validation. No deploy; do not modify unrelated gameplay.
