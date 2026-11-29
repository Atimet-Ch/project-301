import {distance} from './movement.js';
import {clearPath, safe, safeRadius, spawnMonsters, updateMonsters} from './monsters/encounters.js';
import {monsterTypes} from './monsters/catalog.js';
export {safe, spawnSlimes, updateMonsters as updateSlimes} from './monsters/encounters.js';

const slime = monsterTypes.slime;

export const combatConfig = Object.freeze({
  maxHP: 100,
  attackDamage: 15,
  attackRange: 105,
  attackCooldown: 500,
  hurtCooldown: 650,
  respawnProtection: 2000,
  lootRange: 75,
  slimeHP: slime.maxHP,
  damage: slime.damage,
  aggro: slime.aggro,
  safeRadius,
  slimeCooldown: slime.cooldown,
});

export function attack(player, monsters, now, targetId) {
  if (now < (player.nextAttack ?? 0)) return null;
  player.nextAttack = now + combatConfig.attackCooldown;
  const enemy = monsters
    .filter(target => target.hp > 0 && (targetId == null || target.id === targetId)
      && distance(player, target) <= combatConfig.attackRange && clearPath(player, target))
    .sort((a, b) => distance(player, a) - distance(player, b))[0];
  if (!enemy) return null;

  enemy.hp = Math.max(0, enemy.hp - combatConfig.attackDamage);
  enemy.hurtUntil = now + 180;
  return enemy;
}

export class Combat {
  constructor({player, character, supplies, emit = () => {}}) {
    this.player = player;
    this.character = character;
    this.supplies = supplies;
    this.emit = emit;
    this.hurtUntil = 0;
    this.leaveFloor();
  }

  reset() {
    this.character.hp = this.character.maxHp;
    this.hurtUntil = 0;
    this.player.nextAttack = 0;
    this.leaveFloor();
  }

  getHealth() {
    const {hp, maxHp} = this.character;
    return {hp, maxHp};
  }

  spawnMonsters(floor, options = {}) {
    if (typeof options === 'function') options = {rng: options};
    const {biomeIndex = 0, rng = Math.random} = options;
    this.leaveFloor();
    this.monsters = spawnMonsters(floor, biomeIndex, rng);
    return this.monsters;
  }

  leaveFloor() {
    this.monsters = [];
    this.drops = [];
  }

  attack(targetId, now) {
    if (this.character.hp <= 0) return {status: 'defeated'};
    if (now < (this.player.nextAttack ?? 0)) return {status: 'cooldown'};
    const enemy = attack(this.player, this.monsters, now, targetId);
    if (!enemy) return {status: 'miss'};
    const defeated = enemy.hp === 0;
    if (defeated) {
      const {itemId, quantity} = enemy.type.loot;
      this.drops.push({id: enemy.id, x: enemy.x, y: enemy.y, itemId, quantity});
    }
    return {status: 'hit', enemy, defeated};
  }

  takeDamage(amount, now) {
    if (!Number.isFinite(amount) || amount <= 0 || now < this.hurtUntil
        || safe(this.player) || this.character.hp <= 0) return null;

    const applied = Math.min(this.character.hp, amount);
    this.character.hp -= applied;
    this.hurtUntil = now + combatConfig.hurtCooldown;
    this.emit('combat:healthChanged', {...this.getHealth(), reason: 'damage'});
    return {damage: applied, defeated: this.character.hp === 0};
  }

  respawn(now) {
    if (this.character.hp > 0) return false;
    this.character.hp = this.character.maxHp;
    this.hurtUntil = now + combatConfig.respawnProtection;
    this.emit('combat:healthChanged', {...this.getHealth(), reason: 'respawn'});
    return true;
  }

  collectLoot() {
    if (!this.drops.length) return [];
    const collected = [];
    const pending = [];
    for (const drop of this.drops) {
      if (distance(this.player, drop) > combatConfig.lootRange || !clearPath(this.player, drop)) {
        pending.push(drop);
      } else if (this.supplies.tryAdd(drop.itemId, drop.quantity)) {
        collected.push(drop);
      } else {
        pending.push(drop);
      }
    }
    this.drops = pending;
    for (const {id, itemId, quantity} of collected) {
      this.emit('combat:lootCollected', {dropId: id, itemId, quantity});
    }
    return collected;
  }

  update(now, dt, onDamage) {
    updateMonsters(this.monsters, this.player, now, dt, onDamage);
    return this.collectLoot();
  }
}
