import assert from 'node:assert/strict';
import {cell, map, miningStand, open, placeCollect, tiles, walkable} from '../maps/mine-01.js';
import {Mining, config, timing, timingScore} from '../systems/mining.js';
import {spawnResources, updateRespawns} from '../systems/mining/ores.js';
import {Combat, combatConfig, safe} from '../systems/combat.js';
import {Floors} from '../systems/floors.js';
import {MineShaft} from '../systems/shaft.js';
import {rollGearPart} from '../systems/mining/gear-parts.js';
import {biomeEncounters, monsterTypes} from '../systems/monsters/catalog.js';
import {clearPath, spawnMonsters, updateMonsters} from '../systems/monsters/encounters.js';

placeCollect(1);
const nodes = spawnResources(0, 1, {rng: () => 0.2});
assert(nodes.length > 0 && nodes.length <= 18);
assert(nodes.every(node => /^ore_/.test(node.itemId) && node.hp === config.nodeCapacity));
const node = nodes[0];
const player = {...node.stands[0]};
const events = [];
const emit = (name, detail) => events.push({name, detail});
const mining = new Mining({
  getNode: id => nodes.find(node => node.id === id),
  canReach: target => Boolean(miningStand(player, target)),
  emit,
  rng: () => 0,
});
const character = {hp: 100, maxHp: 100};
const combat = new Combat({player, character, supplies: mining.supplies, emit});

assert.equal(timingScore(45).bonus, 0.04);
assert.equal(timingScore(55).bonus, 0.04);
assert.equal(timingScore(35).bonus, 0.01);
assert.equal(timingScore(65).bonus, 0.01);
assert.equal(timingScore(65.1).bonus, 0);

assert.deepEqual(mining.getPickaxes().map(tool => tool.id), ['wooden', 'stone', 'copper', 'iron', 'silver', 'crystal']);
assert.equal(mining.equippedPickaxe.id, 'wooden');
assert.equal(mining.equippedPickaxe.roundMs, 600_000);
assert(!mining.equipPickaxe('unknown'));

const rolls = [0.2, 0.2, 0.5, 0.8, 0.8, 0.25];
const checkIntervalRange = timing.maxIntervalMs - timing.minIntervalMs;
const randomMiner = new Mining({rng: () => rolls.shift() ?? 0});
const testVein = {name: 'Coal', hp: 2};
assert(randomMiner.begin(testVein, 0));
assert(!randomMiner.hit(0));
const firstCheck = timing.minIntervalMs + 0.2 * checkIntervalRange;
randomMiner.update(firstCheck - 1);
assert(!randomMiner.timingActive);
randomMiner.update(firstCheck);
assert(randomMiner.timingActive);
assert.equal(randomMiner.position, 14);
const perfectAt = firstCheck + (50 - 14) / 100 * timing.sweepMs;
assert(randomMiner.hit(perfectAt));
assert.equal(randomMiner.bonus, 0.04);
assert(Math.abs(randomMiner.remainingMs - (600_000 - perfectAt) * 0.96) < 1e-8);
assert(!randomMiner.timingActive);
assert(!randomMiner.hit(perfectAt + 1));
const secondCheck = perfectAt + timing.minIntervalMs + 0.8 * checkIntervalRange;
randomMiner.update(secondCheck - 1);
assert(!randomMiner.timingActive);
assert.equal(randomMiner.result, '');
randomMiner.update(secondCheck);
assert(randomMiner.timingActive);
assert.equal(randomMiner.position, 93);
const goodAt = secondCheck + (93 - 60) / 100 * timing.sweepMs;
const beforeGood = randomMiner.roundEndsAt - goodAt;
assert(randomMiner.hit(goodAt));
assert.equal(randomMiner.bonus, 0.01);
assert(Math.abs(randomMiner.remainingMs - beforeGood * 0.99) < 1e-8);
const thirdCheck = goodAt + timing.minIntervalMs;
randomMiner.update(thirdCheck);
assert(randomMiner.timingActive);
const beforeMiss = randomMiner.roundEndsAt;
randomMiner.update(thirdCheck + timing.sweepMs);
assert(!randomMiner.timingActive);
assert.equal(randomMiner.bonus, 0);
assert.equal(randomMiner.roundEndsAt, beforeMiss);
randomMiner.cancel();

