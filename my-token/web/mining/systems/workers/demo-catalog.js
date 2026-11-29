import { demoCatalog as baseCatalog } from '../../mocks/logistics.js';

export const demoCatalog = {
  ...baseCatalog,
  workers: {
    ...baseCatalog.workers,
    foreman: { name: 'หัวหน้าชุดขุดเจาะ', cost: 75, contractMs: 3600000, itemsPerHour: 400 }
  },
  mines: {
    quarry: { ...baseCatalog.mines.quarry, cost: 0 },
    iron: { ...baseCatalog.mines.iron, cost: 50 },
    crystal: { ...baseCatalog.mines.crystal, cost: 90 }
  }
};
