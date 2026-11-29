import {map, spawnPoints} from '../../maps/mine-01.js';
import {config} from '../mining.js';
import {distance} from '../movement.js';
import settings from '../../config/shaft.json' with {type: 'json'};

export const types = [
  ['Coal', 'coal'],
  ['Copper', 'copper'],
  ['Iron', 'iron'],
  ['Silver', 'silver'],
  ['Crystal', 'crystal'],
];

export const lootTables = settings.biomes.map(biome => biome.weights);

export function roll(node, rng = Math.random, mine = 0, floor = 1) {
  const weights = lootTables[mine].map((weight, i) => weight * (1 + (floor - 1) * i * 0.12));
  let value = rng() * weights.reduce((total, weight) => total + weight, 0);
  let index = 0;
  while (index < weights.length - 1 && value >= weights[index]) value -= weights[index++];
  const [name, asset] = types[index];
  Object.assign(node, {name, asset, itemId: `ore_${asset}`, hp: config.nodeCapacity, respawn: 0});
  return node;
}

export function spawnResources(mine, floor, {previous = '', rng = Math.random} = {}) {
  const spots = spawnPoints().filter(node =>
    node.stands.every(stand => (map.stairs ?? []).every(stair => distance(stand, stair) > 120)));

  let nodes;
  for (let attempt = 0; attempt < 8; attempt++) {
    const pool = spots.slice();
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    nodes = [];
    for (const spot of pool) {
      if (nodes.length >= 18) break;
      if (nodes.some(node => distance(node, spot) < 150)) continue;
      nodes.push(roll({...spot, id: nodes.length + 1}, rng, mine, floor));
    }
    if (signature(nodes) !== previous) break;
  }
  return nodes;
}

export function signature(nodes) {
  return nodes.map(node => `${node.wallC},${node.wallR}:${node.asset}`).sort().join('|');
}

export function updateRespawns(nodes, player, now, mine, floor, rng = Math.random) {
  for (const node of nodes) {
    if (node.hp === 0 && now >= node.respawn && node.stands.every(stand => distance(player, stand) > 100)) {
      roll(node, rng, mine, floor);
    }
  }
}
