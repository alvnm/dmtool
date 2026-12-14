import assert from 'node:assert/strict';
import test from 'node:test';
import { filterOfficialItems } from './officialItems.ts';

const items = [
  { id: 'espada-larga', name: 'Espada larga', type: 'Arma', rarity: 'Común', weight: 3, value_gp: 15, description: '', category: 'Armas' },
  { id: 'pocion-de-curacion', name: 'Poción de curación', type: 'Poción', rarity: 'Común', weight: 0.5, value_gp: 50, description: '', category: 'Equipo de aventuras' },
  { id: 'anillo-de-proteccion', name: 'Anillo de protección', type: 'Anillo', rarity: 'Raro', weight: 0, value_gp: 0, description: '', category: 'Anillo' },
];

test('filtra el catálogo oficial por tipo', () => {
  assert.deepEqual(
    filterOfficialItems(items, '', 'Poción').map(i => i.id),
    ['pocion-de-curacion'],
  );
});

test('busca sin acentos ni mayúsculas sobre nombre y categoría', () => {
  assert.deepEqual(
    filterOfficialItems(items, 'POCION').map(i => i.id),
    ['pocion-de-curacion'],
  );
  assert.deepEqual(
    filterOfficialItems(items, 'aventuras').map(i => i.id),
    ['pocion-de-curacion'],
  );
  assert.deepEqual(filterOfficialItems(items, 'proteccion').map(i => i.id), ['anillo-de-proteccion']);
});