assert(randomMiner.equipPickaxe('crystal'));
const crystalStart = thirdCheck + 2000;
assert(randomMiner.begin(testVein, crystalStart));
assert(!randomMiner.equipPickaxe('wooden'));
randomMiner.update(crystalStart + 59_999);
assert(!randomMiner.timingActive);
assert.equal(randomMiner.remainingMs, 1);
assert.equal(randomMiner.load, 0);
assert.equal(randomMiner.update(crystalStart + 60_000).pickaxeId, 'crystal');
assert.equal(randomMiner.dur, 96);
assert(randomMiner.equipPickaxe('wooden'));
assert.equal(randomMiner.dur, 100);
assert(randomMiner.equipPickaxe('crystal'));
assert.equal(randomMiner.dur, 96);
randomMiner.reset();
assert.equal(randomMiner.equippedPickaxe.id, 'wooden');
assert(randomMiner.getPickaxes().every(tool => tool.remainingDurability === 100));

const backgroundMiner = new Mining({rng: () => 0});
const backgroundVein = {name: 'Coal', hp: 2};
assert(backgroundMiner.equipPickaxe('crystal'));
assert(backgroundMiner.begin(backgroundVein, 0));
backgroundMiner.update(timing.minIntervalMs);
assert(backgroundMiner.timingActive);
backgroundMiner.setTimingEnabled(false, timing.minIntervalMs + 100);
assert(!backgroundMiner.timingActive);
backgroundMiner.update(50_000);
assert.equal(backgroundMiner.remainingMs, 10_000);
assert.equal(backgroundMiner.roundEndsAt, 60_000);
assert(backgroundMiner.update(60_000));
assert.equal(backgroundMiner.load, 1);
assert.equal(backgroundMiner.dur, 96);
backgroundMiner.setTimingEnabled(true, 60_500);
assert.equal(backgroundMiner.update(60_500), undefined);
assert.equal(backgroundVein.hp, 1);

const resumedMiner = new Mining({rng: () => 0});
assert(resumedMiner.begin({name: 'Coal', hp: 1}, 0));
resumedMiner.setTimingEnabled(false, 10_000);
const resumeAt = 90_000;
const resumedCheckAt = resumeAt + timing.minIntervalMs;
resumedMiner.update(resumeAt);
resumedMiner.setTimingEnabled(true, resumeAt);
resumedMiner.update(resumedCheckAt - 1);
assert(!resumedMiner.timingActive);
resumedMiner.update(resumedCheckAt);
assert(resumedMiner.timingActive);
assert.equal(resumedMiner.remainingMs, 600_000 - resumedCheckAt);

function startRound(now) {
  assert(mining.start(node.id, now));
  return now + mining.remainingMs;
}

startRound(0);
mining.update(1550, 0.05);
mining.cancel();
assert.equal(node.hp, config.nodeCapacity);
assert.equal(mining.dur, 100);
assert.equal(mining.load, 0);

startRound(3000);
Object.assign(player, {x: node.x, y: node.y});
mining.update(4600, 1);
assert(!mining.active);
assert.equal(mining.load, 0);
assert.equal(node.hp, config.nodeCapacity);
Object.assign(player, node.stands[0]);

const fullBagAt = startRound(6000);
mining.cargo = Array(10).fill('coal');
mining.update(fullBagAt);
assert.equal(mining.dur, 100);
assert.equal(node.hp, config.nodeCapacity);
assert.equal(events.length, 0);
assert.equal(mining.collect(), 10);

node.hp = 1;
const roundStart = fullBagAt + 2000;
startRound(roundStart);
const checkAt = roundStart + timing.minIntervalMs;
mining.update(checkAt);
const submitAt = checkAt + timing.sweepMs / 2;
assert(mining.submitTiming(submitAt));
assert(!mining.submitTiming(submitAt + 1));
const completedAt = submitAt + Math.ceil(mining.remainingMs);
const reward = mining.update(completedAt);
assert.equal(reward.itemId, node.itemId);
assert.equal(reward.bonus, 0.04);
assert.equal(mining.dur, 96);
assert.equal(node.hp, 0);
assert.equal(mining.load, 1);
assert.equal(mining.update(completedAt + 100, 2), undefined);
assert.equal(events.filter(event => event.name === 'mining:completed').length, 1);
updateRespawns(nodes, player, node.respawn, 0, 1);
assert.equal(node.hp, 0);
const away = {x: -1000, y: -1000};
updateRespawns(nodes, away, node.respawn - 1, 0, 1);
assert.equal(node.hp, 0);
updateRespawns(nodes, away, node.respawn, 0, 1);
assert.equal(node.hp, config.nodeCapacity);

const enemies = combat.spawnMonsters(1, () => 0.25);
assert(enemies.length > 0 && enemies.every(enemy => !safe(enemy) && walkable(enemy.x, enemy.y)));
const enemy = enemies[0];
Object.assign(player, enemy.home);
assert.equal(combat.attack(enemy.id, 14000).status, 'hit');
assert.equal(combat.attack(enemy.id, 14100).status, 'cooldown');
assert.equal(enemy.hp, 15);
assert(combat.attack(enemy.id, 14500).defeated);
assert.equal(combat.attack(enemy.id, 15000).status, 'miss');
assert.equal(combat.drops.length, 1);

