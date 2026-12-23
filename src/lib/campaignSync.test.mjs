import assert from 'node:assert/strict';
import test from 'node:test';
import { mapCampaignToRows, mapRowsToCampaign } from './campaignSync.ts';

test('maps local IDs to campaign rows and excludes shared compendium entries', () => {
  const rows = mapCampaignToRows(
    'campaign-1',
    'encounter-1',
    {
      monsters: [
        { id: 'mon-custom', name: 'Custom', isCustom: true },
        { id: 'srd-monster', name: 'SRD' },
      ],
      spells: [
        { id: 'sp-custom', name: 'Custom Spell', isCustom: true },
        { id: 'srd-spell', name: 'SRD Spell' },
      ],
      npcs: [{ id: 'npc-1', name: 'Tarin', secret_notes: 'secreto' }],
      items: [{ id: 'item-1', name: 'Poción', quantity: 2 }],
      combatants: [{ id: 'comb-1', name: 'Guardia', hp_current: 8 }],
      notes: [{ id: 'note-1', title: 'Pista', content: 'texto' }],
      party: [{ id: 'party-1', name: 'Lyra', className: 'Barda' }],
    },
    'user-123'
  );

  assert.deepEqual(rows.monsters.map(row => row.client_id), ['mon-custom']);
  assert.deepEqual(rows.spells.map(row => row.client_id), ['sp-custom']);
  assert.equal(rows.spells[0].created_by, 'user-123');
  assert.deepEqual(rows.npcs.map(row => row.client_id), ['npc-1']);
  assert.deepEqual(rows.items.map(row => row.client_id), ['item-1']);
  assert.deepEqual(rows.combatants.map(row => row.client_id), ['comb-1']);
  assert.deepEqual(rows.notes.map(row => row.client_id), ['note-1']);
  assert.deepEqual(rows.party.map(row => row.client_id), ['party-1']);
  assert.equal(rows.combatants[0].encounter_id, 'encounter-1');
  assert.equal(rows.items[0].campaign_id, 'campaign-1');
});

test('mapRowsToCampaign maps DB rows back to domain objects using client_id and preserves turn order', () => {
  const mapped = mapRowsToCampaign({
    monsters: [
      {
        id: 'uuid-mon-1',
        client_id: 'mon-custom',
        name: 'Golem de Ceniza',
        ac: 16,
        hp_max: 75,
        stats: { str: 18, dex: 8, con: 18, int: 3, wis: 10, cha: 1 },
      },
    ],
    spells: [
      {
        id: 'uuid-sp-1',
        campaign_id: 'campaign-1',
        client_id: 'sp-custom',
        name: 'Llama Astral',
        level: 3,
        classes: ['Mago'],
      },
    ],
    npcs: [
      {
        id: 'uuid-npc-1',
        client_id: 'npc-1',
        name: 'Tarin',
        disposition: 'Aliado',
        secret_notes: 'Espía del gremio',
      },
    ],
    items: [
      {
        id: 'uuid-item-1',
        client_id: 'item-1',
        name: 'Anillo de Protección',
        type: 'Anillo',
        rarity: 'Raro',
        quantity: 1,
        attuned: true,
      },
    ],
    combatants: [
      {
        id: 'uuid-c2',
        client_id: 'comb-2',
        name: 'Orco',
        initiative: 10,
        hp_current: 15,
        hp_max: 15,
        turn_order: 2,
      },
      {
        id: 'uuid-c1',
        client_id: 'comb-1',
        name: 'Lira',
        initiative: 19,
        hp_current: 28,
        hp_max: 28,
        is_player: true,
        turn_order: 0,
      },
    ],
    notes: [
      {
        id: 'uuid-n1',
        client_id: 'note-1',
        title: 'Taberna',
        content: 'Buscar al posadero',
        category: 'Sesión',
        pinned: true,
      },
    ],
    party: [
      {
        id: 'uuid-p1',
        client_id: 'party-1',
        name: 'Lyra',
        class_name: 'Barda 5',
        level: 5,
        ac: 15,
        max_hp: 34,
        wis_mod: 1,
        passive_perception: 14,
        initiative: 3,
      },
    ],
  });

  assert.equal(mapped.monsters[0].id, 'mon-custom');
  assert.equal(mapped.monsters[0].isCustom, true);
  assert.equal(mapped.spells[0].id, 'sp-custom');
  assert.equal(mapped.spells[0].isCustom, true);
  assert.equal(mapped.npcs[0].id, 'npc-1');
  assert.equal(mapped.npcs[0].secret_notes, 'Espía del gremio');
  assert.equal(mapped.items[0].id, 'item-1');
  assert.equal(mapped.items[0].attuned, true);
  assert.deepEqual(mapped.combatants.map(c => c.id), ['comb-1', 'comb-2']);
  assert.equal(mapped.notes[0].id, 'note-1');
  assert.equal(mapped.party[0].id, 'party-1');
  assert.equal(mapped.party[0].className, 'Barda 5');
  assert.equal(mapped.party[0].passivePerception, 14);
});
