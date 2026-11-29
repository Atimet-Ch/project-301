import {config, speedFactor} from '../mining.js';
import {itemCatalog, normalizeItemId} from './item-catalog.js';

const isQuantity = qty => Number.isSafeInteger(qty) && qty > 0;
const quantities = stacks => [...stacks.values()].reduce((sum, qty) => sum + qty, 0);

function changeQuantity(stacks, id, delta) {
  const qty = (stacks.get(id) ?? 0) + delta;
  if (qty === 0) stacks.delete(id);
  else stacks.set(id, qty);
}

function readStacks(items) {
  const result = new Map();
  const entries = Array.isArray(items) ? items.map(id => [id, 1]) : Object.entries(items);
  for (const [id, qty] of entries) {
    const canonical = normalizeItemId(id);
    if (!canonical || !isQuantity(qty)) throw new RangeError('Invalid inventory stack: ' + id);
    changeQuantity(result, canonical, qty);
  }
  return result;
}

function list(stacks) {
  return [...stacks].map(([id, qty]) => ({id, qty, weight: itemCatalog[id].grams * qty / 1000}));
}

export function createInventory({
  inventory = {},
  warehouse = {},
  onChange = () => {},
} = {}) {
  const backpack = readStacks(inventory.items ?? []);
  const stock = readStacks(warehouse.items ?? []);
  const maxItems = inventory.maxItems ?? config.capacity;
  const maxWeight = inventory.maxWeight ?? config.maxWeight;
  const warehouseCapacity = warehouse.capacity ?? config.warehouse;
  if (!Number.isSafeInteger(maxItems) || maxItems < 0 ||
      !Number.isFinite(maxWeight) || maxWeight <= 0 ||
      !Number.isSafeInteger(warehouseCapacity) || warehouseCapacity < 0) {
    throw new RangeError('Invalid inventory capacity');
  }

  const carryLimitGrams = Math.round(maxWeight * 1000);
  const weightGrams = () => [...backpack].reduce((sum, [id, qty]) => sum + itemCatalog[id].grams * qty, 0);
  const getWeight = () => weightGrams() / 1000;
  const getSpeedMultiplier = () => speedFactor(getWeight() * config.maxWeight / maxWeight);

  function canAdd(itemId, qty = 1) {
    const id = normalizeItemId(itemId);
    return id !== null && isQuantity(qty) && quantities(backpack) + qty <= maxItems &&
      weightGrams() + itemCatalog[id].grams * qty <= carryLimitGrams;
  }

  function add(itemId, qty = 1) {
    if (!canAdd(itemId, qty)) return false;
    changeQuantity(backpack, normalizeItemId(itemId), qty);
    onChange();
    return true;
  }

  function remove(itemId, qty = 1) {
    const id = normalizeItemId(itemId);
    if (!id || !isQuantity(qty) || (backpack.get(id) ?? 0) < qty) return false;
    changeQuantity(backpack, id, -qty);
    onChange();
    return true;
  }

  function transferToWarehouse(itemId, qty) {
    const id = normalizeItemId(itemId);
    if (itemId !== undefined && !id) return 0;
    if (qty !== undefined && !isQuantity(qty)) return 0;

    let remaining = Math.min(qty ?? Infinity, warehouseCapacity - quantities(stock));
    let moved = 0;
    const entries = id ? [[id, backpack.get(id) ?? 0]] : [...backpack];
    for (const [stackId, available] of entries) {
      if (remaining <= 0) break;
      const amount = Math.min(available, remaining);
      if (!amount) continue;
      changeQuantity(backpack, stackId, -amount);
      changeQuantity(stock, stackId, amount);
      moved += amount;
      remaining -= amount;
    }
    if (moved) onChange();
    return moved;
  }

  function withdraw(itemId, qty = 1) {
    const id = normalizeItemId(itemId);
    if (!canAdd(id, qty) || (stock.get(id) ?? 0) < qty) return false;
    changeQuantity(stock, id, -qty);
    changeQuantity(backpack, id, qty);
    onChange();
    return true;
  }

  function canConsume(cost) {
    return Object.entries(cost).every(([id, qty]) =>
      isQuantity(qty) && Object.hasOwn(itemCatalog, id) && (backpack.get(id) ?? 0) >= qty);
  }

  function consume(cost) {
    if (!canConsume(cost)) return false;
    for (const [id, qty] of Object.entries(cost)) changeQuantity(backpack, id, -qty);
    onChange();
    return true;
  }

  return {
    canAdd, add, remove, getWeight, getSpeedMultiplier, transferToWarehouse, withdraw, canConsume, consume,
    getCarryCount: () => quantities(backpack),
    getWarehouseCount: () => quantities(stock),
    getBackpack: () => list(backpack),
    getWarehouse: () => list(stock),
    getSummary: () => ({
      carried: quantities(backpack),
      maxItems,
      weight: getWeight(),
      maxWeight,
      speed: getSpeedMultiplier(),
      stored: quantities(stock),
      warehouseCapacity,
    }),
    snapshot: () => ({
      inventory: {items: Object.fromEntries(backpack), maxItems, maxWeight},
      warehouse: {items: Object.fromEntries(stock), capacity: warehouseCapacity},
    }),
  };
}
