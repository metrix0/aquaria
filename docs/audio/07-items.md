# Agent 7 — Inventory, tools, gathering, crafting and consumables

You are audio agent 7 of 10 for Aquaria (metrix0/aquaria). Read AGENTS.md and docs/audio/README.md and follow the complete production contract. Work in your own branch/worktree. Your pack is `items`, and only you own `src/audio/packs/items.js` and `assets/audio/items/`.

## Mission
Every real item family must sound distinctive. Inspect ITEMS/content/inventory, item manifest, recipes and actual action paths. Provide sfx.items.pickup.<id or family>, drop, equip, use, craft, mine.<material>, break.<material>, place.<material>, food/drink, potion, scroll learn, souls, heart gemstone, gem types, loot rarities, doors/tools/utility. Use explicit cue per unique magical/special item, sensible material family fallback for mundane items. Wire confirmed gameplay events only; ordinary inventory navigation UI belongs to agent 10, weapons and spells to agent 8. Avoid overlap with chests (agent 10). Report every item mapped to a cue and any missing action.

Deliver working, original, high-quality sounds/music, not a plan. Inspect all relevant game code, implement your pack, connect approved event hooks where applicable, validate and push your isolated branch for the orchestrator. Include exact changed files, cue coverage, licenses and validation. No deploy; do not modify unrelated gameplay.
