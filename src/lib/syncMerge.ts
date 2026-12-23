/**
 * Fusión a tres bandas de la campaña: base (última versión vista de la nube),
 * local y nube.
 *
 * Sin la base no se puede saber si una fila que falta es nueva o está borrada,
 * ni cuál de las dos versiones cambió. Con ella:
 *  - lo que solo cambió en un lado se conserva, venga de donde venga;
 *  - un borrado se propaga, salvo que el otro lado haya editado la fila;
 *  - si ambos cambiaron campos distintos, se combinan;
 *  - si ambos cambiaron el mismo campo gana este dispositivo, excepto en los
 *    textos largos, que conservan las dos versiones.
 */
import { isCustomMonster, isCustomSpell, mapCampaignToRows, mapRowsToCampaign } from '@/lib/campaignSync';
import { sanitizeHomebrewEntries } from '@/lib/homebrew';
import type { CampaignSyncPayload } from '@/lib/campaignSync';
import type { HomebrewEntry, Monster, Spell } from '@/types';

export const SYNC_KEYS = [
  'monsters', 'spells', 'npcs', 'items', 'combatants', 'notes', 'party', 'homebrew',
] as const;
export type SyncKey = (typeof SYNC_KEYS)[number];

export type SyncData = CampaignSyncPayload & { homebrew: HomebrewEntry[] };
export type SyncRow = { id: string } & Record<string, unknown>;

/** Lo que este dispositivo sabe de una colección en la nube. */
export interface CollectionBase {
  /** Campaña (o encuentro) de la que proceden las filas. */
  scope: string;
  rows: SyncRow[];
  /** Filas que existen en la nube pero no se pudieron leer: no se tocan. */
  unreadable: string[];
}
export type SyncBase = Partial<Record<SyncKey, CollectionBase>>;

export interface CloudSnapshot {
  campaignId: string;
  encounterId: string;
  /** `null`: la tabla no está disponible y la colección queda como está. */
  data: Record<SyncKey, SyncRow[] | null>;
  unreadable: Partial<Record<SyncKey, string[]>>;
}

export interface SyncChanges {
  upserts: Partial<Record<SyncKey, SyncRow[]>>;
  deleted: Partial<Record<SyncKey, string[]>>;
}

/** Campos que no son contenido o que la nube no guarda. */
const IGNORED_FIELDS = new Set(['id', 'isCustom', 'imported', 'created_at', 'updated_at']);

/** Textos en los que un conflicto conserva ambas versiones. */
const LONG_TEXT: Partial<Record<SyncKey, string[]>> = {
  notes: ['content'],
  npcs: ['secret_notes'],
  party: ['notes'],
};
export const CONFLICT_MARK = '--- Versión de otro dispositivo ---';

