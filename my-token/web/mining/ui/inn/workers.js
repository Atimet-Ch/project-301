import { createLogistics } from '../../systems/workers/service.js';
import { demoCatalog as catalog } from '../../systems/workers/demo-catalog.js';
import { createDemoOperations, demoSellPrices } from '../../systems/workers/demo-operations.js';
import { createMockAdapter } from '../../mocks/logistics.js';
import { renderMineManagement, updateMineManagement } from '../mine-management/index.js';

const adapter = createMockAdapter();
const service = createLogistics({ adapter, catalog });
const demo = createDemoOperations({ workers: service.workers, adapter });
const $ = id => document.getElementById(id);
const selections = new Map();
let desiredOnline = true;
const ores = [
  ['ore_iron', 'เหล็ก'], ['ore_copper', 'ทองแดง'], ['ore_coal', 'ถ่านหิน'],
  ['ore_silver', 'แร่เงิน'], ['ore_crystal', 'คริสตัล']
];
const oreNames = Object.fromEntries(ores);
const mineName = mine => catalog.mines[mine.typeId].name;
const itemsText = items => Object.entries(items).map(([id, n]) => `${oreNames[id] || id} × ${n}`).join(' · ') || 'ว่าง';
const quantity = items => Object.values(items).reduce((sum, n) => sum + n, 0);

function node(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function run(action, success) {
  try {
    const result = action();
    $('status').classList.remove('error');
    $('status').textContent = typeof success === 'function' ? success(result) : success;
    render();
  } catch (error) {
    $('status').classList.add('error');
    $('status').textContent = error instanceof Error ? error.message : 'เกิดข้อผิดพลาด';
  }
}

function button(text, action, disabled = false, key = text, style = 'gold') {
  const element = node('button', `button ${style}`, text);
  element.type = 'button';
  element.disabled = disabled;
  element.dataset.controlKey = key;
  element.addEventListener('click', action);
  return element;
}

function row(title, meta) {
  const container = node('div', 'slot');
  const copy = node('div', 'slot-copy');
  copy.append(node('div', 'slot-title', title), node('p', 'slot-meta', meta));
  container.append(copy);
  return container;
}

function select(key, options, placeholder, onChange) {
  const element = node('select');
  element.dataset.controlKey = `select-${key}`;
  element.setAttribute('aria-label', placeholder);
  element.append(new Option(placeholder, ''));
  for (const [value, label] of options) element.append(new Option(label, value));
  element.value = selections.get(key) || '';
  element.addEventListener('change', () => {
    selections.set(key, element.value);
    if (onChange) onChange();
  });
  return element;
}

function icon(id, className) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.classList.add('icon', className);
  svg.setAttribute('aria-hidden', 'true');
  const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
  use.setAttribute('href', `#${id}`);
  svg.append(use);
  return svg;
}

function workerSummary(worker, state) {
  const seconds = Math.ceil(worker.remainingMs / 1000);
  if (!seconds) return 'สัญญาหมดแล้ว';
  const mine = state.mines.find(item => item.id === worker.mineId);
  const assignment = mine ? `${mineName(mine)} / ${worker.cartId}` : 'ยังไม่ได้มอบหมาย';
  return `เหลือ ${Math.floor(seconds / 60)} นาที ${seconds % 60} วินาที · ${assignment}`;
}

