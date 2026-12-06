import assert from 'node:assert/strict';
import test from 'node:test';
import { mapCampaignToRows } from './campaignSync.ts';

test('maps local IDs to campaign rows and excludes shared compendium entries', () => {
  const rows = mapCampaignToRows('campaign-1', 'encounter-1', {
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
  });

  assert.deepEqual(rows.monsters.map(row => row.client_id), ['mon-custom']);
  assert.deepEqual(rows.spells.map(row => row.client_id), ['sp-custom']);
  assert.deepEqual(rows.npcs.map(row => row.client_id), ['npc-1']);
  assert.deepEqual(rows.items.map(row => row.client_id), ['item-1']);
  assert.deepEqual(rows.combatants.map(row => row.client_id), ['comb-1']);
  assert.deepEqual(rows.notes.map(row => row.client_id), ['note-1']);
  assert.deepEqual(rows.party.map(row => row.client_id), ['party-1']);
  assert.equal(rows.combatants[0].encounter_id, 'encounter-1');
  assert.equal(rows.items[0].campaign_id, 'campaign-1');
});
