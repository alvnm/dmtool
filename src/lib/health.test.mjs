import assert from 'node:assert/strict';
import test from 'node:test';
import { getHpPercent } from './health.ts';

test('returns a finite clamped percentage for invalid maximum HP', () => {
  assert.equal(getHpPercent(5, 0), 0);
  assert.equal(getHpPercent(5, -10), 0);
  assert.equal(getHpPercent(5, 10), 50);
  assert.equal(getHpPercent(15, 10), 100);
  assert.equal(getHpPercent(-5, 10), 0);
});
