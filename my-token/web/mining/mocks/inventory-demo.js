import {createInventorySystems} from '../systems/inventory/index.js';

export function createDemoInventory() {
  return createInventorySystems({
    inventory: {items: {ore_copper: 3, ore_coal: 2, ore_iron: 1, ore_crystal: 1}},
    warehouse: {items: {ore_iron: 6, ore_silver: 3, ore_copper: 8}},
    equipment: {
      instances: [
        {instanceId: 'starter-pickaxe', itemId: 'copper_pickaxe', durability: 68, maxDurability: 100},
        {instanceId: 'starter-helmet', itemId: 'iron_helmet', durability: 100, maxDurability: 100},
      ],
      equipped: {tool: 'starter-pickaxe'},
    },
  });
}
