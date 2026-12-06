import assert from 'node:assert/strict';
import test from 'node:test';
import { buildAssigneeOptions } from './assigneeOptions.ts';

test('offers character names and keeps existing custom assignments selectable', () => {
  assert.deepEqual(
    buildAssigneeOptions(
      ['Bolsa General', 'Valerius', 'Lyra'],
      ['Botín · Cripta', 'Lyra'],
      'Valerius',
    ),
    ['Bolsa General', 'Valerius', 'Lyra', 'Botín · Cripta'],
  );
});
