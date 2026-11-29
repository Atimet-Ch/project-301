import {createDemoInventory} from '../mocks/inventory-demo.js';
import {itemCatalog} from '../systems/inventory/item-catalog.js';
import {equipmentSlots, gearCatalog} from '../systems/equipment/equipment.js';
import {recipes, repairRules} from '../systems/crafting/recipes.js';

const byId = id => document.getElementById(id);
const assets = new URL('../assets/', import.meta.url);
const tabs = [...document.querySelectorAll('[role="tab"]')];
const kg = weight => Number(weight.toFixed(3)) + ' kg';
const costText = cost => Object.entries(cost).map(([id, qty]) => qty + ' ' + itemCatalog[id].name.toLowerCase()).join(' + ');
const selections = {backpack: 'ore_copper', warehouse: 'ore_iron'};
const gameFrame = new URLSearchParams(window.location.search).has('game') ? window.frameElement : null;

let services;
let warehouseAvailable = true;
let forgeAvailable = true;
let closeLedger;
let section = 'backpack';
let slot = 'tool';
let gearId = null;

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function art(path) {
  const image = element('img');
  image.src = new URL(path, assets).href;
  image.alt = '';
  return image;
}

function button(text, click, {quiet = false, disabled = false, focusKey} = {}) {
  const node = element('button', quiet ? 'button button-quiet' : 'button', text);
  node.type = 'button';
  node.disabled = disabled;
  if (focusKey) node.dataset.focusKey = focusKey;
  node.addEventListener('click', click);
  return node;
}

function report(message, tone = 'good') {
  const status = byId('ledger-status');
  status.textContent = message;
  status.dataset.tone = tone;
}

function switchSection(tab) {
  section = tab.getAttribute('aria-controls');
  for (const entry of tabs) {
    const active = entry === tab;
    entry.setAttribute('aria-selected', active);
    entry.tabIndex = active ? 0 : -1;
    byId(entry.getAttribute('aria-controls')).hidden = !active;
  }
}

tabs.forEach((tab, index) => {
  tab.addEventListener('click', () => switchSection(tab));
  tab.addEventListener('keydown', event => {
    const positions = {ArrowLeft: index - 1, ArrowRight: index + 1, Home: 0, End: tabs.length - 1};
    if (!Object.hasOwn(positions, event.key)) return;
    event.preventDefault();
    const next = tabs[(positions[event.key] + tabs.length) % tabs.length];
    switchSection(next);
    next.focus();
  });
});

function itemSlot(stack, context) {
  const item = itemCatalog[stack.id];
  const node = element('button', 'item-slot');
  node.type = 'button';
  node.dataset.focusKey = context + '/' + stack.id;
  node.setAttribute('aria-pressed', selections[context] === stack.id);
  node.setAttribute('aria-label', item.name + ', quantity ' + stack.qty);
  node.append(art(item.art), element('span', '', item.name), element('span', 'quantity', stack.qty));
  node.addEventListener('click', () => {
    selections[context] = stack.id;
    render();
  });
  return node;
}

function renderItems(context, stacks) {
  const grid = byId(context + '-items');
  const current = stacks.find(item => item.id === selections[context]) ?? stacks[0];
  selections[context] = current?.id ?? null;
  const slots = stacks.map(stack => itemSlot(stack, context));
  const displaySlots = Object.keys(itemCatalog).length;
  while (slots.length < displaySlots) {
    const empty = element('span', 'item-slot empty', '◇');
    empty.setAttribute('aria-hidden', 'true');
    slots.push(empty);
  }
  grid.replaceChildren(...slots);
  renderItemDetail(context, current);
}

