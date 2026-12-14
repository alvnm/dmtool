import assert from 'node:assert/strict';
import test from 'node:test';
import ts from 'typescript';
import { readFile } from 'node:fs/promises';

// Mismo patrón que tests/books.test.mjs: compilar el módulo TS para poder
// probarlo con node --test sin un loader de TypeScript.
const source = await readFile(new URL('../src/lib/homebrew.ts', import.meta.url), 'utf8');
const transpiled = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 },
}).outputText;
const hb = await import(`data:text/javascript;base64,${Buffer.from(transpiled).toString('base64')}`);

const {
  HOMEBREW_KINDS,
  HOMEBREW_TEMPLATES,
  buildHomebrewPack,
  defaultFields,
  homebrewToItem,
  homebrewToMonster,
  homebrewToSpell,
  normalizeFields,
  normalizeHomebrewEntry,
  parseHomebrewPack,
  parseNamedLines,
  rowToHomebrewEntry,
} = hb;

const entry = (kind, fields = {}, extra = {}) => ({
  id: `hb-${kind}`,
  kind,
  name: 'Prueba',
  summary: '',
  fields,
  tags: [],
  created_at: '2026-01-01T00:00:00.000Z',
  updated_at: '2026-01-01T00:00:00.000Z',
  ...extra,
});

test('cada tipo de contenido tiene plantilla con valores por defecto', () => {
  for (const kind of HOMEBREW_KINDS) {
    const template = HOMEBREW_TEMPLATES[kind];
    assert.ok(template.fields.length > 0, kind);
    const fields = defaultFields(kind);
    for (const field of template.fields) {
      assert.ok(field.key in fields, `${kind}.${field.key}`);
    }
    assert.deepEqual(normalizeFields(kind, {}), fields);
  }
});

test('los campos se acotan y descartan los desconocidos', () => {
  const fields = normalizeFields('monster', { hp_max: 'abc', ac: 99, size: 'Enorme', sobra: 1 });
  assert.equal(fields.ac, 40); // máximo de la plantilla
  assert.equal(fields.hp_max, 10); // valor por defecto ante texto
  assert.equal(fields.size, 'Enorme');
  assert.equal('sobra' in fields, false);
});

test('rechaza entradas sin nombre o con tipo desconocido', () => {
  assert.equal(normalizeHomebrewEntry({ kind: 'monster', name: '  ' }), null);
  assert.equal(normalizeHomebrewEntry({ kind: 'ritual', name: 'Algo' }), null);
  const ok = normalizeHomebrewEntry({ kind: 'rule', name: 'Regla casera' });
  assert.equal(ok.kind, 'rule');
  assert.ok(ok.id);
});

test('convierte a monstruo, objeto y conjuro de los módulos', () => {
  const monster = homebrewToMonster(normalizeHomebrewEntry(entry('monster', {
    ac: 17, hp_max: 90, cr: '5', str: 18,
    traits: 'Resistente: mitad de daño\nInmune: fuego',
  })));
  assert.equal(monster.ac, 17);
  assert.equal(monster.hp_max, 90);
  assert.equal(monster.stats.str, 18);
  assert.equal(monster.isCustom, true);
  assert.deepEqual(monster.traits, [
    { name: 'Resistente', desc: 'mitad de daño' },
    { name: 'Inmune', desc: 'fuego' },
  ]);

  const item = homebrewToItem(normalizeHomebrewEntry(entry('item', {
    type: 'Anillo', rarity: 'Raro', value_gp: 500,
  })));
  assert.equal(item.type, 'Anillo');
  assert.equal(item.rarity, 'Raro');
  assert.equal(item.assigned_to, 'Bolsa General');

  const spell = homebrewToSpell(normalizeHomebrewEntry(entry('spell', {
    level: 3, classes: 'Mago, Brujo', school: 'Ilusión',
  })));
  assert.equal(spell.level, 3);
  assert.equal(spell.school, 'Ilusión');
  assert.deepEqual(spell.classes, ['Mago', 'Brujo']);
});

test('parseNamedLines tolera líneas sin descripción', () => {
  assert.deepEqual(parseNamedLines('Solo nombre\n\nOtra: con texto'), [
    { name: 'Solo nombre', desc: '' },
    { name: 'Otra', desc: 'con texto' },
  ]);
  assert.deepEqual(parseNamedLines(undefined), []);
});

test('el pack de Homebrew se exporta y se vuelve a leer', () => {
  const raw = buildHomebrewPack([entry('rule', { rule: 'Curación rápida' })]);
  const parsed = parseHomebrewPack(JSON.stringify(raw));
  assert.equal(parsed.length, 1);
  assert.equal(parsed[0].fields.rule, 'Curación rápida');
  assert.throws(() => parseHomebrewPack('{"format":"otra"}'), /pack de Homebrew/);
  assert.throws(() => parseHomebrewPack('no-json'), /JSON/);
});

test('las filas de Supabase se leen por client_id', () => {
  const row = rowToHomebrewEntry({
    id: 'uuid-1',
    client_id: 'hb-1',
    kind: 'class',
    name: 'Brujo de ceniza',
    fields: { hit_die: 'd8' },
    tags: ['oscuro'],
  });
  assert.equal(row.id, 'hb-1');
  assert.equal(row.name, 'Brujo de ceniza');
  assert.deepEqual(row.tags, ['oscuro']);
});
