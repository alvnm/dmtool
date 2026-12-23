export type CompendiumKind = 'monsters' | 'spells' | 'items';

interface StoredCompendiumEntry<T = unknown> {
  kind: CompendiumKind;
  data: T[];
  updatedAt: string;
}

const DATABASE_NAME = 'dm-companion-compendium';
const DATABASE_VERSION = 1;
const STORE_NAME = 'entries';

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB no está disponible en este entorno.'));
      return;
    }

    const request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(STORE_NAME)) {
        database.createObjectStore(STORE_NAME, { keyPath: 'kind' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('No se pudo abrir la caché de compendio.'));
  });
}

export async function getCachedCompendium<T>(kind: CompendiumKind): Promise<T[] | null> {
  if (typeof indexedDB === 'undefined') return null;
  try {
    const database = await openDatabase();
    return await new Promise<T[] | null>(resolve => {
      const transaction = database.transaction(STORE_NAME, 'readonly');
      const request = transaction.objectStore(STORE_NAME).get(kind);
      request.onsuccess = () => {
        const entry = request.result as StoredCompendiumEntry<T> | undefined;
        resolve(Array.isArray(entry?.data) ? entry.data : null);
      };
      request.onerror = () => resolve(null);
      transaction.oncomplete = () => database.close();
      transaction.onerror = () => database.close();
    });
  } catch {
    return null;
  }
}

export async function saveCachedCompendium<T>(kind: CompendiumKind, data: T[]): Promise<void> {
  if (typeof indexedDB === 'undefined') return;
  try {
    const database = await openDatabase();
    await new Promise<void>(resolve => {
      const transaction = database.transaction(STORE_NAME, 'readwrite');
      const record: StoredCompendiumEntry<T> = {
        kind,
        data,
        updatedAt: new Date().toISOString(),
      };
      transaction.objectStore(STORE_NAME).put(record);
      transaction.oncomplete = () => {
        database.close();
        resolve();
      };
      transaction.onerror = () => {
        database.close();
        resolve();
      };
      transaction.onabort = () => {
        database.close();
        resolve();
      };
    });
  } catch {
    // Almacenamiento bloqueado (modo privado): la app sigue con el fetch en memoria.
  }
}
