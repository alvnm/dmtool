import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const componentSource = await readFile(new URL('./MonsterCompendium.tsx', import.meta.url), 'utf8');
const monsters = JSON.parse(await readFile(new URL('../../../data/compendium/monsters.app.json', import.meta.url), 'utf8'));

const optionsMatch = componentSource.match(/const CR_OPTIONS = (\[[^\]]+\]);/);
assert.ok(optionsMatch, 'MonsterCompendium must define its CR filter options');
const crOptions = new Function(`return ${optionsMatch[1]};`)();

const predicateMatch = componentSource.match(/const matchesCr = ([^;]+);/);
assert.ok(predicateMatch, 'MonsterCompendium must define its CR matching predicate');
const matchesCr = new Function('m', 'selectedCr', `return ${predicateMatch[1]};`);

test('CR filter offers the zero challenge rating', () => {
  assert.ok(crOptions.includes('0'));
});

test('10+ filter includes every numeric challenge rating from 10 through 30', () => {
  const filtered = monsters.filter(monster => matchesCr(monster, '10+'));
  const expected = monsters.filter(monster => Number(monster.cr) >= 10 && Number(monster.cr) <= 30);

  assert.deepEqual(filtered, expected);
  assert.ok(filtered.some(monster => monster.cr === '10'));
  assert.ok(filtered.some(monster => monster.cr === '30'));
  assert.ok(filtered.every(monster => Number(monster.cr) >= 10 && Number(monster.cr) <= 30));
});

test('selecting zero matches CR 0 creatures from the bestiary fixture', () => {
  const filtered = monsters.filter(monster => matchesCr(monster, '0'));

  assert.ok(filtered.length > 0);
  assert.ok(filtered.every(monster => monster.cr === '0'));
});
