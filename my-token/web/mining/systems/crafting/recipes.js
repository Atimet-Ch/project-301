function recipe(id, itemId, cost) {
  return Object.freeze({id, itemId, cost: Object.freeze(cost)});
}

export const recipes = Object.freeze({
  copper_pickaxe: recipe('copper_pickaxe', 'copper_pickaxe', {ore_copper: 3, ore_coal: 1}),
  iron_helmet: recipe('iron_helmet', 'iron_helmet', {ore_iron: 2, ore_coal: 1}),
  forge_hammer: recipe('forge_hammer', 'forge_hammer', {ore_iron: 2, ore_copper: 1}),
});

// Prototype balance pending confirmation with the team.
export const repairRules = Object.freeze({
  cost: Object.freeze({ore_iron: 1}),
  successChance: 0.8,
  damage: 10,
  maxLoss: 5,
});
