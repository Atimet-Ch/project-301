import miningSettings from '../config/mining.json' with {type: 'json'};
import {monsterLoot} from '../systems/monsters/catalog.js';

export const supplyLimits = Object.freeze({
  capacity: 10,
  maxWeight: 15,
  warehouse: 100,
});

const pickaxes = miningSettings.pickaxes.map(pickaxe => Object.freeze(pickaxe));

// The prototype inventory stores short ore IDs for its sprite and cart lookups.
export const items = Object.freeze({
  coal: {name: 'Coal', weight: 0.5},
  copper: {name: 'Copper', weight: 1.2},
  iron: {name: 'Iron', weight: 1.5},
  silver: {name: 'Silver', weight: 1.8},
  crystal: {name: 'Crystal', weight: 0.8},
  ...monsterLoot,
});

export const weightOf = cargo => cargo.reduce((sum, id) => sum + (items[id]?.weight ?? 0), 0);

export class MiningSupplies {
  constructor() {
    this.reset();
  }

  reset() {
    this.cargo = [];
    this.stock = [];
    this.gearParts = {};
    this.equippedId = miningSettings.starterPickaxe;
    this.durabilityById = new Map(pickaxes.map(tool => [tool.id, tool.durability]));
  }

  get durability() {
    return this.durabilityById.get(this.equippedId);
  }

  get equippedPickaxe() {
    return pickaxes.find(tool => tool.id === this.equippedId);
  }

  getPickaxes() {
    return pickaxes.map(tool => ({
      ...tool,
      remainingDurability: this.durabilityById.get(tool.id),
      equipped: tool.id === this.equippedId,
    }));
  }

  equipPickaxe(id) {
    if (!(this.durabilityById.get(id) > 0)) return false;
    this.equippedId = id;
    return true;
  }

  get weight() {
    return weightOf(this.cargo);
  }

  canAdd(itemId, quantity) {
    if (typeof itemId !== 'string') return false;
    const item = items[itemId.replace(/^ore_/, '')];
    return Number.isInteger(quantity) && quantity > 0 && Number.isFinite(item?.weight)
      && this.cargo.length + quantity <= supplyLimits.capacity
      && this.weight + item.weight * quantity <= supplyLimits.maxWeight + 1e-8;
  }

  tryAdd(itemId, quantity) {
    if (!this.canAdd(itemId, quantity)) return false;
    this.cargo.push(...Array(quantity).fill(itemId.replace(/^ore_/, '')));
    return true;
  }

  tryMine(itemId, wear, pickaxeId) {
    if (pickaxeId !== this.equippedId || this.durability <= 0 || !this.tryAdd(itemId, 1)) return false;
    this.durabilityById.set(pickaxeId, Math.max(0, this.durability - wear));
    return true;
  }

  addGearPart(id) {
    this.gearParts[id] = (this.gearParts[id] ?? 0) + 1;
  }

  hasGearParts(cost) {
    return Object.entries(cost).every(([id, amount]) => (this.gearParts[id] ?? 0) >= amount);
  }

  spendGearParts(cost) {
    if (!this.hasGearParts(cost)) return false;
    for (const [id, amount] of Object.entries(cost)) this.gearParts[id] -= amount;
    return true;
  }

  collect() {
    const quantity = Math.min(this.cargo.length, Math.max(0, supplyLimits.warehouse - this.stock.length));
    this.stock.push(...this.cargo.splice(0, quantity));
    return quantity;
  }
}