/** JSON con claves ordenadas y sin `undefined`: JSONB no conserva el orden. */
function stable(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stable).join(',')}]`;
  if (value && typeof value === 'object') {
    return `{${Object.entries(value)
      .filter(([, v]) => v !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : 1))
      .map(([k, v]) => `${JSON.stringify(k)}:${stable(v)}`)
      .join(',')}}`;
  }
  return JSON.stringify(value) ?? 'null';
}

const same = (a: unknown, b: unknown) => a === b || stable(a) === stable(b);

const contentKeys = (...rows: SyncRow[]) =>
  Array.from(new Set(rows.flatMap(row => Object.keys(row)))).filter(k => !IGNORED_FIELDS.has(k));

const sameRow = (a: SyncRow, b: SyncRow) => contentKeys(a, b).every(k => same(a[k], b[k]));

const byId = (rows: SyncRow[]) => new Map(rows.map(row => [row.id, row]));

const EMPTY: SyncData = {
  monsters: [], spells: [], npcs: [], items: [], combatants: [], notes: [], party: [], homebrew: [],
};

/**
 * Filas locales tal y como volverían de la nube, para poder compararlas.
 * Quedan fuera las que no se sincronizan (SRD) o no son válidas (sin nombre).
 */
export function canonicalRows(key: SyncKey, local: readonly unknown[]): Map<string, SyncRow> {
  if (key === 'homebrew') return byId(sanitizeHomebrewEntries(local) as unknown as SyncRow[]);

  let rows = local as SyncRow[];
  // La app ordena los turnos por posición en la lista, no por `turn_order`.
  if (key === 'combatants') rows = rows.map((row, index) => ({ ...row, turn_order: index }));
  if (key === 'monsters') rows = rows.filter(row => isCustomMonster(row as unknown as Monster));
  if (key === 'spells') rows = rows.filter(row => isCustomSpell(row as unknown as Spell));

  const table = mapCampaignToRows('local', 'local', { ...EMPTY, [key]: rows })[key];
  return byId(mapRowsToCampaign({ [key]: table })[key] as unknown as SyncRow[]);
}

function mergeText(local: string, cloud: string): string {
  if (local.includes(cloud)) return local;
  if (cloud.includes(local)) return cloud;
  return `${local}\n\n${CONFLICT_MARK}\n${cloud}`;
}

/** Combina una fila presente en los dos lados. Devuelve solo los campos que cambian. */
function mergeRow(
  key: SyncKey,
  base: SyncRow | undefined,
  local: SyncRow,
  cloud: SyncRow,
  preferLocal: boolean,
): Record<string, unknown> | null {
  const patch: Record<string, unknown> = {};
  for (const field of contentKeys(local, cloud)) {
    if (same(local[field], cloud[field])) continue;
    const localChanged = base ? !same(local[field], base[field]) : preferLocal;
    const cloudChanged = base ? !same(cloud[field], base[field]) : true;
    const isText = LONG_TEXT[key]?.includes(field);

    if (isText && cloudChanged && (localChanged || !base)) {
      const merged = mergeText(String(local[field] ?? ''), String(cloud[field] ?? ''));
      if (merged !== local[field]) patch[field] = merged;
    } else if (!localChanged) {
      patch[field] = cloud[field];
    }
  }
  if (!Object.keys(patch).length) return null;
  if (cloud.updated_at !== undefined) patch.updated_at = cloud.updated_at;
  return patch;
}

/**
 * Aplica la nube sobre la lista local. Conserva los campos que solo existen en
 * este dispositivo y devuelve la misma referencia si no hay nada que cambiar.
 */
export function mergeCollection<T extends { id: string }>(
  key: SyncKey,
  base: CollectionBase | undefined,
  local: T[],
  cloud: SyncRow[],
  options: { unreadable?: string[]; preferLocal?: boolean } = {},
): T[] {
  const canonical = canonicalRows(key, local);
  const baseRows = byId(base?.rows ?? []);
  const cloudRows = byId(cloud);
  const untouchable = new Set([...(options.unreadable ?? []), ...(base?.unreadable ?? [])]);
  const localIds = new Set(local.map(row => row.id));
  const order = new Map<string, number>();
  let changed = false;

  const merged: T[] = [];
  for (const row of local) {
    const mine = canonical.get(row.id);
    const theirs = cloudRows.get(row.id);
    const before = baseRows.get(row.id);
    order.set(row.id, Number(mine?.turn_order ?? 0));

    if (theirs && mine) {
      const patch = mergeRow(key, before, mine, theirs, options.preferLocal ?? false);
      if (patch) {
        changed = true;
        if ('turn_order' in patch) order.set(row.id, Number(patch.turn_order));
        merged.push({ ...row, ...patch });
        continue;
      }
    } else if (!theirs && mine && before && !untouchable.has(row.id) && sameRow(mine, before)) {
      changed = true; // Borrada en otro dispositivo y sin cambios aquí.
      continue;
    }
    merged.push(row);
  }

  for (const row of cloud) {
    if (localIds.has(row.id)) continue;
    const before = baseRows.get(row.id);
    // Borrada aquí: solo reaparece si otro dispositivo la editó después.
    if (before && sameRow(row, before)) continue;
    changed = true;
    order.set(row.id, Number(row.turn_order ?? 0));
    merged.push(row as unknown as T);
  }

  if (!changed) return local;
  if (key === 'combatants') merged.sort((a, b) => order.get(a.id)! - order.get(b.id)!);
  return merged;
}

/** Cambios locales que la nube todavía no tiene. */
export function diffCampaign(base: SyncBase, local: SyncData): SyncChanges {
  const changes: SyncChanges = { upserts: {}, deleted: {} };
  for (const key of SYNC_KEYS) {
    const known = base[key];
    if (!known) continue; // Sin haber leído la nube no se escribe nada.
    const untouchable = new Set(known.unreadable);
    const before = byId(known.rows);
    const localIds = new Set((local[key] as { id: string }[]).map(row => row.id));

    const upserts = Array.from(canonicalRows(key, local[key]).values()).filter(row => {
      const old = before.get(row.id);
      return !untouchable.has(row.id) && !(old && sameRow(row, old));
    });
    const deleted = known.rows
      .map(row => row.id)
      .filter(id => !localIds.has(id) && !untouchable.has(id));

    if (upserts.length) changes.upserts[key] = upserts;
    if (deleted.length) changes.deleted[key] = deleted;
  }
  return changes;
}

export const hasChanges = (changes: SyncChanges): boolean =>
  Object.keys(changes.upserts).length > 0 || Object.keys(changes.deleted).length > 0;

const MAX_BATCH_ROWS = 200;
const MAX_BATCH_CHARS = 250_000;

/** Divide los cambios para no superar el límite de cuerpo de la API (1 MB). */
export function batchChanges(changes: SyncChanges): SyncChanges[] {
  const batches: SyncChanges[] = [];
  let current: SyncChanges = { upserts: {}, deleted: {} };
  let rows = 0;
  let chars = 0;
  const add = (size: number) => {
    if (rows > 0 && (rows >= MAX_BATCH_ROWS || chars + size > MAX_BATCH_CHARS)) {
      batches.push(current);
      current = { upserts: {}, deleted: {} };
      rows = 0;
      chars = 0;
    }
    rows += 1;
    chars += size;
  };
  for (const key of SYNC_KEYS) {
    for (const row of changes.upserts[key] ?? []) {
      add(JSON.stringify(row).length);
      (current.upserts[key] ??= []).push(row);
    }
    for (const id of changes.deleted[key] ?? []) {
      add(id.length);
      (current.deleted[key] ??= []).push(id);
    }
  }
  if (rows > 0) batches.push(current);
  return batches;
}

/** Base resultante tras guardar `changes` en la nube. */
export function applyChanges(base: SyncBase, changes: SyncChanges): SyncBase {
  const next: SyncBase = { ...base };
  for (const key of SYNC_KEYS) {
    const known = base[key];
    const upserts = changes.upserts[key];
    const deleted = changes.deleted[key];
    if (!known || (!upserts && !deleted)) continue;
    const rows = byId(known.rows);
    upserts?.forEach(row => rows.set(row.id, row));
    deleted?.forEach(id => rows.delete(id));
    next[key] = { ...known, rows: Array.from(rows.values()) };
  }
  return next;
}

export const scopeFor = (key: SyncKey, ids: { campaignId: string; encounterId: string }): string =>
  key === 'combatants' ? ids.encounterId : ids.campaignId;

/** Base aplicable a esta campaña: la de otra campaña no significa nada aquí. */
export function baseFor(base: SyncBase, key: SyncKey, cloud: CloudSnapshot): CollectionBase | undefined {
  const known = base[key];
  return known?.scope === scopeFor(key, cloud) ? known : undefined;
}

/** Base resultante tras leer la nube. */
export function baseFromCloud(previous: SyncBase, cloud: CloudSnapshot): SyncBase {
  const next: SyncBase = {};
  for (const key of SYNC_KEYS) {
    const rows = cloud.data[key];
    if (rows) {
      next[key] = { scope: scopeFor(key, cloud), rows, unreadable: cloud.unreadable[key] ?? [] };
    } else {
      const known = baseFor(previous, key, cloud);
      if (known) next[key] = known;
    }
  }
  return next;
}
