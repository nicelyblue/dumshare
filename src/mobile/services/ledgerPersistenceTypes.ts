export type PersistedExpenseSplit =
  | { mode: 'equal'; participants: Array<{ participantId: string }> }
  | { mode: 'exact'; participants: Array<{ participantId: string; owedAmountMinor: number }> }
  | { mode: 'percentage'; participants: Array<{ participantId: string; percentageBps: number }> };

export type PersistedExpense = {
  expenseId: string;
  description: string;
  currency: string;
  totalAmountMinor: number;
  expenseDate: string;
  createdAt: string;
  payers: Array<{ participantId: string; paidAmountMinor: number }>;
  split: PersistedExpenseSplit;
  splitLabel: string;
};

export type PersistedParticipant = {
  id: string;
  displayName: string;
  icon?: string | null;
};

export type PersistedLedger = {
  id: string;
  title: string;
  organizerName: string;
  defaultCurrency: string;
  organizerParticipantId: string;
  participants: PersistedParticipant[];
  expenses: PersistedExpense[];
};

export type LedgerPersistenceAdapter = {
  loadLedgers: (dbName: string) => Promise<PersistedLedger[]>;
  saveLedgers: (dbName: string, ledgers: PersistedLedger[]) => Promise<void>;
  clearLedgers: (dbName: string) => Promise<void>;
};

export function clonePersistedLedgers(ledgers: PersistedLedger[]): PersistedLedger[] {
  return JSON.parse(JSON.stringify(ledgers)) as PersistedLedger[];
}
