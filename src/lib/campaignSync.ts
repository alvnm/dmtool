import type {
  Combatant,
  DMNote,
  InventoryItem,
  Monster,
  NPC,
  PartyMember,
  Spell,
  StatBlock,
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

export interface RawCampaignTables {
  monsters?: Record<string, unknown>[];
  spells?: Record<string, unknown>[];
  npcs?: Record<string, unknown>[];
  items?: Record<string, unknown>[];
  combatants?: Record<string, unknown>[];
  notes?: Record<string, unknown>[];
  party?: Record<string, unknown>[];
}

export const isCustomMonster = (monster: Monster): boolean =>
  Boolean(monster.isCustom || monster.id.startsWith('mon-') || monster.id.startsWith('custom-'));

export const isCustomSpell = (spell: Spell): boolean =>
  Boolean(spell.isCustom || spell.id.startsWith('sp-') || spell.id.startsWith('custom-'));

const DEFAULT_STATS: StatBlock['stats'] = {
  str: 10,
  dex: 10,
  con: 10,
  int: 10,
  wis: 10,
  cha: 10,
};

function asString(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback;
}

function asNumber(value: unknown, fallback = 0): number {
  const n = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function asStringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];
}

function asNamedList(value: unknown): Array<{ name: string; desc: string }> {
  if (!Array.isArray(value)) return [];
  return value
    .filter((entry): entry is Record<string, unknown> => Boolean(entry && typeof entry === 'object'))
    .map(entry => ({
      name: asString(entry.name),
      desc: asString(entry.desc),
    }))
    .filter(entry => entry.name.length > 0 || entry.desc.length > 0);
}

function asStats(value: unknown): StatBlock['stats'] {
  if (!value || typeof value !== 'object') return { ...DEFAULT_STATS };
  const s = value as Record<string, unknown>;
  return {
    str: asNumber(s.str, 10),
    dex: asNumber(s.dex, 10),
    con: asNumber(s.con, 10),
    int: asNumber(s.int, 10),
    wis: asNumber(s.wis, 10),
    cha: asNumber(s.cha, 10),
  };
}

function asStatBlock(value: unknown): StatBlock | undefined {
  if (!value || typeof value !== 'object') return undefined;
  const sb = value as Record<string, unknown>;
  return {
    stats: asStats(sb.stats),
    ac: asNumber(sb.ac, 10),
    hp_max: asNumber(sb.hp_max, 10),
    speed: asString(sb.speed, '30 ft.'),
    cr: asString(sb.cr, '0'),
    traits: asNamedList(sb.traits),
    actions: asNamedList(sb.actions),
    legendary: asNamedList(sb.legendary),
  };
}

function rowClientId(row: Record<string, unknown>): string | null {
  const candidate = typeof row.client_id === 'string' && row.client_id.trim()
    ? row.client_id.trim()
    : typeof row.id === 'string' && row.id.trim()
    ? row.id.trim()
    : null;
  return candidate;
}

