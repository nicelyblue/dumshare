import { createLedgerAppService } from '../services/ledgerAppService';
import { setActiveShareId } from '../state/activeShareStore';
import { markExpenseSaved } from '../state/expenseRefreshStore';

export async function resetLocalData(confirmationToken: string): Promise<void> {
  if (confirmationToken !== 'CONFIRM_DELETE_ALL') {
    throw new Error('Delete all local app data? This will erase all shares and expenses on this device.');
  }

  await createLedgerAppService().clearAllShares();
  setActiveShareId(null);
  markExpenseSaved();
}
