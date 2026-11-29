import test from 'node:test';
import assert from 'node:assert/strict';
import { createLogistics } from './service.js';
import { demoCatalog } from './demo-catalog.js';
import { createMockAdapter } from '../../mocks/logistics.js';
import { createDemoOperations } from './demo-operations.js';

test('third demo tier can be hired and produces at its own rate', () => {
  let now = 0;
  const service = createLogistics({ adapter: createMockAdapter(now), catalog: demoCatalog, clock: () => now });
  const mine = service.mines.createOwnership('quarry');
  const cart = service.carts.create(mine.id);
  const worker = service.workers.hire('foreman');
  service.workers.assign(worker.id, mine.id, cart.id);
  now += 9000;
  assert.deepEqual(service.workers.calculateProduction()[0].items, { ore_coal: 1 });
});

test('prototype property names are rejected as unknown catalog IDs', () => {
  const service = createLogistics({ adapter: createMockAdapter(0), catalog: demoCatalog, clock: () => 0 });
  assert.throws(() => service.workers.hire('toString'), /ไม่พบประเภทคนงาน/);
  assert.throws(() => service.mines.isUnlocked('constructor'), /ไม่พบประเภทเหมือง/);
  assert.equal(service.snapshot().balance, 150);
});

test('mine purchases charge once and roll back if funds are insufficient', () => {
  const adapter = createMockAdapter(0);
  const service = createLogistics({ adapter, catalog: demoCatalog, clock: () => 0 });
  service.mines.createOwnership('quarry');
  service.mines.createOwnership('iron');
  assert.equal(service.snapshot().balance, 100);
  assert.throws(() => service.mines.createOwnership('iron'), /เป็นเจ้าของ/);
  adapter.transaction(state => { state.balance = 89; });
  assert.throws(() => service.mines.createOwnership('crystal'), /ไม่เพียงพอ/);
  assert.equal(service.snapshot().balance, 89);
  assert.equal(service.mines.getOwnedMines().length, 2);
  adapter.transaction(state => { state.balance = 90; });
  service.mines.createOwnership('crystal');
  assert.equal(service.snapshot().balance, 0);
});

test('simulated offline hour consumes fifteen minutes without producing or moving the real clock', () => {
  let now = 0;
  const service = createLogistics({ adapter: createMockAdapter(0), catalog: demoCatalog, clock: () => now });
  const mine = service.mines.createOwnership('quarry');
  const cart = service.carts.create(mine.id);
  const worker = service.workers.hire('foreman');
  service.workers.assign(worker.id, mine.id, cart.id);
  service.workers.simulateOffline(3600000);
  assert.equal(service.workers.getContractRemaining(worker.id), 2700000);
  assert.deepEqual(service.snapshot().carts[0].items, {});
  assert.equal(service.snapshot().online, true);
  now += 9000;
  assert.deepEqual(service.workers.calculateProduction()[0].items, { ore_coal: 1 });
  assert.equal(service.workers.getContractRemaining(worker.id), 2691000);
  assert.throws(() => service.workers.simulateOffline(-1), /ระยะเวลา/);
});

test('manual demo mining and sales change mock warehouse atomically', () => {
  const adapter = createMockAdapter(0);
  const service = createLogistics({ adapter, catalog: demoCatalog, clock: () => 0 });
  const demo = createDemoOperations({ workers: service.workers, adapter });
  demo.manualMine();
  assert.equal(service.snapshot().warehouse.items.ore_coal, 1);
  assert.equal(demo.sellAll(), 49);
  assert.equal(service.snapshot().balance, 199);
  assert.deepEqual(service.snapshot().warehouse.items, {});
  assert.throws(() => demo.sellAll(), /ไม่มีแร่/);
  adapter.transaction(state => { state.warehouse.capacity = 0; });
  assert.throws(() => demo.manualMine(), /คลังเต็ม/);
  assert.deepEqual(service.snapshot().warehouse.items, {});
});
