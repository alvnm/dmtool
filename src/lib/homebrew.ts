/**
 * Motor de plantillas del contenido casero (Homebrew).
 *
 * Una plantilla describe los campos de un tipo de contenido (monstruo, objeto,
 * conjuro, raza, clase o regla). La UI dibuja el formulario a partir de la
 * plantilla y el almacenamiento guarda solo `fields`, sin columnas nuevas.
 * Con eso, añadir un tipo de contenido es editar este archivo (y nada más).
 *
 * Este módulo no toca el DOM salvo en `downloadHomebrewPack`, igual que
 * `campaign.ts`, para poder probarlo con node --test.
 */
import type {
  HomebrewEntry,
  HomebrewKind,
  InventoryItem,
  Monster,
  MonsterTraitAction,
  Spell,
} from '@/types';

export interface HomebrewField {
  key: string;
  label: string;
  type: 'text' | 'textarea' | 'number' | 'select';
  options?: string[];
  placeholder?: string;
  hint?: string;
  min?: number;
  max?: number;
  defaultValue: string | number;
}

export interface HomebrewTemplate {
  kind: HomebrewKind;
  /** Nombre de la colección: "Monstruos". */
  label: string;
  /** Nombre de una entrada: "Monstruo". */
  singular: string;
  description: string;
  fields: HomebrewField[];
}

export const HOMEBREW_PACK_FORMAT = 'dm-companion-homebrew';
export const HOMEBREW_PACK_VERSION = 1;

const SIZES = ['Diminuto', 'Pequeño', 'Mediano', 'Grande', 'Enorme', 'Gigante'];
const SCHOOLS = [
  'Abjuración', 'Adivinación', 'Conjuración', 'Encantamiento',
  'Evocación', 'Ilusión', 'Nigromancia', 'Transmutación',
];
const ITEM_TYPES: InventoryItem['type'][] = ['Arma', 'Armadura', 'Poción', 'Pergamino', 'Anillo', 'Tesoro', 'General'];
const ITEM_RARITIES: InventoryItem['rarity'][] = ['Común', 'Poco Común', 'Raro', 'Muy Raro', 'Legendario', 'Artefacto'];

const statFields: HomebrewField[] = (['str', 'dex', 'con', 'int', 'wis', 'cha'] as const).map(key => ({
  key,
  label: ({ str: 'Fuerza', dex: 'Destreza', con: 'Constitución', int: 'Inteligencia', wis: 'Sabiduría', cha: 'Carisma' })[key],
  type: 'number' as const,
  min: 1,
  max: 30,
  defaultValue: 10,
}));

