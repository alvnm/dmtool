/**
 * Exportar / importar la campaña completa en JSON.
 *
 * Sirve para respaldar la sesión o para moverla de un navegador a otro (o de
 * la tablet del DM al portátil) sin depender de Supabase. El archivo sólo
 * contiene datos de la campaña: nunca credenciales ni tokens.
 */
import type {
  AuditLogEntry,
  Combatant,
  DMNote,
  HomebrewEntry,
  InventoryItem,
  Monster,
  MonsterStats,
  MonsterTraitAction,
  NPC,
  NoteCategory,
  NpcDisposition,
  PartyMember,
  Spell,
  StatBlock,
} from '@/types';

export const CAMPAIGN_FORMAT = 'dm-companion-campaign';
export const CAMPAIGN_VERSION = 1;

/** Claves de localStorage gestionadas por la app (sin prefijo). */
export const STORAGE_KEYS = {
  combatants: 'combatants',
  items: 'items',
  monsters: 'monsters',
  npcs: 'npcs',
  spells: 'spells',
  notes: 'notes',
  party: 'party',
  homebrew: 'homebrew',
  auditLog: 'audit-log',
  activeTab: 'active-tab',
  turnIndex: 'turn-index',
  round: 'round',
} as const;

export interface CampaignData {
  combatants: Combatant[];
  items: InventoryItem[];
  /** Bestiario completo (SRD + criaturas del DM); opcional en archivos viejos. */
  monsters?: Monster[];
  npcs: NPC[];
  /** Grimorio completo (SRD + conjuros del DM); opcional en archivos viejos. */
  spells?: Spell[];
  notes: DMNote[];
  /** Miembros del grupo (gestor de jugadores); puede no existir en archivos viejos. */
  party?: PartyMember[];
  /** Contenido casero; opcional en archivos viejos. */
  homebrew?: HomebrewEntry[];
  auditLog?: AuditLogEntry[];
  activeTab?: string;
  turnIndex?: number;
  round?: number;
}

export interface CampaignExport {
  format: typeof CAMPAIGN_FORMAT;
  version: number;
  exportedAt: string;
  app: 'DM Companion';
  data: CampaignData;
}

export function buildCampaign(data: CampaignData): CampaignExport {
  return {
    format: CAMPAIGN_FORMAT,
    version: CAMPAIGN_VERSION,
    exportedAt: new Date().toISOString(),
    app: 'DM Companion',
    data,
  };
}

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

const ITEM_TYPES: InventoryItem['type'][] = ['Arma', 'Armadura', 'Poción', 'Pergamino', 'Anillo', 'Tesoro', 'General'];
const ITEM_RARITIES: InventoryItem['rarity'][] = ['Común', 'Poco Común', 'Raro', 'Muy Raro', 'Legendario', 'Artefacto'];
const NPC_DISP: NpcDisposition[] = ['Aliado', 'Amigable', 'Neutral', 'Hostil', 'Enemigo'];
const NOTE_CATS: NoteCategory[] = ['General', 'Lore', 'Misión', 'Sesión', 'Combate', 'NPCs'];

const finiteOr = (value: unknown, fallback: number): number =>
  typeof value === 'number' && Number.isFinite(value) ? value : fallback;

const sanitizeStats = (value: unknown): MonsterStats => {
  const stats = isRecord(value) ? value : {};
  return {
    str: finiteOr(stats.str, 10),
    dex: finiteOr(stats.dex, 10),
    con: finiteOr(stats.con, 10),
    int: finiteOr(stats.int, 10),
    wis: finiteOr(stats.wis, 10),
    cha: finiteOr(stats.cha, 10),
  };
};

const sanitizeActions = (value: unknown): MonsterTraitAction[] =>
  Array.isArray(value)
    ? value
        .filter((action): action is Record<string, unknown> =>
          isRecord(action) && typeof action.name === 'string' && typeof action.desc === 'string'
        )
        .map(action => ({ name: action.name as string, desc: action.desc as string }))
    : [];

