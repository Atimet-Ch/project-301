import {items as legacyOres} from '../mining.js';

const oreArt = {
  coal: ['ores/coal.png', 'A dark fuel used to keep the forge burning.'],
  copper: ['ores/copper.png', 'A workable ore for forging mining tools.'],
  iron: ['wall/iron.png', 'A sturdy metal for weapons, armour, and repairs.'],
  silver: ['ores/silver.png', 'A pale ore prized by the town smiths.'],
  crystal: ['ores/crystal_blue.png', 'A bright shard found in the deeper caverns.'],
};

export const itemCatalog = Object.freeze(Object.fromEntries(
  Object.entries(legacyOres).map(([legacyId, ore]) => {
    const id = 'ore_' + legacyId;
    const [art, description] = oreArt[legacyId];
    return [id, Object.freeze({id, name: ore.name, grams: Math.round(ore.weight * 1000), art, description})];
  }),
));

export function normalizeItemId(id) {
  if (typeof id !== 'string') return null;
  if (Object.hasOwn(itemCatalog, id)) return id;
  const canonical = 'ore_' + id;
  return Object.hasOwn(itemCatalog, canonical) ? canonical : null;
}