function render() {
  const focusKey = document.activeElement?.dataset.controlKey;
  const state = service.snapshot();
  service.drainEvents();
  const stored = quantity(state.warehouse.items);
  $('balance').textContent = `${state.balance} เหรียญ`;
  $('warehouse-total').textContent = `${stored} / ${state.warehouse.capacity}`;
  $('warehouse-count').textContent = `(${stored}/${state.warehouse.capacity})`;
  $('mine-count').textContent = `ถือครอง ${state.mines.length} / ${Object.keys(catalog.mines).length} แห่ง`;
  $('worker-count').textContent = `(${state.workers.filter(w => w.remainingMs > 0).length}/${catalog.workerLimit})`;
  $('connection').textContent = state.online ? 'สถานะ: ออนไลน์' : 'สถานะ: ออฟไลน์';
  $('toggle-online').textContent = desiredOnline ? 'สลับออฟไลน์' : 'กลับออนไลน์';

  $('hires').replaceChildren();
  const tiers = ['I', 'II', 'III'];
  for (const [index, [id, type]] of Object.entries(catalog.workers).entries()) {
    const entry = row(type.name, `${type.cost} เหรียญ · สัญญา ${type.contractMs / 3600000} ชม. · ${type.itemsPerHour} ชิ้น/ชม.`);
    entry.querySelector('.slot-title').prepend(node('span', 'tier', `TIER ${tiers[index]}`));
    entry.append(button('จ้างคนงาน', () => run(() => service.workers.hire(id), `จ้าง${type.name}แล้ว`), false, `hire-${id}`));
    $('hires').append(entry);
  }

  $('workers').replaceChildren();
  if (!state.workers.length) $('workers').append(node('p', 'empty', 'ยังไม่มีคนงานในสังกัด'));
  for (const worker of state.workers) {
    const entry = row(`${catalog.workers[worker.typeId].name} · ${worker.id}`, workerSummary(worker, state));
    entry.dataset.workerId = worker.id;
    entry.classList.add('worker-slot');
    const controls = node('div', 'row-actions');
    const cartSelect = select(worker.id, state.carts.map(cart => [cart.id, `${mineName(state.mines.find(mine => mine.id === cart.mineId))} · ${cart.id}`]), 'เลือกเหมือง / รถเข็น');
    controls.append(cartSelect, button('มอบหมาย', () => run(() => {
      const cart = state.carts.find(item => item.id === cartSelect.value);
      if (!cart) throw new Error('กรุณาเลือกรถเข็น');
      service.workers.assign(worker.id, cart.mineId, cart.id);
    }, 'มอบหมายคนงานแล้ว'), !worker.remainingMs || !state.carts.length, `assign-${worker.id}`, 'small'));
    entry.append(controls);
    $('workers').append(entry);
  }

  renderMineManagement({ state, catalog, service, ui: { $, node, row, button, select, run, mineName, quantity, itemsText, selections, render } });
  $('warehouse').replaceChildren();
  for (const [id, name] of ores) {
    const count = state.warehouse.items[id] || 0;
    const entry = node('div', `ore-slot ${count ? '' : 'is-empty'}`);
    entry.title = `ราคาทดลอง ${demoSellPrices[id]} เหรียญ/ชิ้น`;
    entry.append(icon('icon-ore', id), node('span', 'ore-name', name), node('strong', '', `× ${count}`));
    $('warehouse').append(entry);
  }
  if (focusKey) {
    const target = Array.from(document.querySelectorAll('[data-control-key]')).find(el => el.dataset.controlKey === focusKey);
    if (target && !target.disabled) target.focus({ preventScroll: true });
  }
}

function updateLive(state) {
  $('worker-count').textContent = `(${state.workers.filter(w => w.remainingMs > 0).length}/${catalog.workerLimit})`;
  for (const entry of $('workers').querySelectorAll('[data-worker-id]')) {
    const worker = state.workers.find(item => item.id === entry.dataset.workerId);
    entry.querySelector('.slot-meta').textContent = workerSummary(worker, state);
    entry.querySelector('button').disabled = !worker.remainingMs || !state.carts.length;
  }
  updateMineManagement(state, catalog, { $, quantity, itemsText });
}

$('manual-mine').addEventListener('click', () => run(() => demo.manualMine(), 'ขุดมือทดลอง: เพิ่มถ่านหิน 1 ชิ้นเข้าคลัง'));
$('sell-all').addEventListener('click', () => run(() => demo.sellAll(), total => `ขายแร่ทดลองแล้ว · ได้รับ ${total} เหรียญ`));
$('simulate-offline').addEventListener('click', () => run(() => service.workers.simulateOffline(3600000), 'จำลองออฟไลน์ 1 ชั่วโมง · สัญญาลด 15 นาที ไม่มีผลผลิต'));
$('toggle-online').addEventListener('click', () => run(() => {
  const next = !desiredOnline;
  service.workers.setOnline(next && !document.hidden);
  desiredOnline = next;
}, desiredOnline ? 'ออฟไลน์แล้ว · ไม่มีผลผลิต' : 'กลับมาออนไลน์แล้ว'));
document.addEventListener('visibilitychange', () => run(
  () => service.workers.setOnline(desiredOnline && !document.hidden),
  document.hidden ? 'พักเดโมเมื่อออกจากแท็บ' : 'กลับมายังสมุดทะเบียนแล้ว'
));
render();
setInterval(() => {
  try {
    updateLive(service.snapshot());
    service.drainEvents();
  } catch (error) {
    $('status').classList.add('error');
    $('status').textContent = error instanceof Error ? error.message : 'เกิดข้อผิดพลาด';
  }
}, 1000);
