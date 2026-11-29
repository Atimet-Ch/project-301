export function createMines({ workers, adapter, catalog, events }) {
  function unlocked(state, mineTypeId) {
    if (!Object.hasOwn(catalog.mines, mineTypeId)) throw new Error('ไม่พบประเภทเหมือง');
    const type = catalog.mines[mineTypeId];
    return !type.requires || state.mines.some(mine => mine.typeId === type.requires);
  }
  return {
    createOwnership(mineTypeId) {
      const mine = workers.transaction(state => {
        if (!unlocked(state, mineTypeId)) throw new Error('เหมืองนี้ยังไม่ปลดล็อก');
        if (state.mines.some(item => item.typeId === mineTypeId)) throw new Error('เป็นเจ้าของเหมืองนี้แล้ว');
        const cost = catalog.mines[mineTypeId].cost ?? 0;
        if (!Number.isFinite(cost) || cost < 0) throw new Error('ค่าสิทธิ์เหมืองไม่ถูกต้อง');
        if (cost) adapter.pay(state, cost);
        const entry = { id: `mine-${state.nextMineId++}`, typeId: mineTypeId };
        state.mines.push(entry);
        return structuredClone(entry);
      });
      events.push({ type: 'mine:ownershipChanged', mineId: mine.id, mineTypeId });
      return mine;
    },
    getOwnedMines() {
      return workers.transaction(state => structuredClone(state.mines));
    },
    isUnlocked(mineTypeId) {
      return workers.transaction(state => unlocked(state, mineTypeId));
    }
  };
}
