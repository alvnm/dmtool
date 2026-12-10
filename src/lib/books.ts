export interface BookFileMetadata {
  name: string;
  type: string;
  size: number;
}

export type BookFileValidationError = 'invalid-type' | 'empty' | 'too-large';

export const MAX_BOOK_FILE_BYTES = 100 * 1024 * 1024;

export interface DefaultBook {
  id: string;
  title: string;
  edition: string;
  url: string;
  source: string;
}

/** Biblioteca predeterminada en Drive, compartida con los usuarios de la app. */
export const DEFAULT_BOOKS: DefaultBook[] = [
  {
    id: 'drive-shared-library',
    title: 'Biblioteca de D&D en Google Drive',
    edition: '3E / 3.5E · 4ta · 5ta · 5.5E',
    url: 'https://drive.google.com/embeddedfolderview?id=1nOvrMp_12WS0SOxtbLuo-AAL7YgMV19N#list',
    source: 'https://drive.google.com/drive/folders/1nOvrMp_12WS0SOxtbLuo-AAL7YgMV19N',
  },
];

export async function hasPdfSignature(file: Pick<Blob, 'slice'>): Promise<boolean> {
  return (await file.slice(0, 5).text()) === '%PDF-';
}

export function validateBookFile(file: BookFileMetadata): BookFileValidationError | null {
  if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
    return 'invalid-type';
  }
  if (file.size <= 0) return 'empty';
  if (file.size > MAX_BOOK_FILE_BYTES) return 'too-large';
  return null;
}
