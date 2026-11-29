import settings from '../config/shaft.json' with {type: 'json'};
import {supplyLimits} from '../mocks/mining-supplies.js';

const {cartTiers, cartSpeeds} = settings;
export const cartAssets = cartTiers.map(tier => tier.asset);

export class MineShaft {
  constructor(floors, supplies) {
    this.floors = floors;
    this.supplies = supplies;
    this.reset();
  }

  reset() {
    this.tier = 1;
    this.speedLevel = 1;
    this.cargo = [];
    this.trip = null;
    this.onSurface = false;
  }

  get cart() { return cartTiers[this.tier - 1]; }
  get speed() { return cartSpeeds[this.speedLevel - 1].metersPerSecond; }
  get nextCart() { return cartTiers[this.tier]; }
  get nextSpeed() { return cartSpeeds[this.speedLevel]; }
  get maxDepth() { return this.#depthForTier(this.tier); }
  get nextMaxDepth() { return this.#depthForTier(this.tier + 1); }

  upgrade(kind) {
    const next = kind === 'cart' ? this.nextCart : kind === 'speed' ? this.nextSpeed : null;
    if (this.trip || !next || !this.supplies.spendGearParts(next.cost)) return false;
    if (kind === 'cart') this.tier++;
    else this.speedLevel++;
    return true;
  }

  loadCart() {
    if (this.trip) return [];
    const count = Math.min(this.supplies.cargo.length, this.cart.capacity - this.cargo.length);
    const loaded = this.supplies.cargo.splice(0, count);
    this.cargo.push(...loaded);
    return loaded;
  }

  unloadCart() {
    if (this.trip) return 0;
    const count = Math.min(this.cargo.length, Math.max(0, supplyLimits.warehouse - this.supplies.stock.length));
    this.supplies.stock.push(...this.cargo.splice(0, count));
    return count;
  }

  route(delta) {
    if (this.onSurface) return null;
    const destination = this.floors.adjacent(delta);
    if (!destination || destination.biome !== this.floors.level.biome) return null;
    return this.#quote({...destination, kind: 'depth', delta}, this.floors.depth);
  }

  entryRoute(biomeIndex) {
    const destination = this.floors.biomeEntrance(biomeIndex);
    if (!destination) return null;
    return this.#quote({
      ...destination,
      kind: 'entry',
      locked: destination.biome.requiredTier > this.tier,
    }, 0);
  }

  surfaceRoute() {
    return this.onSurface ? null : this.#quote({kind: 'surface', depth: 0}, this.floors.depth);
  }

  #depthForTier(tier) {
    return this.floors.biomes.filter(biome => biome.requiredTier <= tier).at(-1).depths.at(-1);
  }

  #quote(destination, fromDepth) {
    const distance = Math.abs(destination.depth - fromDepth);
    return {
      ...destination,
      distance,
      speed: this.speed,
      asset: this.cart.asset,
      durationMs: Math.ceil(distance * 1000 / this.speed),
    };
  }

  startTravel(delta, now) {
    return this.#start(this.route(delta), now);
  }

  startEntry(biomeIndex, now) {
    return this.onSurface ? this.#start(this.entryRoute(biomeIndex), now) : null;
  }

  startSurfaceTravel(now) {
    return this.#start(this.surfaceRoute(), now);
  }

  #start(route, now) {
    if (this.trip || !route || route.locked) return null;
    this.trip = {...route, startedAt: now, endsAt: now + route.durationMs};
    return this.trip;
  }

  finishTravel(now) {
    if (!this.trip || now < this.trip.endsAt) return null;
    const trip = this.trip;
    this.trip = null;
    if (trip.kind === 'surface') {
      this.onSurface = true;
      return trip;
    }
    if (trip.kind === 'entry') {
      if (!this.floors.enterBiome(trip.biomeIndex)) return null;
      this.onSurface = false;
      return trip;
    }
    return this.floors.step(trip.delta) ? trip : null;
  }
}
