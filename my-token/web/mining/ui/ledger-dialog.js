export function createLedgerDialog(dialog, getContext, returnFocus) {
  const frame = dialog.querySelector('iframe');
  let showLedger;
  let section;

  function close() {
    if (dialog.open) dialog.close();
  }

  function activate() {
    showLedger({...getContext(), section, close});
  }

  frame.addEventListener('ledger:ready', event => {
    showLedger = event.detail.show;
    if (dialog.open) activate();
  });

  dialog.addEventListener('close', () => {
    if (!dialog.open) returnFocus();
  });

  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const {left, right, top, bottom} = dialog.getBoundingClientRect();
    const {clientX: x, clientY: y} = event;
    if (x < left || x >= right || y < top || y >= bottom) close();
  });

  function open(initialSection = 'backpack') {
    if (dialog.open) return;
    section = initialSection;
    dialog.showModal();
    if (showLedger) activate();
    else if (!frame.hasAttribute('src')) frame.src = new URL('../demo/inventory.html?game', import.meta.url).href;
  }

  return {open, close, get isOpen() { return dialog.open; }};
}
