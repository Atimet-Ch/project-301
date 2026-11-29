# SKB Mining V4.4.1 — Gameplay stabilization
Replace only `my-token/web/mining/` with this folder; keep wallet and smart contract untouched. Run `npx serve .` in `my-token/web`, open `/mining/` and hard refresh.

## Controls
WASD/arrows or click visible floor to walk. Press E to mine, board at a cart marker, or load the cart at Collect. Press E again to cancel mining. Space or click stops the timing marker. I opens inventory. Open Shaft & Cart at Collect to manage cargo, upgrade, or travel. Reset demo clears all session data.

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

## Manual Mining and Combat

Run a static server from `my-token/web`. Open `/mining/` to play or `/mining/demo/combat-mining.html` to test the systems independently with a mock backpack and pickaxe.

- **Mining and timing.** Stand on any reachable side of a vein and press E to start the countdown immediately. The timing bar appears after a random wait of 30–65 seconds, with the marker starting on either side. Press Space or click the bar once to stop it. Yellow cuts 1% off the remaining time, green cuts 4%, and a miss leaves the countdown running. The bar hides after a click or timeout and can return after another random wait. Mining continues while the window is minimized or the tab is hidden. Timing checks resume with a new wait when the tab becomes visible. Press E again to cancel the round. Movement is locked during mining. Taking damage leaves the round running unless the player is knocked out and returned to Collect. A completed round adds one ore, uses four durability points, and removes one of the vein's five charges.
- **Pickaxes.** Open Inventory (I) and select a pickaxe card to equip it. Wooden starts equipped at 10 minutes per ore before any timing cuts. Stone, Copper, Iron, Silver, and Crystal take 8, 6, 4, 2, and 1 minute respectively. Each tool keeps its own durability. All tiers are available in the prototype. Edit `config/mining.json` to tune pickaxes, timing intervals, target zones, time cuts, marker speed, and the starting-position range.
- **Ore spawns.** Floor entry rerolls veins using the mine's ore weights and a depth bonus for rarer ores. A depleted vein can respawn after 15 seconds once the player is more than 100 px from all its mining positions.
- **Monsters and health.** Each biome spawns its own monster mix outside Collect and stair safe zones. F strikes the nearest reachable monster for 15 HP with a 500 ms cooldown. A charged attack can be avoided by leaving its range or breaking line of sight. HP carries across floors. At zero HP, the player wakes at that floor's Collect point with full HP and keeps their items.
- **Loot.** Each defeated monster drops one item specific to its type. Walk within 75 px with a clear path to pick it up. A full backpack leaves the loot available on that floor until you leave.

| Biome | Signature monster | Behavior | Drop |
| --- | --- | --- | --- |
| Stone Quarry | Quarry Slime | Steady close-range attacks | Slime Gel |
| Copperworks | Cave Bat | Fast chase, low HP | Echo Stone |
| Iron Caverns | Iron Beetle | Slow movement, tough shell | Iron Carapace |
| Silver Grotto | Silver Wisp | Ranged attack with a visible windup | Wisp Dust |
| Crystal Hollow | Crystal Guardian | High HP and a heavy, telegraphed swing | Guardian Shard |

Every floor can also spawn other monsters from its biome roster. Tune the mix and stats in [monsters.json](config/monsters.json).

### Mine shaft and cart

Each successful mining round has a 40% chance to add one extra part to the gear pouch. Parts are Gear Cogs, Axle Pins, and Ball Bearings. The first cart tier upgrade costs one Cog and one Axle Pin. Speed upgrades are purchased separately. The [shaft configuration](config/shaft.json) defines the drop rates, upgrade costs, ore weights, and depths.

At a Collect station, open **Shaft & Cart**. The cart and speed cards show the next benefits and how many parts you own toward each upgrade. Load ore from the backpack into the cart, carry it between floors, and unload into the warehouse at any Collect station. Ride between depths within your current biome from Collect or a cart marker.

