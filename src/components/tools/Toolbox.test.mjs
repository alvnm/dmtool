import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const toolboxSource = readFileSync(new URL('./Toolbox.tsx', import.meta.url), 'utf8');

const classFor = (sectionStart, sectionEnd) => {
  const start = toolboxSource.indexOf(sectionStart);
  const end = toolboxSource.indexOf(sectionEnd, start);
  assert.notEqual(start, -1, `Missing section: ${sectionStart}`);
  assert.notEqual(end, -1, `Missing section end: ${sectionEnd}`);
  const section = toolboxSource.slice(start, end);
  const match = section.match(/className="([^"]*)"/);
  assert.ok(match, `Missing className in section: ${sectionStart}`);
  return match[1].split(/\s+/);
};

const expectGradientStops = (classes, from, to) => {
  assert.ok(classes.includes(from), `Expected gradient start class ${from}`);
  assert.ok(classes.includes(to), `Expected gradient end class ${to}`);
};

test('FAB uses the amber gradient stops', () => {
  const fab = toolboxSource.match(/<motion\.button[\s\S]*?className="([^"]*)"/);
  assert.ok(fab, 'Missing floating action button');
  expectGradientStops(fab[1].split(/\s+/), 'from-amber-400', 'to-amber-600');
});

test('die shortcut buttons use dungeon gradient stops', () => {
  const classes = classFor('{/* Botones rápidos de dados */}', '{/* Ventaja / Desventaja:');
  expectGradientStops(classes, 'from-dungeon-800', 'to-dungeon-950');
});

test('notation shortcut buttons use warm dark gradient stops', () => {
  const classes = classFor("{QUICK_ROLLS.map(n => (", '{/* Resultado destacado */}');
  expectGradientStops(classes, 'from-amber-950', 'to-dungeon-950');
});