const sanitizeStatBlock = (value: unknown): StatBlock | undefined => {
  if (!isRecord(value)) return undefined;
  return {
    stats: sanitizeStats(value.stats),
    ac: Math.max(0, finiteOr(value.ac, 10)),
    hp_max: Math.max(1, finiteOr(value.hp_max, 10)),
    speed: typeof value.speed === 'string' ? value.speed.slice(0, 100) : '30 ft.',
    cr: typeof value.cr === 'string' ? value.cr.slice(0, 20) : '0',
    traits: sanitizeActions(value.traits),
    actions: sanitizeActions(value.actions),
    legendary: sanitizeActions(value.legendary),
  };
};

const sanitizeMonster = (monster: unknown): Monster | null => {
  if (!isRecord(monster) || typeof monster.name !== 'string' || !monster.name.trim()) return null;
  return {
    id: typeof monster.id === 'string' && monster.id.trim() ? monster.id : String(Date.now() + Math.random()),
    name: monster.name.slice(0, 200),
    size: typeof monster.size === 'string' ? monster.size.slice(0, 50) : 'Mediano',
    type: typeof monster.type === 'string' ? monster.type.slice(0, 100) : 'Criatura',
    alignment: typeof monster.alignment === 'string' ? monster.alignment.slice(0, 100) : 'Neutral',
    ac: Math.max(0, finiteOr(monster.ac, 10)),
    hp_max: Math.max(1, finiteOr(monster.hp_max, 10)),
    speed: typeof monster.speed === 'string' ? monster.speed.slice(0, 100) : '30 ft.',
    stats: sanitizeStats(monster.stats),
    cr: typeof monster.cr === 'string' ? monster.cr.slice(0, 20) : '0',
    actions: sanitizeActions(monster.actions),
    traits: sanitizeActions(monster.traits),
    legendary: sanitizeActions(monster.legendary),
    isCustom: Boolean(monster.isCustom),
    created_at: typeof monster.created_at === 'string' ? monster.created_at : undefined,
  };
};

const sanitizeSpell = (spell: unknown): Spell | null => {
  if (!isRecord(spell) || typeof spell.name !== 'string' || !spell.name.trim()) return null;
  return {
    id: typeof spell.id === 'string' && spell.id.trim() ? spell.id : String(Date.now() + Math.random()),
    name: spell.name.slice(0, 200),
    level: Math.min(9, Math.max(0, Math.floor(finiteOr(spell.level, 0)))),
    school: typeof spell.school === 'string' ? spell.school.slice(0, 100) : 'Abjuración',
    casting_time: typeof spell.casting_time === 'string' ? spell.casting_time.slice(0, 100) : '1 acción',
    range: typeof spell.range === 'string' ? spell.range.slice(0, 100) : 'Personal',
    components: typeof spell.components === 'string' ? spell.components.slice(0, 100) : 'V',
    duration: typeof spell.duration === 'string' ? spell.duration.slice(0, 100) : 'Instantáneo',
    description: typeof spell.description === 'string' ? spell.description.slice(0, 10000) : '',
    classes: Array.isArray(spell.classes) ? spell.classes.filter((value): value is string => typeof value === 'string') : [],
    isCustom: Boolean(spell.isCustom),
    created_at: typeof spell.created_at === 'string' ? spell.created_at : undefined,
  };
};

// La hoja en sí vive en IndexedDB; aquí solo viajan sus datos descriptivos.
const sanitizeSheet = (sheet: unknown): PartyMember['sheet'] => {
  if (!isRecord(sheet) || typeof sheet.id !== 'string' || !sheet.id.trim()) return null;
  if (sheet.kind !== 'image' && sheet.kind !== 'document') return null;
  return {
    id: sheet.id.slice(0, 200),
    name: typeof sheet.name === 'string' ? sheet.name.slice(0, 200) : 'hoja',
    mimeType: typeof sheet.mimeType === 'string' ? sheet.mimeType.slice(0, 100) : '',
    kind: sheet.kind,
    size: Math.max(0, finiteOr(sheet.size, 0)),
  };
};

