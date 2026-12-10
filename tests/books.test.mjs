import assert from 'node:assert/strict';
import test from 'node:test';
import ts from 'typescript';
import { readFile } from 'node:fs/promises';

const source = await readFile(new URL('../src/lib/books.ts', import.meta.url), 'utf8');
const transpiled = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 },
}).outputText;
const booksModule = await import(`data:text/javascript;base64,${Buffer.from(transpiled).toString('base64')}`);

test('la biblioteca ofrece por defecto los SRD oficiales en español', () => {
  assert.ok(booksModule, 'debe existir el módulo de la biblioteca');
  const ids = booksModule.DEFAULT_BOOKS.map(book => book.id);
  assert.deepEqual(ids, ['srd-5-2-1-es', 'srd-5-1-es']);
  for (const book of booksModule.DEFAULT_BOOKS) {
    assert.match(book.url, /^https:\/\/media\.dndbeyond\.com\/.*\.pdf$/);
    assert.equal(book.license, 'CC BY 4.0');
  }
});

test('acepta solo PDFs no vacíos de hasta el límite local', () => {
  assert.ok(booksModule, 'debe existir el módulo de la biblioteca');
  assert.equal(booksModule.validateBookFile({ name: 'manual.pdf', type: 'application/pdf', size: 512 }), null);
  assert.equal(booksModule.validateBookFile({ name: 'manual.txt', type: 'text/plain', size: 512 }), 'invalid-type');
  assert.equal(booksModule.validateBookFile({ name: 'manual.pdf', type: 'application/pdf', size: 0 }), 'empty');
  assert.equal(
    booksModule.validateBookFile({ name: 'manual.pdf', type: 'application/pdf', size: booksModule.MAX_BOOK_FILE_BYTES + 1 }),
    'too-large',
  );
});

test('verifica la firma PDF real antes de guardar el archivo', async () => {
  assert.ok(booksModule, 'debe existir el módulo de la biblioteca');
  assert.equal(await booksModule.hasPdfSignature(new Blob(['%PDF-1.7\n'])), true);
  assert.equal(await booksModule.hasPdfSignature(new Blob(['<html>no es un PDF</html>'])), false);
});
