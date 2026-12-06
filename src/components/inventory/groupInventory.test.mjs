import assert from 'node:assert/strict';
import test from 'node:test';
import { groupInventoryByAssignee } from './groupInventory.ts';

const item = (id, assigned_to) => ({
  id,
  name: id,
  type: 'General',
  rarity: 'Común',
  weight: 1,
  value_gp: 1,
  assigned_to,
  description: '',
});

test('groups inventory items by assignee and follows party order', () => {
  const groups = groupInventoryByAssignee(
    [item('potion', 'Lyra'), item('rope', 'Bolsa General'), item('ring', 'Borin'), item('map', 'Lyra')],
    ['Bolsa General', 'Borin', 'Lyra'],
  );

  assert.deepEqual(groups, [
    ['Bolsa General', [item('rope', 'Bolsa General')]],
    ['Borin', [item('ring', 'Borin')]],
    ['Lyra', [item('potion', 'Lyra'), item('map', 'Lyra')]],
  ]);
});

test('keeps items with unlisted assignees after known characters', () => {
  const groups = groupInventoryByAssignee(
    [item('scroll', 'Botín · Cripta'), item('sword', 'Borin')],
    ['Bolsa General', 'Borin'],
  );

  assert.deepEqual(groups.map(([assignee]) => assignee), ['Borin', 'Botín · Cripta']);
});
