import {
  clonePersistedLedgers,
  type LedgerPersistenceAdapter,
  type PersistedLedger,
} from './ledgerPersistenceTypes';

const memoryStore = new Map<string, PersistedLedger[]>();

const memoryAdapter: LedgerPersistenceAdapter = {
  async loadLedgers(dbName: string): Promise<PersistedLedger[]> {
    return clonePersistedLedgers(memoryStore.get(dbName) ?? []);
  },

  async saveLedgers(dbName: string, ledgers: PersistedLedger[]): Promise<void> {
    memoryStore.set(dbName, clonePersistedLedgers(ledgers));
  },

  async clearLedgers(dbName: string): Promise<void> {
    memoryStore.delete(dbName);
  },
};

let activeAdapter: LedgerPersistenceAdapter = memoryAdapter;

export function getLedgerPersistenceAdapter(): LedgerPersistenceAdapter {
  return activeAdapter;
}

export function setLedgerPersistenceAdapter(adapter: LedgerPersistenceAdapter): void {
  activeAdapter = adapter;
}

export function resetLedgerPersistenceAdapter(): void {
  activeAdapter = memoryAdapter;
  memoryStore.clear();
}
