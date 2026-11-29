import test from 'node:test';
import assert from 'node:assert/strict';
import { createLogistics } from '../systems/workers/service.js';
import { createMockAdapter, demoCatalog } from '../mocks/logistics.js';

function setup() {
  let now = 0;
  const adapter = createMockAdapter(now);
  const service = createLogistics({ adapter, catalog: demoCatalog, clock: () => now });
  return { ...service, adapter, advance: ms => { now += ms; } };
}
function ready(s) {
  const mine = s.mines.createOwnership('quarry');
  const cart = s.carts.create(mine.id);
  const worker = s.workers.hire('apprentice');
  s.workers.assign(worker.id, mine.id, cart.id);
  s.drainEvents();
  return { mine, cart, worker };
}

test('ownership unlocks in order and rejects duplicates and unknown types', () => {
  const s = setup();
  assert.equal(s.mines.isUnlocked('iron'), false);
  assert.throws(() => s.mines.createOwnership('iron'), /ยังไม่ปลดล็อก/);
  assert.throws(() => s.mines.isUnlocked('unknown'), /ไม่พบ/);
  const mine = s.mines.createOwnership('quarry');
  assert.equal(s.mines.isUnlocked('iron'), true);
  assert.throws(() => s.mines.createOwnership('quarry'), /เป็นเจ้าของ/);
  assert.deepEqual(s.mines.getOwnedMines(), [mine]);
  assert.deepEqual(s.drainEvents(), [{ type: 'mine:ownershipChanged', mineId: mine.id, mineTypeId: 'quarry' }]);
});

test('worker contract and online production stop at expiry and cart capacity', () => {
  const s = setup();
  const { cart, worker } = ready(s);
  s.advance(3600000);
  assert.equal(s.workers.getContractRemaining(worker.id), 0);
  assert.deepEqual(s.snapshot().carts[0].items, { ore_coal: 10 });
  assert.equal(s.carts.getCapacity(cart.id), 10);
  assert.deepEqual(s.drainEvents(), [{ type: 'worker:productionReady', cartId: cart.id, itemId: 'ore_coal', quantity: 10 }]);
  s.carts.collect(cart.id);
  s.advance(3600000);
  assert.deepEqual(s.snapshot().carts[0].items, {});
});

test('offline contract uses quarter speed without producing, then resumes online', () => {
  const s = setup();
  const { cart, worker } = ready(s);
  s.advance(30000);
  s.workers.setOnline(false);
  s.advance(120000);
  assert.equal(s.workers.getContractRemaining(worker.id), 3540000);
  assert.deepEqual(s.snapshot().carts[0].items, { ore_coal: 1 });
  s.workers.setOnline(true);
  s.advance(30000);
  assert.deepEqual(s.snapshot().carts[0].items, { ore_coal: 2 });
  assert.equal(s.carts.getCapacity(cart.id), 10);
});

test('hire limit, payment failure and assignments fail without side effects', () => {
  const s = setup();
  const { mine, cart, worker } = ready(s);
  const other = s.mines.createOwnership('iron');
  assert.throws(() => s.workers.assign(worker.id, other.id, cart.id), /ไม่ได้ประจำ/);
  assert.equal(s.snapshot().workers[0].mineId, mine.id);
  s.workers.hire('miner');
  s.workers.hire('miner');
  const before = s.snapshot();
  assert.throws(() => s.workers.hire('apprentice'), /เต็ม/);
  assert.deepEqual(s.snapshot(), before);
  s.carts.create(mine.id);
  const afterPurchase = s.snapshot();
  assert.throws(() => s.carts.create(mine.id), /ไม่เพียงพอ/);
  assert.deepEqual(s.snapshot(), afterPurchase);
});

test('multiple carts upgrade separately, consume materials atomically, and stop at max', () => {
  const s = setup();
  const { mine, cart } = ready(s);
  const other = s.carts.create(mine.id);
  s.carts.upgrade(cart.id);
  assert.equal(s.carts.getCapacity(cart.id), 20);
  assert.equal(s.carts.getCapacity(other.id), 10);
  s.carts.upgrade(cart.id);
  const before = s.snapshot();
  assert.throws(() => s.carts.upgrade(cart.id), /ระดับสูงสุด/);
  s.carts.upgrade(other.id);
  const after = s.snapshot();
  assert.equal(after.warehouse.items.ore_iron, undefined);
  assert.equal(before.warehouse.items.ore_iron, 3);
  assert.throws(() => s.carts.upgrade(other.id), /วัสดุ/);
  assert.deepEqual(s.snapshot(), after);
});

test('partial collection conserves items and full warehouse leaves cart untouched', () => {
  const s = setup();
  const { cart } = ready(s);
  s.adapter.transaction(state => { state.warehouse.capacity = 20; });
  s.advance(300000);
  assert.deepEqual(s.carts.collect(cart.id), { ore_coal: 2 });
  assert.deepEqual(s.snapshot().carts[0].items, { ore_coal: 8 });
  assert.deepEqual(s.carts.collect(cart.id), {});
  assert.deepEqual(s.snapshot().carts[0].items, { ore_coal: 8 });
  assert.equal(s.snapshot().warehouse.items.ore_coal, 2);
});

test('failed transactions do not publish production or lose elapsed progress', () => {
  const s = setup();
  const { cart } = ready(s);
  s.advance(30000);
  assert.throws(() => s.carts.collect('missing'), /ไม่พบ/);
  assert.deepEqual(s.drainEvents(), []);
  assert.deepEqual(s.carts.collect(cart.id), { ore_coal: 1 });
  assert.equal(s.drainEvents().length, 1);
});

test('fractional production accumulates and is not banked while cart is full', () => {
  const s = setup();
  const { cart } = ready(s);
  s.advance(15000);
  assert.deepEqual(s.snapshot().carts[0].items, {});
  s.advance(15000);
  assert.deepEqual(s.snapshot().carts[0].items, { ore_coal: 1 });
  s.advance(360000);
  assert.deepEqual(s.snapshot().carts[0].items, { ore_coal: 10 });
  s.carts.collect(cart.id);
  s.advance(15000);
  assert.deepEqual(s.snapshot().carts[0].items, {});
});

test('independent carts produce separately and an expired contract frees a hire slot', () => {
  const s = setup();
  const { mine, cart } = ready(s);
  const secondCart = s.carts.create(mine.id);
  const secondWorker = s.workers.hire('apprentice');
  s.workers.assign(secondWorker.id, mine.id, secondCart.id);
  s.advance(30000);
  assert.deepEqual(s.snapshot().carts.map(item => item.items), [{ ore_coal: 1 }, { ore_coal: 1 }]);
  assert.deepEqual(s.carts.collect(cart.id), { ore_coal: 1 });
  assert.deepEqual(s.snapshot().carts[1].items, { ore_coal: 1 });
  s.advance(3600000);
  assert.equal(s.workers.getContractRemaining(secondWorker.id), 0);
  assert.throws(() => s.workers.assign(secondWorker.id, mine.id, secondCart.id), /หมดแล้ว/);
  assert.ok(s.workers.hire('apprentice').remainingMs > 0);
});

test('offline contract expires without production even over a long absence', () => {
  const s = setup();
  const { worker } = ready(s);
  s.workers.setOnline(false);
  s.advance(5 * 3600000);
  assert.equal(s.workers.getContractRemaining(worker.id), 0);
  assert.deepEqual(s.snapshot().carts[0].items, {});
});
