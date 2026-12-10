import assert from 'node:assert/strict';
import test from 'node:test';
import ts from 'typescript';
import { readFile } from 'node:fs/promises';

const source = await readFile(new URL('../src/lib/books.ts', import.meta.url), 'utf8');
const transpiled = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 },
}).outputText;
const booksModule = await import(`data:text/javascript;base64,${Buffer.from(transpiled).toString('base64')}`);

test('presenta las ediciones del Drive como carpetas predeterminadas', () => {
  assert.equal(booksModule.DRIVE_BOOK_ROOT.name, 'DnD Libros');
  assert.deepEqual(
    booksModule.DRIVE_BOOK_ROOT.children.map(folder => folder.name),
    ['3E y 3.5E', '4ta Edición', '5.5 E', '5ta Edicion'],
  );
});

test('permite resolver la carpeta Escenciales como ruta de navegación interna en Drive', () => {
  const path = booksModule.findDriveFolderPath('1_5Bt2CSk9XuJJI85zlaE5Hc-7rZCV770');
  assert.deepEqual(path.map(folder => folder.name), ['DnD Libros', '5ta Edicion', 'Escenciales']);
  assert.equal(
    booksModule.driveFolderUrl('1_5Bt2CSk9XuJJI85zlaE5Hc-7rZCV770'),
    'https://drive.google.com/embeddedfolderview?id=1_5Bt2CSk9XuJJI85zlaE5Hc-7rZCV770#list',
  );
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