export const mapCampaignToRows = (
  campaignId: string,
  encounterId: string,
  data: CampaignSyncPayload,
  createdBy?: string,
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
    created_by: createdBy,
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

export function rowToMonster(row: Record<string, unknown>): Monster | null {
  const id = rowClientId(row);
  const name = asString(row.name).trim();
  if (!id || !name) return null;
  return {
    id,
    name,
    size: asString(row.size, 'Mediano'),
    type: asString(row.type, 'Humanoide'),
    alignment: asString(row.alignment, 'Neutral'),
    ac: asNumber(row.ac, 10),
    hp_max: asNumber(row.hp_max, 10),
    speed: asString(row.speed, '30 ft.'),
    stats: asStats(row.stats),
    cr: asString(row.cr, '1'),
    actions: asNamedList(row.actions),
    traits: asNamedList(row.traits),
    legendary: Array.isArray(row.legendary) ? asNamedList(row.legendary) : undefined,
    isCustom: true,
  };
}

export function rowToSpell(row: Record<string, unknown>): Spell | null {
  const id = rowClientId(row);
  const name = asString(row.name).trim();
  if (!id || !name) return null;
  return {
    id,
    name,
    level: asNumber(row.level, 0),
    school: asString(row.school, 'Evocación'),
    casting_time: asString(row.casting_time, '1 acción'),
    range: asString(row.range, '60 ft.'),
    components: asString(row.components, 'V, S'),
    duration: asString(row.duration, 'Instantáneo'),
    description: asString(row.description),
    classes: asStringArray(row.classes),
    isCustom: Boolean(row.campaign_id),
  };
}

export function rowToNpc(row: Record<string, unknown>): NPC | null {
  const id = rowClientId(row);
  const name = asString(row.name).trim();
  if (!id || !name) return null;
  const disposition = asString(row.disposition, 'Neutral');
  const validDisposition: NPC['disposition'] =
    disposition === 'Aliado' ||
    disposition === 'Amigable' ||
    disposition === 'Neutral' ||
    disposition === 'Hostil' ||
    disposition === 'Enemigo'
      ? disposition
      : 'Neutral';
  return {
    id,
    name,
    race: asString(row.race, 'Humano'),
    alignment: asString(row.alignment, 'Neutral'),
    background: asString(row.background),
    personality: asString(row.personality),
    disposition: validDisposition,
    location: asString(row.location),
    secret_notes: asString(row.secret_notes),
    statblock: asStatBlock(row.statblock),
  };
}

export function rowToItem(row: Record<string, unknown>): InventoryItem | null {
  const id = rowClientId(row);
  const name = asString(row.name).trim();
  if (!id || !name) return null;
  const typeRaw = asString(row.type, 'General');
  const type: InventoryItem['type'] =
    typeRaw === 'Arma' ||
    typeRaw === 'Armadura' ||
    typeRaw === 'Poción' ||
    typeRaw === 'Pergamino' ||
    typeRaw === 'Anillo' ||
    typeRaw === 'Tesoro' ||
    typeRaw === 'General'
      ? typeRaw
      : 'General';
  const rarityRaw = asString(row.rarity, 'Común');
  const rarity: InventoryItem['rarity'] =
    rarityRaw === 'Común' ||
    rarityRaw === 'Poco Común' ||
    rarityRaw === 'Raro' ||
    rarityRaw === 'Muy Raro' ||
    rarityRaw === 'Legendario' ||
    rarityRaw === 'Artefacto'
      ? rarityRaw
      : 'Común';
  return {
    id,
    name,
    type,
    rarity,
    weight: asNumber(row.weight, 0),
    value_gp: asNumber(row.value_gp, 0),
    assigned_to: asString(row.assigned_to, 'Bolsa General'),
    description: asString(row.description),
    quantity: Math.max(1, Math.round(asNumber(row.quantity, 1))),
    equipped: Boolean(row.equipped),
    attuned: Boolean(row.attuned),
  };
}

export function rowToCombatant(row: Record<string, unknown>): Combatant | null {
  const id = rowClientId(row);
  const name = asString(row.name).trim();
  if (!id || !name) return null;
  const rawRounds =
    row.condition_rounds && typeof row.condition_rounds === 'object' && !Array.isArray(row.condition_rounds)
      ? (row.condition_rounds as Record<string, unknown>)
      : {};
  const conditionRounds: Record<string, number | null> = {};
  for (const [key, val] of Object.entries(rawRounds)) {
    conditionRounds[key] = typeof val === 'number' && Number.isFinite(val) ? val : null;
  }
  return {
    id,
    name,
    initiative: asNumber(row.initiative, 0),
    hp_current: Math.max(0, asNumber(row.hp_current, 0)),
    hp_max: Math.max(0, asNumber(row.hp_max, 1)),
    hp_temp: Math.max(0, asNumber(row.hp_temp, 0)),
    ac: asNumber(row.ac, 10),
    is_player: Boolean(row.is_player),
    conditions: asStringArray(row.conditions),
    condition_rounds: conditionRounds,
    dex_mod: asNumber(row.dex_mod, 0),
    turn_order: row.turn_order !== undefined && row.turn_order !== null ? asNumber(row.turn_order, 0) : undefined,
  };
}

export function rowToNote(row: Record<string, unknown>): DMNote | null {
  const id = rowClientId(row);
  const title = asString(row.title).trim();
  if (!id || !title) return null;
  const catRaw = asString(row.category, 'General');
  const category: DMNote['category'] =
    catRaw === 'General' ||
    catRaw === 'Lore' ||
    catRaw === 'Misión' ||
    catRaw === 'Sesión' ||
    catRaw === 'Combate' ||
    catRaw === 'NPCs'
      ? catRaw
      : 'General';
  return {
    id,
    title,
    content: asString(row.content),
    category,
    pinned: Boolean(row.pinned),
    updated_at: asString(row.updated_at, new Date().toISOString()),
  };
}

export function rowToPartyMember(row: Record<string, unknown>): PartyMember | null {
  const id = rowClientId(row);
  const name = asString(row.name).trim();
  if (!id || !name) return null;
  const passive = row.passive_perception;
  return {
    id,
    name,
    className: asString(row.class_name, 'Aventurero'),
    level: Math.min(20, Math.max(1, Math.round(asNumber(row.level, 1)))),
    ac: asNumber(row.ac, 10),
    maxHp: Math.max(1, Math.round(asNumber(row.max_hp, 1))),
    wisMod: asNumber(row.wis_mod, 0),
    passivePerception:
      typeof passive === 'number' && Number.isFinite(passive) ? passive : undefined,
    initiative: asNumber(row.initiative, 0),
    notes: asString(row.notes),
  };
}

export function mapRowsToCampaign(tables: RawCampaignTables): CampaignSyncPayload {
  return {
    monsters: (tables.monsters ?? [])
      .map(rowToMonster)
      .filter((m): m is Monster => m !== null),
    spells: (tables.spells ?? [])
      .map(rowToSpell)
      .filter((s): s is Spell => s !== null),
    npcs: (tables.npcs ?? [])
      .map(rowToNpc)
      .filter((n): n is NPC => n !== null),
    items: (tables.items ?? [])
      .map(rowToItem)
      .filter((i): i is InventoryItem => i !== null),
    combatants: (tables.combatants ?? [])
      .map(rowToCombatant)
      .filter((c): c is Combatant => c !== null)
      .sort((a, b) => (a.turn_order ?? 0) - (b.turn_order ?? 0)),
    notes: (tables.notes ?? [])
      .map(rowToNote)
      .filter((n): n is DMNote => n !== null),
    party: (tables.party ?? [])
      .map(rowToPartyMember)
      .filter((p): p is PartyMember => p !== null),
  };
}
