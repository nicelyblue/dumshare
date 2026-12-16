import { getStorageValue, removeStorageValue, setStorageValue } from '../utils/storage';
import { createLedgerAppService, type LedgerAppService } from '../services/ledgerAppService';

export type ActiveShareState = {
  activeShareId: string | null;
};

type ActiveShareListener = (state: ActiveShareState) => void;

const ACTIVE_SHARE_STORAGE_KEY = 'active_share_id';

const state: ActiveShareState = {
  activeShareId: null,
};

const listeners = new Set<ActiveShareListener>();
let hydratePromise: Promise<string | null> | null = null;

function notifyListeners(): void {
  listeners.forEach((listener) => listener({ ...state }));
}

export function getActiveShareState(): ActiveShareState {
  return { ...state };
}

export function setActiveShareId(activeShareId: string | null): void {
  state.activeShareId = activeShareId;
  if (activeShareId) {
    void setStorageValue(ACTIVE_SHARE_STORAGE_KEY, activeShareId);
  } else {
    void removeStorageValue(ACTIVE_SHARE_STORAGE_KEY);
  }
  notifyListeners();
}

export async function initializeActiveShare(service: Pick<LedgerAppService, 'listShares'> = createLedgerAppService()): Promise<string | null> {
  if (hydratePromise) {
    return hydratePromise;
  }

  hydratePromise = (async () => {
    const [storedId, shares] = await Promise.all([
      getStorageValue(ACTIVE_SHARE_STORAGE_KEY),
      service.listShares(),
    ]);

    if (shares.length === 0) {
      if (state.activeShareId !== null) {
        setActiveShareId(null);
      }
      return null;
    }

    const preferredId = state.activeShareId ?? storedId;
    const matched = preferredId ? shares.find((share) => share.id === preferredId) : undefined;
    const resolvedId = matched?.id ?? shares[shares.length - 1]?.id ?? null;

    if (resolvedId !== state.activeShareId || resolvedId !== storedId) {
      setActiveShareId(resolvedId);
    }

    return resolvedId;
  })().finally(() => {
    hydratePromise = null;
  });

  return hydratePromise;
}

export function subscribeActiveShare(listener: ActiveShareListener): () => void {
  listeners.add(listener);
  listener({ ...state });
  return () => listeners.delete(listener);
}
