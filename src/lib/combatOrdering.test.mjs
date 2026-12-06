import assert from 'node:assert/strict';
import test from 'node:test';
import { sortCombatantsPreservingTurn } from './combatOrdering.ts';

const combatant = (id, initiative) => ({
  id,
  name: id,
  initiative,
  hp_current: 10,
  hp_max: 10,
  ac: 10,
  is_player: false,
  conditions: [],
});

test('keeps the active combatant selected after initiative sorting', () => {
  const result = sortCombatantsPreservingTurn(
    [combatant('active', 12), combatant('new', 20), combatant('other', 5)],
    'active',
  );

  assert.deepEqual(result.combatants.map(entry => entry.id), ['new', 'active', 'other']);
  assert.equal(result.turnIndex, 1);
});
