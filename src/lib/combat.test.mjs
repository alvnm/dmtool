import assert from 'node:assert/strict';
import test from 'node:test';
import { registerHooks } from 'node:module';
import { pathToFileURL } from 'node:url';

const typesStub = `data:text/javascript,export%20const%20Combatant%3D%7B%7D%3Bexport%20const%20Monster%3D%7B%7D%3Bexport%20const%20NPC%3D%7B%7D`;
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === '@/types') return { url: typesStub, shortCircuit: true };
    if (specifier === '@/lib/dice') {
      return { url: pathToFileURL(new URL('./dice.ts', import.meta.url).pathname).href, shortCircuit: true };
    }
    return nextResolve(specifier, context);
  },
});

const { npcToCombatant } = await import('./combat.ts');

test('uses NPC statblock combat stats and keeps current defaults when absent', () => {
  const originalRandom = Math.random;
  Math.random = () => 0.5;
  try {
    const npcWithStats = npcToCombatant({
      id: 'npc-1', name: 'Guardia', race: 'Humano', alignment: 'Neutral', disposition: 'Hostil',
      statblock: {
        stats: { str: 10, dex: 15, con: 12, int: 10, wis: 11, cha: 10 },
        ac: 16, hp_max: 27, speed: '30 ft.', cr: '2', traits: [], actions: [], legendary: [],
      },
    });
    assert.equal(npcWithStats.hp_max, 27);
    assert.equal(npcWithStats.hp_current, 27);
    assert.equal(npcWithStats.ac, 16);
    assert.equal(npcWithStats.dex_mod, 2);
    assert.equal(npcWithStats.initiative, 13);

    const npcWithoutStats = npcToCombatant({
      id: 'npc-2', name: 'Vecino', race: 'Humano', alignment: 'Neutral', disposition: 'Neutral',
    });
    assert.equal(npcWithoutStats.hp_max, 12);
    assert.equal(npcWithoutStats.hp_current, 12);
    assert.equal(npcWithoutStats.ac, 12);
    assert.equal(npcWithoutStats.dex_mod, 0);
    assert.equal(npcWithoutStats.initiative, 11);
  } finally {
    Math.random = originalRandom;
  }
});