export const HOMEBREW_TEMPLATES: Record<HomebrewKind, HomebrewTemplate> = {
  monster: {
    kind: 'monster',
    label: 'Monstruos',
    singular: 'Monstruo',
    description: 'Criaturas propias listas para mandar al bestiario o a la iniciativa.',
    fields: [
      { key: 'size', label: 'Tamaño', type: 'select', options: SIZES, defaultValue: 'Mediano' },
      { key: 'type', label: 'Tipo', type: 'text', placeholder: 'Humanoide', defaultValue: 'Humanoide' },
      { key: 'alignment', label: 'Alineamiento', type: 'text', placeholder: 'Neutral Malvado', defaultValue: 'Neutral' },
      { key: 'ac', label: 'CA', type: 'number', min: 0, max: 40, defaultValue: 12 },
      { key: 'hp_max', label: 'PG máximos', type: 'number', min: 1, max: 2000, defaultValue: 10 },
      { key: 'speed', label: 'Velocidad', type: 'text', placeholder: '30 ft.', defaultValue: '30 ft.' },
      { key: 'cr', label: 'Valor de desafío', type: 'text', placeholder: '1/4', defaultValue: '1' },
      ...statFields,
      {
        key: 'traits',
        label: 'Rasgos',
        type: 'textarea',
        hint: 'Un rasgo por línea: "Nombre: descripción".',
        defaultValue: '',
      },
      {
        key: 'actions',
        label: 'Acciones',
        type: 'textarea',
        hint: 'Una acción por línea: "Nombre: descripción".',
        defaultValue: '',
      },
      {
        key: 'legendary',
        label: 'Acciones legendarias',
        type: 'textarea',
        hint: 'Una por línea: "Nombre: descripción". Opcional.',
        defaultValue: '',
      },
    ],
  },
  item: {
    kind: 'item',
    label: 'Objetos mágicos',
    singular: 'Objeto',
    description: 'Objetos que se envían al inventario con tipo, rareza y valor.',
    fields: [
      { key: 'type', label: 'Tipo', type: 'select', options: ITEM_TYPES, defaultValue: 'General' },
      { key: 'rarity', label: 'Rareza', type: 'select', options: ITEM_RARITIES, defaultValue: 'Común' },
      { key: 'weight', label: 'Peso (lb)', type: 'number', min: 0, max: 10000, defaultValue: 0 },
      { key: 'value_gp', label: 'Valor (po)', type: 'number', min: 0, max: 10000000, defaultValue: 0 },
      { key: 'description', label: 'Descripción', type: 'textarea', defaultValue: '' },
    ],
  },
  spell: {
    kind: 'spell',
    label: 'Conjuros',
    singular: 'Conjuro',
    description: 'Conjuros que se envían al grimorio con todos sus datos.',
    fields: [
      { key: 'level', label: 'Nivel (0 = truco)', type: 'number', min: 0, max: 9, defaultValue: 1 },
      { key: 'school', label: 'Escuela', type: 'select', options: SCHOOLS, defaultValue: 'Evocación' },
      { key: 'casting_time', label: 'Tiempo de lanzamiento', type: 'text', defaultValue: '1 acción' },
      { key: 'range', label: 'Alcance', type: 'text', defaultValue: '60 ft.' },
      { key: 'components', label: 'Componentes', type: 'text', defaultValue: 'V, S' },
      { key: 'duration', label: 'Duración', type: 'text', defaultValue: 'Instantáneo' },
      { key: 'classes', label: 'Clases', type: 'text', hint: 'Separadas por comas.', defaultValue: 'Mago' },
      { key: 'description', label: 'Descripción', type: 'textarea', defaultValue: '' },
    ],
  },
  race: {
    kind: 'race',
    label: 'Razas',
    singular: 'Raza',
    description: 'Razas jugables con sus rasgos y bonificadores.',
    fields: [
      { key: 'size', label: 'Tamaño', type: 'select', options: SIZES, defaultValue: 'Mediano' },
      { key: 'speed', label: 'Velocidad', type: 'text', defaultValue: '30 ft.' },
      { key: 'ability_bonuses', label: 'Bonificadores', type: 'text', placeholder: '+2 CON, +1 SAB', defaultValue: '' },
      { key: 'traits', label: 'Rasgos', type: 'textarea', hint: 'Un rasgo por línea.', defaultValue: '' },
      { key: 'description', label: 'Descripción', type: 'textarea', defaultValue: '' },
    ],
  },
  class: {
    kind: 'class',
    label: 'Clases',
    singular: 'Clase',
    description: 'Clases jugables con dado de golpe y aptitudes.',
    fields: [
      { key: 'hit_die', label: 'Dado de golpe', type: 'text', placeholder: 'd8', defaultValue: 'd8' },
      { key: 'primary_ability', label: 'Característica principal', type: 'text', defaultValue: '' },
      { key: 'saving_throws', label: 'Tiradas de salvación', type: 'text', defaultValue: '' },
      { key: 'proficiencies', label: 'Competencias', type: 'textarea', defaultValue: '' },
      { key: 'features', label: 'Aptitudes', type: 'textarea', hint: 'Una aptitud por línea.', defaultValue: '' },
      { key: 'description', label: 'Descripción', type: 'textarea', defaultValue: '' },
    ],
  },
  rule: {
    kind: 'rule',
    label: 'Reglas de la casa',
    singular: 'Regla',
    description: 'Reglas propias para consultar en la mesa.',
    fields: [
      {
        key: 'category',
        label: 'Categoría',
        type: 'select',
        options: ['Combate', 'Magia', 'Exploración', 'Social', 'Descanso', 'General'],
        defaultValue: 'General',
      },
      { key: 'rule', label: 'Regla', type: 'textarea', defaultValue: '' },
    ],
  },
};

/** Orden en que se muestran las pestañas de tipos. */
export const HOMEBREW_KINDS: HomebrewKind[] = ['monster', 'item', 'spell', 'race', 'class', 'rule'];

export const isHomebrewKind = (value: unknown): value is HomebrewKind =>
  typeof value === 'string' && HOMEBREW_KINDS.includes(value as HomebrewKind);

