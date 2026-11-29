import {config} from '../mining.js';
import {recipes, repairRules} from '../crafting/recipes.js';
import {createEquipment} from '../equipment/equipment.js';
import {createInventory} from './inventory.js';

export function createInventorySystems(state = {}, {random = Math.random, events = new EventTarget()} = {}) {
  const pending = new Set();
  let depth = 0;

  function flushEvents() {
    const types = [...pending];
    pending.clear();
    for (const type of types) events.dispatchEvent(new CustomEvent(type, {detail: snapshot()}));
  }

  function changed(type) {
    pending.add(type);
    if (!depth) flushEvents();
  }

  function batch(action) {
    depth += 1;
    try {
      return action();
    } finally {
      depth -= 1;
      if (!depth) flushEvents();
    }
  }

  const stores = createInventory({...state, onChange: () => changed('inventory:changed')});
  const gear = createEquipment(state.equipment, () => changed('equipment:changed'));
  const {consume, canConsume, snapshot: inventorySnapshot, ...inventory} = stores;
  const {grant, applyRepair, snapshot: equipmentSnapshot, ...equipment} = gear;
  const snapshot = () => ({...inventorySnapshot(), equipment: equipmentSnapshot()});

  function canCraft(id) {
    return Object.hasOwn(recipes, id) && canConsume(recipes[id].cost);
  }

  function craft(id) {
    if (!canCraft(id)) return null;
    const recipe = recipes[id];
    return batch(() => {
      consume(recipe.cost);
      return grant(recipe.itemId);
    });
  }

  function canRepair(instanceId) {
    const item = equipment.get(instanceId);
    return Boolean(item && item.durability < item.maxDurability && canConsume(repairRules.cost));
  }

  function repair(instanceId) {
    if (!canRepair(instanceId)) return null;
    const succeeded = random() < repairRules.successChance;
    return batch(() => {
      consume(repairRules.cost);
      return {succeeded, item: applyRepair(instanceId, succeeded, repairRules)};
    });
  }

  function claimOre(itemId, qty = 1) {
    if (!equipment.getEquipped('tool')?.durability) return {ok: false, reason: 'tool'};
    if (!inventory.canAdd(itemId, qty)) return {ok: false, reason: 'capacity'};
    return batch(() => {
      inventory.add(itemId, qty);
      equipment.reduceDurability(config.wear);
      return {ok: true};
    });
  }

  return {inventory, equipment: {...equipment, canRepair, repair}, crafting: {canCraft, craft}, claimOre, snapshot, events};
}

export function createPlayerInventory() {
  const pickaxe = {
    instanceId: 'starter-pickaxe',
    itemId: 'copper_pickaxe',
    durability: config.durability,
    maxDurability: config.durability,
  };
  return createInventorySystems({
    equipment: {instances: [pickaxe], equipped: {tool: pickaxe.instanceId}},
  });
}
