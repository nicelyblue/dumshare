import * as SQLite from 'expo-sqlite';
import type {
  LedgerPersistenceAdapter,
  PersistedExpense,
  PersistedExpenseSplit,
  PersistedLedger,
} from './ledgerPersistenceTypes';

type LedgerRow = {
  id: string;
  title: string;
  organizer_name: string;
  default_currency: string;
  organizer_participant_id: string;
  sort_order: number;
};

type ParticipantRow = {
  id: string;
  ledger_id: string;
  display_name: string;
  icon: string | null;
  sort_order: number;
};

type ExpenseRow = {
  expense_id: string;
  ledger_id: string;
  description: string;
  currency: string;
  total_amount_minor: number;
  expense_date: string;
  created_at: string;
  payers_json: string;
  split_json: string;
  split_label: string;
  sort_order: number;
};

const openDbPromises = new Map<string, Promise<SQLite.SQLiteDatabase>>();

function toSqliteFilename(dbName: string): string {
  const sanitized = dbName.trim().replace(/[^a-zA-Z0-9._-]/g, '_') || 'dumshare';
  return sanitized.endsWith('.db') ? sanitized : `${sanitized}.db`;
}

async function getDatabase(dbName: string): Promise<SQLite.SQLiteDatabase> {
  const fileName = toSqliteFilename(dbName);
  const existing = openDbPromises.get(fileName);
  if (existing) {
    return existing;
  }

  const initPromise = (async () => {
    const db = await SQLite.openDatabaseAsync(fileName);
    await db.execAsync(`
      PRAGMA journal_mode = WAL;
      PRAGMA foreign_keys = ON;

      CREATE TABLE IF NOT EXISTS ledgers (
        id TEXT PRIMARY KEY NOT NULL,
        title TEXT NOT NULL,
        organizer_name TEXT NOT NULL,
        default_currency TEXT NOT NULL,
        organizer_participant_id TEXT NOT NULL,
        sort_order INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS participants (
        id TEXT PRIMARY KEY NOT NULL,
        ledger_id TEXT NOT NULL REFERENCES ledgers(id) ON DELETE CASCADE,
        display_name TEXT NOT NULL,
        icon TEXT,
        sort_order INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS expenses (
        expense_id TEXT PRIMARY KEY NOT NULL,
        ledger_id TEXT NOT NULL REFERENCES ledgers(id) ON DELETE CASCADE,
        description TEXT NOT NULL,
        currency TEXT NOT NULL,
        total_amount_minor INTEGER NOT NULL,
        expense_date TEXT NOT NULL,
        created_at TEXT NOT NULL,
        payers_json TEXT NOT NULL,
        split_json TEXT NOT NULL,
        split_label TEXT NOT NULL,
        sort_order INTEGER NOT NULL
      );
    `);
    return db;
  })().catch((error) => {
    openDbPromises.delete(fileName);
    throw error;
  });

  openDbPromises.set(fileName, initPromise);
  return initPromise;
}

const nativeSqliteAdapter: LedgerPersistenceAdapter = {
  async loadLedgers(dbName: string): Promise<PersistedLedger[]> {
    const db = await getDatabase(dbName);
    const [ledgerRows, participantRows, expenseRows] = await Promise.all([
      db.getAllAsync<LedgerRow>('SELECT * FROM ledgers ORDER BY sort_order ASC'),
      db.getAllAsync<ParticipantRow>('SELECT * FROM participants ORDER BY sort_order ASC'),
      db.getAllAsync<ExpenseRow>('SELECT * FROM expenses ORDER BY sort_order ASC'),
    ]);

    const participantsByLedger = new Map<string, PersistedLedger['participants']>();
    for (const row of participantRows) {
      const list = participantsByLedger.get(row.ledger_id) ?? [];
      list.push({
        id: row.id,
        displayName: row.display_name,
        icon: row.icon ?? undefined,
      });
      participantsByLedger.set(row.ledger_id, list);
    }

    const expensesByLedger = new Map<string, PersistedExpense[]>();
    for (const row of expenseRows) {
      const list = expensesByLedger.get(row.ledger_id) ?? [];
      list.push({
        expenseId: row.expense_id,
        description: row.description,
        currency: row.currency,
        totalAmountMinor: row.total_amount_minor,
        expenseDate: row.expense_date,
        createdAt: row.created_at,
        payers: JSON.parse(row.payers_json) as PersistedExpense['payers'],
        split: JSON.parse(row.split_json) as PersistedExpenseSplit,
        splitLabel: row.split_label,
      });
      expensesByLedger.set(row.ledger_id, list);
    }

    return ledgerRows.map((row) => ({
      id: row.id,
      title: row.title,
      organizerName: row.organizer_name,
      defaultCurrency: row.default_currency,
      organizerParticipantId: row.organizer_participant_id,
      participants: participantsByLedger.get(row.id) ?? [],
      expenses: expensesByLedger.get(row.id) ?? [],
    }));
  },

  async saveLedgers(dbName: string, ledgers: PersistedLedger[]): Promise<void> {
    const db = await getDatabase(dbName);
    await db.withExclusiveTransactionAsync(async (txn) => {
      await txn.execAsync('DELETE FROM expenses; DELETE FROM participants; DELETE FROM ledgers;');

      for (let ledgerIndex = 0; ledgerIndex < ledgers.length; ledgerIndex += 1) {
        const ledger = ledgers[ledgerIndex];
        await txn.runAsync(
          `INSERT INTO ledgers (id, title, organizer_name, default_currency, organizer_participant_id, sort_order)
           VALUES (?, ?, ?, ?, ?, ?)`,
          ledger.id,
          ledger.title,
          ledger.organizerName,
          ledger.defaultCurrency,
          ledger.organizerParticipantId,
          ledgerIndex,
        );

        for (let participantIndex = 0; participantIndex < ledger.participants.length; participantIndex += 1) {
          const participant = ledger.participants[participantIndex];
          await txn.runAsync(
            `INSERT INTO participants (id, ledger_id, display_name, icon, sort_order)
             VALUES (?, ?, ?, ?, ?)`,
            participant.id,
            ledger.id,
            participant.displayName,
            participant.icon ?? null,
            participantIndex,
          );
        }

        for (let expenseIndex = 0; expenseIndex < ledger.expenses.length; expenseIndex += 1) {
          const expense = ledger.expenses[expenseIndex];
          await txn.runAsync(
            `INSERT INTO expenses (
               expense_id, ledger_id, description, currency, total_amount_minor,
               expense_date, created_at, payers_json, split_json, split_label, sort_order
             ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            expense.expenseId,
            ledger.id,
            expense.description,
            expense.currency,
            expense.totalAmountMinor,
            expense.expenseDate,
            expense.createdAt,
            JSON.stringify(expense.payers),
            JSON.stringify(expense.split),
            expense.splitLabel,
            expenseIndex,
          );
        }
      }
    });
  },

  async clearLedgers(dbName: string): Promise<void> {
    const db = await getDatabase(dbName);
    await db.withExclusiveTransactionAsync(async (txn) => {
      await txn.execAsync('DELETE FROM expenses; DELETE FROM participants; DELETE FROM ledgers;');
    });
  },
};

let activeAdapter: LedgerPersistenceAdapter = nativeSqliteAdapter;

export function getLedgerPersistenceAdapter(): LedgerPersistenceAdapter {
  return activeAdapter;
}

export function setLedgerPersistenceAdapter(adapter: LedgerPersistenceAdapter): void {
  activeAdapter = adapter;
}

export function resetLedgerPersistenceAdapter(): void {
  activeAdapter = nativeSqliteAdapter;
}
