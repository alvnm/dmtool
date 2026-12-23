import assert from 'node:assert/strict';
import test from 'node:test';
import {
  combatChannelName,
  generateShareToken,
  isSharedCombatState,
  sanitizeCombatState,
} from './combatShare.ts';

test('sanitizeCombatState hides enemy HP when hideEnemyHp is true and passes validation', () => {
  const payload = sanitizeCombatState({
    round: 3,
    turnIndex: 1,
    hideEnemyHp: true,
    combatants: [
      {
        id: 'pc-1',
        name: 'Lira',
        initiative: 18,
        hp_max: 32,
        hp_current: 24,
        hp_temp: 4,
        ac: 16,
        is_player: true,
        conditions: ['Inspirado'],
      },
      {
        id: 'mon-1',
        name: 'Goblin',
        initiative: 12,
        hp_max: 7,
        hp_current: 5,
        hp_temp: 2,
        ac: 15,
        is_player: false,
        conditions: [],
      },
    ],
  });

  assert.equal(isSharedCombatState(payload), true);
  assert.equal(payload.combatants[0].hp_current, 24);
  assert.equal(payload.combatants[0].hp_temp, 4);
  assert.equal(payload.combatants[1].hp_current, null);
  assert.equal(payload.combatants[1].hp_temp, undefined);
});

test('isSharedCombatState rejects non-finite numbers and malformed combatants', () => {
  const valid = sanitizeCombatState({
    round: 1,
    turnIndex: 0,
    hideEnemyHp: false,
    combatants: [],
  });

  assert.equal(isSharedCombatState({ ...valid, round: Number.NaN }), false);
  assert.equal(isSharedCombatState({ ...valid, combatants: [{ id: 'x' }] }), false);
  assert.equal(isSharedCombatState({ v: 1, round: 1, turnIndex: 0, combatants: [] }), false);

  const token = generateShareToken();
  assert.match(token, /^[a-f0-9]{32}$/);
  assert.equal(combatChannelName(token), `dm-combat-share:${token}`);
});