function renderItemDetail(context, stack) {
  const inspector = byId(context + '-inspector');
  if (!stack) {
    const emptyBackpack = gameFrame ? 'Your backpack is empty. Mine ore to fill it.'
      : 'Your backpack is empty. Mine copper or take ore from the warehouse.';
    inspector.replaceChildren(element('p', 'empty-copy', context === 'backpack' ? emptyBackpack : 'The warehouse is empty.'));
    return;
  }

  const {inventory} = services;
  const item = itemCatalog[stack.id];
  const copy = element('div', 'item-copy');
  const details = element('div', 'item-detail');
  details.append(element('strong', '', item.name + ' · ' + kg(stack.weight)),
    element('p', '', item.description));
  copy.append(art(item.art), details);
  const actions = element('div', 'action-row');
  const depositing = context === 'backpack';
  const stem = depositing ? 'Store' : 'Take';
  const summary = inventory.getSummary();
  const hasSpace = qty => depositing
    ? summary.stored < summary.warehouseCapacity
    : inventory.canAdd(stack.id, qty);
  for (const [label, qty] of [[stem + ' 1', 1], [stem + ' stack', stack.qty]]) {
    if (qty === 1 && label.endsWith('stack')) continue;
    actions.append(button(label, () => moveStack(depositing, stack.id, qty), {
      quiet: qty !== 1,
      disabled: !warehouseAvailable || !hasSpace(qty),
      focusKey: context + '/' + label,
    }));
  }
  inspector.replaceChildren(copy, actions);
}

function moveStack(depositing, id, qty) {
  if (!warehouseAvailable) return;
  const {inventory} = services;
  const changed = depositing ? inventory.transferToWarehouse(id, qty) : inventory.withdraw(id, qty) ? qty : 0;
  if (!changed) {
    report(depositing ? 'The warehouse is full.' : 'That stack exceeds your carrying limit.', 'error');
  } else {
    const destination = depositing ? 'warehouse' : 'backpack';
    const remainder = changed < qty ? ' The warehouse is now full.' : '';
    report('Moved ' + changed + ' ' + itemCatalog[id].name.toLowerCase() + ' to the ' + destination + '.' + remainder);
  }
  render();
}

function renderEquipment() {
  const {equipment} = services;
  const equipped = equipment.getStats();
  const allGear = equipment.getGear();
  const gearSlots = byId('gear-slots');
  const slots = Object.entries(equipmentSlots).map(([id, title]) => {
    const current = equipped[id];
    const node = element('button', 'gear-slot');
    node.type = 'button';
    node.dataset.focusKey = 'slot/' + id;
    node.setAttribute('aria-pressed', slot === id);
    node.setAttribute('aria-label', title + ': ' + (current ? gearCatalog[current.itemId].name : 'empty'));
    const illustration = current ? art(gearCatalog[current.itemId].art) : element('span', 'empty-slot-mark', '◇');
    illustration.setAttribute('aria-hidden', 'true');
    node.append(illustration, element('span', '', title));
    node.addEventListener('click', () => {
      slot = id;
      gearId = null;
      render();
    });
    return node;
  });
  gearSlots.replaceChildren(...slots);
  byId('equipped-count').textContent = Object.values(equipped).filter(Boolean).length + ' equipped';
  renderGearDetail(equipped[slot], allGear.filter(item => gearCatalog[item.itemId].slot === slot));
}

