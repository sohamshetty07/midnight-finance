/**
 * IndexedDB offline transaction synchronisation utilities (British English).
 * Manages local caching of transaction logs when internet connection is lost.
 */

const DB_NAME = 'finances-offline-db';
const DB_VERSION = 1;
const STORE_NAME = 'offlineTransactions';

export interface OfflineTransaction {
  amount: number;
  category: string;
  paymentMethod: 'UPI' | 'Cash';
  note?: string;
  splits?: Array<{ category: string; amount: number }>;
  date: string;
  id?: number;
}

/**
 * Initialises and opens the IndexedDB instance.
 */
export function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined') {
      reject(new Error('IndexedDB is only available in the browser context.'));
      return;
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onerror = () => {
      console.error('Failed to open offline database.');
      reject(request.error);
    };

    request.onsuccess = () => {
      resolve(request.result);
    };

    request.onupgradeneeded = (event: IDBVersionChangeEvent) => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id', autoIncrement: true });
      }
    };
  });
}

/**
 * Saves a transaction log to the offline IndexedDB store.
 */
export async function saveOfflineTransaction(tx: Omit<OfflineTransaction, 'id'>): Promise<number> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction([STORE_NAME], 'readwrite');
    const store = transaction.objectStore(STORE_NAME);
    const request = store.add(tx);

    request.onsuccess = () => {
      resolve(request.result as number);
    };

    request.onerror = () => {
      reject(request.error);
    };
  });
}

/**
 * Retrieves all queued offline transactions from IndexedDB.
 */
export async function getOfflineTransactions(): Promise<OfflineTransaction[]> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction([STORE_NAME], 'readonly');
    const store = transaction.objectStore(STORE_NAME);
    const request = store.getAll();

    request.onsuccess = () => {
      resolve(request.result || []);
    };

    request.onerror = () => {
      reject(request.error);
    };
  });
}

/**
 * Clears the offline transaction store.
 */
export async function clearOfflineTransactions(): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction([STORE_NAME], 'readwrite');
    const store = transaction.objectStore(STORE_NAME);
    const request = store.clear();

    request.onsuccess = () => {
      resolve();
    };

    request.onerror = () => {
      reject(request.error);
    };
  });
}

/**
 * Synchronises offline transactions to the remote MongoDB database.
 * Sends sequentially and clears the offline queue only upon successful sync.
 */
export async function syncOfflineTransactions(): Promise<{ success: boolean; count: number }> {
  try {
    const offlineTxList = await getOfflineTransactions();
    if (offlineTxList.length === 0) {
      return { success: true, count: 0 };
    }

    console.log(`Attempting to synchronise ${offlineTxList.length} offline transaction logs...`);
    let syncedCount = 0;

    for (const tx of offlineTxList) {
      // Strip local ID key before sending to API
      const { id, ...payload } = tx;

      const response = await fetch('/api/transactions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        throw new Error(`Sync failed for transaction: ${tx.note || tx.category}`);
      }

      syncedCount++;
    }

    // Success: clear local cache
    await clearOfflineTransactions();
    console.log(`Successfully synchronised ${syncedCount} transaction logs with MongoDB.`);
    return { success: true, count: syncedCount };
  } catch (error) {
    console.error('Offline transaction synchronisation failed:', error);
    return { success: false, count: 0 };
  }
}
