export function renderMineManagement({ state, catalog, service, ui }) {
  const { $, node, row, button, select, run, mineName, quantity, itemsText, selections, render } = ui;
  $('mines').replaceChildren();
  for (const [index, [id, type]] of Object.entries(catalog.mines).entries()) {
    const owned = state.mines.some(mine => mine.typeId === id);
    const unlocked = service.mines.isUnlocked(id);
    const price = type.cost ? `ค่าสิทธิ์ ${type.cost} เหรียญ` : 'ทดลองฟรี';
    const detail = owned ? 'เป็นเจ้าของแล้ว' : unlocked ? `พร้อมรับสิทธิ์ · ${price}` : `ต้องมี ${catalog.mines[type.requires].name} ก่อน · ${price}`;
    const entry = row(type.name.toUpperCase(), detail);
    entry.querySelector('.slot-title').prepend(node('span', 'mine-number', String(index + 1).padStart(2, '0')));
    entry.append(button(owned ? 'รับสิทธิ์แล้ว' : 'รับสิทธิ์เหมือง', () => run(() => service.mines.createOwnership(id), `รับสิทธิ์ ${type.name} แล้ว`), owned || !unlocked, `mine-${id}`));
    $('mines').append(entry);
  }

  const create = $('cart-create');
  create.replaceChildren();
  const mineSelect = select('cart-mine', state.mines.map(mine => [mine.id, mineName(mine)]),
    state.mines.length ? 'เลือกเหมือง' : 'เลือกเหมือง (ยังไม่ได้รับสิทธิ์)', render);
  const controls = node('div', 'cart-controls');
  controls.append(mineSelect, button(`เพิ่มรถเข็น · ${catalog.cartCost} เหรียญ`, () => run(() => {
    if (!mineSelect.value) throw new Error('กรุณาเลือกเหมือง');
    service.carts.create(mineSelect.value);
  }, 'เพิ่มรถเข็นแล้ว'), !state.mines.length, 'create-cart'));
  create.append(controls);

  $('carts').replaceChildren();
  const selectedMineId = selections.get('cart-mine');
  const carts = state.carts.filter(cart => cart.mineId === selectedMineId);
  if (!carts.length) $('carts').append(node('p', 'empty', 'ยังไม่มีรถเข็นในเหมืองนี้'));
  for (const cart of carts) {
    const next = catalog.cartLevels[cart.level + 1];
    const entry = row(cart.id, cartSummary(cart, catalog, quantity, itemsText));
    entry.dataset.cartId = cart.id;
    entry.classList.add('cart-slot');
    const progress = document.createElement('progress');
    progress.setAttribute('aria-label', `ความจุ ${cart.id}`);
    progress.max = catalog.cartLevels[cart.level].capacity;
    progress.value = quantity(cart.items);
    entry.querySelector('.slot-copy').append(progress);
    const actions = node('div', 'row-actions');
    actions.append(
      button('เก็บเข้าคลัง', () => run(() => {
        const received = service.carts.collect(cart.id);
        if (!quantity(received)) throw new Error('ไม่มีแร่ให้เก็บ หรือคลังเต็ม');
      }, 'เก็บแร่เข้าคลังแล้ว'), false, `collect-${cart.id}`, 'small'),
      button(next ? `อัปเกรด · ${itemsText(next.materials)}` : 'ระดับสูงสุด', () => run(() => service.carts.upgrade(cart.id), 'อัปเกรดรถเข็นแล้ว'), !next, `upgrade-${cart.id}`, 'small')
    );
    entry.append(actions);
    $('carts').append(entry);
  }
}

function cartSummary(cart, catalog, quantity, itemsText) {
  return `ระดับ ${cart.level + 1} · ${quantity(cart.items)}/${catalog.cartLevels[cart.level].capacity} ชิ้น · ${itemsText(cart.items)}`;
}

export function updateMineManagement(state, catalog, ui) {
  for (const entry of ui.$('carts').querySelectorAll('[data-cart-id]')) {
    const cart = state.carts.find(item => item.id === entry.dataset.cartId);
    entry.querySelector('.slot-meta').textContent = cartSummary(cart, catalog, ui.quantity, ui.itemsText);
    entry.querySelector('progress').value = ui.quantity(cart.items);
  }
}
