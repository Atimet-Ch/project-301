import {map, tiles, cell, open, pathfind, walkable} from '../../maps/mine-01.js';
import {move, distance} from '../movement.js';
import {sightContains} from '../vision.js';
import {biomeEncounters, monsterTypes} from './catalog.js';

export const safeRadius = 220;

export function safe(point) {
  return distance(point, map.collect) < safeRadius
    || (map.stairs ?? []).some(stair => distance(point, stair) < 130);
}

export function clearPath(from, to) {
  const steps = Math.max(1, Math.ceil(distance(from, to) / 8));
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    if (!walkable(from.x + (to.x - from.x) * t, from.y + (to.y - from.y) * t)) return false;
  }
  return true;
}

export function spawnSlimes(floor, rng = Math.random) {
  return spawnEncounter(floor, {slime: 1}, rng);
}

export function spawnMonsters(floor, biomeIndex, rng = Math.random) {
  return spawnEncounter(floor, biomeEncounters[biomeIndex], rng);
}

function spawnEncounter(floor, encounter, rng) {
  const pool = Object.entries(encounter);
  const spots = [];
  for (let row = 1; row < tiles.length - 1; row++) {
    for (let col = 1; col < tiles[row].length - 1; col++) {
      const point = {x: (col + 0.5) * cell, y: (row + 0.5) * cell};
      if (open(col, row) && !safe(point) && distance(point, map.spawn) > 260) spots.push(point);
    }
  }
  const monsters = [];
  while (spots.length && monsters.length < Math.min(6, floor + 1)) {
    const point = spots.splice(Math.floor(rng() * spots.length), 1)[0];
    if (monsters.some(other => distance(other, point) < 180)) continue;

    // Put the biome's signature monster first, then mix in a second species.
    const choices = monsters.length === 1 && pool.length > 1 ? pool.slice(1) : pool;
    const id = monsters.length ? rollMonster(choices, rng) : pool[0][0];
    const type = monsterTypes[id];
    monsters.push({
      ...point,
      id: `${type.id}-${monsters.length + 1}`,
      type,
      home: {...point},
      hp: type.maxHP,
      maxHP: type.maxHP,
      nextHit: 0,
      attackAt: null,
      nextPath: 0,
      route: [],
      hurtUntil: 0,
    });
  }
  return monsters;
}

function rollMonster(pool, rng) {
  if (pool.length === 1) return pool[0][0];
  let roll = rng() * pool.reduce((total, [, weight]) => total + weight, 0);
  for (const [id, weight] of pool) {
    roll -= weight;
    if (roll < 0) return id;
  }
  return pool.at(-1)[0];
}

export function updateMonsters(monsters, player, now, dt, onDamage) {
  for (const enemy of monsters) {
    if (enemy.hp <= 0) continue;
    const type = enemy.type ?? monsterTypes.slime;
    const range = distance(enemy, player);
    const chasing = !safe(player) && range < type.aggro
      && sightContains(enemy, player, open, cell, type.aggro);
    const canHit = chasing && range < type.attackRange && clearPath(enemy, player);
    if (enemy.attackAt != null) {
      if (now >= enemy.attackAt) {
        enemy.attackAt = null;
        enemy.nextHit = now + type.cooldown;
        if (canHit) onDamage(type.damage, enemy);
      }
      continue;
    }
    if (canHit) {
      if (now >= enemy.nextHit) {
        if (type.windupMs > 0) enemy.attackAt = now + type.windupMs;
        else {
          enemy.nextHit = now + type.cooldown;
          onDamage(type.damage, enemy);
        }
      }
      continue;
    }
    const goal = chasing ? player : enemy.home;
    if (distance(enemy, goal) < 8) continue;
    if (now >= enemy.nextPath) {
      enemy.route = pathfind(enemy, goal);
      enemy.nextPath = now + 350;
    }
    while (enemy.route.length && distance(enemy, enemy.route[0]) < 4) enemy.route.shift();
    const waypoint = enemy.route[0];
    if (!waypoint) continue;
    const old = {x: enemy.x, y: enemy.y};
    move(enemy, waypoint.x - enemy.x, waypoint.y - enemy.y, dt, type.speed);
    if (safe(enemy)) {
      Object.assign(enemy, old);
      enemy.route = [];
    }
  }
}
