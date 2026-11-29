// These numbers are demo balance, not the game's agreed economy.
export const demoCatalog = {
  workerLimit: 3,
  workers: {
    apprentice: { name: 'ลูกมือเหมือง', cost: 25, contractMs: 3600000, itemsPerHour: 120 },
    miner: { name: 'นักขุดชำนาญ', cost: 45, contractMs: 3600000, itemsPerHour: 240 }
  },
  mines: {
    quarry: { name: 'Stone Quarry', oreId: 'ore_coal' },
    iron: { name: 'Iron Caverns', oreId: 'ore_iron', requires: 'quarry' },
    crystal: { name: 'Crystal Hollow', oreId: 'ore_crystal', requires: 'iron' }
  },
  cartCost: 15,
  cartLevels: [
    { capacity: 10 },
    { capacity: 20, materials: { ore_iron: 3 } },
    { capacity: 35, materials: { ore_iron: 6, ore_copper: 3 } }
  ]
};

export function createMockAdapter(now = Date.now()) {
  let state = {
    lastUpdate: now, online: true, balance: 150,
    warehouse: { capacity: 100, items: { ore_iron: 12, ore_copper: 6 } },
    workers: [], carts: [], mines: [],
    nextWorkerId: 1, nextCartId: 1, nextMineId: 1
  };
  return {
    transaction(action) {
      const draft = structuredClone(state);
      const result = action(draft);
      state = draft;
      return result;
    },
    pay(draft, cost) {
      if (draft.balance < cost) throw new Error('เงินทดลองไม่เพียงพอ');
      draft.balance -= cost;
    },
    consumeMaterials(draft, materials) {
      for (const [id, quantity] of Object.entries(materials)) {
        if ((draft.warehouse.items[id] || 0) < quantity) throw new Error('วัสดุในคลังไม่เพียงพอ');
      }
      for (const [id, quantity] of Object.entries(materials)) {
        draft.warehouse.items[id] -= quantity;
        if (!draft.warehouse.items[id]) delete draft.warehouse.items[id];
      }
    },
    addToWarehouse(draft, itemId, quantity) {
      const used = Object.values(draft.warehouse.items).reduce((sum, qty) => sum + qty, 0);
      const accepted = Math.min(quantity, Math.max(0, draft.warehouse.capacity - used));
      if (accepted) draft.warehouse.items[itemId] = (draft.warehouse.items[itemId] || 0) + accepted;
      return accepted;
    }
  };
}