const sanitizePartyMember = (member: unknown): PartyMember | null => {
  if (!isRecord(member) || typeof member.name !== 'string' || !member.name.trim()) return null;
  const passivePerception = member.passivePerception === null
    ? null
    : typeof member.passivePerception === 'number' && Number.isFinite(member.passivePerception)
      ? member.passivePerception
      : undefined;
  return {
    id: typeof member.id === 'string' && member.id.trim() ? member.id : String(Date.now() + Math.random()),
    name: member.name.slice(0, 200),
    className: typeof member.className === 'string' ? member.className.slice(0, 100) : 'Aventurero',
    level: Math.min(20, Math.max(1, Math.floor(finiteOr(member.level, 1)))),
    ac: Math.max(0, finiteOr(member.ac, 10)),
    maxHp: Math.max(1, finiteOr(member.maxHp, 1)),
    wisMod: Math.min(10, Math.max(-5, finiteOr(member.wisMod, 0))),
    passivePerception,
    initiative: finiteOr(member.initiative, 0),
    notes: typeof member.notes === 'string' ? member.notes.slice(0, 5000) : undefined,
    sheet: sanitizeSheet(member.sheet),
  };
};

const sanitizeItem = (item: unknown): InventoryItem | null => {
  if (!isRecord(item) || typeof item.name !== 'string' || !item.name.trim()) return null;
  const itemType = (typeof item.type === 'string' && ITEM_TYPES.includes(item.type as InventoryItem['type']))
    ? (item.type as InventoryItem['type'])
    : 'General';
  const rarity = (typeof item.rarity === 'string' && ITEM_RARITIES.includes(item.rarity as InventoryItem['rarity']))
    ? (item.rarity as InventoryItem['rarity'])
    : 'Común';
  const valGp = typeof item.value_gp === 'number' && Number.isFinite(item.value_gp)
    ? item.value_gp
    : (typeof (item as Record<string, unknown>).valueGp === 'number' && Number.isFinite((item as Record<string, unknown>).valueGp)
        ? (item as Record<string, unknown>).valueGp as number
        : 0);

  return {
    id: typeof item.id === 'string' && item.id.trim() ? item.id : String(Date.now() + Math.random()),
    name: String(item.name).slice(0, 200),
    type: itemType,
    rarity,
    weight: typeof item.weight === 'number' && Number.isFinite(item.weight) ? item.weight : 0,
    value_gp: valGp,
    assigned_to: typeof item.assigned_to === 'string' ? item.assigned_to : 'Bolsa General',
    description: typeof item.description === 'string' ? item.description.slice(0, 5000) : '',
    quantity: typeof item.quantity === 'number' && Number.isFinite(item.quantity) ? Math.max(1, item.quantity) : 1,
    equipped: Boolean(item.equipped),
    attuned: Boolean(item.attuned),
    last_modified_by: typeof item.last_modified_by === 'string' ? item.last_modified_by.slice(0, 100) : undefined,
  };
};

