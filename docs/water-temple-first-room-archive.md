# Water Temple First Room Archive (Pre-Reform Snapshot)

Saved snapshot of the original Water Temple interior room prior to reforming the first room.

- **Code backup**: [water-temple-first-room-backup.js](file:///c:/Users/rafae/OneDrive/Documents/aquaria/src/world/water-temple-first-room-backup.js)
- **Live sources at snapshot time**:
  - [water-temple-interior.js](file:///c:/Users/rafae/OneDrive/Documents/aquaria/src/world/water-temple-interior.js)
  - [class-chamber-art.js](file:///c:/Users/rafae/OneDrive/Documents/aquaria/src/class-chamber-art.js)

## Room Geometry & Bounds

- **Dimensions**: `46 x 26` tiles (`cols: 46`, `rows: 26`, `TILE = 16`)
- **Waterline**: `waterRow: 26` (entire chamber is dry; `flooded` is all zeros)
- **Floor**: Solid `MATERIAL.stone` from `ty = 20..25` (`lowerFloorRow: 20`)
- **Ceiling**: Solid `MATERIAL.stone` from `ty = 0..2`, with stepped vaulted stone shoulders (`i = 0..4`) at `tx = 4 + i*2 .. 5 + i*2` and mirrored at `cols - 6 - i*2 .. cols - 5 - i*2` down to `ty = 7 - i`
- **Side Walls**: Solid `MATERIAL.stone` at `tx = 0..3` and `tx = 42..45`
- **Terrain**: `immutableTerrain: true` (cannot be mined/edited)

## Fixtures & Interactive Entities

- **Exit Door (`water-temple-exit-door`)**:
  - Column: `exitColumn = 7`, floor row `20`
  - Size: `4 x 6` tiles (`64 x 96 px`), centered at `(7.5) * 16`
  - Target: `overworld` (`Exit Water Temple`)
- **Player Spawn Point**:
  - `x: (7 + 4) * 16` (`11 * 16`), `floorY: 20 * 16`, `facing: 1`
- **Starter Class Statues (`CLASS_STATUES`)**:
  - 3 statues (`STARTER_CLASS_IDS`) placed at columns `17`, `24`, `31` on `floor = 20`
  - Bounds: `52 x 68 px` (`CLASS_STATUE_HALF_WIDTH = 26`, `CLASS_STATUE_HEIGHT = 68`)
- **Sanctum Chest (`water-temple-sanctum-chest`)**:
  - Position: `x = 40 * 16`, `y = 20 * 16 - 8`
  - Loot: `{ ...TEMPLE_SANCTUM_LOOT }`
- **Braziers**:
  - 7 main braziers at columns `[5, 11, 13, 21, 28, 35, 38]` on `floor = 20`

## Lighting & Awakening Behavior

- Starts unlit (`sanctuaryLit: false`, `statueAwakening: null`).
- Awakening duration: `STATUE_AWAKEN_SECONDS = 1.65`.
- `sanctuaryLightLevel(world)` ramps room illumination from `0` to `1` over `(elapsed / 1.65 - 0.18) / 0.72`.
- `sanctuaryBrazierLevel(world, tx)` ignites braziers outward from the chosen statue column over `delay = (Math.abs(tx - statue.column) / world.cols) * 0.65`.
- Rendered by `drawClassChamber(ctx, world, bounds, time, activeClass, reducedMotion)` in [class-chamber-art.js](file:///c:/Users/rafae/OneDrive/Documents/aquaria/src/class-chamber-art.js).
