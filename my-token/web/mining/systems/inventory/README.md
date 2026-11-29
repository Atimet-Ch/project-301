# Inventory Equipment and Blacksmith

From `my-token/web`, run `python -m http.server 4173 --bind 127.0.0.1` and open `http://127.0.0.1:4173/mining/`. Click **Inventory (I)** or press **I** to open the ledger over the mine. Use **Close**, **I**, **Esc**, or click outside the ledger to resume the same game session. Inventory transfers are available at Collect stations. Press **E** at the town blacksmith to open crafting and repairs.

The standalone demo at `/mining/demo/inventory.html` starts with a worn pickaxe, an iron helmet, and a small ore haul. It resets to those materials when reloaded.

## Integration

The active mining session uses one inventory system for the ledger, movement penalties, mining, the warehouse, and the blacksmith. `createInventorySystems(state, options)` accepts an existing player state when the save system supplies one.

| Game action | Module API |
| --- | --- |
| Check and award a completed mining round | `inventory.canAdd(oreId, qty)` before the round and `claimOre(oreId, qty)` after it. Change the deposit only when the claim returns `{ok: true}`. The claim adds ore and applies the baseline wear together. |
| Apply movement penalties | `inventory.getSpeedMultiplier()` returns the current speed factor. |
| Inspect and move materials | `inventory.getBackpack()`, `inventory.getWarehouse()`, and `inventory.getSummary()`. `transferToWarehouse(oreId?, qty?)` returns the number moved. `withdraw(oreId, qty)` returns true when it can move the whole requested amount. |
| Equip and inspect gear | `equipment.getStats()` returns the equipped instance by slot. `getGear()`, `equip(instanceId)`, `unequip(slot)`, and `reduceDurability(amount, slot?)` support the equipment UI. |
| Open the town blacksmith | `equipment.canRepair(instanceId)`, `equipment.repair(instanceId)`, `crafting.canCraft(recipeId)`, and `crafting.craft(recipeId)`. Repair returns a success flag and the resulting instance. Crafting returns the new instance. Both return null if the action is unavailable. |
| Save or load a player | Read `snapshot()` and pass the resulting `inventory`, `warehouse`, and `equipment` properties back to `createInventorySystems()` when the player is loaded. |

The catalog accepts legacy IDs such as `copper` and exports canonical IDs such as `ore_copper`. The module accepts legacy material arrays as well as the snapshot's item ID to quantity maps. When adapting the current game, pass the existing cargo and stock arrays as `inventory.items` and `warehouse.items`, and seed the pickaxe instance with the current tool durability.

The service emits `inventory:changed` and `equipment:changed` on its `events` EventTarget after the full action succeeds. Event details contain the current snapshot. Pass the team's shared EventTarget as `options.events` if it follows this contract. Use these notifications to update the HUD and request a save.

The demo uses the baseline carrying and warehouse limits. Its three recipes and repair odds are prototype values. Repair spends one iron from the backpack. Its 80% success chance restores current durability to the item's maximum. Failure deducts 10 current durability and 5 maximum durability. The demo's equipment slots are mining tool, weapon, head, and body.

Run the inventory module tests with `node --test mining/tests/inventory.test.mjs` from `my-token/web`.