const sanitizeCombatant = (c: unknown): Combatant | null => {
  if (!isRecord(c) || typeof c.name !== 'string' || !c.name.trim()) return null;
  const hpCurrent = typeof c.hp_current === 'number' && Number.isFinite(c.hp_current)
    ? c.hp_current
    : (typeof (c as Record<string, unknown>).hpCurrent === 'number' && Number.isFinite((c as Record<string, unknown>).hpCurrent)
        ? (c as Record<string, unknown>).hpCurrent as number
        : 10);
  const hpMax = typeof c.hp_max === 'number' && Number.isFinite(c.hp_max)
    ? Math.max(1, c.hp_max)
    : (typeof (c as Record<string, unknown>).hpMax === 'number' && Number.isFinite((c as Record<string, unknown>).hpMax)
        ? Math.max(1, (c as Record<string, unknown>).hpMax as number)
        : 10);
  const isPlayer = typeof c.is_player === 'boolean'
    ? c.is_player
    : Boolean((c as Record<string, unknown>).isPlayer);

  return {
    id: typeof c.id === 'string' && c.id.trim() ? c.id : String(Date.now() + Math.random()),
    name: String(c.name).slice(0, 200),
    initiative: typeof c.initiative === 'number' && Number.isFinite(c.initiative) ? c.initiative : 0,
    hp_current: hpCurrent,
    hp_max: hpMax,
    ac: typeof c.ac === 'number' && Number.isFinite(c.ac) ? c.ac : 10,
    is_player: isPlayer,
    conditions: Array.isArray(c.conditions) ? c.conditions.filter((cond): cond is string => typeof cond === 'string') : [],
    hp_temp: typeof c.hp_temp === 'number' && Number.isFinite(c.hp_temp) ? Math.max(0, c.hp_temp) : undefined,
    condition_rounds: isRecord(c.condition_rounds)
      ? Object.fromEntries(Object.entries(c.condition_rounds).filter(([, rounds]) =>
          rounds === null || (typeof rounds === 'number' && Number.isFinite(rounds))
        )) as Combatant['condition_rounds']
      : undefined,
    dex_mod: typeof c.dex_mod === 'number' && Number.isFinite(c.dex_mod) ? c.dex_mod : undefined,
    turn_order: typeof c.turn_order === 'number' && Number.isFinite(c.turn_order) ? c.turn_order : undefined,
  };
};

const sanitizeNPC = (npc: unknown): NPC | null => {
  if (!isRecord(npc) || typeof npc.name !== 'string' || !npc.name.trim()) return null;
  const disp = (typeof npc.disposition === 'string' && NPC_DISP.includes(npc.disposition as NpcDisposition))
    ? (npc.disposition as NpcDisposition)
    : 'Neutral';
  const secNotes = typeof npc.secret_notes === 'string'
    ? npc.secret_notes.slice(0, 5000)
    : (typeof (npc as Record<string, unknown>).secretNotes === 'string'
        ? String((npc as Record<string, unknown>).secretNotes).slice(0, 5000)
        : '');

  return {
    id: typeof npc.id === 'string' && npc.id.trim() ? npc.id : String(Date.now() + Math.random()),
    name: String(npc.name).slice(0, 200),
    race: typeof npc.race === 'string' ? npc.race : 'Desconocida',
    alignment: typeof npc.alignment === 'string' ? npc.alignment : 'Neutral',
    background: typeof npc.background === 'string' ? npc.background : '',
    personality: typeof npc.personality === 'string' ? npc.personality : '',
    disposition: disp,
    location: typeof npc.location === 'string' ? npc.location : '',
    secret_notes: secNotes,
    statblock: sanitizeStatBlock(npc.statblock),
  };
};

const sanitizeNote = (note: unknown): DMNote | null => {
  if (!isRecord(note) || typeof note.title !== 'string' || !note.title.trim()) return null;
  const cat = (typeof note.category === 'string' && NOTE_CATS.includes(note.category as NoteCategory))
    ? (note.category as NoteCategory)
    : 'General';
  const updated = typeof note.updated_at === 'string'
    ? note.updated_at
    : (typeof (note as Record<string, unknown>).updatedAt === 'string'
        ? String((note as Record<string, unknown>).updatedAt)
        : new Date().toISOString());

  return {
    id: typeof note.id === 'string' && note.id.trim() ? note.id : String(Date.now() + Math.random()),
    title: String(note.title).slice(0, 250),
    content: typeof note.content === 'string' ? note.content.slice(0, 20000) : '',
    category: cat,
    pinned: Boolean(note.pinned),
    updated_at: updated,
  };
};

