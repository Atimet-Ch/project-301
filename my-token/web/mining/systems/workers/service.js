import { createWorkers } from './index.js';
import { createCarts } from '../carts/index.js';
import { createMines } from '../ownership/index.js';

export function createLogistics({ adapter, catalog, clock = Date.now }) {
  const events = [];
  const workers = createWorkers({ adapter, catalog, clock, events });
  const carts = createCarts({ workers, adapter, catalog });
  const mines = createMines({ workers, adapter, catalog, events });
  return {
    workers, carts, mines,
    snapshot() {
      return workers.transaction(state => structuredClone(state));
    },
    drainEvents() {
      return events.splice(0);
    }
  };
}
