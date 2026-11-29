export const equipmentSlots = Object.freeze({
  tool: 'Mining tool',
  weapon: 'Weapon',
  head: 'Head',
  body: 'Body',
});

export const gearCatalog = Object.freeze({
  copper_pickaxe: Object.freeze({
    id: 'copper_pickaxe', name: 'Copper Pickaxe', slot: 'tool', art: 'tools/pickaxe.png', durability: 100,
    description: 'A trusty tool for breaking ore from the cavern walls.',
  }),
  iron_helmet: Object.freeze({
    id: 'iron_helmet', name: 'Iron Helmet', slot: 'head', art: 'items/helmet.png', durability: 100,
    description: 'A riveted helm built for long shifts beneath the mountain.',
  }),
  forge_hammer: Object.freeze({
    id: 'forge_hammer', name: 'Forge Hammer', slot: 'weapon', art: 'tools/hammer.png', durability: 100,
    description: 'A heavy hammer balanced for a firm swing.',
  }),
});

export function createEquipment({instances = [], equipped = {}} = {}, onChange = () => {}) {
  const gear = new Map();
  for (const instance of instances) {
    const {instanceId, itemId, durability, maxDurability} = instance;
    const definition = Object.hasOwn(gearCatalog, itemId) && gearCatalog[itemId];
    if (!definition || typeof instanceId !== 'string' || !instanceId || gear.has(instanceId) ||
        !Number.isInteger(maxDurability) || maxDurability < 1 || maxDurability > definition.durability ||
        !Number.isInteger(durability) || durability < 0 || durability > maxDurability) {
      throw new RangeError('Invalid equipment instance: ' + instanceId);
    }
    gear.set(instanceId, {instanceId, itemId, durability, maxDurability});
  }

  const slots = {};
  for (const [slot, instanceId] of Object.entries(equipped)) {
    const instance = gear.get(instanceId);
    if (!instance || gearCatalog[instance.itemId].slot !== slot) throw new RangeError('Invalid equipment slot: ' + slot);
    slots[slot] = instanceId;
  }

  let nextId = 1;

  function get(instanceId) {
    const instance = gear.get(instanceId);
    return instance ? {...instance} : null;
  }

  function grant(itemId) {
    const definition = Object.hasOwn(gearCatalog, itemId) && gearCatalog[itemId];
    if (!definition) return null;
    let instanceId;
    do {
      instanceId = 'crafted-' + nextId++;
    } while (gear.has(instanceId));
    const instance = {instanceId, itemId, durability: definition.durability, maxDurability: definition.durability};
    gear.set(instanceId, instance);
    onChange();
    return {...instance};
  }

  function equip(instanceId) {
    const instance = gear.get(instanceId);
    if (!instance) return false;
    const slot = gearCatalog[instance.itemId].slot;
    if (slots[slot] === instanceId) return true;
    slots[slot] = instanceId;
    onChange();
    return true;
  }

  function unequip(slot) {
    if (!Object.hasOwn(slots, slot)) return false;
    delete slots[slot];
    onChange();
    return true;
  }

  function reduceDurability(amount, slot = 'tool') {
    const instance = gear.get(slots[slot]);
    if (!instance || !instance.durability || !Number.isInteger(amount) || amount <= 0) return false;
    instance.durability = Math.max(0, instance.durability - amount);
    onChange();
    return true;
  }

  function applyRepair(instanceId, succeeded, {damage, maxLoss}) {
    const instance = gear.get(instanceId);
    if (!instance || instance.durability >= instance.maxDurability) return null;
    if (succeeded) {
      instance.durability = instance.maxDurability;
    } else {
      instance.maxDurability = Math.max(1, instance.maxDurability - maxLoss);
      instance.durability = Math.max(0, Math.min(instance.maxDurability, instance.durability - damage));
    }
    onChange();
    return {...instance};
  }

  return {
    get, grant, equip, unequip, reduceDurability, applyRepair,
    getEquipped: slot => get(slots[slot]),
    getStats: () => Object.fromEntries(Object.keys(equipmentSlots).map(slot => [slot, get(slots[slot])])),
    getGear: () => [...gear.values()].map(instance => ({...instance})),
    snapshot: () => ({
      instances: [...gear.values()].map(instance => ({...instance})),
      equipped: {...slots},
    }),
  };
}