/**
 * Valida un JSON importado y devuelve los datos de campaña sanitizados.
 * Lanza un Error con mensaje apto para el DM si el archivo no es válido.
 */
export function parseCampaign(raw: string): CampaignData {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error('El archivo no es un JSON válido.');
  }
  if (!isRecord(parsed)) throw new Error('El archivo no tiene la estructura de una campaña.');
  if (parsed.format !== CAMPAIGN_FORMAT) {
    throw new Error('Este archivo no es una exportación de DM Companion.');
  }
  const data = parsed.data;
  if (!isRecord(data)) throw new Error('El archivo no contiene datos de campaña.');

  const combatants = Array.isArray(data.combatants)
    ? data.combatants.map(sanitizeCombatant).filter((c): c is Combatant => c !== null)
    : [];
  const items = Array.isArray(data.items)
    ? data.items.map(sanitizeItem).filter((i): i is InventoryItem => i !== null)
    : [];
  const npcs = Array.isArray(data.npcs)
    ? data.npcs.map(sanitizeNPC).filter((n): n is NPC => n !== null)
    : [];
  const notes = Array.isArray(data.notes)
    ? data.notes.map(sanitizeNote).filter((n): n is DMNote => n !== null)
    : [];

  const monsters = Array.isArray(data.monsters)
    ? data.monsters.map(sanitizeMonster).filter((m): m is Monster => m !== null)
    : [];
  const spells = Array.isArray(data.spells)
    ? data.spells.map(sanitizeSpell).filter((s): s is Spell => s !== null)
    : [];
  const party = Array.isArray(data.party)
    ? data.party.map(sanitizePartyMember).filter((m): m is PartyMember => m !== null)
    : [];
  // El contenido casero se normaliza con su plantilla al aplicarlo
  // (`importCampaign`), porque esa validación vive en el motor de homebrew.
  // Aquí solo se comprueba que sea una lista.
  const homebrew = Array.isArray(data.homebrew) ? (data.homebrew as HomebrewEntry[]) : [];

  if (!combatants.length && !items.length && !npcs.length && !notes.length &&
      !monsters.length && !spells.length && !party.length) {
    throw new Error('La campaña importada no contiene registros válidos.');
  }

  const auditLog = Array.isArray(data.auditLog)
    ? (data.auditLog.filter(isRecord).map(a => ({
        id: typeof a.id === 'string' ? a.id : String(Date.now() + Math.random()),
        timestamp: typeof a.timestamp === 'string' ? a.timestamp : new Date().toISOString(),
        author: typeof a.author === 'string' ? a.author.slice(0, 50) : 'DM',
        entityType: (typeof a.entityType === 'string' && ['item', 'combatant', 'party', 'note'].includes(a.entityType)) ? (a.entityType as AuditLogEntry['entityType']) : 'item',
        action: (typeof a.action === 'string' && ['create', 'update', 'delete', 'transfer'].includes(a.action)) ? (a.action as AuditLogEntry['action']) : 'update',
        summary: typeof a.summary === 'string' ? a.summary.slice(0, 500) : '',
      })) as AuditLogEntry[])
    : [];

  return {
    combatants,
    items,
    monsters,
    npcs,
    spells,
    notes,
    party,
    homebrew,
    auditLog,
    activeTab: typeof data.activeTab === 'string' ? data.activeTab : undefined,
    turnIndex: typeof data.turnIndex === 'number' && Number.isFinite(data.turnIndex) ? data.turnIndex : undefined,
    round: typeof data.round === 'number' && Number.isFinite(data.round) ? data.round : undefined,
  };
}

/** Descarga la campaña como archivo .json en el dispositivo del DM. */
export function downloadCampaign(campaign: CampaignExport): void {
  const stamp = campaign.exportedAt.slice(0, 10);
  const blob = new Blob([JSON.stringify(campaign, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `campana-dm-${stamp}.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  // Safari/Chrome: liberar el object URL tras el clic.
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
