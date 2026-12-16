import {
  clonePersistedLedgers,
  type LedgerPersistenceAdapter,
  type PersistedLedger,
} from './ledgerPersistenceTypes';

const WEB_STORAGE_PREFIX = '@dumshare_ledgers_v1:';
const fallbackMemory = new Map<string, PersistedLedger[]>();

function getWebStorage(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

const webStorageAdapter: LedgerPersistenceAdapter = {
  async loadLedgers(dbName: string): Promise<PersistedLedger[]> {
    const key = `${WEB_STORAGE_PREFIX}${dbName}`;
    const storage = getWebStorage();
    if (storage) {
      try {
        const raw = storage.getItem(key);
        if (!raw) {
          return [];
        }
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          return parsed as PersistedLedger[];
        }
      } catch {
        return [];
      }
    }
    return clonePersistedLedgers(fallbackMemory.get(key) ?? []);
  },

  async saveLedgers(dbName: string, ledgers: PersistedLedger[]): Promise<void> {
    const key = `${WEB_STORAGE_PREFIX}${dbName}`;
    const snapshot = clonePersistedLedgers(ledgers);
    const storage = getWebStorage();
    if (storage) {
      try {
        storage.setItem(key, JSON.stringify(snapshot));
        return;
      } catch {
        // Fall through to in-memory fallback if storage quota or privacy mode blocks writes
      }
    }
    fallbackMemory.set(key, snapshot);
  },

  async clearLedgers(dbName: string): Promise<void> {
    const key = `${WEB_STORAGE_PREFIX}${dbName}`;
    const storage = getWebStorage();
    if (storage) {
      try {
        storage.removeItem(key);
      } catch {
        // Ignore storage errors
      }
    }
    fallbackMemory.delete(key);
  },
};

let activeAdapter: LedgerPersistenceAdapter = webStorageAdapter;

export function getLedgerPersistenceAdapter(): LedgerPersistenceAdapter {
  return activeAdapter;
}

export function setLedgerPersistenceAdapter(adapter: LedgerPersistenceAdapter): void {
  activeAdapter = adapter;
}

export function resetLedgerPersistenceAdapter(): void {
  activeAdapter = webStorageAdapter;
}
