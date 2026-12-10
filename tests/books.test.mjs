import assert from 'node:assert/strict';
import test from 'node:test';
import ts from 'typescript';
import { readFile } from 'node:fs/promises';

const source = await readFile(new URL('../src/lib/books.ts', import.meta.url), 'utf8');
const transpiled = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 },
}).outputText;
const booksModule = await import(`data:text/javascript;base64,${Buffer.from(transpiled).toString('base64')}`);

test('la biblioteca usa como fuente predeterminada la carpeta compartida de Drive', () => {
  assert.equal(booksModule.DEFAULT_BOOKS.length, 1);
  const [book] = booksModule.DEFAULT_BOOKS;
  assert.equal(book.id, 'drive-shared-library');
  assert.match(book.url, /^https:\/\/drive\.google\.com\/embeddedfolderview\?/);
  assert.match(book.url, /1nOvrMp_12WS0SOxtbLuo-AAL7YgMV19N/);
  assert.doesNotMatch(book.url, /dndbeyond\.com/i);
  assert.doesNotMatch(book.url, /media\.dndbeyond\.com/i);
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
