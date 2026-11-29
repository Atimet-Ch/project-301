import {MiningSupplies, supplyLimits} from '../mocks/mining-supplies.js';
import miningSettings from '../config/mining.json' with {type: 'json'};
import {rollGearPart} from './mining/gear-parts.js';
export {items, weightOf} from '../mocks/mining-supplies.js';

export const timing = miningSettings.timing;
const missedTiming = Object.freeze({bonus: 0, text: 'Miss', color: '#c2bdba'});

export const config = Object.freeze({
  ...supplyLimits,
  respawnMs: 15000,
  nodeCapacity: 5,
});

export function timingScore(position) {
  const distance = Math.abs(position - timing.target);
  if (distance <= timing.perfect.radius) return score('Perfect', timing.perfect.bonus, '#9bd3a0');
  if (distance <= timing.good.radius) return score('Good', timing.good.bonus, '#efc36d');
  return missedTiming;
}

function score(label, bonus, color) {
  return {bonus, text: `${label} · −${Math.round(bonus * 100)}%`, color};
}

function oreItemId(node) {
  const ore = node?.asset ?? node?.name?.toLowerCase();
  return node?.itemId ?? (ore ? `ore_${ore}` : null);
}

export class Mining {
  constructor({
    supplies = new MiningSupplies(),
    getNode = () => null,
    canReach = () => true,
    emit = () => {},
    rng = Math.random,
    lootRng = Math.random,
  } = {}) {
    this.supplies = supplies;
    this.getNode = getNode;
    this.canReach = canReach;
    this.emit = emit;
    this.rng = rng;
    this.lootRng = lootRng;
    this.timingEnabled = true;
    this.cancel('');
  }

  reset() {
    this.supplies.reset();
    this.cancel('');
  }

  get cargo() { return this.supplies.cargo; }
  set cargo(cargo) { this.supplies.cargo = cargo; }
  get stock() { return this.supplies.stock; }
  set stock(stock) { this.supplies.stock = stock; }
  get dur() { return this.supplies.durability; }
  get equippedPickaxe() { return this.supplies.equippedPickaxe; }
  get load() { return this.cargo.length; }
  get stored() { return this.stock.length; }
  get weight() { return this.supplies.weight; }
  get active() { return this.phase !== 'idle'; }
  get timingActive() { return this.check !== null; }

  getPickaxes() { return this.supplies.getPickaxes(); }

  equipPickaxe(id) {
    return !this.active && this.supplies.equipPickaxe(id);
  }

  start(nodeId, now) {
    return this.begin(this.getNode(nodeId), now);
  }

  begin(node, now) {
    const itemId = oreItemId(node);
    if (this.active || !(this.dur > 0) || !(node?.hp > 0) || !itemId
        || !this.canReach(node) || !this.supplies.canAdd(itemId, 1)) return false;

    this.node = node;
    this.itemId = itemId;
    this.roundPickaxe = this.equippedPickaxe;
    this.phase = 'mining';
    this.phaseStartedAt = now;
    this.remainingMs = this.roundPickaxe.roundMs;
    this.roundEndsAt = now + this.remainingMs;
    this.#scheduleCheck(now);
    return true;
  }

  cancel(message = 'หยุดขุด') {
    this.phase = 'idle';
    this.node = null;
    this.itemId = null;
    this.roundPickaxe = null;
    this.check = null;
    this.progress = 0;
    this.remainingMs = 0;
    this.bonus = 0;
    this.position = 0;
    this.result = '';
    this.sparkUntil = 0;
    this.notice = message;
  }

  stop(message) { this.cancel(message); }
  hit(now) { return this.submitTiming(now); }

  setTimingEnabled(enabled, now) {
    if (this.timingEnabled === enabled) return;
    this.timingEnabled = enabled;
    this.check = null;
    this.result = '';
    if (enabled && this.active) this.#scheduleCheck(now);
  }

