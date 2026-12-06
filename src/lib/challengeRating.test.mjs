import assert from 'node:assert/strict';
import test from 'node:test';
import { CHALLENGE_RATING_FILTERS, matchesChallengeRating } from './challengeRating.ts';

test('offers CR 0 and groups every CR from 10 upward', () => {
  assert.ok(CHALLENGE_RATING_FILTERS.includes('0'));
  assert.ok(matchesChallengeRating('0', '0'));
  assert.equal(matchesChallengeRating('10', '10+'), true);
  assert.equal(matchesChallengeRating('30', '10+'), true);
  assert.equal(matchesChallengeRating('9', '10+'), false);
});
