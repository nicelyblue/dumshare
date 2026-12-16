import { DEFAULT_CURRENCY_CODE, isSupportedCurrencyCode } from '../../domain/currency/catalog';
import { getLedgerPersistenceAdapter } from './ledgerPersistence';
import type { PersistedLedger } from './ledgerPersistenceTypes';

export type LedgerDashboardSnapshot = {
  ledgerId: string;
  hasLedger: boolean;
  title: string;
  organizerName: string;
  organizerParticipantId: string | null;
  defaultCurrency?: string;
  participantCount: number;
  latestActivityLabel: string;
  latestActivityAt: string;
  balanceSummary: {
    participants: Array<{
      participantId: string;
      displayName: string;
      icon?: string | null;
      balancesByCurrency: Array<{
        currency: string;
        paidTotalMinor: number;
        owedTotalMinor: number;
        netMinor: number;
      }>;
    }>;
    metadata: Record<string, unknown>;
  };
};

export type ExpenseReviewSnapshot = {
  hasLedger: boolean;
  pendingCount: number;
  reviewedCount: number;
  items: Array<{
    submissionId: string;
    submissionType: string;
    submittedByParticipantId: string;
    submittedAt: string;
    status: string;
    statusLabel: string;
    proposedExpense: {
      expenseId: string;
      description: string;
      currency: string;
      totalAmountMinor: number;
      expenseDate: string;
      creatorRole: string;
      payers: Array<{ participantId: string; paidAmountMinor: number }>;
      splitSummary: string;
    };
    participants: Array<{
      participantId: string;
      displayName: string;
      owedAmountMinor: number;
      paidAmountMinor: number;
    }>;
  }>;
};

export type LedgerListItem = {
  id: string;
  title: string;
  organizerName: string;
};

export type SettlementSnapshot = {
  hasLedger: boolean;
  recommendations: Array<{
    fromParticipantName: string;
    toParticipantName: string;
    amountMinor: number;
    currency: string;
  }>;
};

type CreateShareInput = {
  title: string;
  organizerName: string;
  defaultCurrency?: string;
};

type AddParticipantInput = {
  displayName: string;
  selectedLedgerId?: string | null;
};

type RenameParticipantInput = {
  participantId: string;
  displayName: string;
  selectedLedgerId?: string | null;
};

type RemoveParticipantInput = {
  participantId: string;
  selectedLedgerId?: string | null;
};

export type LedgerAppService = {
  listShares: () => Promise<LedgerListItem[]>;
  createShare: (input: CreateShareInput) => Promise<string>;
  editShare: (input: { ledgerId: string; title: string }) => Promise<string>;
  deleteShare: (ledgerId: string) => Promise<void>;
  resolveInitialActiveShareId: () => Promise<string | null>;
  addParticipant: (input: AddParticipantInput) => Promise<string>;
  renameParticipant: (input: RenameParticipantInput) => Promise<string>;
  removeParticipant: (input: RemoveParticipantInput) => Promise<string>;
  setParticipantIcon: (input: { participantId: string; icon: string | null; selectedLedgerId?: string | null }) => Promise<void>;
  clearAllShares: () => Promise<void>;
  loadHomeSnapshot: (input: { selectedLedgerId?: string | null }) => Promise<LedgerDashboardSnapshot>;
  loadExpenseReviewSnapshot: (input: { selectedLedgerId?: string | null }) => Promise<ExpenseReviewSnapshot>;
  submitExpenseDraft: (input: {
    description: string;
    currency: string;
    totalAmountMinor: number;
    expenseDate: string;
    creatorRole: 'organizer' | 'contributor';
    payers: Array<{ participantId: string; paidAmountMinor: number }>;
    split:
      | { mode: 'equal'; participants: Array<{ participantId: string }> }
      | { mode: 'exact'; participants: Array<{ participantId: string; owedAmountMinor: number }> }
      | { mode: 'percentage'; participants: Array<{ participantId: string; percentageBps: number }> };
  }, selectedLedgerId?: string | null) => Promise<string>;
  replaceExpense: (input: {
    expenseId: string;
    draft: {
      description: string;
      currency: string;
      totalAmountMinor: number;
      expenseDate: string;
      creatorRole: 'organizer' | 'contributor';
      payers: Array<{ participantId: string; paidAmountMinor: number }>;
      split:
        | { mode: 'equal'; participants: Array<{ participantId: string }> }
        | { mode: 'exact'; participants: Array<{ participantId: string; owedAmountMinor: number }> }
        | { mode: 'percentage'; participants: Array<{ participantId: string; percentageBps: number }> };
    };
    selectedLedgerId?: string | null;
  }) => Promise<string>;
  deleteExpense: (expenseId: string, selectedLedgerId?: string | null) => Promise<void>;
  loadLedgerHistory: (input: { selectedLedgerId?: string | null }) => Promise<{
    entries: Array<{
      expenseId: string;
      description: string;
      currency: string;
      totalAmountMinor: number;
      expenseDate: string;
      createdAt: string;
      payers: Array<{ participantId: string; paidAmountMinor: number }>;
      participantCount: number;
      splitLabel: string;
      splitParticipantIds: string[];
    }>;
  }>;
  loadLedgerExpenseDetails: (input: {
    expenseId: string;
    selectedLedgerId?: string | null;
  }) => Promise<{
    expenseId: string;
    title: string;
    currency: string;
    totalAmountMinor: number;
    expenseDate: string;
    createdAt: string;
    splitLabel: string;
    splitMode: 'equal' | 'exact' | 'percentage';
    participantCount: number;
    payers: Array<{ participantId: string; paidAmountMinor: number }>;
    participants: Array<{
      participantId: string;
      displayName: string;
      owedAmountMinor: number;
      paidAmountMinor: number;
      netAmountMinor: number;
    }>;
    organizerParticipantId: string;
  }>;
  loadSettlementSnapshot: (input: { selectedLedgerId?: string | null; selectedCurrencyCode: string }) => Promise<SettlementSnapshot>;
};

