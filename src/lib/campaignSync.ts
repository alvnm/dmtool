import type {
  Combatant,
  DMNote,
  InventoryItem,
  Monster,
  NPC,
  PartyMember,
  Spell,
} from '@/types';

export interface CampaignSyncPayload {
  combatants: Combatant[];
  items: InventoryItem[];
  monsters: Monster[];
  npcs: NPC[];
  spells: Spell[];
  notes: DMNote[];
  party: PartyMember[];
}

export interface CampaignSyncRows {
  combatants: Record<string, unknown>[];
  items: Record<string, unknown>[];
  monsters: Record<string, unknown>[];
  npcs: Record<string, unknown>[];
  spells: Record<string, unknown>[];
  notes: Record<string, unknown>[];
  party: Record<string, unknown>[];
}

const isCustomMonster = (monster: Monster) =>
  Boolean(monster.isCustom || monster.id.startsWith('mon-') || monster.id.startsWith('custom-'));

const isCustomSpell = (spell: Spell) =>
  Boolean(spell.isCustom || spell.id.startsWith('sp-') || spell.id.startsWith('custom-'));

export const mapCampaignToRows = (
  campaignId: string,
  encounterId: string,
  data: CampaignSyncPayload,
): CampaignSyncRows => ({
  monsters: data.monsters.filter(isCustomMonster).map(monster => ({
    campaign_id: campaignId,
    client_id: monster.id,
    name: monster.name,
    size: monster.size,
    type: monster.type,
    alignment: monster.alignment,
    ac: monster.ac,
    hp_max: monster.hp_max,
    speed: monster.speed,
    stats: monster.stats,
    cr: monster.cr,
    actions: monster.actions,
    traits: monster.traits,
    legendary: monster.legendary ?? [],
  })),
  spells: data.spells.filter(isCustomSpell).map(spell => ({
    campaign_id: campaignId,
    client_id: spell.id,
    name: spell.name,
    level: spell.level,
    school: spell.school,
    casting_time: spell.casting_time,
    range: spell.range,
    components: spell.components,
    duration: spell.duration,
    description: spell.description,
    classes: spell.classes,
    created_by: undefined,
  })),
  npcs: data.npcs.map(npc => ({
    campaign_id: campaignId,
    client_id: npc.id,
    name: npc.name,
    race: npc.race,
    alignment: npc.alignment,
    background: npc.background ?? '',
    personality: npc.personality ?? '',
    disposition: npc.disposition,
    location: npc.location ?? '',
    secret_notes: npc.secret_notes ?? '',
    statblock: npc.statblock ?? null,
  })),
  items: data.items.map(item => ({
    campaign_id: campaignId,
    client_id: item.id,
    name: item.name,
    type: item.type,
    rarity: item.rarity,
    weight: item.weight,
    value_gp: item.value_gp,
    assigned_to: item.assigned_to,
    description: item.description,
    quantity: item.quantity ?? 1,
    equipped: Boolean(item.equipped),
    attuned: Boolean(item.attuned),
  })),
  combatants: data.combatants.map((combatant, index) => ({
    encounter_id: encounterId,
    client_id: combatant.id,
    name: combatant.name,
    initiative: combatant.initiative,
    hp_current: combatant.hp_current,
    hp_max: combatant.hp_max,
    hp_temp: combatant.hp_temp ?? 0,
    ac: combatant.ac,
    is_player: combatant.is_player,
    conditions: combatant.conditions,
    condition_rounds: combatant.condition_rounds ?? {},
    dex_mod: combatant.dex_mod ?? 0,
    turn_order: combatant.turn_order ?? index,
  })),
  notes: data.notes.map(note => ({
    campaign_id: campaignId,
    client_id: note.id,
    title: note.title,
    content: note.content,
    category: note.category,
    pinned: note.pinned,
  })),
  party: data.party.map(member => ({
    campaign_id: campaignId,
    client_id: member.id,
    name: member.name,
    class_name: member.className,
    level: member.level,
    ac: member.ac,
    max_hp: member.maxHp,
    wis_mod: member.wisMod,
    passive_perception: member.passivePerception ?? null,
    initiative: member.initiative,
    notes: member.notes ?? '',
  })),
});
