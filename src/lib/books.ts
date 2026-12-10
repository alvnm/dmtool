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
  license: 'CC BY 4.0';
  source: string;
}

/** Referencias básicas de D&D publicadas bajo licencia Creative Commons. */
export const DEFAULT_BOOKS: DefaultBook[] = [
  {
    id: 'srd-5-2-1-es',
    title: 'Reglas básicas (SRD 5.2.1, español)',
    edition: 'Reglas 2024 / 5.5e',
    url: 'https://media.dndbeyond.com/compendium-images/srd/5.2/SP_SRD_CC_v5.2.1.pdf',
    license: 'CC BY 4.0',
    source: 'https://www.dndbeyond.com/srd',
  },
  {
    id: 'srd-5-1-es',
    title: 'Reglas básicas (SRD 5.1, español)',
    edition: 'Reglas 2014 / 5e',
    url: 'https://media.dndbeyond.com/compendium-images/srd/5.1/SRD_CC_v5.1_ES.pdf',
    license: 'CC BY 4.0',
    source: 'https://www.dndbeyond.com/srd',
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
