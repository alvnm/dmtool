import assert from 'node:assert/strict';
import test from 'node:test';
import { encryptField } from './security/crypto.ts';
import { decodeNoteRows } from './notes.ts';

test('decodeNoteRows decrypts valid rows and isolates corrupted ciphertext', () => {
  const validCipher = encryptField('El gremio se reúne en la cripta.');
  const { notes, failedCount } = decodeNoteRows([
    {
      id: 'n1',
      campaign_id: 'c1',
      title: 'Pista <secreta>',
      content: validCipher,
      category: 'Lore',
      pinned: true,
      updated_at: '2026-12-15T10:00:00Z',
    },
    {
      id: 'n2',
      campaign_id: 'c1',
      title: 'Nota corrupta',
      content: 'enc:v1:invalid:payload:here',
      category: 'General',
      pinned: false,
      updated_at: '2026-12-15T09:00:00Z',
    },
  ]);

  assert.equal(failedCount, 1);
  assert.equal(notes.length, 2);
  assert.equal(notes[0].content, 'El gremio se reúne en la cripta.');
  assert.equal(notes[0].title_html, 'Pista &lt;secreta&gt;');
  assert.equal(notes[0].decrypt_error, undefined);

  assert.equal(notes[1].content, '');
  assert.equal(notes[1].decrypt_error, true);
});