type InMemoryLedger = PersistedLedger;

type StoreEntry = {
  ledgers: InMemoryLedger[];
  hydrated: boolean;
  hydrationPromise: Promise<void> | null;
  writeChain: Promise<void>;
};

const inMemoryByDb = new Map<string, StoreEntry>();

export function evictLedgerServiceCache(dbName?: string): void {
  if (dbName) {
    inMemoryByDb.delete(dbName);
    return;
  }
  inMemoryByDb.clear();
}

const FALLBACK_USD_PER_UNIT: Record<string, number> = {
  USD: 1,
};

const TEST_EXCHANGE_RATES: Record<string, Record<string, number>> = {
  EUR: { USD: 1.162, EUR: 1, AFN: 125.0 },
  USD: { USD: 1, EUR: 0.861, AFN: 107.5 },
};

let cachedRates: Record<string, Record<string, number>> | null = null;
let cacheTimestamp = 0;
const CACHE_DURATION_MS = 3600000;

function getStore(dbName: string): StoreEntry {
  const existing = inMemoryByDb.get(dbName);
  if (existing) {
    return existing;
  }

  const created: StoreEntry = {
    ledgers: [],
    hydrated: false,
    hydrationPromise: null,
    writeChain: Promise.resolve(),
  };
  inMemoryByDb.set(dbName, created);
  return created;
}

function createId(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
}

function splitEvenly(totalMinor: number, participantIds: string[]): Map<string, number> {
  const owedByParticipant = new Map<string, number>();
  if (participantIds.length === 0) {
    return owedByParticipant;
  }

  const baseShare = Math.floor(totalMinor / participantIds.length);
  let remainder = totalMinor - baseShare * participantIds.length;

  for (const participantId of participantIds) {
    const extra = remainder > 0 ? 1 : 0;
    owedByParticipant.set(participantId, baseShare + extra);
    remainder = Math.max(0, remainder - 1);
  }

  return owedByParticipant;
}

function splitByPercentage(
  totalMinor: number,
  percentages: Array<{ participantId: string; percentageBps: number }>,
): Map<string, number> {
  const owedByParticipant = new Map<string, number>();
  if (percentages.length === 0) {
    return owedByParticipant;
  }

  let assigned = 0;
  for (const entry of percentages) {
    const share = Math.floor((totalMinor * entry.percentageBps) / 10000);
    owedByParticipant.set(entry.participantId, share);
    assigned += share;
  }

  let remainder = totalMinor - assigned;
  if (remainder > 0) {
    const byWeight = [...percentages].sort((a, b) => b.percentageBps - a.percentageBps);
    let index = 0;
    while (remainder > 0 && byWeight.length > 0) {
      const participantId = byWeight[index % byWeight.length]?.participantId;
      if (!participantId) {
        break;
      }
      owedByParticipant.set(participantId, (owedByParticipant.get(participantId) ?? 0) + 1);
      remainder -= 1;
      index += 1;
    }
  }

  return owedByParticipant;
}

