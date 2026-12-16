import { afterEach, describe, expect, test } from 'vitest';
import { createLedgerAppService, evictLedgerServiceCache } from '../mobile/services/ledgerAppService';
import {
  resetLedgerPersistenceAdapter,
  setLedgerPersistenceAdapter,
} from '../mobile/services/ledgerPersistence';
import { clonePersistedLedgers, type PersistedLedger } from '../mobile/services/ledgerPersistenceTypes';
import { getActiveShareState, initializeActiveShare, setActiveShareId } from '../mobile/state/activeShareStore';
import { resetLocalData } from '../mobile/actions/resetLocalData';
import { createShareMenuController } from '../mobile/controllers/shareMenuController';

afterEach(() => {
  evictLedgerServiceCache();
  resetLedgerPersistenceAdapter();
  setActiveShareId(null);
});

describe('ledgerAppService persistence across app reloads', () => {
  test('hydrates shares, participants, custom icons, and expenses after cache eviction (cold start)', async () => {
    const backingStore = new Map<string, PersistedLedger[]>();

    setLedgerPersistenceAdapter({
      async loadLedgers(dbName) {
        return clonePersistedLedgers(backingStore.get(dbName) ?? []);
      },
      async saveLedgers(dbName, ledgers) {
        backingStore.set(dbName, clonePersistedLedgers(ledgers));
      },
      async clearLedgers(dbName) {
        backingStore.delete(dbName);
      },
    });

    const dbName = 'persist-reload-test';
    const serviceBeforeReload = createLedgerAppService(dbName);
    const ledgerId = await serviceBeforeReload.createShare({
      title: 'Alps Trip',
      organizerName: 'Alex',
      defaultCurrency: 'EUR',
    });
    const samId = await serviceBeforeReload.addParticipant({
      displayName: 'Sam',
      selectedLedgerId: ledgerId,
    });
    await serviceBeforeReload.setParticipantIcon({
      participantId: samId,
      icon: '🦊',
      selectedLedgerId: ledgerId,
    });
    const snapshotBefore = await serviceBeforeReload.loadHomeSnapshot({ selectedLedgerId: ledgerId });
    const organizerId = snapshotBefore.organizerParticipantId!;

    await serviceBeforeReload.submitExpenseDraft(
      {
        description: 'Train tickets',
        currency: 'EUR',
        totalAmountMinor: 8400,
        expenseDate: '2026-06-15',
        creatorRole: 'organizer',
        payers: [{ participantId: organizerId, paidAmountMinor: 8400 }],
        split: {
          mode: 'equal',
          participants: [{ participantId: organizerId }, { participantId: samId }],
        },
      },
      ledgerId,
    );

    // Simulate full app close & cold restart by clearing all in-memory caches
    evictLedgerServiceCache(dbName);

    const serviceAfterReload = createLedgerAppService(dbName);
    const shares = await serviceAfterReload.listShares();
    expect(shares).toEqual([{ id: ledgerId, title: 'Alps Trip', organizerName: 'Alex' }]);

    const snapshotAfter = await serviceAfterReload.loadHomeSnapshot({ selectedLedgerId: ledgerId });
    expect(snapshotAfter.hasLedger).toBe(true);
    expect(snapshotAfter.defaultCurrency).toBe('EUR');
    expect(snapshotAfter.latestActivityLabel).toBe('Train tickets');
    expect(snapshotAfter.participantCount).toBe(2);
    expect(snapshotAfter.balanceSummary.participants.find((p) => p.participantId === samId)?.icon).toBe('🦊');

    const historyAfter = await serviceAfterReload.loadLedgerHistory({ selectedLedgerId: ledgerId });
    expect(historyAfter.entries).toHaveLength(1);
    expect(historyAfter.entries[0]?.description).toBe('Train tickets');
    expect(historyAfter.entries[0]?.totalAmountMinor).toBe(8400);
  });

  test('initializeActiveShare restores persisted share and falls back when deleted', async () => {
    const dbName = 'active-share-hydration-test';
    const service = createLedgerAppService(dbName);
    const firstId = await service.createShare({ title: 'First', organizerName: 'Alex' });
    const secondId = await service.createShare({ title: 'Second', organizerName: 'Alex' });

    setActiveShareId(firstId);
    const resolved = await initializeActiveShare(service);
    expect(resolved).toBe(firstId);
    expect(getActiveShareState().activeShareId).toBe(firstId);

    // Delete the active share via menu controller — should switch cleanly to remaining share
    const menu = createShareMenuController({
      listShares: async () =>
        (await service.listShares()).map((share) => ({
          ledgerId: share.id,
          title: share.title,
          createdAt: share.organizerName,
        })),
      deleteShare: (id) => service.deleteShare(id),
      clearAllData: () => service.clearAllShares(),
    });
    await menu.deleteShare(firstId);
    expect(getActiveShareState().activeShareId).toBe(secondId);
  });

  test('resetLocalData clears persisted shares and active share state', async () => {
    const service = createLedgerAppService();
    const id = await service.createShare({ title: 'Temp Share', organizerName: 'Alex' });
    setActiveShareId(id);

    await resetLocalData('CONFIRM_DELETE_ALL');

    evictLedgerServiceCache();
    const freshService = createLedgerAppService();
    expect(await freshService.listShares()).toEqual([]);
    expect(getActiveShareState().activeShareId).toBeNull();
  });
});
