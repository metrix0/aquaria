# Item cue coverage

255 cue definitions, 703 mono variations. The columns below give the suffix after `sfx.items.<action>.`. Mundane items select a material family, and named magical and special finds select explicit object cues. Each confirmed action plays one cue.

| Item ID | Pickup | Deposit/drop | Equip | Craft | Consume / learn |
| --- | --- | --- | --- | --- | --- | --- |
| ancient-coins | coin | coin | - | - | - |
| arrow | arrow | arrow | - | fletch | - |
| bow | wood | wood | - | fletch | - |
| breath-flask | breath-flask | breath-flask | - | refill | use.breath-flask |
| broken-gears | gears | gears | - | - | - |
| broken-pickaxe | tool | tool | - | - | - |
| captains-cutlass | captains-cutlass | captains-cutlass | - | - | - |
| cauldron | metal | metal | - | forge | - |
| cloth | cloth | cloth | - | weave | - |
| cobalt | cobalt | cobalt | - | - | - |
| cobalt-breastplate | cobalt | cobalt | - | forge | - |
| cobalt-grappling-hook | cobalt-grappling-hook | cobalt-grappling-hook | cobalt-grappling-hook | forge | - |
| cobalt-snorkel | cobalt | cobalt | cobalt | forge | - |
| cobalt-spear | metal | metal | - | forge | - |
| cooked-crab | crab | crab | - | cook | use.cooked-crab |
| cooked-fish | fish | fish | - | cook | use.cooked-fish |
| copper | copper | copper | - | salvage | - |
| copper-breastplate | copper | copper | - | forge | - |
| copper-pickaxe | tool | tool | - | forge | - |
| copper-snorkel | copper | copper | copper | forge | - |
| copper-spear | metal | metal | - | forge | - |
| diving-fin | diving-fin | diving-fin | diving-fin | - | - |
| door | wood | wood | - | joinery | - |
| empty-breath-flask | empty-breath-flask | empty-breath-flask | - | - | - |
| explorers-anklet | explorers-anklet | explorers-anklet | explorers-anklet | - | - |
| explorers-map | explorers-map | explorers-map | - | - | - |
| firebolt-scroll | firebolt-scroll | firebolt-scroll | - | - | - |
| firebolt-tome | firebolt-tome | firebolt-tome | - | - | - |
| fireplace | stone | stone | - | masonry | - |
| frost-lance-scroll | frost-lance-scroll | frost-lance-scroll | - | - | - |
| frost-lance-tome | frost-lance-tome | frost-lance-tome | - | - | - |
| glowshroom-torch | glowshroom-torch | glowshroom-torch | - | - | use.glowshroom-torch |
| grappling-hook | grappling-hook | grappling-hook | grappling-hook | - | - |
| greater-soul | greater-soul | greater-soul | - | - | use.greater-soul |
| heart-gemstone | heart-gemstone | heart-gemstone | - | - | use.heart-gemstone |
| iron | iron | iron | - | salvage | - |
| iron-breastplate | iron | iron | - | forge | - |
| iron-grappling-hook | iron-grappling-hook | iron-grappling-hook | iron-grappling-hook | forge | - |
| iron-pickaxe | tool | tool | - | forge | - |
| iron-snorkel | iron | iron | iron | forge | - |
| iron-sword | metal | metal | - | forge | - |
| kelp | kelp | kelp | - | - | - |
| kelp-dressing | kelp | kelp | - | weave | use.kelp-dressing |
| kraken-heart | kraken-heart | kraken-heart | kraken-heart | - | - |
| lesser-soul | lesser-soul | lesser-soul | - | - | use.lesser-soul |
| leviathan-fossil | leviathan-fossil | leviathan-fossil | - | - | - |
| mend-scroll | mend-scroll | mend-scroll | - | - | - |
| mend-tome | mend-tome | mend-tome | - | - | - |
| morningstar | morningstar | morningstar | - | - | - |
| orange-gem | orange-gem | orange-gem | - | - | - |
| packed-raft | packed-raft | packed-raft | - | - | - |
| padded-leg-wraps | padded-leg-wraps | padded-leg-wraps | padded-leg-wraps | - | - |
| parrot-pet | parrot-pet | parrot-pet | parrot-pet | - | - |
| poison-arrow | poison-arrow | poison-arrow | - | venom | - |
| poison-needle | poison-needle | poison-needle | - | - | - |
| prospectors-brooch | prospectors-brooch | prospectors-brooch | prospectors-brooch | - | - |
| raft-anchor | chain | chain | - | forge | - |
| raft-helm | wood | wood | - | joinery | - |
| raft-helm-recipe | raft-helm-recipe | raft-helm-recipe | - | - | learn.raft-helm-recipe |
| raft-log | wood | wood | - | joinery | - |
| raft-log-recipe | raft-log-recipe | raft-log-recipe | - | - | learn.raft-log-recipe |
| raft-reclaimer | gears | gears | - | assembly | - |
| raft-sail | cloth | cloth | - | weave | - |
| raft-sail-recipe | raft-sail-recipe | raft-sail-recipe | - | - | learn.raft-sail-recipe |
| raw-crab | crab | crab | - | - | use.raw-crab |
| raw-fish | fish | fish | - | - | use.raw-fish |
| root-ring | root-ring | root-ring | root-ring | - | - |
| rope-bundle | rope | rope | - | weave | - |
| rusty-metal-scraps | scrap | scrap | - | - | - |
| sand | sand | sand | - | - | - |
| scrappers-gloves | scrappers-gloves | scrappers-gloves | scrappers-gloves | - | - |
| seed | seed | seed | - | - | - |
| spear | wood | wood | - | fletch | - |
| stew | food | food | - | stew | use.stew |
| stone | stone | stone | - | - | - |
| storm-arc-scroll | storm-arc-scroll | storm-arc-scroll | - | - | - |
| storm-arc-tome | storm-arc-tome | storm-arc-tome | - | - | - |
| string | thread | thread | - | - | - |
| tent | cloth | cloth | - | weave | - |
| tidal-pulse-scroll | tidal-pulse-scroll | tidal-pulse-scroll | - | - | - |
| tidal-pulse-tome | tidal-pulse-tome | tidal-pulse-tome | - | - | - |
| torn-cloth | cloth | cloth | - | - | - |
| wood | wood | wood | - | - | - |
| wooden-shield | wood | wood | wood | joinery | - |
| workbench | wood | wood | - | joinery | - |
| yellow-gem | yellow-gem | yellow-gem | - | - | - |