function buildOwedByParticipant(
  totalMinor: number,
  split:
    | { mode: 'equal'; participants: Array<{ participantId: string }> }
    | { mode: 'exact'; participants: Array<{ participantId: string; owedAmountMinor: number }> }
    | { mode: 'percentage'; participants: Array<{ participantId: string; percentageBps: number }> },
): Map<string, number> {
  if (split.mode === 'equal') {
    return splitEvenly(totalMinor, split.participants.map((participant) => participant.participantId));
  }

  if (split.mode === 'exact') {
    return new Map(split.participants.map((participant) => [participant.participantId, participant.owedAmountMinor]));
  }

  return splitByPercentage(totalMinor, split.participants);
}

function validateRequiredField(value: string, fieldName: string): string {
  const normalized = value.trim();
  if (!normalized) {
    throw new Error(`${fieldName} is required`);
  }

  return normalized;
}

function parseUsdPerUnitOverrides(): Record<string, number> {
  const raw = process.env.EXPO_PUBLIC_FX_USD_PER_UNIT_JSON;
  if (!raw) {
    return {};
  }

  try {
    const parsed = JSON.parse(raw) as Record<string, number>;
    const normalizedEntries = Object.entries(parsed)
      .map(([code, value]) => [code.trim().toUpperCase(), Number(value)] as const)
      .filter(([code, value]) => /^[A-Z]{3}$/.test(code) && Number.isFinite(value) && value > 0);
    return Object.fromEntries(normalizedEntries);
  } catch {
    return {};
  }
}

async function fetchExchangeRates(baseCurrency: string): Promise<Record<string, number>> {
  const normalized = baseCurrency.trim().toUpperCase();
  if (process.env.NODE_ENV === 'test') {
    return TEST_EXCHANGE_RATES[normalized] ?? {};
  }
  const now = Date.now();

  if (cachedRates && cachedRates[normalized] && now - cacheTimestamp < CACHE_DURATION_MS) {
    return cachedRates[normalized];
  }

  try {
    // Use open.er-api.com - free, no auth required
    const response = await fetch(`https://open.er-api.com/v6/latest/${normalized}`);
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    
    const data = (await response.json()) as { rates?: Record<string, number> };
    
    if (data.rates && typeof data.rates === 'object' && Object.keys(data.rates).length > 0) {
      if (!cachedRates) {
        cachedRates = {};
      }
      cachedRates[normalized] = data.rates;
      cacheTimestamp = now;
      return data.rates;
    }
  } catch (error) {
    console.warn(`Failed to fetch exchange rates for ${normalized}:`, error);
    // Fall through to fallback
  }

  return {};
}

async function buildRatesCacheMap(baseCurrencies: Set<string>): Promise<Map<string, Record<string, number>>> {
  const result = new Map<string, Record<string, number>>();
  
  // Fetch all unique base currencies in parallel
  const promises = Array.from(baseCurrencies).map(async (baseCurrency) => {
    const rates = await fetchExchangeRates(baseCurrency);
    return { baseCurrency, rates };
  });
  
  const fetched = await Promise.all(promises);
  for (const { baseCurrency, rates } of fetched) {
    result.set(baseCurrency, rates);
  }
  
  return result;
}

function convertMinorAmount(minorAmount: number, fromCurrency: string, toCurrency: string): number {
  const from = fromCurrency.trim().toUpperCase();
  const to = toCurrency.trim().toUpperCase();
  if (from === to) {
    return minorAmount;
  }

  const overrides = parseUsdPerUnitOverrides();
  const usdPerFrom = overrides[from] ?? FALLBACK_USD_PER_UNIT[from];
  const usdPerTo = overrides[to] ?? FALLBACK_USD_PER_UNIT[to];
  if (!usdPerFrom || !usdPerTo) {
    return minorAmount;
  }

  const amountInUsd = (minorAmount / 100) * usdPerFrom;
  const converted = amountInUsd / usdPerTo;
  return Math.round(converted * 100);
}

async function convertMinorAmountAsync(minorAmount: number, fromCurrency: string, toCurrency: string): Promise<number> {
  const from = fromCurrency.trim().toUpperCase();
  const to = toCurrency.trim().toUpperCase();
  if (from === to) {
    return minorAmount;
  }

  const rates = await fetchExchangeRates(from);
  const rate = rates[to];
  
  if (rate && Number.isFinite(rate) && rate > 0) {
    const amountInBase = minorAmount / 100;
    const converted = amountInBase * rate;
    return Math.round(converted * 100);
  }

  return convertMinorAmount(minorAmount, fromCurrency, toCurrency);
}

