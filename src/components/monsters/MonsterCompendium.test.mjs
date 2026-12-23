import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { CHALLENGE_RATING_FILTERS, matchesChallengeRating } from '../../lib/challengeRating.ts';

const componentSource = await readFile(new URL('./MonsterCompendium.tsx', import.meta.url), 'utf8');
const monsters = JSON.parse(await readFile(new URL('../../../data/compendium/monsters.app.json', import.meta.url), 'utf8'));

test('MonsterCompendium uses shared CR filter helpers', () => {
  assert.match(componentSource, /CHALLENGE_RATING_FILTERS/);
  assert.match(componentSource, /matchesChallengeRating/);
  assert.ok(CHALLENGE_RATING_FILTERS.includes('0'));
});

test('10+ filter includes every numeric challenge rating from 10 through 30', () => {
  const filtered = monsters.filter(monster => matchesChallengeRating(monster.cr, '10+'));
  const expected = monsters.filter(monster => Number(monster.cr) >= 10 && Number(monster.cr) <= 30);

  assert.deepEqual(filtered, expected);
  assert.ok(filtered.some(monster => monster.cr === '10'));
  assert.ok(filtered.some(monster => monster.cr === '30'));
  assert.ok(filtered.every(monster => Number(monster.cr) >= 10 && Number(monster.cr) <= 30));
});

test('selecting zero matches CR 0 creatures from the bestiary fixture', () => {
  const filtered = monsters.filter(monster => matchesChallengeRating(monster.cr, '0'));

  assert.ok(filtered.length > 0);
  assert.ok(filtered.every(monster => monster.cr === '0'));
});
