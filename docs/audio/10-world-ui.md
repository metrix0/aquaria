# Agent 10 — World interactions, sailing, UI and feedback

You are audio agent 10 of 10 for Aquaria (metrix0/aquaria). Read AGENTS.md and docs/audio/README.md and follow the complete production contract. Work in your own branch/worktree. Your pack is `world-ui`, and only you own `src/audio/packs/world-ui.js` and `assets/audio/world-ui/`.

## Mission
Provide sfx.world.*, sfx.raft.*, sfx.ui.* for chests/rare loot reveal, mimic interaction opening (creature roar agent 9), puzzles, lever/door/pedestal/teleport/class awakening, tent/workbench/fireplace interaction, Leviathan Belfry bell and answering howl (preserve existing synth if replacing, route through shared mixer), raft sail/anchor/reclaimer/wheel/creaks, wind-state transitions, leaks/repairs, pirate ship mechanics, menu navigation/confirm/cancel/invalid, hotbar select, inventory opening and close. Own raft/pirate/interaction/UI modules, do not modify game mechanics. Continuous raft loops use unique layer names and must stop ashore. Avoid double triggering pickups (agent 7), combat (agent 8) or weather loops (agent 5).

Deliver working, original, high-quality sounds/music, not a plan. Inspect all relevant game code, implement your pack, connect approved event hooks where applicable, validate and push your isolated branch for the orchestrator. Include exact changed files, cue coverage, licenses and validation. No deploy; do not modify unrelated gameplay.
