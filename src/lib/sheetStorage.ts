/**
 * Almacenamiento local (IndexedDB) de las hojas de personaje adjuntas.
 *
 * Mismo patrón que `bookStorage`: los archivos no viajan en el JSON de la
 * campaña ni en localStorage (cuota pequeña); viven solo en este navegador y
 * la ficha guarda la clave `id`.
 */
export interface StoredSheet {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  blob: Blob;
}

const DATABASE_NAME = 'dm-companion-sheets';
const DATABASE_VERSION = 1;
const STORE_NAME = 'sheets';

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('El almacenamiento local de hojas no está disponible en este navegador.'));
      return;
    }

    const request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(STORE_NAME)) {
        database.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('No se pudo abrir el almacén de hojas.'));
  });
}

/** Guarda el archivo y devuelve sus datos descriptivos (sin el blob). */
export async function saveSheetFile(file: File): Promise<Omit<StoredSheet, 'blob'>> {
  const database = await openDatabase();
  const sheet: StoredSheet = {
    id: crypto.randomUUID(),
    name: file.name.slice(0, 200),
    mimeType: file.type,
    size: file.size,
    blob: new Blob([file], { type: file.type }),
  };

  return new Promise((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, 'readwrite');
    transaction.objectStore(STORE_NAME).put(sheet);
    transaction.oncomplete = () => {
      database.close();
      const { id, name, mimeType, size } = sheet;
      resolve({ id, name, mimeType, size });
    };
    transaction.onerror = () => {
      database.close();
      reject(transaction.error ?? new Error('No se pudo guardar la hoja.'));
    };
    transaction.onabort = () => {
      database.close();
      reject(transaction.error ?? new Error('Se canceló el guardado de la hoja.'));
    };
  });
}

export async function getSheetFile(id: string): Promise<Blob | null> {
  const database = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, 'readonly');
    const request = transaction.objectStore(STORE_NAME).get(id);
    request.onsuccess = () => {
      const sheet = request.result as StoredSheet | undefined;
      resolve(sheet?.blob ?? null);
    };
    request.onerror = () => reject(request.error ?? new Error('No se pudo abrir la hoja.'));
    transaction.oncomplete = () => database.close();
    transaction.onerror = () => database.close();
  });
}

/** Borra la hoja; no falla si la clave ya no existe. */
export async function deleteSheetFile(id: string): Promise<void> {
  const database = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, 'readwrite');
    transaction.objectStore(STORE_NAME).delete(id);
    transaction.oncomplete = () => {
      database.close();
      resolve();
    };
    transaction.onerror = () => {
      database.close();
      reject(transaction.error ?? new Error('No se pudo eliminar la hoja.'));
    };
  });
}
