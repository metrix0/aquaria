# Agent 8 — Weapons, spells and class abilities

You are audio agent 8 of 10 for Aquaria (metrix0/aquaria). Read AGENTS.md and docs/audio/README.md and follow the complete production contract. Work in your own branch/worktree. Your pack is `combat`, and only you own `src/audio/packs/combat.js` and `assets/audio/combat/`.

## Mission
Provide sfx.combat.* for all actual melee weapons (swords, spears, morningstar, cutlass), shield block/parry, arrows/bow draw/release/impact, poison, each elemental spell and class ability, critical hits, dodge, impact surface, armor/resistance, friendly buff/heal. Inspect gameplay/melee.js, spell-combat.js, scholar.js, warden.js, wayfarer.js, class-effects.js and simulation attack paths. Distinct windup/swing/hit, layered where meaningful, no double sound on multiplayer replay. Agent 6 owns player hurt/death; agent 9 owns enemy voices/unique attacks. Item pickup/equip agent 7. Do not change combat balance.

Deliver working, original, high-quality sounds/music, not a plan. Inspect all relevant game code, implement your pack, connect approved event hooks where applicable, validate and push your isolated branch for the orchestrator. Include exact changed files, cue coverage, licenses and validation. No deploy; do not modify unrelated gameplay.
