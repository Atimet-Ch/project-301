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

## V4.4.3 — Mine exit and surface
Floor 1 has a separate EXIT marker near the collection area. Walk there and press E to leave. The daylight surface is a safe prototype area; walk to the cave entrance and press E to return. Mine layouts and floor counts stay fixed within the session; ore and monsters regenerate on re-entry. Cargo, warehouse, HP and durability are unchanged. Collect and attack are disabled outside. Mine selector also works outside. No persistent save or finished town assets yet.

## V4.4.4
Painted outdoor and town backgrounds, road collision masks, E portals in both directions. Static perspective artwork, not a tile-based town. Existing mine layouts are retained during session.

## V4.4.6 — Outdoor exploration
Replaces static panoramic backgrounds with 2400 × 1600 world-space scenes. Cached terrain, independent transparent mine and crystal art, procedural trees and placeholder buildings, animated river highlights, bridge collision, camera follow and foot-Y depth sorting. Town return spawns at the surface gate. No new save system. Browser visual testing still required.

### V4.4.6
Separate painterly outdoor sprites, grounded mine, grass and stone textures, town gate, blacksmith, inn, bar, auction house. E at town service entrances shows a placeholder; no economy or interior yet. Existing outdoor river collision retained. Visual browser verification pending.


### Individual outdoor asset refresh
50 cleaned transparent PNG sprites are stored in assets/outdoor/individual. 18 matching WebP sprites refreshed for the existing renderer; flat terrain textures retained (isometric blocks are not seamless). No gameplay changes.

## V4.4.7 — supplied Fantasy 2D Asset Pack
Complete user-provided pack retained at assets/outdoor/fantasy-pack (127 individual PNGs plus 6 source sheets and original README). Runtime WebP aliases derived from individual sprites; original Bar retained because the supplied pack has Tavern but no separate Bar. Continuous grass/dirt/stone/water textures derived from interior crops with mirrored edges (not artist-authored seamless tiles). Updated surface road and bridge, town paths to service entrances, wall segments, fountain, bench, planter, market stall and lamps. Existing river crossing collision and gameplay unchanged. Bridge art is rotated for horizontal crossing; visual alignment and texture appearance still require browser review. No save system or services added. Tests: node --experimental-default-type=module tests/core.mjs.

## V4.4.8 — World layout
- Surface 3680×2400: mining camp, forest groves, winding river and bridge, town portal.
- Town 3200×2400: seven decorative houses (reused tavern variants), five service markers, plazas and clustered props.
- Terrain uses cached procedural colour patches and individual small paving stones, not mirrored texture strips. Original asset pack retained.
- Tests: see tests/results.txt. Browser visual acceptance not performed.

## V4.4.9 — Gate placement
Exterior city gate and modular wall now anchor the town portal at the end of the forest road. The town arrival and return portal are at the city gate, not a detached road marker. Bridge approach and river collision follow the diagonal bridge more closely. No changes to mining or saved data. Browser visual validation is still required.

## V4.4.11b — Grid & Anchor Fix
Existing artwork retained. Outdoor footprints and entrance markers share the 80px grid; visual size is independent. Main building labels above sprites. Roads reserve space before decoration, and the bridge is rendered once on the terrain layer. G cycles grid/debug. Tests in tests/results.txt were run with Node; browser visuals are not validated. Door offsets are estimated from the visible sprite, not pixel-perfect measurements.
