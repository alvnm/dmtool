import assert from 'node:assert/strict';
import test from 'node:test';
import {
  hasAllowedEmailDomain,
  isEmail,
  isIntInRange,
  isPlainObject,
  isText,
  isUuid,
  pick,
} from './validate.ts';
import {
  escapeAttribute,
  escapeForJsString,
  escapeHtml,
  sanitizeText,
} from './sanitize.ts';
import { decryptField, decryptJSON, encryptField, encryptJSON, isEncrypted } from './crypto.ts';
import { checkUpload, MAX_UPLOAD_BYTES } from './uploads.ts';
import { consume, peek, reset } from './rateLimit.ts';

test('validate: email, domain, uuid, text, int and pick whitelist', () => {
  assert.equal(isEmail('dm@gmail.com'), true);
  assert.equal(isEmail('invalid-email'), false);
  assert.equal(hasAllowedEmailDomain('DM@Proton.Me'), true);
  assert.equal(hasAllowedEmailDomain('dm@evil.example'), false);

  assert.equal(isUuid('550e8400-e29b-41d4-a716-446655440000'), true);
  assert.equal(isUuid('not-a-uuid'), false);

  assert.equal(isText('Hola', { min: 1, max: 10 }), true);
  assert.equal(isText('', { min: 1, max: 10 }), false);
  assert.equal(isText('a\x00b', { min: 3, max: 10 }), false);

  assert.equal(isIntInRange(5, 1, 10), true);
  assert.equal(isIntInRange(5.5, 1, 10), false);
  assert.equal(isPlainObject({ a: 1 }), true);
  assert.equal(isPlainObject([1, 2]), false);
  assert.equal(isPlainObject(null), false);

  const safe = pick(
    { title: 'Nota', id: 'forged', dm_user_id: 'forged-user' },
    ['title']
  );
  assert.deepEqual(safe, { title: 'Nota' });
});

test('sanitize: escapes HTML, attributes, JS strings and normalizes text', () => {
  assert.equal(escapeHtml('<script>"x"</script>'), '&lt;script&gt;&quot;x&quot;&lt;/script&gt;');
  assert.equal(escapeAttribute('line1\nline2"'), 'line1 line2&quot;');
  assert.equal(escapeForJsString('</script>\n'), '\\u003c/script\\u003e\\n');
  assert.equal(sanitizeText('  hola\x00   mundo\r\n ', 20), 'hola  mundo');
});

test('crypto: AES-256-GCM round-trip, idempotency, and tamper detection', () => {
  const cipher = encryptField('Secreto del dragón');
  assert.equal(isEncrypted(cipher), true);
  assert.equal(encryptField(cipher), cipher);
  assert.equal(decryptField(cipher), 'Secreto del dragón');
  assert.equal(decryptField('texto plano heredado'), 'texto plano heredado');

  const tampered = `${cipher.slice(0, -2)}AA`;
  assert.throws(() => decryptField(tampered));
  assert.throws(() => decryptField('enc:v1:invalido'));

  const jsonCipher = encryptJSON({ gold: 42, ok: true });
  assert.deepEqual(decryptJSON(jsonCipher), { gold: 42, ok: true });
  assert.equal(decryptJSON(tampered), null);
});

test('uploads: enforces magic bytes, webp header, filename and size', () => {
  const pngBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const okPng = checkUpload({
    declaredType: 'image/png',
    filename: 'mapa.png',
    size: pngBytes.length,
    bytes: pngBytes,
  });
  assert.equal(okPng.ok, true);
  if (okPng.ok) {
    assert.equal(okPng.ext, 'png');
    assert.match(okPng.safeName, /^[a-f0-9]{32}\.png$/);
  }

  const webpBytes = new Uint8Array([
    0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50,
  ]);
  assert.equal(
    checkUpload({ declaredType: 'image/webp', filename: 'img.webp', size: 12, bytes: webpBytes }).ok,
    true
  );

  // RIFF WAVE must be rejected when declared as image/webp.
  const wavBytes = new Uint8Array([
    0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x41, 0x56, 0x45,
  ]);
  assert.equal(
    checkUpload({ declaredType: 'image/webp', filename: 'fake.webp', size: 12, bytes: wavBytes }).ok,
    false
  );

  assert.equal(
    checkUpload({ declaredType: 'image/png', filename: '../evil.png', size: 8, bytes: pngBytes }).ok,
    false
  );
  assert.equal(
    checkUpload({ declaredType: 'image/png', filename: 'big.png', size: MAX_UPLOAD_BYTES + 1, bytes: pngBytes }).ok,
    false
  );
});

test('rateLimit: blocks after limit and resets cleanly', () => {
  const key = `test-bucket-${Date.now()}`;
  const policy = { limit: 2, windowMs: 60_000 };

  assert.equal(consume(key, policy).allowed, true);
  assert.equal(consume(key, policy).remaining, 0);
  const blocked = consume(key, policy);
  assert.equal(blocked.allowed, false);
  assert.ok(blocked.retryAfter >= 1);
  assert.equal(peek(key, policy).allowed, false);

  reset(key);
  assert.equal(peek(key, policy).remaining, 2);
});