export function createLedgerAppService(dbName = 'dumshare-ui'): LedgerAppService {
  const store = getStore(dbName);

  async function ensureHydrated(): Promise<void> {
    if (store.hydrated) {
      return;
    }
    if (!store.hydrationPromise) {
      store.hydrationPromise = getLedgerPersistenceAdapter()
        .loadLedgers(dbName)
        .then((loaded) => {
          if (!store.hydrated) {
            store.ledgers = loaded;
            store.hydrated = true;
          }
        })
        .finally(() => {
          store.hydrationPromise = null;
        });
    }
    await store.hydrationPromise;
  }

  async function persist(): Promise<void> {
    const adapter = getLedgerPersistenceAdapter();
    const nextWrite = store.writeChain.then(() => adapter.saveLedgers(dbName, store.ledgers));
    store.writeChain = nextWrite.catch(() => {});
    await nextWrite;
  }

  async function clearPersisted(): Promise<void> {
    const adapter = getLedgerPersistenceAdapter();
    const nextWrite = store.writeChain.then(() => adapter.clearLedgers(dbName));
    store.writeChain = nextWrite.catch(() => {});
    await nextWrite;
  }

  function resolveTargetLedger(selectedLedgerId?: string | null): InMemoryLedger {
    const ledgerId = selectedLedgerId ?? store.ledgers[store.ledgers.length - 1]?.id;
    if (!ledgerId) {
      throw new Error('Create a share before editing participants');
    }

    const target = store.ledgers.find((ledger) => ledger.id === ledgerId);
    if (!target) {
      throw new Error('Selected share was not found');
    }

    return target;
  }

  function buildHomeSnapshot(selectedLedgerId?: string | null): LedgerDashboardSnapshot {
    const target = selectedLedgerId
      ? store.ledgers.find((ledger) => ledger.id === selectedLedgerId)
      : store.ledgers[store.ledgers.length - 1];

    if (!target) {
      return {
        ledgerId: '',
        hasLedger: false,
        title: '',
        organizerName: '',
        organizerParticipantId: null,
        defaultCurrency: DEFAULT_CURRENCY_CODE,
        participantCount: 0,
        latestActivityLabel: 'No activity',
        latestActivityAt: '',
        balanceSummary: {
          participants: [],
          metadata: {},
        },
      };
    }

    const balancesByParticipantCurrency = new Map<string, Map<string, { paidTotalMinor: number; owedTotalMinor: number }>>();
    for (const participant of target.participants) {
      balancesByParticipantCurrency.set(participant.id, new Map());
    }

    for (const expense of target.expenses) {
      const currency = expense.currency;
      const owedByParticipant = buildOwedByParticipant(expense.totalAmountMinor, expense.split);

      for (const payer of expense.payers) {
        const balancesByCurrency = balancesByParticipantCurrency.get(payer.participantId);
        if (!balancesByCurrency) {
          continue;
        }

        const totals = balancesByCurrency.get(currency) ?? { paidTotalMinor: 0, owedTotalMinor: 0 };
        totals.paidTotalMinor += payer.paidAmountMinor;
        balancesByCurrency.set(currency, totals);
      }

      for (const [participantId, owedMinor] of owedByParticipant.entries()) {
        const balancesByCurrency = balancesByParticipantCurrency.get(participantId);
        if (!balancesByCurrency) {
          continue;
        }

        const totals = balancesByCurrency.get(currency) ?? { paidTotalMinor: 0, owedTotalMinor: 0 };
        totals.owedTotalMinor += owedMinor;
        balancesByCurrency.set(currency, totals);
      }
    }

    const latestExpense = target.expenses.reduce<InMemoryLedger['expenses'][number] | null>((latest, current) => {
      if (!latest) {
        return current;
      }
      return current.createdAt.localeCompare(latest.createdAt) > 0 ? current : latest;
    }, null);

    return {
      ledgerId: target.id,
      hasLedger: true,
      title: target.title,
      organizerName: target.organizerName,
      organizerParticipantId: target.organizerParticipantId,
      defaultCurrency: target.defaultCurrency,
      participantCount: target.participants.length,
      latestActivityLabel: latestExpense ? latestExpense.description : 'No expenses yet',
      latestActivityAt: latestExpense ? latestExpense.createdAt : '',
      balanceSummary: {
        participants: target.participants.map((participant) => ({
          participantId: participant.id,
          displayName: participant.displayName,
          icon: participant.icon ?? null,
          balancesByCurrency: (() => {
            const computed = Array.from(balancesByParticipantCurrency.get(participant.id)?.entries() ?? []).map(([currency, totals]) => ({
              currency,
              paidTotalMinor: totals.paidTotalMinor,
              owedTotalMinor: totals.owedTotalMinor,
              netMinor: totals.paidTotalMinor - totals.owedTotalMinor,
            }));

            return computed.length > 0 ? computed : [{ currency: '', paidTotalMinor: 0, owedTotalMinor: 0, netMinor: 0 }];
          })(),
        })),
        metadata: {},
      },
    };
  }

  function buildExpenseReviewSnapshot(selectedLedgerId?: string | null): ExpenseReviewSnapshot {
    const target = selectedLedgerId
      ? store.ledgers.find((ledger) => ledger.id === selectedLedgerId)
      : store.ledgers[store.ledgers.length - 1];

    return {
      hasLedger: Boolean(target),
      pendingCount: 0,
      reviewedCount: 0,
      items: [],
    };
  }

  function buildSettlementSnapshot(input: {
    selectedLedgerId?: string | null;
    selectedCurrencyCode: string;
  }): SettlementSnapshot {
    const target = input.selectedLedgerId
      ? store.ledgers.find((ledger) => ledger.id === input.selectedLedgerId)
      : store.ledgers[store.ledgers.length - 1];

    if (!target) {
      return { hasLedger: false, recommendations: [] };
    }

    const selectedCurrencyCode = validateRequiredField(input.selectedCurrencyCode, 'Settlement currency').toUpperCase();
    if (target.participants.length < 2) {
      return { hasLedger: true, recommendations: [] };
    }

    const netByParticipant = new Map<string, number>();
    for (const participant of target.participants) {
      netByParticipant.set(participant.id, 0);
    }

    for (const expense of target.expenses) {
      const expenseNetByParticipant = new Map<string, number>();
      for (const participant of target.participants) {
        expenseNetByParticipant.set(participant.id, 0);
      }

      const owedByParticipant = buildOwedByParticipant(expense.totalAmountMinor, expense.split);
      for (const [participantId, owedMinor] of owedByParticipant.entries()) {
        expenseNetByParticipant.set(participantId, (expenseNetByParticipant.get(participantId) ?? 0) - owedMinor);
      }
      for (const payer of expense.payers) {
        expenseNetByParticipant.set(payer.participantId, (expenseNetByParticipant.get(payer.participantId) ?? 0) + payer.paidAmountMinor);
      }

      for (const [participantId, netMinorInExpenseCurrency] of expenseNetByParticipant.entries()) {
        const converted = convertMinorAmount(netMinorInExpenseCurrency, expense.currency, selectedCurrencyCode);
        netByParticipant.set(participantId, (netByParticipant.get(participantId) ?? 0) + converted);
      }
    }

    const totalNet = Array.from(netByParticipant.values()).reduce((sum, value) => sum + value, 0);
    if (totalNet !== 0) {
      const adjustTarget = target.participants
        .map((participant) => ({ participantId: participant.id, amountMinor: Math.abs(netByParticipant.get(participant.id) ?? 0) }))
        .sort((a, b) => b.amountMinor - a.amountMinor)[0];
      if (adjustTarget) {
        netByParticipant.set(adjustTarget.participantId, (netByParticipant.get(adjustTarget.participantId) ?? 0) - totalNet);
      }
    }

    const debtors = target.participants
      .map((participant) => ({ participant, amountMinor: Math.abs(Math.min(0, netByParticipant.get(participant.id) ?? 0)) }))
      .filter((entry) => entry.amountMinor > 0)
      .sort((a, b) => b.amountMinor - a.amountMinor);
    const creditors = target.participants
      .map((participant) => ({ participant, amountMinor: Math.max(0, netByParticipant.get(participant.id) ?? 0) }))
      .filter((entry) => entry.amountMinor > 0)
      .sort((a, b) => b.amountMinor - a.amountMinor);

    const recommendations: SettlementSnapshot['recommendations'] = [];
    let debtorIndex = 0;
    let creditorIndex = 0;
    while (debtorIndex < debtors.length && creditorIndex < creditors.length) {
      const debtor = debtors[debtorIndex];
      const creditor = creditors[creditorIndex];
      const transferMinor = Math.min(debtor.amountMinor, creditor.amountMinor);

      recommendations.push({
        fromParticipantName: debtor.participant.displayName,
        toParticipantName: creditor.participant.displayName,
        amountMinor: transferMinor,
        currency: selectedCurrencyCode,
      });

      debtor.amountMinor -= transferMinor;
      creditor.amountMinor -= transferMinor;

      if (debtor.amountMinor === 0) {
        debtorIndex += 1;
      }
      if (creditor.amountMinor === 0) {
        creditorIndex += 1;
      }
    }

    return {
      hasLedger: true,
      recommendations,
    };
  }

  async function buildSettlementSnapshotAsync(input: {
    selectedLedgerId?: string | null;
    selectedCurrencyCode: string;
  }): Promise<SettlementSnapshot> {
    const target = input.selectedLedgerId
      ? store.ledgers.find((ledger) => ledger.id === input.selectedLedgerId)
      : store.ledgers[store.ledgers.length - 1];

    if (!target) {
      return { hasLedger: false, recommendations: [] };
    }

    const selectedCurrencyCode = validateRequiredField(input.selectedCurrencyCode, 'Settlement currency').toUpperCase();
    if (target.participants.length < 2) {
      return { hasLedger: true, recommendations: [] };
    }

    // Collect only expense currencies that actually differ from the settlement currency
    const expenseCurrencies = new Set<string>();
    for (const expense of target.expenses) {
      const normalizedExpenseCurrency = expense.currency.trim().toUpperCase();
      if (normalizedExpenseCurrency !== selectedCurrencyCode) {
        expenseCurrencies.add(normalizedExpenseCurrency);
      }
    }

    // Fetch exchange rates only when cross-currency conversion is needed
    const ratesCache =
      expenseCurrencies.size > 0
        ? await buildRatesCacheMap(expenseCurrencies)
        : new Map<string, Record<string, number>>();

    const netByParticipant = new Map<string, number>();
    for (const participant of target.participants) {
      netByParticipant.set(participant.id, 0);
    }

    for (const expense of target.expenses) {
      const expenseNetByParticipant = new Map<string, number>();
      for (const participant of target.participants) {
        expenseNetByParticipant.set(participant.id, 0);
      }

      const owedByParticipant = buildOwedByParticipant(expense.totalAmountMinor, expense.split);
      for (const [participantId, owedMinor] of owedByParticipant.entries()) {
        expenseNetByParticipant.set(participantId, (expenseNetByParticipant.get(participantId) ?? 0) - owedMinor);
      }
      for (const payer of expense.payers) {
        expenseNetByParticipant.set(payer.participantId, (expenseNetByParticipant.get(payer.participantId) ?? 0) + payer.paidAmountMinor);
      }

      for (const [participantId, netMinorInExpenseCurrency] of expenseNetByParticipant.entries()) {
        const from = expense.currency.trim().toUpperCase();
        const to = selectedCurrencyCode;
        const rates = ratesCache.get(from) ?? {};
        const rate = rates[to];
        
        let converted: number;
        if (rate && Number.isFinite(rate) && rate > 0) {
          const amountInBase = netMinorInExpenseCurrency / 100;
          converted = Math.round(amountInBase * rate * 100);
        } else {
          converted = convertMinorAmount(netMinorInExpenseCurrency, from, to);
        }
        
        netByParticipant.set(participantId, (netByParticipant.get(participantId) ?? 0) + converted);
      }
    }

    const totalNet = Array.from(netByParticipant.values()).reduce((sum, value) => sum + value, 0);
    if (totalNet !== 0) {
      const adjustTarget = target.participants
        .map((participant) => ({ participantId: participant.id, amountMinor: Math.abs(netByParticipant.get(participant.id) ?? 0) }))
        .sort((a, b) => b.amountMinor - a.amountMinor)[0];
      if (adjustTarget) {
        netByParticipant.set(adjustTarget.participantId, (netByParticipant.get(adjustTarget.participantId) ?? 0) - totalNet);
      }
    }

    const debtors = target.participants
      .map((participant) => ({ participant, amountMinor: Math.abs(Math.min(0, netByParticipant.get(participant.id) ?? 0)) }))
      .filter((entry) => entry.amountMinor > 0)
      .sort((a, b) => b.amountMinor - a.amountMinor);
    const creditors = target.participants
      .map((participant) => ({ participant, amountMinor: Math.max(0, netByParticipant.get(participant.id) ?? 0) }))
      .filter((entry) => entry.amountMinor > 0)
      .sort((a, b) => b.amountMinor - a.amountMinor);

    const recommendations: SettlementSnapshot['recommendations'] = [];
    let debtorIndex = 0;
    let creditorIndex = 0;
    while (debtorIndex < debtors.length && creditorIndex < creditors.length) {
      const debtor = debtors[debtorIndex];
      const creditor = creditors[creditorIndex];
      const transferMinor = Math.min(debtor.amountMinor, creditor.amountMinor);

      recommendations.push({
        fromParticipantName: debtor.participant.displayName,
        toParticipantName: creditor.participant.displayName,
        amountMinor: transferMinor,
        currency: selectedCurrencyCode,
      });

      debtor.amountMinor -= transferMinor;
      creditor.amountMinor -= transferMinor;

      if (debtor.amountMinor === 0) {
        debtorIndex += 1;
      }
      if (creditor.amountMinor === 0) {
        creditorIndex += 1;
      }
    }

    return {
      hasLedger: true,
      recommendations,
    };
  }

  async function submitExpenseDraft(
    input: {
      description: string;
      currency: string;
      totalAmountMinor: number;
      expenseDate: string;
      creatorRole: 'organizer' | 'contributor';
      payers: Array<{ participantId: string; paidAmountMinor: number }>;
      split:
        | { mode: 'equal'; participants: Array<{ participantId: string }> }
        | { mode: 'exact'; participants: Array<{ participantId: string; owedAmountMinor: number }> }
        | { mode: 'percentage'; participants: Array<{ participantId: string; percentageBps: number }> };
    },
    selectedLedgerId?: string | null,
  ): Promise<string> {
    await ensureHydrated();
    const ledger = resolveTargetLedger(selectedLedgerId);
    const expenseId = createId('expense');
    const splitLabel = input.split.mode === 'equal' ? 'Equal split' : input.split.mode === 'exact' ? 'Custom amount split' : 'Percentage split';
    ledger.expenses.push({
      expenseId,
      description: validateRequiredField(input.description, 'Expense description'),
      currency: validateRequiredField(input.currency, 'Expense currency').toUpperCase(),
      totalAmountMinor: input.totalAmountMinor,
      expenseDate: validateRequiredField(input.expenseDate, 'Expense date'),
      createdAt: new Date().toISOString(),
      payers: input.payers,
      split: input.split,
      splitLabel,
    });
    await persist();
    return expenseId;
  }

  async function deleteExpense(expenseId: string, selectedLedgerId?: string | null): Promise<void> {
    await ensureHydrated();
    const ledger = resolveTargetLedger(selectedLedgerId);
    const idx = ledger.expenses.findIndex((entry) => entry.expenseId === expenseId);
    if (idx === -1) {
      throw new Error('Expense not found');
    }
    ledger.expenses.splice(idx, 1);
    await persist();
  }

  return {
    listShares: async () => {
      await ensureHydrated();
      return store.ledgers.map(({ id, title, organizerName }) => ({ id, title, organizerName }));
    },
    createShare: async (input) => {
      await ensureHydrated();
      const title = validateRequiredField(input.title, 'Share title');
      const organizerName = validateRequiredField(input.organizerName, 'Organizer name');
      const defaultCurrency = (input.defaultCurrency ?? DEFAULT_CURRENCY_CODE).trim().toUpperCase();
      if (!isSupportedCurrencyCode(defaultCurrency)) {
        throw new Error('Select a supported default currency');
      }
      const id = createId('ledger');
      const organizerParticipantId = createId('participant');
      store.ledgers.push({
        id,
        title,
        organizerName,
        defaultCurrency,
        organizerParticipantId,
        participants: [{ id: organizerParticipantId, displayName: organizerName }],
        expenses: [],
      });
      await persist();
      return id;
    },
    editShare: async (input) => {
      await ensureHydrated();
      const ledgerId = validateRequiredField(input.ledgerId, 'Ledger id');
      const title = validateRequiredField(input.title, 'Share title');
      const ledger = store.ledgers.find((entry) => entry.id === ledgerId);
      if (!ledger) {
        throw new Error('Ledger not found');
      }
      ledger.title = title;
      await persist();
      return ledgerId;
    },
    deleteShare: async (ledgerId) => {
      await ensureHydrated();
      const normalizedLedgerId = validateRequiredField(ledgerId, 'Ledger id');
      const index = store.ledgers.findIndex((ledger) => ledger.id === normalizedLedgerId);
      if (index === -1) {
        throw new Error('Ledger not found');
      }
      store.ledgers.splice(index, 1);
      await persist();
    },
    resolveInitialActiveShareId: async () => {
      await ensureHydrated();
      return store.ledgers[store.ledgers.length - 1]?.id ?? null;
    },
    addParticipant: async (input) => {
      await ensureHydrated();
      const displayName = validateRequiredField(input.displayName, 'Participant name');
      const ledger = resolveTargetLedger(input.selectedLedgerId);
      const participantId = createId('participant');
      ledger.participants.push({ id: participantId, displayName });
      await persist();
      return participantId;
    },
    renameParticipant: async (input) => {
      await ensureHydrated();
      const participantId = validateRequiredField(input.participantId, 'Participant id');
      const displayName = validateRequiredField(input.displayName, 'Participant name');
      const ledger = resolveTargetLedger(input.selectedLedgerId);
      const participant = ledger.participants.find((entry) => entry.id === participantId);
      if (!participant) {
        throw new Error('Participant not found');
      }
      participant.displayName = displayName;
      if (participant.id === ledger.organizerParticipantId) {
        ledger.organizerName = displayName;
      }
      await persist();
      return participantId;
    },
    removeParticipant: async (input) => {
      await ensureHydrated();
      const participantId = validateRequiredField(input.participantId, 'Participant id');
      const ledger = resolveTargetLedger(input.selectedLedgerId);
      const index = ledger.participants.findIndex((entry) => entry.id === participantId);
      if (index === -1) {
        throw new Error('Participant not found');
      }
      ledger.participants.splice(index, 1);
      await persist();
      return participantId;
    },
    setParticipantIcon: async (input) => {
      await ensureHydrated();
      const participantId = validateRequiredField(input.participantId, 'Participant id');
      const ledger = resolveTargetLedger(input.selectedLedgerId);
      const participant = ledger.participants.find((entry) => entry.id === participantId);
      if (!participant) {
        throw new Error('Participant not found');
      }
      participant.icon = input.icon;
      await persist();
    },
    clearAllShares: async () => {
      await ensureHydrated();
      store.ledgers = [];
      await clearPersisted();
    },
    loadHomeSnapshot: async (input) => {
      await ensureHydrated();
      return buildHomeSnapshot(input.selectedLedgerId);
    },
    loadExpenseReviewSnapshot: async (input) => {
      await ensureHydrated();
      return buildExpenseReviewSnapshot(input.selectedLedgerId);
    },
    submitExpenseDraft,
    replaceExpense: async (input) => {
      await ensureHydrated();
      await deleteExpense(input.expenseId, input.selectedLedgerId);
      return submitExpenseDraft(input.draft, input.selectedLedgerId);
    },
    deleteExpense,
    loadLedgerHistory: async (input) => {
      await ensureHydrated();
      const ledger = resolveTargetLedger(input.selectedLedgerId);
      return {
        entries: [...ledger.expenses]
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
          .map((expense) => ({
            expenseId: expense.expenseId,
            description: expense.description,
            currency: expense.currency,
            totalAmountMinor: expense.totalAmountMinor,
            expenseDate: expense.expenseDate,
            createdAt: expense.createdAt,
            payers: expense.payers,
            participantCount: expense.split.participants.length,
            splitLabel: expense.splitLabel,
            splitParticipantIds: expense.split.participants.map((participant) => participant.participantId),
          })),
      };
    },
    loadLedgerExpenseDetails: async (input) => {
      await ensureHydrated();
      const ledger = resolveTargetLedger(input.selectedLedgerId);
      const expense = ledger.expenses.find((entry) => entry.expenseId === input.expenseId);
      if (!expense) {
        throw new Error('Expense not found');
      }

      const owedByParticipant = buildOwedByParticipant(expense.totalAmountMinor, expense.split);
      const paidByParticipant = new Map<string, number>();
      for (const payer of expense.payers) {
        paidByParticipant.set(payer.participantId, (paidByParticipant.get(payer.participantId) ?? 0) + payer.paidAmountMinor);
      }

      return {
        expenseId: expense.expenseId,
        title: expense.description,
        currency: expense.currency,
        totalAmountMinor: expense.totalAmountMinor,
        expenseDate: expense.expenseDate,
        createdAt: expense.createdAt,
        splitLabel: expense.splitLabel,
        splitMode: expense.split.mode,
        participantCount: expense.split.participants.length,
        payers: expense.payers,
        participants: ledger.participants.map((participant) => {
          const owedAmountMinor = owedByParticipant.get(participant.id) ?? 0;
          const paidAmountMinor = paidByParticipant.get(participant.id) ?? 0;
          return {
            participantId: participant.id,
            displayName: participant.displayName,
            owedAmountMinor,
            paidAmountMinor,
            netAmountMinor: paidAmountMinor - owedAmountMinor,
          };
        }),
        organizerParticipantId: ledger.organizerParticipantId,
      };
    },
    loadSettlementSnapshot: async (input) => {
      await ensureHydrated();
      return buildSettlementSnapshotAsync(input);
    },
  };
}
