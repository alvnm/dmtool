/**
 * Carga del compendio SRD (bestiario + grimorio + objetos) servido por
 * `/api/compendium` con caché en IndexedDB para funcionar sin red sin saturar
 * `localStorage`.
 */
import { Monster, OfficialItem, Spell } from '@/types';
import {
  getCachedCompendium,
  saveCachedCompendium,
  type CompendiumKind,
} from '@/lib/compendiumStorage';

interface CompendiumResponse<T> {
  kind: string;
  count: number;
  data: T[];
}

async function fetchKind<T>(kind: CompendiumKind): Promise<T[]> {
  try {
    const res = await fetch(`/api/compendium?kind=${kind}`, { credentials: 'same-origin' });
    if (!res.ok) throw new Error(`compendium ${kind}: HTTP ${res.status}`);
    const body = (await res.json()) as CompendiumResponse<T>;
    if (!Array.isArray(body.data)) throw new Error(`compendium ${kind}: respuesta inválida`);
    void saveCachedCompendium(kind, body.data);
    return body.data;
  } catch (err) {
    const cached = await getCachedCompendium<T>(kind);
    if (cached && cached.length > 0) return cached;
    throw err;
  }
}

export function loadCachedBestiary(): Promise<Monster[] | null> {
  return getCachedCompendium<Monster>('monsters');
}

export function loadCachedGrimoire(): Promise<Spell[] | null> {
  return getCachedCompendium<Spell>('spells');
}

export function loadBestiary(): Promise<Monster[]> {
  return fetchKind<Monster>('monsters');
}

export function loadGrimoire(): Promise<Spell[]> {
  return fetchKind<Spell>('spells');
}

/** Catálogo de objetos oficiales con el que se rellena el alta de inventario. */
export function loadOfficialItems(): Promise<OfficialItem[]> {
  return fetchKind<OfficialItem>('items');
}

const normKey = (name: string) =>
  name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '');

/**
 * Une el contenido propio con el compendio SRD para mostrarlo, sin duplicar.
 * No sirve para sincronizar: descarta filas con el mismo nombre
 * (para eso está `syncMerge.ts`). Compara
 * por id y, en segundo lugar, por nombre normalizado.
 * La base manda; lo que aporta la otra lista se añade al final.
 */
export function mergeById<T extends { id: string; name: string }>(base: T[], extra: T[]): T[] {
  const out = [...base];
  const ids = new Set(base.map((x) => x.id));
  const names = new Set(base.map((x) => normKey(x.name)));
  for (const row of extra) {
    const key = normKey(row.name);
    if (ids.has(row.id) || (key && names.has(key))) continue;
    ids.add(row.id);
    if (key) names.add(key);
    out.push(row);
  }
  return out;
}
