export const config={capacity:10,maxWeight:15,warehouse:100,durability:100,wear:4,baseMs:3000,manual:1.5,timingMs:1800,resultMs:600,respawnMs:15000,nodeCapacity:5};
export function timingScore(position){const d=Math.abs(position-50);return d<=5?{bonus:.15,text:'PERFECT! +15%',color:'#78a47c'}:d<=15?{bonus:.07,text:'GOOD! +7%',color:'#dfb15b'}:{bonus:0,text:'MISS',color:'#c2bdba'};}
export const items=Object.freeze({coal:{name:"Coal",weight:0.5},copper:{name:"Copper",weight:1.2},iron:{name:"Iron",weight:1.5},silver:{name:"Silver",weight:1.8},crystal:{name:"Crystal",weight:0.8}});
export const weightOf=cargo=>cargo.reduce((sum,id)=>sum+(items[id]?.weight??0),0);
export class Mining {
  constructor(loadout = null) {
    this.reset(loadout);
  }

  reset(loadout = this.loadout) {
    this.loadout = loadout;
    this.cargo = [];
    this.stock = [];
    this.dur = config.durability;
    this.phase = 'idle';
    this.node = null;
    this.progress = 0;
    this.position = 0;
    this.bonus = 0;
    this.result = '';
    this.color = '#eee';
    this.start = 0;
    this.sparkUntil = 0;
    this.notice = '';
  }

  get load() { return this.loadout ? this.loadout.inventory.getCarryCount() : this.cargo.length; }
  get stored() { return this.loadout ? this.loadout.inventory.getWarehouseCount() : this.stock.length; }
  get weight() { return this.loadout ? this.loadout.inventory.getWeight() : weightOf(this.cargo); }
  get durability() {
    return this.loadout ? (this.loadout.equipment.getEquipped('tool')?.durability ?? 0) : this.dur;
  }
  get active() { return this.phase !== 'idle'; }

  cargoTypes() {
    if (!this.loadout) return this.cargo.slice();
    return this.loadout.inventory.getBackpack().flatMap(({id, qty}) => Array(qty).fill(id.slice(4)));
  }

  canCarry(ore) {
    if (this.loadout) return this.loadout.inventory.canAdd(ore);
    return this.load < config.capacity && Object.hasOwn(items, ore) &&
      this.weight + items[ore].weight <= config.maxWeight + 1e-8;
  }

  begin(node, now) {
    if (this.active || !this.durability || !node?.hp || !this.canCarry(node.asset || node.name.toLowerCase())) return false;
    this.node = node;
    this.round(now);
    return true;
  }

  round(now) {
    this.phase = 'timing';
    this.start = now;
    this.progress = 0;
    this.position = 0;
    this.bonus = 0;
    this.result = 'SPACE / CLICK';
    this.color = '#eee';
  }

  stop(msg = 'หยุดขุด') {
    this.phase = 'idle';
    this.node = null;
    this.progress = 0;
    this.bonus = 0;
    this.position = 0;
    this.sparkUntil = 0;
    this.notice = msg;
  }

  hit(now) {
    if (this.phase !== 'timing') return;
    this.position = Math.min(100, (now - this.start) / config.timingMs * 100);
    Object.assign(this, timingScore(this.position));
    this.result = this.text;
    this.phase = 'result';
    this.start = now;
  }

  update(now, dt) {
    if (this.phase === 'timing') {
      this.position = Math.min(100, (now - this.start) / config.timingMs * 100);
      if (this.position >= 100) this.hit(now);
    } else if (this.phase === 'result' && now - this.start >= config.resultMs) {
      this.phase = 'mining';
      this.start = now;
    } else if (this.phase === 'mining') {
      this.progress = Math.min(1, this.progress + dt * 1000 * config.manual * (1 + this.bonus) / config.baseMs);
      if (this.progress >= 1) this.finishRound(now);
    }
  }

  finishRound(now) {
    const node = this.node;
    const ore = node.asset || node.name.toLowerCase();
    const toolNotice = 'ต้องสวมอุปกรณ์ขุดที่ยังใช้งานได้';
    const spaceNotice = 'พื้นที่หรือน้ำหนักกระเป๋าไม่พอ — ไปจุด Collect';
    if (this.loadout) {
      const result = this.loadout.claimOre(ore);
      if (!result.ok) {
        this.stop(result.reason === 'tool' ? toolNotice : spaceNotice);
        return;
      }
    } else {
      this.cargo.push(ore);
      this.dur = Math.max(0, this.dur - config.wear);
    }
    node.hp--;
    if (!node.hp) node.respawn = now + config.respawnMs;
    const found = 'ได้รับ ' + node.name + ' 1 ชิ้น — กด E เพื่อขุดอีกครั้ง';
    this.stop(!this.durability ? 'อุปกรณ์หมดความทนทาน' : this.load >= config.capacity ? 'กระเป๋าเต็ม — ไปจุด Collect' : found);
    this.sparkUntil = now + 220;
  }

  collect() {
    let count;
    if (this.loadout) count = this.loadout.inventory.transferToWarehouse();
    else {
      count = Math.min(this.load, config.warehouse - this.stored);
      this.stock.push(...this.cargo.splice(0, count));
    }
    this.notice = count ? 'เก็บแร่ ' + count + ' ชิ้นเข้าคลังแล้ว' : 'ไม่มีแร่หรือคลังเต็ม';
    return count;
  }
}

export function speedFactor(weight){return 1-.40*Math.max(0,Math.min(1,weight/config.maxWeight));}
