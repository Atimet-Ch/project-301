import {generateMap, map, miningStand, placeCollect, tiles} from '../maps/mine-01.js';
import {Mining} from '../systems/mining.js';
import {updateRespawns} from '../systems/mining/ores.js';
import {Combat, combatConfig} from '../systems/combat.js';
import {describeLoot} from '../systems/monsters/catalog.js';
import {Floors} from '../systems/floors.js';
import {MineShaft} from '../systems/shaft.js';
import {formatMiningTime, mountMiningClock, mountPickaxePicker, mountTimingTrack} from '../ui/mining-controls.js';
import {mountBiomePicker, mountRideStatus, mountShaftPanel} from '../ui/shaft-controls.js';

const $ = id => document.getElementById(id);
const player = {...map.spawn};
const character = {level: 1, hp: combatConfig.maxHP, maxHp: combatConfig.maxHP};
let nodes = [];
let target;
let last = performance.now();
let activeLastFrame = false;
let atStation = true;
const mining = new Mining({
  getNode: id => nodes.find(node => node.id === id),
  canReach: node => Boolean(miningStand(player, node)),
  emit: (_, result) => report(`Mined one ${result.itemId.slice(4)}${result.gearPart ? ` + ${result.gearPart.name}` : ''}. Press E for another round.`),
});
const combat = new Combat({player, character, supplies: mining.supplies});
const floors = new Floors();
const layouts = new Map();
const shaft = new MineShaft(floors, mining.supplies);
const report = message => { $('message').textContent = message; };
const refreshPickaxes = mountPickaxePicker($('pickaxePicker'), mining, '../assets/tools/pickaxe.png');
mountMiningClock(mining);
const renderRide = mountRideStatus($('rideStatus'), '../assets');
const openBiomePicker = mountBiomePicker($('biomePicker'), shaft, index => {
  const trip = shaft.startEntry(index, performance.now());
  if (trip) report(`Boarded the cart to ${trip.biome.name}.`);
  return Boolean(trip);
});
const renderShaft = mountShaftPanel($('shaftControls'), shaft, {
  assetBase: '../assets',
  onUpgrade(kind) {
    if (!canUseShaft() || !shaft.upgrade(kind)) return;
    report(kind === 'cart' ? `Cart upgraded to Tier ${shaft.tier}.` : `Cart speed upgraded to ${shaft.speed} m/s.`);
  },
  onRide(delta) {
    if (!canUseShaft()) return;
    const trip = shaft.startTravel(delta, performance.now());
    if (trip) report(`Boarded the cart to ${trip.depth} m.`);
  },
  onSurface() {
    if (canUseShaft() && shaft.startSurfaceTravel(performance.now())) report('Returning to the surface.');
  },
  onLoad() {
    if (!canUseShaft()) return;
    const loaded = shaft.loadCart();
    report(`Loaded ${loaded.length} items onto the cart.`);
  },
  onUnload() {
    if (!canUseShaft()) return;
    const stored = shaft.unloadCart();
    report(stored ? `Stored ${stored} items in the warehouse.` : 'Warehouse full or cart empty.');
  },
});

function canUseShaft() {
  return atStation && !mining.active && !shaft.trip && !shaft.onSurface;
}

function refreshMonsterChoices() {
  const select = $('monsterTarget');
  const selected = select.value;
  const options = combat.monsters.filter(enemy => enemy.hp > 0)
    .map(enemy => new Option(enemy.type.name, enemy.id));
  if (options.length) select.replaceChildren(...options);
  else select.replaceChildren(new Option('No monsters available', ''));
  if (options.some(option => option.value === selected)) select.value = selected;
}

function enterFloor() {
  if (mining.active || shaft.trip || shaft.onSurface) return;
  const saved = layouts.get(floors.floor);
  if (saved) {
    tiles.splice(0, tiles.length, ...saved.tiles);
    Object.assign(map, structuredClone(saved.map));
  } else {
    if (floors.floor > 1) generateMap();
    placeCollect(floors.floor);
    layouts.set(floors.floor, {tiles: tiles.slice(), map: structuredClone(map)});
  }
  nodes = floors.enter();
  combat.spawnMonsters(floors.floor, {biomeIndex: floors.level.biomeIndex});
  refreshMonsterChoices();
  Object.assign(player, map.collect);
  target = null;
  atStation = true;
  report(`${floors.name} · ${floors.depth} m. You are at Collect.`);
}

