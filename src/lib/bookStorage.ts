export interface StoredBookSummary {
  id: string;
  name: string;
  size: number;
  addedAt: string;
}

interface StoredBook extends StoredBookSummary {
  blob: Blob;
}

const DATABASE_NAME = 'dm-companion-books';
const DATABASE_VERSION = 1;
const STORE_NAME = 'books';

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('El almacenamiento local de libros no está disponible en este navegador.'));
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
    request.onerror = () => reject(request.error ?? new Error('No se pudo abrir la biblioteca local.'));
  });
}

export async function listStoredBooks(): Promise<StoredBookSummary[]> {
  const database = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, 'readonly');
    const request = transaction.objectStore(STORE_NAME).getAll();
    request.onsuccess = () => {
      resolve(
        (request.result as StoredBook[])
          .map(({ id, name, size, addedAt }) => ({ id, name, size, addedAt }))
          .sort((a, b) => a.name.localeCompare(b.name)),
      );
    };
    request.onerror = () => reject(request.error ?? new Error('No se pudieron leer los libros guardados.'));
    transaction.oncomplete = () => database.close();
    transaction.onerror = () => database.close();
  });
}

export async function saveStoredBook(file: File): Promise<StoredBookSummary> {
  const database = await openDatabase();
  const book: StoredBook = {
    id: crypto.randomUUID(),
    name: file.name,
    size: file.size,
    addedAt: new Date().toISOString(),
    blob: new Blob([file], { type: 'application/pdf' }),
  };

  return new Promise((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, 'readwrite');
    transaction.objectStore(STORE_NAME).put(book);
    transaction.oncomplete = () => {
      database.close();
      const { id, name, size, addedAt } = book;
      resolve({ id, name, size, addedAt });
    };
    transaction.onerror = () => {
      database.close();
      reject(transaction.error ?? new Error('No se pudo guardar el libro.'));
    };
    transaction.onabort = () => {
      database.close();
      reject(transaction.error ?? new Error('Se canceló el guardado del libro.'));
    };
  });
}

export async function getStoredBook(id: string): Promise<Blob | null> {
  const database = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, 'readonly');
    const request = transaction.objectStore(STORE_NAME).get(id);
    request.onsuccess = () => resolve((request.result as StoredBook | undefined)?.blob ?? null);
    request.onerror = () => reject(request.error ?? new Error('No se pudo abrir el libro.'));
    transaction.oncomplete = () => database.close();
    transaction.onerror = () => database.close();
  });
}

export async function deleteStoredBook(id: string): Promise<void> {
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
      reject(transaction.error ?? new Error('No se pudo eliminar el libro.'));
    };
    transaction.onabort = () => {
      database.close();
      reject(transaction.error ?? new Error('Se canceló la eliminación.'));
    };
  });
}
