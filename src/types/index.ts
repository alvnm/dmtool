export type Alignment = 
  | 'Legal Bueno' | 'Neutral Bueno' | 'Caótico Bueno'
  | 'Legal Neutral' | 'Neutral' | 'Caótico Neutral'
  | 'Legal Malvado' | 'Neutral Malvado' | 'Caótico Malvado'
  | 'Unaligned';

export interface MonsterStats {
  str: number;
  dex: number;
  con: number;
  int: number;
  wis: number;
  cha: number;
}

export interface MonsterTraitAction {
  name: string;
  desc: string;
}

/**
 * Bloque de estadísticas 5e reutilizado por el creador de monstruos y por el
 * NPC con bloque de combate opcional (mismos campos, misma UI, misma ficha).
 */
export interface StatBlock {
  stats: MonsterStats;
  ac: number;
  hp_max: number;
  speed: string;
  cr: string;
  traits: MonsterTraitAction[];
  actions: MonsterTraitAction[];
  legendary: MonsterTraitAction[];
}

export interface Monster {
  id: string;
  name: string;
  size: string;
  type: string;
  alignment: string;
  ac: number;
  hp_max: number;
  speed: string;
  stats: MonsterStats;
  cr: string;
  actions: MonsterTraitAction[];
  traits: MonsterTraitAction[];
  /** Acciones legendarias (opcional: solo criaturas con acceso legendary). */
  legendary?: MonsterTraitAction[];
  isCustom?: boolean;
  created_at?: string;
}

export interface Spell {
  id: string;
  name: string;
  level: number;
  school: string;
  casting_time: string;
  range: string;
  components: string;
  duration: string;
  description: string;
  classes: string[];
  isCustom?: boolean;
  created_at?: string;
}

export type NpcDisposition = 'Aliado' | 'Amigable' | 'Neutral' | 'Hostil' | 'Enemigo';

/** Valores válidos de disposición, en el orden en que se muestran en la UI. */
export const NPC_DISPOSITIONS = ['Aliado', 'Amigable', 'Neutral', 'Hostil', 'Enemigo'] as const;

export interface NPC {
  id: string;
  name: string;
  race: string;
  alignment: string;
  background?: string;
  personality?: string;
  disposition: NpcDisposition;
  location?: string;
  secret_notes?: string;
  /** Bloque de combate opcional: presente solo si el DM lo configura. */
  statblock?: StatBlock;
  created_at?: string;
}

export interface InventoryItem {
  id: string;
  name: string;
  type: 'Arma' | 'Armadura' | 'Poción' | 'Pergamino' | 'Anillo' | 'Tesoro' | 'General';
  rarity: 'Común' | 'Poco Común' | 'Raro' | 'Muy Raro' | 'Legendario' | 'Artefacto';
  weight: number;
  value_gp: number;
  assigned_to: string;
  description: string;
  quantity?: number;
  equipped?: boolean;
  attuned?: boolean;
  created_at?: string;
  last_modified_by?: string;
}

/**
 * Objeto del catálogo oficial (SRD 5.1) que sirve de plantilla al registrar
 * un objeto en el inventario. No es un objeto de campaña: no persiste.
 */
export interface OfficialItem {
  id: string;
  name: string;
  type: InventoryItem['type'];
  rarity: InventoryItem['rarity'];
  weight: number;
  value_gp: number;
  description: string;
  /** Categoría del SRD (p. ej. "Armas", "Equipo de aventuras", "Anillo"). */
  category: string;
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  author: string;
  entityType: 'item' | 'combatant' | 'party' | 'note';
  action: 'create' | 'update' | 'delete' | 'transfer';
  summary: string;
}

/** Conjuro anunciado por el DM para el combatiente en su turno. */
export interface CombatCast {
  name: string;
  level: number;
  description: string;
  at: number;
}

export interface Combatant {
  id: string;
  name: string;
  initiative: number;
  hp_current: number;
  hp_max: number;
  /** Puntos de golpe temporales según las reglas de D&D 5e */
  hp_temp?: number;
  ac: number;
  is_player: boolean;
  conditions: string[];
  /**
   * Rondas restantes de cada condición. `null` = hasta que se salve;
   * la clave puede no existir (se trata como temporal indefinido).
   */
  condition_rounds?: Record<string, number | null>;
  /** Modificador de DEST usado por el botón "Lanzar Iniciativa". */
  dex_mod?: number;
  /** Conjuro lanzado en el turno actual (se muestra en la fila activa). */
  casting?: CombatCast;
  turn_order?: number;
  created_at?: string;
}

export type NoteCategory = 'General' | 'Lore' | 'Misión' | 'Sesión' | 'Combate' | 'NPCs';

/**
 * Hoja de personaje adjunta. El archivo vive en IndexedDB (solo este
 * navegador); la ficha de campaña guarda únicamente sus datos descriptivos.
 */
export interface CharacterSheet {
  /** Clave del archivo en el almacenamiento local de hojas. */
  id: string;
  /** Nombre original del archivo. */
  name: string;
  mimeType: string;
  /** Tipo de vista previa disponible. */
  kind: 'image' | 'document';
  /** Tamaño original en bytes. */
  size: number;
}

/** Ficha resumen de un personaje jugador (gestor de grupo). */
export interface PartyMember {
  id: string;
  name: string;
  className: string;
  level: number;
  ac: number;
  maxHp: number;
  /** Modificador de Sabiduría usado para la percepción pasiva. */
  wisMod: number;
  /** Percepción pasiva a mano; si no, se calcula como 10 + mod. Sabiduría. */
  passivePerception?: number | null;
  /** Iniciativa reportada por el jugador. */
  initiative: number;
  notes?: string;
  /** Hoja de personaje adjunta (imagen o PDF), si el DM la subió. */
  sheet?: CharacterSheet | null;
}

/** Tipos de contenido casero que admite la sección Homebrew. */
export type HomebrewKind = 'monster' | 'item' | 'spell' | 'race' | 'class' | 'rule';

/**
 * Contenido casero del DM (monstruo, objeto, conjuro, raza, clase o regla).
 * Los campos propios del tipo viven en `fields` y los define la plantilla de
 * `src/lib/homebrew.ts`; así un tipo nuevo no toca la base de datos ni la UI.
 */
export interface HomebrewEntry {
  id: string;
  kind: HomebrewKind;
  name: string;
  /** Descripción de una línea para la tarjeta y el buscador. */
  summary: string;
  /** Valores de la plantilla, por clave de campo. */
  fields: Record<string, string | number>;
  tags: string[];
  /** Ya se envió al módulo correspondiente (bestiario, inventario, grimorio). */
  imported?: boolean;
  created_at: string;
  updated_at: string;
}

export interface DMNote {
  id: string;
  title: string;
  content: string;
  category: NoteCategory;
  pinned: boolean;
  campaign_id?: string;
  updated_at?: string;
}
