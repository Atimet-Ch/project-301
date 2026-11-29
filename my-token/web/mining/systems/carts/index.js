export function createCarts({ workers, adapter, catalog }) {
  function getCart(state, cartId) {
    const cart = state.carts.find(item => item.id === cartId);
    if (!cart) throw new Error('ไม่พบรถเข็น');
    return cart;
  }

  return {
    create(mineId) {
      return workers.transaction(state => {
        if (!state.mines.some(mine => mine.id === mineId)) throw new Error('ไม่พบเหมืองที่เป็นเจ้าของ');
        adapter.pay(state, catalog.cartCost);
        const cart = { id: `cart-${state.nextCartId++}`, mineId, level: 0, items: {} };
        state.carts.push(cart);
        return structuredClone(cart);
      });
    },
    getCapacity(cartId) {
      return workers.transaction(state => catalog.cartLevels[getCart(state, cartId).level].capacity);
    },
    upgrade(cartId) {
      return workers.transaction(state => {
        const cart = getCart(state, cartId);
        const next = catalog.cartLevels[cart.level + 1];
        if (!next) throw new Error('รถเข็นถึงระดับสูงสุดแล้ว');
        adapter.consumeMaterials(state, next.materials);
        cart.level++;
        return structuredClone(cart);
      });
    },
    collect(cartId) {
      return workers.transaction(state => {
        const cart = getCart(state, cartId);
        const transferred = {};
        for (const [itemId, quantity] of Object.entries(cart.items)) {
          const accepted = adapter.addToWarehouse(state, itemId, quantity);
          if (!Number.isInteger(accepted) || accepted < 0 || accepted > quantity) {
            throw new Error('คลังตอบจำนวนรับแร่ไม่ถูกต้อง');
          }
          if (accepted) transferred[itemId] = accepted;
          cart.items[itemId] -= accepted;
          if (!cart.items[itemId]) delete cart.items[itemId];
        }
        return transferred;
      });
    }
  };
}
