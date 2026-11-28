# SKB Mining V4.4.1 — Gameplay stabilization
Replace only `my-token/web/mining/` with this folder; keep wallet and smart contract untouched. Run `npx serve .` in `my-token/web`, open `/mining/` and hard refresh.

## Controls
WASD/arrows or click visible floor to walk; E to mine one round, use stairs, or deposit at Collect; Space/click for timing; Esc cancels; I opens inventory. Re-enter mine at the first-floor Collect rerolls ores only. Reset demo clears all session data.

## Changes
- Three demo mines, each 2–5 floors; layouts are generated on first visit and retained in memory for that session. Each floor has 24–38 by 18–28 tiles of 80px, 3–12 room seeds, four topology styles, irregular corners and connected passages. Final floor has no down stair.
- Ores reroll on every floor entry; five ore IDs with mine-specific weighted tables and deeper-floor rare-ore bias. Existing 15-second respawn stays. All exposed cardinal wall faces share deposit HP.
- Inventory cargo and stock arrays are authoritative; counts and weight are derived. Capacity is both 10 items and 15 kg. Coal .5, copper 1.2, iron 1.5, silver 1.8, crystal .8 kg per unit (prototype balance, not real measurements). Movement factor = 1 - .4 * min(1, weight/15). Warehouse capacity 100 items; partial deposit supported.
- Visibility checks are limited to the sight bounding box and skipped when player position is unchanged; floor change forces refresh. Off-camera lamps are culled. Existing smooth darkness and wall-only delay retained. No measured FPS benchmark.
- Layout snapshots have schema version, demo mine ID, floor, tiles and map metadata; no actual ownership/authentication or save/load yet. Reload or Reset creates new layouts. V4.5 should persist full snapshots by authenticated owner. No poker, actual currency transactions or backend.
- Existing cart deposit animation, single-round mining and cancellation behavior retained. No equipment-slot functionality yet.

## Tests
`node --experimental-default-type=module tests/core.mjs` (Node 22). Browser gameplay and visuals not verified here.

## V4.4.2
One collect station per floor: first floor retains the entrance station; deeper floors place it on reachable ground near stairs leading back up. E prioritizes stairs at close range; Collect button remains available. Slimes spawn on floor entry, outside entrance safe zones; F attacks the closest visible slime. HP persists across floor changes within the session. At zero HP the character returns to the current floor's collect point with full HP and retained items. Damage interrupts mining. Inventory pauses enemies for this local prototype. Slime appearance uses Canvas, not external art. No persistent save yet.
