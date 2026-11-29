import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createInventorySystems, createPlayerInventory} from '../systems/inventory/index.js';
import {Mining} from '../systems/mining.js';

const pickaxe = {instanceId: 'pick', itemId: 'copper_pickaxe', durability: 68, maxDurability: 100};
const withPickaxe = {instances: [pickaxe], equipped: {tool: 'pick'}};

test('legacy ore arrays normalize and stack with exact weight and movement penalties', () => {
  const {inventory, snapshot} = createInventorySystems({inventory: {items: Array(8).fill('silver')}});
  assert.deepEqual(inventory.getBackpack(), [{id: 'ore_silver', qty: 8, weight: 14.4}]);
  assert.equal(inventory.getWeight(), 14.4);
  assert.ok(Math.abs(inventory.getSpeedMultiplier() - 0.616) < 1e-12);
  assert.equal(inventory.add('ore_crystal'), false);
  assert.equal(inventory.add('ore_coal'), true);
  assert.equal(inventory.getWeight(), 14.9);
  for (const qty of [0, -1, 1.5, NaN, Infinity]) {
    assert.equal(inventory.add('coal', qty), false);
    assert.equal(inventory.remove('coal', qty), false);
  }
  assert.equal(inventory.add('toString'), false);
  assert.deepEqual(createInventorySystems(snapshot()).snapshot(), snapshot());
});

test('warehouse accepts partial drops without losing items and rejects oversized withdrawals', () => {
  const {inventory, snapshot} = createInventorySystems({
    inventory: {items: {ore_coal: 3, ore_copper: 1}, maxItems: 4},
    warehouse: {items: {ore_silver: 3}, capacity: 5},
  });
  assert.equal(inventory.transferToWarehouse(), 2);
  assert.equal(inventory.transferToWarehouse('ore_copper', 1), 0);
  const afterDeposit = snapshot();
  assert.equal(inventory.withdraw('ore_silver', 3), false);
  assert.deepEqual(snapshot(), afterDeposit);
  assert.equal(inventory.withdraw('silver', 2), true);
  assert.equal(inventory.canAdd('ore_coal', 1), false);
  assert.deepEqual(snapshot().inventory.items, {ore_coal: 1, ore_copper: 1, ore_silver: 2});
  assert.deepEqual(snapshot().warehouse.items, {ore_silver: 1, ore_coal: 2});
});

test('a mining claim publishes a complete state and never wears the tool on rejection', () => {
  const {claimOre, events, snapshot} = createInventorySystems({
    inventory: {maxItems: 1},
    equipment: withPickaxe,
  });
  const changes = [];
  for (const type of ['inventory:changed', 'equipment:changed']) {
    events.addEventListener(type, event => changes.push([type, event.detail]));
  }
  assert.deepEqual(claimOre('copper'), {ok: true});
  assert.equal(snapshot().equipment.instances[0].durability, 64);
  assert.equal(snapshot().inventory.items.ore_copper, 1);
  assert.deepEqual(changes, [
    ['inventory:changed', snapshot()],
    ['equipment:changed', snapshot()],
  ]);
  const afterClaim = snapshot();
  assert.deepEqual(claimOre('copper'), {ok: false, reason: 'capacity'});
  assert.deepEqual(snapshot(), afterClaim);
  assert.equal(changes.length, 2);
});

test('crafting consumes all required ore exactly once and creates an equipable instance', () => {
  const {crafting, equipment, snapshot} = createInventorySystems({
    inventory: {items: {ore_iron: 2, ore_copper: 1}},
    equipment: withPickaxe,
  });
  assert.equal(crafting.craft('iron_helmet'), null);
  assert.equal(crafting.craft('toString'), null);
  assert.equal(snapshot().inventory.items.ore_iron, 2);
  const forged = crafting.craft('forge_hammer');
  assert.equal(forged.itemId, 'forge_hammer');
  assert.deepEqual(snapshot().inventory.items, {});
  assert.equal(crafting.craft('forge_hammer'), null);
  assert.equal(equipment.equip(forged.instanceId), true);
  assert.equal(equipment.getStats().weapon.instanceId, forged.instanceId);
  assert.equal(equipment.getStats().tool.instanceId, pickaxe.instanceId);
  assert.equal(equipment.unequip('weapon'), true);
  assert.equal(equipment.getStats().weapon, null);
});

test('repair charges one ore per attempt, handles failure and restores to the reduced limit', () => {
  const rolls = [0.95, 0.05];
  const {equipment, snapshot} = createInventorySystems({
    inventory: {items: {ore_iron: 2}},
    equipment: withPickaxe,
  }, {random: () => rolls.shift()});
  assert.equal(equipment.repair('missing'), null);
  assert.equal(snapshot().inventory.items.ore_iron, 2);
  assert.deepEqual(equipment.repair('pick'), {
    succeeded: false, item: {...pickaxe, durability: 58, maxDurability: 95},
  });
  assert.deepEqual(equipment.repair('pick'), {
    succeeded: true, item: {...pickaxe, durability: 95, maxDurability: 95},
  });
  assert.equal(equipment.repair('pick'), null);
  assert.deepEqual(snapshot().inventory.items, {});
});

test('a broken or unequipped pickaxe leaves ore claims untouched', () => {
  const {claimOre, equipment, inventory} = createInventorySystems({equipment: withPickaxe});
  assert.equal(equipment.reduceDurability(100), true);
  assert.equal(equipment.getStats().tool.durability, 0);
  assert.deepEqual(claimOre('copper'), {ok: false, reason: 'tool'});
  assert.equal(equipment.unequip('tool'), true);
  assert.deepEqual(claimOre('copper'), {ok: false, reason: 'tool'});
  assert.equal(inventory.getWeight(), 0);
});

test('in-game mining and the ledger share cargo, warehouse contents, and equipped tools', () => {
  const player = createPlayerInventory();
  const mining = new Mining(player);
  const node = {name: 'Copper', asset: 'copper', hp: 2};
  assert.equal(mining.begin(node, 0), true);
  mining.hit(900);
  mining.update(1500, 0.1);
  for (let i = 0; i < 30; i++) mining.update(1600 + i * 100, 0.1);

  assert.equal(node.hp, 1);
  assert.deepEqual(player.inventory.getBackpack(), [{id: 'ore_copper', qty: 1, weight: 1.2}]);
  assert.equal(mining.durability, 96);
  assert.equal(player.equipment.getEquipped('tool').durability, 96);
  assert.deepEqual(mining.cargoTypes(), ['copper']);

  assert.equal(mining.collect(), 1);
  assert.equal(mining.load, 0);
  assert.equal(player.inventory.getWarehouse()[0].qty, 1);
  assert.equal(player.inventory.withdraw('ore_copper'), true);
  assert.equal(mining.weight, 1.2);
  assert.equal(mining.stored, 0);

  assert.equal(mining.begin(node, 6000), true);
  player.equipment.unequip('tool');
  mining.hit(6900);
  mining.update(7500, 0.1);
  for (let i = 0; i < 30; i++) mining.update(7600 + i * 100, 0.1);
  assert.equal(mining.load, 1);
  assert.equal(node.hp, 1);
  assert.equal(mining.durability, 0);
  assert.equal(mining.begin(node, 11000), false);
});
