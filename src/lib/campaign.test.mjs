import assert from 'node:assert/strict';
import test from 'node:test';
import { parseCampaign } from './campaign.ts';

const parse = data => parseCampaign(JSON.stringify({
  format: 'dm-companion-campaign',
  data,
}));

test('preserves NPC statblocks and temporary combatant state', () => {
  const statblock = {
    stats: { str: 10, dex: 14, con: 12, int: 10, wis: 11, cha: 13 },
    ac: 15,
    hp_max: 27,
    speed: '30 ft.',
    cr: '2',
    traits: [{ name: 'Rasgo', desc: 'Descripción' }],
    actions: [{ name: 'Ataque', desc: 'Descripción' }],
    legendary: [],
  };
  const result = parse({
    combatants: [{
      id: 'c1', name: 'Guardia', initiative: 12, hp_current: 8, hp_max: 20, ac: 15,
      is_player: false, conditions: ['Asustado'], hp_temp: 5,
      condition_rounds: { Asustado: 2 }, turn_order: 3,
    }],
    items: [],
    npcs: [{ id: 'n1', name: 'Tarin', disposition: 'Aliado', statblock }],
    notes: [],
  });

  assert.deepEqual(result.npcs[0].statblock, statblock);
  assert.equal(result.combatants[0].hp_temp, 5);
  assert.deepEqual(result.combatants[0].condition_rounds, { Asustado: 2 });
  assert.equal(result.combatants[0].turn_order, 3);
});

test('accepts and sanitizes backups containing only party, monsters, and spells', () => {
  const result = parse({
    combatants: [], items: [], npcs: [], notes: [],
    party: [{ id: 'p1', name: 'Lyra', className: 'Barda', level: 4, ac: 14, maxHp: 30, wisMod: 2, initiative: 3 }],
    monsters: [{ id: 'm1', name: 'Ogro', size: 'Grande', type: 'Gigante', alignment: 'Caótico Malvado', ac: 11, hp_max: 59, speed: '40 ft.', stats: { str: 19, dex: 8, con: 16, int: 5, wis: 7, cha: 7 }, cr: '2', actions: [], traits: [] }],
    spells: [{ id: 's1', name: 'Luz', level: 0, school: 'Evocación', casting_time: '1 acción', range: 'Toque', components: 'V, M', duration: '1 hora', description: 'Brilla.', classes: ['Bardo'] }],
  });

  assert.equal(result.party[0].name, 'Lyra');
  assert.equal(result.monsters[0].name, 'Ogro');
  assert.equal(result.spells[0].name, 'Luz');
});