mining.cargo = Array(10).fill('coal');
assert.deepEqual(combat.collectLoot(), []);
assert.equal(combat.drops.length, 1);
mining.collect();
assert.equal(combat.collectLoot()[0].itemId, 'slime_gel');
assert.deepEqual(combat.collectLoot(), []);
assert.deepEqual(mining.cargo, ['slime_gel']);
assert.equal(mining.weight, 0.2);
assert.equal(events.filter(event => event.name === 'combat:lootCollected').length, 1);

assert.equal(combat.takeDamage(8, 16000).damage, 8);
assert.equal(combat.takeDamage(8, 16001), null);
combat.spawnMonsters(2, () => 0.25);
assert.equal(combat.getHealth().hp, 92);
assert(combat.takeDamage(100, 17000).defeated);
assert.equal(combat.getHealth().hp, 0);
assert.equal(combat.attack(undefined, 17000).status, 'defeated');
Object.assign(player, map.collect);
assert(combat.respawn(17000));
assert.equal(combat.getHealth().hp, combatConfig.maxHP);
assert.equal(combat.takeDamage(8, 20000), null);
assert.deepEqual(mining.cargo, ['slime_gel']);
assert.deepEqual(events.filter(event => event.name === 'combat:healthChanged').map(event => event.detail.hp), [92, 0, 100]);

assert.equal(rollGearPart(() => 0.4), null);
const gearRolls = [0.39, 0.1, 0.39, 0.55, 0.39, 0.95];
const gearMiner = new Mining({lootRng: () => gearRolls.shift()});
const gearVein = {name: 'Coal', hp: 5};
assert(gearMiner.equipPickaxe('crystal'));
assert(gearMiner.begin(gearVein, 0));
gearMiner.cancel('');
assert.deepEqual(gearMiner.supplies.gearParts, {});
for (const [index, id] of ['cog', 'axle', 'bearing'].entries()) {
  const now = 1000 + index * 60_000;
  assert(gearMiner.begin(gearVein, now));
  assert.equal(gearMiner.update(now + 60_000).gearPart.id, id);
}
assert.deepEqual(gearMiner.supplies.gearParts, {cog: 1, axle: 1, bearing: 1});

const shaftFloors = new Floors();
const shaft = new MineShaft(shaftFloors, gearMiner.supplies);
assert.equal(shaft.maxDepth, 40);
const rideStart = shaft.startTravel(1, 0);
assert.equal(rideStart.durationMs, 4000);
assert.equal(shaft.finishTravel(3999), null);
assert.equal(shaft.startTravel(1, 3999), null);
assert(!shaft.upgrade('cart'));
assert.equal(shaft.finishTravel(4000).depth, 20);
assert.equal(shaft.finishTravel(4000), null);
assert.equal(shaft.startTravel(1, 4000).depth, 40);
shaft.finishTravel(8000);
assert.equal(shaft.route(1), null);
assert(shaft.entryRoute(1).locked);
assert.equal(shaft.startTravel(1, 8000), null);
assert.equal(shaft.startEntry(1, 8000), null);

const lockedShaft = new MineShaft(new Floors(), gearMiner.supplies);
assert(lockedShaft.startSurfaceTravel(0));
assert.equal(lockedShaft.finishTravel(0).kind, 'surface');
assert.equal(lockedShaft.startEntry(1, 0), null);
assert(lockedShaft.startEntry(0, 0));
assert.equal(lockedShaft.finishTravel(0).depth, 0);

assert(gearMiner.supplies.tryAdd('ore_coal', 7));
assert.equal(shaft.loadCart().length, 10);
assert(gearMiner.supplies.tryAdd('ore_coal', 10));
assert.deepEqual(shaft.loadCart(), []);
assert(!shaft.upgrade('invalid'));
assert(shaft.upgrade('cart'));
assert.equal(shaft.maxDepth, 130);
assert.equal(shaft.loadCart().length, 6);
assert.equal(gearMiner.load, 4);
assert.deepEqual(gearMiner.supplies.gearParts, {cog: 0, axle: 0, bearing: 1});
assert(!shaft.upgrade('speed'));
assert.equal(gearMiner.supplies.gearParts.bearing, 1);
assert.equal(shaft.route(1), null);
assert.equal(shaft.entryRoute(1).durationMs, 14_000);
gearMiner.supplies.addGearPart('cog');
assert(shaft.upgrade('speed'));
assert.equal(shaft.speed, 7);
assert.equal(shaft.entryRoute(1).durationMs, 10_000);
assert.equal(shaft.startEntry(1, 8000), null);
assert.equal(shaft.startSurfaceTravel(8000).durationMs, 5715);
assert.equal(shaft.finishTravel(13_714), null);
assert.equal(shaft.finishTravel(13_715).kind, 'surface');
assert.equal(shaft.onSurface, true);
assert.equal(shaft.startTravel(-1, 13_715), null);
assert.equal(shaft.startEntry(1, 13_715).depth, 70);
assert.equal(shaft.finishTravel(23_714), null);
assert.equal(shaft.finishTravel(23_715).biome.name, 'Copperworks');
assert.equal(shaft.onSurface, false);
assert.equal(shaft.cargo.length, 16);
gearMiner.stock = Array(98).fill('coal');
assert.equal(shaft.unloadCart(), 2);
assert.equal(shaft.cargo.length, 14);
assert.equal(shaft.unloadCart(), 0);
assert.equal(shaft.route(-1), null);
assert.equal(shaft.route(1).depth, 100);
assert.equal(shaft.route(1).durationMs, 4286);

