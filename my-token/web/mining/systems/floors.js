import settings from '../config/shaft.json' with {type: 'json'};
import {signature, spawnResources} from './mining/ores.js';

const levels = settings.biomes.flatMap((biome, biomeIndex) =>
  biome.depths.map((depth, index) => ({biome, biomeIndex, depth, localFloor: index + 1})));

export class Floors {
  constructor(rng = Math.random) {
    this.rng = rng;
    this.reset();
  }

  reset() {
    this.floor = 1;
    this.last = new Map();
  }

  get biomes() { return settings.biomes; }
  get total() { return levels.length; }
  get level() { return levels[this.floor - 1]; }
  get name() { return this.level.biome.name; }
  get depth() { return this.level.depth; }

  adjacent(delta) {
    return delta === 1 || delta === -1 ? levels[this.floor - 1 + delta] : undefined;
  }

  biomeEntrance(biomeIndex) {
    return levels.find(level => level.biomeIndex === biomeIndex && level.localFloor === 1);
  }

  enterBiome(biomeIndex) {
    const entrance = this.biomeEntrance(biomeIndex);
    if (!entrance) return false;
    this.floor = levels.indexOf(entrance) + 1;
    return true;
  }

  enter() {
    const {biomeIndex, localFloor} = this.level;
    const nodes = spawnResources(biomeIndex, localFloor, {previous: this.last.get(this.floor), rng: this.rng});
    this.last.set(this.floor, signature(nodes));
    return nodes;
  }

  step(delta) {
    if (!this.adjacent(delta)) return false;
    this.floor += delta;
    return true;
  }
}