  submitTiming(now) {
    if (!this.check || now >= this.roundEndsAt) return false;
    const result = now < this.check.endsAt ? timingScore(this.#timingPosition(now)) : missedTiming;
    this.#resolveCheck(now, result);
    return true;
  }

  #scheduleCheck(now) {
    const interval = timing.minIntervalMs + this.rng() * (timing.maxIntervalMs - timing.minIntervalMs);
    this.nextCheckAt = now + interval;
  }

  #openCheck(now) {
    const direction = this.rng() < 0.5 ? 1 : -1;
    const offset = this.rng() * timing.startOffsetMax;
    const startPosition = direction === 1 ? offset : 100 - offset;
    const endsAt = now + (1 - offset / 100) * timing.sweepMs;
    this.check = {direction, startPosition, startedAt: now, endsAt};
    this.position = startPosition;
    this.result = '';
  }

  #timingPosition(now) {
    const {startedAt, startPosition, direction} = this.check;
    const travelled = Math.max(0, now - startedAt) / timing.sweepMs * 100;
    return Math.max(0, Math.min(100, startPosition + direction * travelled));
  }

  #resolveCheck(now, result) {
    this.roundEndsAt -= (this.roundEndsAt - now) * result.bonus;
    this.bonus = result.bonus;
    this.result = result.text;
    this.color = result.color;
    this.resultUntil = now + timing.resultMs;
    this.check = null;
    this.#scheduleCheck(now);
    this.#updateProgress(now);
  }

  update(now) {
    if (!this.active) return;
    if (!(this.node.hp > 0) || !this.canReach(this.node)) {
      this.cancel('ขุดต่อไม่ได้ — เดินเข้าใกล้สายแร่ที่ยังขุดได้');
      return;
    }

    this.#updateProgress(now);
    if (this.remainingMs === 0) return this.#finish(now);
    if (!this.timingEnabled) return;

    if (this.result && now >= this.resultUntil) this.result = '';
    if (this.check) {
      if (now >= this.check.endsAt) this.#resolveCheck(now, missedTiming);
      else this.position = this.#timingPosition(now);
    } else if (now >= this.nextCheckAt && this.remainingMs > timing.sweepMs) {
      this.#openCheck(now);
    }
  }

  #updateProgress(now) {
    this.remainingMs = Math.max(0, this.roundEndsAt - now);
    this.progress = 1 - this.remainingMs / this.roundPickaxe.roundMs;
  }

  #finish(now) {
    const {node, itemId, bonus, roundPickaxe} = this;
    if (!this.supplies.tryMine(itemId, roundPickaxe.wear, roundPickaxe.id)) {
      this.cancel(this.dur ? 'พื้นที่หรือน้ำหนักกระเป๋าไม่พอ — ไปจุด Collect' : 'อุปกรณ์หมดความทนทาน');
      return;
    }

    node.hp--;
    if (!node.hp) node.respawn = now + config.respawnMs;
    const gearPart = rollGearPart(this.lootRng);
    if (gearPart) this.supplies.addGearPart(gearPart.id);
    const result = {nodeId: node.id, itemId, pickaxeId: roundPickaxe.id, quantity: 1, bonus, remainingHp: node.hp, durability: this.dur, gearPart};
    const gearNotice = gearPart ? ` + ${gearPart.name}` : '';
    this.cancel(`ได้รับ ${node.name} 1 ชิ้น${gearNotice} — กด E เพื่อขุดอีกครั้ง`);
    this.sparkUntil = now + 220;
    this.emit('mining:completed', result);
    return result;
  }

  collect() {
    const quantity = this.supplies.collect();
    this.notice = quantity ? `เก็บของ ${quantity} ชิ้นเข้าคลังแล้ว` : 'ไม่มีของหรือคลังเต็ม';
    return quantity;
  }
}

export function speedFactor(weight) {
  return 1 - 0.40 * Math.max(0, Math.min(1, weight / config.maxWeight));
}