/** Valores por defecto de la plantilla de un tipo (fila nueva del formulario). */
export function defaultFields(kind: HomebrewKind): Record<string, string | number> {
  const out: Record<string, string | number> = {};
  for (const field of HOMEBREW_TEMPLATES[kind].fields) out[field.key] = field.defaultValue;
  return out;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const clampNumber = (value: unknown, fallback: number, min?: number, max?: number): number => {
  const n = typeof value === 'number' && Number.isFinite(value)
    ? value
    : typeof value === 'string' && value.trim() !== '' && Number.isFinite(Number(value))
      ? Number(value)
      : fallback;
  const lo = min ?? -Infinity;
  const hi = max ?? Infinity;
  return Math.min(hi, Math.max(lo, n));
};

const text = (value: unknown, max = 5000): string =>
  typeof value === 'string' ? value.slice(0, max) : '';

/** Texto corto, para nombres y etiquetas. */
const shortText = (value: unknown, max = 200): string => text(value, max);

/**
 * Convierte valores crudos a la forma que espera la plantilla: números
 * acotados, opciones válidas y textos recortados. Los campos desconocidos
 * (de una plantilla vieja) se descartan.
 */
export function normalizeFields(
  kind: HomebrewKind,
  raw: unknown,
): Record<string, string | number> {
  const source = isRecord(raw) ? raw : {};
  const out: Record<string, string | number> = {};
  for (const field of HOMEBREW_TEMPLATES[kind].fields) {
    const value = source[field.key];
    // Campo ausente: manda el valor por defecto de la plantilla.
    if (value === undefined || value === null) {
      out[field.key] = field.defaultValue;
      continue;
    }
    if (field.type === 'number') {
      out[field.key] = clampNumber(value, Number(field.defaultValue), field.min, field.max);
    } else if (field.type === 'select') {
      const allowed = field.options ?? [];
      out[field.key] = typeof value === 'string' && allowed.includes(value)
        ? value
        : String(field.defaultValue);
    } else {
      out[field.key] = text(value, field.type === 'textarea' ? 10000 : 300);
    }
  }
  return out;
}

/** Valida una entrada (campaña importada, pack o fila de Supabase). */
export function normalizeHomebrewEntry(raw: unknown): HomebrewEntry | null {
  if (!isRecord(raw) || !isHomebrewKind(raw.kind)) return null;
  const name = shortText(raw.name).trim();
  if (!name) return null;
  const now = new Date().toISOString();
  return {
    id: typeof raw.id === 'string' && raw.id.trim() ? raw.id : `hb-${Date.now()}${Math.floor(Math.random() * 1000)}`,
    kind: raw.kind,
    name,
    summary: shortText(raw.summary, 300),
    fields: normalizeFields(raw.kind, raw.fields),
    tags: Array.isArray(raw.tags)
      ? raw.tags.filter((tag): tag is string => typeof tag === 'string').map(tag => shortText(tag, 40)).slice(0, 12)
      : [],
    imported: Boolean(raw.imported),
    created_at: typeof raw.created_at === 'string' ? raw.created_at : now,
    updated_at: typeof raw.updated_at === 'string' ? raw.updated_at : now,
  };
}

export function sanitizeHomebrewEntries(raw: unknown): HomebrewEntry[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map(normalizeHomebrewEntry)
    .filter((entry): entry is HomebrewEntry => entry !== null);
}

/** Fila de Supabase (snake_case) → entrada de la app. */
export function rowToHomebrewEntry(row: unknown): HomebrewEntry | null {
  if (!isRecord(row)) return null;
  return normalizeHomebrewEntry({
    ...row,
    id: row.client_id ?? row.id,
    fields: row.fields,
    tags: row.tags,
  });
}

/** Entrada de la app → fila de Supabase. */
export function homebrewEntryToRow(entry: HomebrewEntry, campaignId: string) {
  return {
    campaign_id: campaignId,
    client_id: entry.id,
    kind: entry.kind,
    name: entry.name,
    summary: entry.summary,
    fields: entry.fields,
    tags: entry.tags,
  };
}

// ---- Plantillas: "Nombre: descripción" en una línea -----------------------

/** Convierte un texto de líneas "Nombre: descripción" en rasgos/acciones. */
export function parseNamedLines(value: unknown): MonsterTraitAction[] {
  if (typeof value !== 'string') return [];
  return value
    .split(/\r?\n/)
    .map(line => line.trim())
    .filter(Boolean)
    .map(line => {
      const sep = line.indexOf(':');
      if (sep < 1) return { name: line.slice(0, 120), desc: '' };
      return {
        name: line.slice(0, sep).trim().slice(0, 120),
        desc: line.slice(sep + 1).trim().slice(0, 2000),
      };
    });
}

const asText = (entry: HomebrewEntry, key: string): string =>
  typeof entry.fields[key] === 'string' ? entry.fields[key] as string : '';

const asNumber = (entry: HomebrewEntry, key: string, fallback: number): number =>
  typeof entry.fields[key] === 'number' && Number.isFinite(entry.fields[key])
    ? entry.fields[key] as number
    : fallback;

// ---- Conexión con los módulos existentes ---------------------------------

/** Entrada de tipo monstruo → ficha del bestiario. */
export function homebrewToMonster(entry: HomebrewEntry): Monster {
  return {
    id: `mon-${entry.id}`,
    name: entry.name,
    size: asText(entry, 'size') || 'Mediano',
    type: asText(entry, 'type') || 'Criatura',
    alignment: asText(entry, 'alignment') || 'Neutral',
    ac: asNumber(entry, 'ac', 10),
    hp_max: Math.max(1, asNumber(entry, 'hp_max', 10)),
    speed: asText(entry, 'speed') || '30 ft.',
    stats: {
      str: asNumber(entry, 'str', 10),
      dex: asNumber(entry, 'dex', 10),
      con: asNumber(entry, 'con', 10),
      int: asNumber(entry, 'int', 10),
      wis: asNumber(entry, 'wis', 10),
      cha: asNumber(entry, 'cha', 10),
    },
    cr: asText(entry, 'cr') || '0',
    traits: parseNamedLines(entry.fields.traits),
    actions: parseNamedLines(entry.fields.actions),
    legendary: parseNamedLines(entry.fields.legendary),
    isCustom: true,
    created_at: entry.created_at,
  };
}

/** Entrada de tipo objeto → objeto del inventario. */
export function homebrewToItem(entry: HomebrewEntry): InventoryItem {
  const type = asText(entry, 'type') as InventoryItem['type'];
  const rarity = asText(entry, 'rarity') as InventoryItem['rarity'];
  return {
    id: `item-${entry.id}`,
    name: entry.name,
    type: ITEM_TYPES.includes(type) ? type : 'General',
    rarity: ITEM_RARITIES.includes(rarity) ? rarity : 'Común',
    weight: asNumber(entry, 'weight', 0),
    value_gp: asNumber(entry, 'value_gp', 0),
    assigned_to: 'Bolsa General',
    description: asText(entry, 'description').slice(0, 5000),
    quantity: 1,
    created_at: entry.created_at,
  };
}

/** Entrada de tipo conjuro → conjuro del grimorio. */
export function homebrewToSpell(entry: HomebrewEntry): Spell {
  const level = Math.min(9, Math.max(0, Math.round(asNumber(entry, 'level', 1))));
  return {
    id: `sp-${entry.id}`,
    name: entry.name,
    level,
    school: asText(entry, 'school') || 'Evocación',
    casting_time: asText(entry, 'casting_time') || '1 acción',
    range: asText(entry, 'range') || 'Personal',
    components: asText(entry, 'components') || 'V',
    duration: asText(entry, 'duration') || 'Instantáneo',
    description: asText(entry, 'description').slice(0, 10000),
    classes: asText(entry, 'classes').split(',').map(c => c.trim()).filter(Boolean),
    isCustom: true,
    created_at: entry.created_at,
  };
}

/** Módulo que acepta una entrada; `null` si su tipo no se importa. */
export function homebrewTarget(kind: HomebrewKind): 'monsters' | 'items' | 'spells' | null {
  if (kind === 'monster') return 'monsters';
  if (kind === 'item') return 'items';
  if (kind === 'spell') return 'spells';
  return null;
}

// ---- Packs: compartir contenido casero entre campañas --------------------

export interface HomebrewPack {
  format: typeof HOMEBREW_PACK_FORMAT;
  version: number;
  exportedAt: string;
  entries: HomebrewEntry[];
}

export function buildHomebrewPack(entries: HomebrewEntry[]): HomebrewPack {
  return {
    format: HOMEBREW_PACK_FORMAT,
    version: HOMEBREW_PACK_VERSION,
    exportedAt: new Date().toISOString(),
    entries,
  };
}

/** Valida un pack importado. Lanza un Error con mensaje apto para el DM. */
export function parseHomebrewPack(raw: string): HomebrewEntry[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error('El archivo no es un JSON válido.');
  }
  if (!isRecord(parsed) || parsed.format !== HOMEBREW_PACK_FORMAT) {
    throw new Error('Este archivo no es un pack de Homebrew de DM Companion.');
  }
  const entries = sanitizeHomebrewEntries(parsed.entries);
  if (!entries.length) throw new Error('El pack no contiene entradas válidas.');
  return entries;
}

export function downloadHomebrewPack(entries: HomebrewEntry[]): void {
  const pack = buildHomebrewPack(entries);
  const stamp = pack.exportedAt.slice(0, 10);
  const blob = new Blob([JSON.stringify(pack, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `homebrew-${stamp}.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