const actions = {
  goOre() {
    if (mining.active || shaft.trip || shaft.onSurface) return;
    target = nodes.find(node => node.hp > 0);
    if (!target) return report('No ore is ready. Return to Collect to let depleted veins respawn.');
    Object.assign(player, target.stands[0]);
    atStation = false;
    report(`At a ${target.name} vein with ${target.hp} ore remaining.`);
  },
  mine() {
    if (shaft.trip || shaft.onSurface) return;
    const now = performance.now();
    if (mining.active) {
      mining.update(now);
      if (mining.active) {
        mining.cancel('');
        report('The current round was cancelled.');
      }
      return;
    }
    if (mining.start(target?.id, now)) report('Mining started. Watch for the timing bar.');
    else report('Mining needs a reachable vein, bag capacity, and a usable pickaxe.');
  },
  goMonster() {
    if (mining.active || shaft.trip || shaft.onSurface) return;
    const enemy = combat.monsters.find(target => target.id === $('monsterTarget').value && target.hp > 0)
      ?? combat.drops[0];
    if (!enemy) return report('The floor has no monsters or uncollected drops.');
    target = null;
    Object.assign(player, {x: enemy.x, y: enemy.y});
    atStation = false;
    report(enemy.type ? `Near ${enemy.type.name} · ${enemy.hp}/${enemy.maxHP} HP. Press F to attack.` : 'At the loot drop.');
  },
  attack() {
    if (shaft.trip || shaft.onSurface) return;
    const result = combat.attack($('monsterTarget').value || undefined, performance.now());
    if (result.status === 'cooldown') return;
    if (result.status === 'hit') {
      const {enemy, defeated} = result;
      if (defeated) refreshMonsterChoices();
      report(defeated ? `${enemy.type.name} defeated.` : `${enemy.type.name} has ${enemy.hp} HP left.`);
    } else report('The selected monster is out of melee range.');
  },
  collect() {
    if (mining.active || shaft.trip || shaft.onSurface) return;
    target = null;
    Object.assign(player, map.collect);
    atStation = true;
    report('At Collect. Use Shaft & Cart to load cargo or travel.');
  },
  floor: () => enterFloor(),
  chooseBiome: openBiomePicker,
};

for (const [id, action] of Object.entries(actions)) $(id).addEventListener('click', action);
const hit = () => mining.submitTiming(performance.now());
const renderTimingTrack = mountTimingTrack($('track'), $('cursor'), $('result'), hit);
const keyActions = {KeyE: actions.mine, KeyF: actions.attack, Space: hit};
window.addEventListener('keydown', event => {
  const action = keyActions[event.code];
  if (!action || shaft.trip || shaft.onSurface || $('biomePicker').open || (event.code === 'Space' && !mining.timingActive)) return;
  event.preventDefault();
  if (!event.repeat) action();
});

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (document.hidden) {
    requestAnimationFrame(frame);
    return;
  }

  const arrival = shaft.finishTravel(now);
  if (arrival?.kind === 'surface') {
    renderRide(null, now);
    combat.leaveFloor();
    atStation = false;
    target = null;
    nodes = [];
    $('ores').textContent = '0';
    $('monsters').textContent = '0';
    refreshMonsterChoices();
    report('At the surface cave entrance. Choose a biome to board.');
    openBiomePicker();
  } else if (arrival) {
    enterFloor();
  }
  renderRide(shaft.trip, now);
  renderShaft({atStation, busy: mining.active || Boolean(shaft.trip)});
  const notInCave = Boolean(shaft.trip) || shaft.onSurface;
  for (const id of ['goOre', 'collect', 'floor']) $(id).disabled = mining.active || notInCave;
  const targetAvailable = Boolean($('monsterTarget').value);
  $('monsterTarget').disabled = notInCave || !targetAvailable;
  $('goMonster').disabled = mining.active || notInCave || (!targetAvailable && !combat.drops.length);
  $('goMonster').textContent = targetAvailable ? 'Go to monster' : 'Go to loot';
  $('mine').disabled = notInCave;
  $('attack').disabled = notInCave;
  $('chooseBiome').hidden = !shaft.onSurface;
  if (notInCave) {
    requestAnimationFrame(frame);
    return;
  }

  const wasActive = mining.active;
  const {biomeIndex, localFloor} = floors.level;
  updateRespawns(nodes, player, now, biomeIndex, localFloor);
  const loot = combat.update(now, dt, (amount, enemy) => {
    const result = combat.takeDamage(amount, now);
    if (!result) return;
    report(`${enemy.type.name} hit you for ${result.damage} HP.`);
    if (result.defeated) {
      mining.cancel('');
      Object.assign(player, map.collect);
      target = null;
      atStation = true;
      combat.respawn(now);
      report('You woke up at Collect with your items.');
    }
  });
  if (loot.length) report(`Collected ${describeLoot(loot)}.`);
  const completed = mining.update(now);
  if (wasActive && !mining.active && !completed && mining.notice) report(mining.notice);
  if (activeLastFrame !== mining.active) {
    refreshPickaxes();
    activeLastFrame = mining.active;
    $('mine').textContent = mining.active ? 'Cancel mining (E)' : 'Mine (E)';
  }
  const {hp, maxHp} = combat.getHealth();
  $('health').textContent = `${hp} / ${maxHp}`;
  $('durability').textContent = `${mining.dur}%`;
  const itemLabel = mining.load === 1 ? 'item' : 'items';
  $('backpack').textContent = `${mining.load} ${itemLabel} · ${mining.weight.toFixed(1)} kg`;
  $('ores').textContent = nodes.filter(node => node.hp > 0).length;
  $('monsters').textContent = combat.monsters.filter(enemy => enemy.hp > 0).length;
  $('timing').hidden = !mining.active;
  $('round').value = mining.progress;
  $('remaining').textContent = formatMiningTime(mining.remainingMs);
  renderTimingTrack(mining);
  requestAnimationFrame(frame);
}

enterFloor();
requestAnimationFrame(frame);
