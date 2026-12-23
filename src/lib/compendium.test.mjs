import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { mergeById, unionById } from './compendium.ts';

test('mergeById prioritizes base entries and deduplicates normalized names', () => {
  const custom = [{ id: 'mon-1', name: 'Dragón Rojo' }];
  const srd = [
    { id: 'srd-1', name: 'dragon rojo' },
    { id: 'srd-2', name: 'Goblin' },
  ];

  const merged = mergeById(custom, srd);
  assert.deepEqual(merged, [
    { id: 'mon-1', name: 'Dragón Rojo' },
    { id: 'srd-2', name: 'Goblin' },
  ]);
});

test('unionById allows duplicate names with different ids', () => {
  const base = [{ id: 'c1', name: 'Goblin' }];
  const extra = [
    { id: 'c1', name: 'Goblin' },
    { id: 'c2', name: 'Goblin' },
  ];

  assert.deepEqual(unionById(base, extra), [
    { id: 'c1', name: 'Goblin' },
    { id: 'c2', name: 'Goblin' },
  ]);
});

test('layout loads woff2 fonts and service worker caches /api/compendium', () => {
  const layoutSource = readFileSync(new URL('../app/layout.tsx', import.meta.url), 'utf8');
  assert.match(layoutSource, /Inter-Regular\.woff2/);
  assert.match(layoutSource, /Inter-Bold\.woff2/);
  assert.match(layoutSource, /Cinzel-Bold\.woff2/);
  assert.doesNotMatch(layoutSource, /\.ttf/);

  const swSource = readFileSync(new URL('../../public/sw.js', import.meta.url), 'utf8');
  assert.match(swSource, /\/api\/compendium/);
  assert.match(swSource, /dm-companion-v2/);
});
