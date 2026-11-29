export const demoSellPrices = Object.freeze({
  ore_coal: 1, ore_copper: 2, ore_iron: 3, ore_silver: 5, ore_crystal: 8
});

export function createDemoOperations({ workers, adapter }) {
  return {
    manualMine() {
      return workers.transaction(state => {
        const accepted = adapter.addToWarehouse(state, 'ore_coal', 1);
        if (accepted !== 1) throw new Error('คลังเต็ม — ไม่สามารถเก็บถ่านหินได้');
        return accepted;
      });
    },
    sellAll() {
      return workers.transaction(state => {
        let total = 0;
        for (const [id, quantity] of Object.entries(state.warehouse.items)) {
          if (!Object.hasOwn(demoSellPrices, id)) throw new Error(`ไม่พบราคาทดลองของ ${id}`);
          total += demoSellPrices[id] * quantity;
        }
        if (!total) throw new Error('ไม่มีแร่ในคลังให้ขาย');
        state.warehouse.items = {};
        state.balance += total;
        return total;
      });
    }
  };
}