const encounterMiner = new Mining();
const encounterHero = {...map.spawn};
const encounterCombat = new Combat({player: encounterHero, character: {hp: 100, maxHp: 100}, supplies: encounterMiner.supplies});
let swingTime = 0;
for (const [biomeIndex, primary] of ['slime', 'bat', 'beetle', 'wisp', 'guardian'].entries()) {
  const monsters = encounterCombat.spawnMonsters(3, {biomeIndex, rng: () => 0.35});
  assert(monsters.length >= 2);
  assert.equal(monsters[0].type.id, primary);
  assert.notEqual(monsters[1].type.id, primary);
  assert(monsters.every(enemy => enemy.type.id in biomeEncounters[biomeIndex] && !safe(enemy)));
  const [enemy] = monsters;
  const expected = monsterTypes[primary];
  assert.equal(enemy.hp, expected.maxHP);
  Object.assign(encounterHero, {x: enemy.x, y: enemy.y});
  while (enemy.hp > 0) {
    swingTime += combatConfig.attackCooldown;
    assert.equal(encounterCombat.attack(enemy.id, swingTime).status, 'hit');
  }
  assert.deepEqual(encounterCombat.collectLoot().map(drop => drop.itemId), [expected.loot.itemId]);
}

function findWispPositions() {
  for (let row = 0; row < tiles.length; row++) {
    for (let col = 0; col < tiles[row].length; col++) {
      const caster = {x: (col + 0.5) * cell, y: (row + 0.5) * cell};
      const target = {x: caster.x + 120, y: caster.y};
      if (open(col, row) && !safe(caster) && !safe(target) && clearPath(caster, target)) return {caster, target};
    }
  }
  throw new Error('Expected a clear wisp encounter outside a safe zone');
}

const [wisp] = spawnMonsters(3, 3, () => 0.45);
const {caster, target} = findWispPositions();
Object.assign(wisp, caster);
const enemyHits = [];
const recordHit = (amount, enemy) => enemyHits.push([amount, enemy.type.id]);
updateMonsters([wisp], target, 1000, 0, recordHit);
assert.equal(wisp.attackAt, 1600);
updateMonsters([wisp], target, 1599, 0, recordHit);
assert.deepEqual(enemyHits, []);
updateMonsters([wisp], target, 1600, 0, recordHit);
assert.deepEqual(enemyHits, [[8, 'wisp']]);
updateMonsters([wisp], target, 3200, 0, recordHit);
assert.equal(wisp.attackAt, 3800);
updateMonsters([wisp], map.collect, 3800, 0, recordHit);
assert.deepEqual(enemyHits, [[8, 'wisp']]);

function findBlockedWispPositions() {
  for (let row = 1; row < tiles.length - 1; row++) {
    for (let col = 1; col < tiles[row].length - 2; col++) {
      if (!open(col, row) || open(col + 1, row) || !open(col + 2, row)) continue;
      const near = {x: (col + 1) * cell - 20, y: (row + 0.5) * cell};
      const far = {x: near.x + cell + 40, y: near.y};
      if (!safe(near) && !safe(far) && walkable(near.x, near.y) && walkable(far.x, far.y)) return {near, far};
    }
  }
  throw new Error('Expected a wisp encounter divided by a cave wall');
}

const {near, far} = findBlockedWispPositions();
assert(!clearPath(near, far));
Object.assign(wisp, near);
updateMonsters([wisp], near, 5500, 0, recordHit);
assert.equal(wisp.attackAt, 6100);
updateMonsters([wisp], far, 6100, 0, recordHit);
assert.deepEqual(enemyHits, [[8, 'wisp']]);

console.log('PASS: monster mixes and loot in all five biomes, dodgeable ranged attacks, mining, gear drops and shaft travel');
