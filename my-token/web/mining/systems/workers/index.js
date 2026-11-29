function find(list, id, label) {
  const entry = list.find(item => item.id === id);
  if (!entry) throw new Error(`ไม่พบ${label}`);
  return entry;
}

export function createWorkers({ adapter, catalog, clock, events }) {
  function advance(state, now, pending) {
    if (!Number.isFinite(now) || now < state.lastUpdate) throw new Error('เวลาไม่ถูกต้อง');
    const elapsed = now - state.lastUpdate;
    for (const worker of state.workers) {
      const activeTime = Math.min(elapsed * (state.online ? 1 : 0.25), worker.remainingMs);
      worker.remainingMs = Math.max(0, worker.remainingMs - activeTime);
      if (!state.online || !worker.mineId || !worker.cartId || !activeTime) continue;
      const cart = find(state.carts, worker.cartId, 'รถเข็น');
      const mine = find(state.mines, worker.mineId, 'เหมือง');
      const type = catalog.workers[worker.typeId];
      const ore = catalog.mines[mine.typeId].oreId;
      const available = catalog.cartLevels[cart.level].capacity -
        Object.values(cart.items).reduce((sum, qty) => sum + qty, 0);
      const produced = worker.progress + activeTime * type.itemsPerHour / 3600000;
      const count = Math.min(available, Math.floor(produced + 1e-10));
      if (count > 0) {
        cart.items[ore] = (cart.items[ore] || 0) + count;
        pending.push({ type: 'worker:productionReady', cartId: cart.id, itemId: ore, quantity: count });
      }
      worker.progress = count >= available ? 0 : produced - count;
    }
    state.lastUpdate = now;
  }

  function transaction(action) {
    const pending = [];
    const result = adapter.transaction(state => {
      advance(state, clock(), pending);
      return action(state);
    });
    events.push(...pending);
    return result;
  }

  return {
    transaction,
    hire(workerTypeId) {
      return transaction(state => {
        if (!Object.hasOwn(catalog.workers, workerTypeId)) throw new Error('ไม่พบประเภทคนงาน');
        const type = catalog.workers[workerTypeId];
        if (state.workers.filter(w => w.remainingMs > 0).length >= catalog.workerLimit) {
          throw new Error('จำนวนคนงานเต็มแล้ว');
        }
        adapter.pay(state, type.cost);
        const worker = {
          id: `worker-${state.nextWorkerId++}`, typeId: workerTypeId,
          remainingMs: type.contractMs, mineId: null, cartId: null, progress: 0
        };
        state.workers.push(worker);
        return structuredClone(worker);
      });
    },
    assign(workerId, mineId, cartId) {
      return transaction(state => {
        const worker = find(state.workers, workerId, 'คนงาน');
        if (worker.remainingMs <= 0) throw new Error('สัญญาคนงานหมดแล้ว');
        find(state.mines, mineId, 'เหมืองที่เป็นเจ้าของ');
        const cart = find(state.carts, cartId, 'รถเข็น');
        if (cart.mineId !== mineId) throw new Error('รถเข็นไม่ได้ประจำเหมืองนี้');
        worker.mineId = mineId;
        worker.cartId = cartId;
        worker.progress = 0;
        return structuredClone(worker);
      });
    },
    getContractRemaining(workerId) {
      return transaction(state => find(state.workers, workerId, 'คนงาน').remainingMs);
    },
    calculateProduction() {
      return transaction(state => structuredClone(state.carts));
    },
    simulateOffline(durationMs) {
      if (!Number.isFinite(durationMs) || durationMs <= 0) throw new Error('ระยะเวลาไม่ถูกต้อง');
      return transaction(state => {
        const lastUpdate = state.lastUpdate;
        const online = state.online;
        state.online = false;
        advance(state, lastUpdate + durationMs, []);
        state.lastUpdate = lastUpdate;
        state.online = online;
      });
    },
    setOnline(online) {
      if (typeof online !== 'boolean') throw new Error('สถานะออนไลน์ไม่ถูกต้อง');
      return transaction(state => { state.online = online; });
    }
  };
}