## Gameplay integration

- **Terrain**: `advanceMining` emits an impact when accepted mining progress crosses a swing's strike point. `awardTileAction` emits break or place only on the local committed/accepted tile action, including multiplayer acknowledgments. Materials covered are sand, soil, stone, reef, deepstone, wood, door, tent, workbench, fireplace, cauldron, copper, iron, cobalt, yellow gem, orange gem, kelp, trap and monolith. Seed/rope placement has a dedicated cue. In-world editor and replica updates are silent.
- **Items and rewards**: successful chest-to-inventory transfers, inventory-to-chest deposits, equipment changes, batch collection, creature drops, once-only souls and reward scrolls. A batch pickup uses the strongest available rarity (common, uncommon, rare, epic); individual stack transfers keep the item's own sound. Soul and mob rewards are local to the inventory that received them. Raft item handling and crafting are included; raft construction, crew mechanics and treasure-chest opening/reveal are the world/UI pack's events.
- **Crafting**: successful recipes, worn armor upgrades and perfect-quality crafts. Station sounds themselves belong to the world/UI pack. Failed or unknown recipes are silent.
- **Consumables**: food (cooked/raw fish and crab, stew), kelp dressing, heart restoration, breath restoration, glowshroom torch, planted rope, retrieval, both soul types through the hotbar or class menu, and all three learnable raft recipe scrolls. There is no distinct potion item in this revision. Spell scrolls cast spells rather than learning, so their handling is here and their magical cast/impact remains with the combat pack.
- Wooden doors have item placement/crafting/recovery sounds; automatic world door motion belongs to Agent 10. Equipped grapples have material handling here; launch/reel/attach/release belong to Agent 06. Normal hotbar navigation stays with Agent 10. There is no free-world discard action in this revision; deposits use the drop cues. The unavailable temple pearl is excluded from the real inventory catalog.
