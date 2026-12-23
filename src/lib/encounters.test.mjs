import assert from 'node:assert/strict';
import test from 'node:test';
import { registerHooks } from 'node:module';
import { pathToFileURL } from 'node:url';

const typesStub = `data:text/javascript,export%20const%20Combatant%3D%7B%7D%3Bexport%20const%20Monster%3D%7B%7D%3Bexport%20const%20NPC%3D%7B%7D%3Bexport%20const%20PartyMember%3D%7B%7D`;
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === '@/types') return { url: typesStub, shortCircuit: true };
    if (specifier === '@/lib/dice') {
      return { url: pathToFileURL(new URL('./dice.ts', import.meta.url).pathname).href, shortCircuit: true };
    }
    return nextResolve(specifier, context);
  },
});

const { monsterCopiesToCombatants, partyMemberToCombatant } = await import('./combat.ts');
const {
  createEncounterTemplate,
  instantiateEncounterTemplate,
  addEncounterTemplate,
  MAX_ENCOUNTER_TEMPLATES,
} = await import('./encounters.ts');

const goblin = {
  id: 'goblin', name: 'Goblin', size: 'Pequeño', type: 'Humanoide', alignment: 'Neutral',
  ac: 15, hp_max: 7, speed: '30 ft.', cr: '1/4',
  stats: { str: 8, dex: 14, con: 10, int: 10, wis: 8, cha: 8 },
  actions: [], traits: [],
};

test('monsterCopiesToCombatants numera las copias y tira iniciativa individual', () => {
  const copies = monsterCopiesToCombatants(goblin, 3);
  assert.equal(copies.length, 3);
  assert.deepEqual(copies.map(c => c.name), ['Goblin 1', 'Goblin 2', 'Goblin 3']);
  assert.ok(copies.every(c => c.dex_mod === 2 && c.hp_max === 7 && c.hp_current === 7));
  const ids = new Set(copies.map(c => c.id));
  assert.equal(ids.size, 3);
});

test('monsterCopiesToCombatants mantiene el nombre original con una sola copia', () => {
  const copies = monsterCopiesToCombatants(goblin, 1);
  assert.equal(copies.length, 1);
  assert.equal(copies[0].name, 'Goblin');
});

test('partyMemberToCombatant conserva la iniciativa y los PV del PJ', () => {
  const combatant = partyMemberToCombatant({
    id: 'p1', name: 'Lira', className: 'Maga', level: 5, ac: 15, maxHp: 28, wisMod: 2, initiative: 17,
  });
  assert.equal(combatant.is_player, true);
  assert.equal(combatant.initiative, 17);
  assert.equal(combatant.hp_max, 28);
  assert.equal(combatant.ac, 15);
});

test('las plantillas guardan el encuentro y lo recrean con PV máximos', () => {
  const originalRandom = Math.random;
  Math.random = () => 0.5;
  try {
    const template = createEncounterTemplate('Emboscada', [
      { id: 'a', name: 'Lira', initiative: 17, hp_current: 10, hp_max: 28, ac: 15, is_player: true, conditions: ['Cegado'], condition_rounds: {}, casting: { name: 'Luz', level: 0, description: '', at: 1 } },
      { id: 'b', name: 'Goblin 1', initiative: 9, hp_current: 2, hp_max: 7, ac: 15, is_player: false, conditions: [], condition_rounds: {}, dex_mod: 2 },
    ], 1000);
    assert.equal(template.name, 'Emboscada');
    assert.equal(template.combatants.length, 2);
    assert.equal(template.combatants[0].initiative, 17);
    assert.equal(template.combatants[1].hp_max, 7);

    const loaded = instantiateEncounterTemplate(template);
    assert.equal(loaded.length, 2);
    assert.equal(loaded[0].initiative, 17);
    assert.equal(loaded[0].hp_current, 28);
    assert.deepEqual(loaded[0].conditions, []);
    assert.equal(loaded[0].casting, undefined);
    assert.equal(loaded[1].initiative, 13);
    assert.equal(loaded[1].hp_current, 7);
    assert.equal(loaded[1].id.startsWith('comb-'), true);
    assert.notEqual(loaded[1].id, 'b');
  } finally {
    Math.random = originalRandom;
  }
});

test('addEncounterTemplate respeta el límite de plantillas guardadas', () => {
  const templates = [];
  for (let i = 0; i < MAX_ENCOUNTER_TEMPLATES + 5; i++) {
    const t = createEncounterTemplate(`Encuentro ${i}`, [], i);
    templates.splice(0, templates.length, ...addEncounterTemplate(templates, t));
  }
  assert.equal(templates.length, MAX_ENCOUNTER_TEMPLATES);
  assert.equal(templates[0].name, `Encuentro ${MAX_ENCOUNTER_TEMPLATES + 4}`);
});