function renderGearDetail(equipped, available) {
  const inspector = byId('gear-inspector');
  if (!available.length) {
    inspector.replaceChildren(
      element('h3', '', equipmentSlots[slot] + ' slot'),
      element('p', 'empty-copy', 'You have no gear for this slot.'),
    );
    return;
  }

  const worn = available.find(item => item.instanceId === gearId) ?? equipped ?? available[0];
  const definition = gearCatalog[worn.itemId];
  const active = equipped?.instanceId === worn.instanceId;
  const detail = element('div', 'gear-detail');
  detail.append(element('strong', '', definition.name),
    element('p', '', 'Durability ' + worn.durability + ' / ' + worn.maxDurability));
  const meter = element('meter');
  meter.max = definition.durability;
  meter.value = worn.durability;
  meter.setAttribute('aria-label', 'Durability');
  detail.append(meter, element('p', '', definition.description));

  if (available.length > 1) {
    const choice = element('select', 'gear-choice');
    choice.dataset.focusKey = 'gear-choice';
    choice.setAttribute('aria-label', 'Choose gear for ' + equipmentSlots[slot]);
    available.forEach((item, index) => {
      const option = element('option', '', gearCatalog[item.itemId].name + ' ' + (index + 1) + ' · ' + item.durability + '/' + item.maxDurability);
      option.value = item.instanceId;
      option.selected = item.instanceId === worn.instanceId;
      choice.append(option);
    });
    choice.addEventListener('change', () => {
      gearId = choice.value;
      render();
    });
    detail.append(choice);
  }

  const actions = element('div', 'action-row');
  actions.append(button(active ? 'Unequip' : 'Equip', () => {
    gearId = worn.instanceId;
    if (active) services.equipment.unequip(slot);
    else services.equipment.equip(gearId);
    report(definition.name + (active ? ' unequipped.' : ' equipped.'));
    render();
  }, {quiet: active, focusKey: 'gear/equip'}));
  detail.append(actions);
  inspector.replaceChildren(detail);
}

function forgeRow(definition, description, action) {
  const row = element('div', 'forge-row');
  const copy = element('div', 'item-copy');
  const info = element('div');
  info.append(element('strong', '', definition.name), element('p', '', description));
  copy.append(art(definition.art), info);
  row.append(copy, action);
  return row;
}

function renderForge() {
  const {crafting, equipment} = services;
  const repairs = equipment.getGear().filter(item => item.durability < item.maxDurability).map(item => {
    const definition = gearCatalog[item.itemId];
    const action = button('Repair', () => {
      if (!forgeAvailable) return;
      const attempt = equipment.repair(item.instanceId);
      if (!attempt) return;
      report(attempt.succeeded
        ? definition.name + ' restored to ' + attempt.item.durability + ' durability.'
        : 'Repair failed. ' + definition.name + ' is now at ' + attempt.item.durability + '/' + attempt.item.maxDurability + ' durability.', attempt.succeeded ? 'good' : 'error');
      render();
    }, {disabled: !forgeAvailable || !equipment.canRepair(item.instanceId), focusKey: 'repair/' + item.instanceId});
    action.setAttribute('aria-label', 'Repair ' + definition.name);
    return forgeRow(definition, 'Durability ' + item.durability + ' / ' + item.maxDurability, action);
  });
  byId('repair-list').replaceChildren(...(repairs.length ? repairs : [element('p', 'empty-copy', 'Your gear is in good condition.')]));

  const craftRows = Object.values(recipes).map(recipe => {
    const definition = gearCatalog[recipe.itemId];
    const action = button('Forge', () => {
      if (!forgeAvailable) return;
      const crafted = crafting.craft(recipe.id);
      if (!crafted) return;
      slot = definition.slot;
      gearId = crafted.instanceId;
      report('Forged ' + definition.name + '. You can equip it from your loadout.');
      render();
    }, {disabled: !forgeAvailable || !crafting.canCraft(recipe.id), focusKey: 'craft/' + recipe.id});
    action.setAttribute('aria-label', 'Forge ' + definition.name);
    return forgeRow(definition, costText(recipe.cost), action);
  });
  byId('recipe-list').replaceChildren(...craftRows);
}

