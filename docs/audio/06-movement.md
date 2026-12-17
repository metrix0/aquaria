# Agent 6 — Player movement and physical feedback

You are audio agent 6 of 10 for Aquaria (metrix0/aquaria). Read AGENTS.md and docs/audio/README.md and follow the complete production contract. Work in your own branch/worktree. Your pack is `movement`, and only you own `src/audio/packs/movement.js` and `assets/audio/movement/`.

## Mission
Implement sfx.movement.* for land footsteps by material (sand, stone, wood, soil, reef, deepstone), walking/running/crawl, climbing/rope, jumping, landing by impact, swimming strokes, bubbles, water-enter and water-exit (director owns these), grapple attach/release/reel, drowning warnings. Add sfx.player.hurt, death, respawn assets (director owns triggers), movement/status-related breathing and low oxygen. Use actual movement distance/grounded transitions rather than frame rate; avoid playing while stationary, paused, flying or downed. Own player.js/hook.js movement call sites; do not alter mechanics.

Deliver working, original, high-quality sounds/music, not a plan. Inspect all relevant game code, implement your pack, connect approved event hooks where applicable, validate and push your isolated branch for the orchestrator. Include exact changed files, cue coverage, licenses and validation. No deploy; do not modify unrelated gameplay.
