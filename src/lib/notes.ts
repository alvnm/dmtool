import { decryptField } from '@/lib/security/crypto';
import { escapeHtml } from '@/lib/security/sanitize';

export interface RawNoteRow {
  id: string;
  campaign_id: string;
  title: string;
  content: string | null;
  category?: string | null;
  pinned?: boolean | null;
  updated_at?: string | null;
}

export interface DecodedNoteRow extends Omit<RawNoteRow, 'content'> {
  content: string;
  title_html: string;
  decrypt_error?: boolean;
}

/**
 * Descifra una lista de notas de forma resiliente: si una fila tiene texto
 * cifrado corrupto o firmado con otra clave, la marca con `decrypt_error: true`
 * y devuelve `content: ''` en lugar de tumbar todo `GET /api/notes`.
 */
export function decodeNoteRows(rows: readonly RawNoteRow[]): {
  notes: DecodedNoteRow[];
  failedCount: number;
} {
  let failedCount = 0;
  const notes = rows.map((row): DecodedNoteRow => {
    let content = '';
    let decryptError = false;
    try {
      content = decryptField(row.content ?? '');
    } catch {
      failedCount += 1;
      decryptError = true;
    }

    return {
      ...row,
      content,
      title_html: escapeHtml(row.title),
      ...(decryptError ? { decrypt_error: true } : {}),
    };
  });

  return { notes, failedCount };
}