function render() {
  const activeElement = document.activeElement;
  const key = activeElement?.dataset.focusKey;
  const {inventory, equipment} = services;
  const summary = inventory.getSummary();
  byId('carried').textContent = summary.carried + ' / ' + summary.maxItems;
  byId('weight').textContent = kg(summary.weight) + ' / ' + kg(summary.maxWeight);
  byId('weight-bar').max = summary.maxWeight;
  byId('weight-bar').value = summary.weight;
  byId('speed').textContent = Math.round(summary.speed * 100) + '%';
  const storage = summary.stored + ' / ' + summary.warehouseCapacity;
  byId('stored').textContent = storage + ' items';
  byId('backpack-stored').textContent = storage;
  byId('warehouse-carry').textContent = kg(summary.weight) + ' / ' + kg(summary.maxWeight);
  byId('deposit-all').disabled = !warehouseAvailable || !summary.carried || summary.stored >= summary.warehouseCapacity;
  const miningReady = Boolean(equipment.getStats().tool?.durability);
  const mine = byId('mine');
  mine.disabled = !miningReady || !inventory.canAdd('ore_copper');
  mine.title = !miningReady ? 'Equip a working pickaxe' : mine.disabled ? 'Your backpack cannot hold more copper' : '';
  renderItems('backpack', inventory.getBackpack());
  renderItems('warehouse', inventory.getWarehouse());
  renderEquipment();
  renderForge();

  if (key) {
    const replacement = [...document.querySelectorAll('[data-focus-key]')].find(node => node.dataset.focusKey === key);
    if (replacement && !replacement.disabled) replacement.focus({preventScroll: true});
    else {
      const fallback = key.startsWith('slot/') || key.startsWith('gear')
        ? [...byId('gear-slots').children].find(node => node.dataset.focusKey === 'slot/' + slot)
        : byId(section);
      fallback?.focus({preventScroll: true});
    }
  }
}

byId('mine').addEventListener('click', () => {
  const result = services.claimOre('ore_copper');
  if (result.ok) report('Mined 1 copper. Pickaxe durability fell by 4.');
  else report(result.reason === 'tool' ? 'Equip a working pickaxe before mining.' : 'Your backpack cannot hold more copper.', 'error');
  render();
});

byId('deposit-all').addEventListener('click', () => {
  if (!warehouseAvailable) return;
  const before = services.inventory.getSummary().carried;
  const count = services.inventory.transferToWarehouse();
  report(count < before ? 'Stored ' + count + ' items. The warehouse is full.' : 'Stored ' + count + ' items in the warehouse.');
  render();
});

byId('reset').addEventListener('click', () => {
  services = createDemoInventory();
  selections.backpack = 'ore_copper';
  selections.warehouse = 'ore_iron';
  slot = 'tool';
  gearId = null;
  switchSection(tabs[0]);
  report('Demo inventory reset.');
  render();
});

byId('repair-terms').textContent = costText(repairRules.cost) + ' per attempt · ' +
  Math.round(repairRules.successChance * 100) + '% success. Failure costs ' + repairRules.damage +
  ' durability and ' + repairRules.maxLoss + ' maximum durability.';

function showInGame({loadout, section: initialSection, canUseWarehouse, canUseForge, close}) {
  if (loadout !== services) {
    selections.backpack = null;
    selections.warehouse = null;
    slot = 'tool';
    gearId = null;
  }
  services = loadout;
  warehouseAvailable = canUseWarehouse;
  forgeAvailable = canUseForge;
  closeLedger = close;
  byId('backpack-access').hidden = canUseWarehouse;
  byId('warehouse-access').hidden = canUseWarehouse;
  byId('forge-access').hidden = canUseForge;
  const tab = byId(initialSection + '-tab');
  switchSection(tab);
  report('', '');
  document.body.hidden = false;
  render();
  window.scrollTo(0, 0);
  tab.focus({preventScroll: true});
}

if (gameFrame) {
  document.body.classList.add('in-game');
  byId('close-ledger').hidden = false;
  byId('close-ledger').addEventListener('click', () => closeLedger());
  document.querySelector('.brand').addEventListener('click', event => {
    event.preventDefault();
    closeLedger();
  });
  window.addEventListener('keydown', event => {
    if (event.repeat || (event.code !== 'KeyI' && event.code !== 'Escape')) return;
    event.preventDefault();
    closeLedger();
  });
  gameFrame.dispatchEvent(new CustomEvent('ledger:ready', {detail: {show: showInGame}}));
} else {
  services = createDemoInventory();
  render();
  document.body.hidden = false;
}
