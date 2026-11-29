import settings from '../../config/monsters.json' with {type: 'json'};

export const monsterTypes = Object.fromEntries(Object.entries(settings.types).map(([id, type]) =>
  [id, Object.freeze({...type, id, loot: Object.freeze({...type.loot, quantity: 1})})]));

export const monsterLoot = Object.fromEntries(Object.values(monsterTypes).map(({loot}) => [loot.itemId, loot]));

export const biomeEncounters = settings.biomes;

export function describeLoot(drops) {
  const counts = new Map();
  for (const {itemId, quantity} of drops) counts.set(itemId, (counts.get(itemId) ?? 0) + quantity);
  return Array.from(counts, ([id, quantity]) => `${monsterLoot[id].name} × ${quantity}`).join(', ');
}