To switch biomes, choose **Return to surface** at Collect or use the exit at the top of the current biome. The cave entrance opens a biome picker when you arrive. Locked biomes show the required cart tier. Pick an unlocked biome to descend to its first depth. Cart rides show a full-screen countdown. Travel time is distance divided by cart speed, which starts at 5 m/s and upgrades to 7, 9, and 12 m/s.

| Cart tier | Biome unlocked | Depths | Cart capacity |
| --- | --- | --- | --- |
| 1 | Stone Quarry | 0, 20, 40 m | 10 items |
| 2 | Copperworks | 70, 100, 130 m | 16 items |
| 3 | Iron Caverns | 170, 210, 250 m | 24 items |
| 4 | Silver Grotto | 300, 350, 400 m | 32 items |
| 5 | Crystal Hollow | 460, 520, 580 m | 40 items |

Depths are fixed and each floor's cave layout stays stable within the game session. Cart upgrades, parts, and cargo reset with the session.

### Integration

| API | Inputs and result |
| --- | --- |
| `Mining.start(nodeId, now)` | Resolves an ore vein on the current floor. Returns false if the vein is depleted, unreachable, or the bag or pickaxe blocks mining. |
| `Mining.submitTiming(now)`, `Mining.cancel()`, `Mining.update(now)` | Locks the marker, cancels the current round, or advances its absolute deadline. A successful update returns the same data as `mining:completed`. |
| `Mining.getPickaxes()`, `Mining.equipPickaxe(id)` | Lists available tools and their durability, or equips a usable tool while idle. |
| `spawnResources(biomeIndex, localFloor, options)` | Takes the zero-based biome index and one-based floor number within that biome. Call after installing the floor layout. Returns vein records with canonical item IDs and their reachable stands. |
| `MineShaft.startTravel(delta, now)`, `MineShaft.startSurfaceTravel(now)`, `MineShaft.startEntry(biomeIndex, now)` | Boards a cart within a biome, returns to the surface, or boards at the cave entrance. Entry enforces the required cart tier. `finishTravel(now)` updates the location at arrival. |
| `Combat.spawnMonsters(floor, {biomeIndex, rng})`, `Combat.leaveFloor()` | Replaces the floor's monster and drop lists while keeping the supplied character's HP. |
| `Combat.attack(targetId, now)` | Uses a monster ID or picks the nearest target when omitted. Returns `hit`, `miss`, `cooldown`, or `defeated` in `status`. On a hit, `defeated` reports whether the monster was defeated. |
| `Combat.takeDamage(amount, now)`, `Combat.getHealth()`, `Combat.respawn(now)` | Applies damage or returns null for a blocked hit, reads `{hp, maxHp}`, or restores a defeated character after World moves them to Collect. |

Use monotonic milliseconds for `now` and seconds for `dt`. Give Mining a `getNode(id)` lookup and a `canReach(node)` check from the current scene. Combat uses the supplied player position and shared character HP. Call `Combat.update(now, dt, onDamage)` during active gameplay to advance monsters and collect nearby drops. The damage callback receives the amount and the attacker.

Supply the same backpack adapter to Mining and Combat. `canAdd(itemId, quantity)` checks capacity. `tryMine(itemId, wear, pickaxeId)` must confirm the round's pickaxe is equipped and commit one ore and the pickaxe wear together, or return false. `tryAdd(itemId, quantity)` must commit the entire loot pickup or return false. The demo adapter translates canonical `ore_*` IDs to the prototype inventory's short IDs.

Pass an `emit(name, detail)` callback to subscribe to completed changes.

| Event | Detail |
| --- | --- |
| `mining:completed` | `nodeId`, `itemId`, `pickaxeId`, `quantity`, `bonus` (last check's cut, as a fraction), `remainingHp`, `durability`, and `gearPart` (a part record or null) |
| `combat:healthChanged` | `hp`, `maxHp`, `reason` (`damage` or `respawn`) |
| `combat:lootCollected` | `dropId`, `itemId`, `quantity` |

From the `mining` directory with Node 26, run `node tests/core.mjs` and `node tests/mining-combat.mjs`. For the documented Node 22 baseline, use `node --experimental-default-type=module` followed by the test file.
