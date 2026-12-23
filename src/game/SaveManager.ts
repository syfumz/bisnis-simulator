import type { SaveDataV1 } from './types';

const DB_NAME = 'kota_niaga_3d_db';
const DB_VERSION = 1;
const STORE_NAME = 'saves';
const SLOT_KEY = 'autosave_slot_1';

/**
 * IndexedDB SaveManager — foundation wired cleanly for Stage 5 full save/load
 * while keeping zero runtime overhead during Stage 1.
 */
export class SaveManager {
  private openDB(): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
      if (typeof indexedDB === 'undefined') {
        reject(new Error('IndexedDB tidak tersedia pada peramban ini.'));
        return;
      }
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error ?? new Error('Gagal membuka IndexedDB.'));
    });
  }

  async save(data: SaveDataV1): Promise<void> {
    const db = await this.openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(data, SLOT_KEY);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        reject(tx.error ?? new Error('Gagal menyimpan progres.'));
      };
    });
  }

  async load(): Promise<SaveDataV1 | null> {
    const db = await this.openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(SLOT_KEY);
      req.onsuccess = () => {
        db.close();
        resolve((req.result as SaveDataV1 | undefined) ?? null);
      };
      req.onerror = () => {
        db.close();
        reject(req.error ?? new Error('Gagal memuat progres.'));
      };
    });
  }
}
