/**
 * Lectura y escritura de la campaña en Supabase. La comparten `/api/campaign`
 * (con cifrado en el servidor) y el modo de credenciales pegadas en Ajustes.
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import { mapCampaignToRows, mapRowsToCampaign, type CampaignSyncPayload } from '@/lib/campaignSync';
import { homebrewEntryToRow, rowToHomebrewEntry, sanitizeHomebrewEntries } from '@/lib/homebrew';
import { SYNC_KEYS, type CloudSnapshot, type SyncChanges, type SyncKey, type SyncRow } from '@/lib/syncMerge';

type Row = Record<string, unknown>;
export type CampaignContext = { campaignId: string; encounterId: string };

const TABLES: Record<SyncKey, string> = {
  monsters: 'monsters',
  spells: 'spells',
  npcs: 'npcs',
  items: 'items',
  combatants: 'initiative_combatants',
  notes: 'dm_notes',
  party: 'party_members',
  homebrew: 'homebrew_entries',
};

/** Columna cifrada en reposo de cada colección. */
const SECRET_FIELD: Partial<Record<SyncKey, string>> = { notes: 'content', npcs: 'secret_notes' };

const scopeColumn = (key: SyncKey) => (key === 'combatants' ? 'encounter_id' : 'campaign_id');
const scopeId = (key: SyncKey, ctx: CampaignContext) =>
  key === 'combatants' ? ctx.encounterId : ctx.campaignId;

/** Supabase devuelve como mucho 1000 filas por consulta. */
const PAGE_SIZE = 1000;
/** Los borrados viajan en la URL: lotes pequeños. */
const DELETE_CHUNK = 100;

export class CloudError extends Error {
  constructor(message: string, readonly code?: string) {
    super(message);
    this.name = 'CloudError';
  }
}

const isMissingTable = (code?: string) => code === '42P01' || code === 'PGRST205';

/** Localiza (o crea) la campaña del DM y su encuentro activo. */
export async function resolveCampaignContext(
  client: SupabaseClient,
  userId: string,
  requestedCampaignId?: string | null,
): Promise<CampaignContext> {
  const fail = (message: string, error: { code?: string } | null): never => {
    throw new CloudError(message, error?.code);
  };

  let campaignId: string | null = null;
  if (requestedCampaignId) {
    const { data, error } = await client
      .from('campaigns').select('id').eq('id', requestedCampaignId).eq('dm_user_id', userId).maybeSingle();
    if (error) fail('No se pudo consultar la campaña en la base de datos.', error);
    if (data?.id) campaignId = String(data.id);
  }
  if (!campaignId) {
    const { data, error } = await client
      .from('campaigns').select('id').eq('dm_user_id', userId)
      .order('created_at', { ascending: true }).limit(1).maybeSingle();
    if (error) fail('No se pudo consultar la campaña en la base de datos.', error);
    if (data?.id) campaignId = String(data.id);
  }
  if (!campaignId) {
    const { data, error } = await client
      .from('campaigns')
      .insert({ name: 'Campaña Principal', system: 'D&D 5e', dm_user_id: userId })
      .select('id').single();
    if (error || !data?.id) fail('No se pudo inicializar la campaña.', error);
    campaignId = String(data!.id);
  }

  const { data: existing, error: encounterError } = await client
    .from('encounters').select('id').eq('campaign_id', campaignId)
    .order('created_at', { ascending: true }).limit(1).maybeSingle();
  if (encounterError) fail('No se pudo consultar el encuentro activo.', encounterError);
  if (existing?.id) return { campaignId, encounterId: String(existing.id) };

  const { data: created, error: createError } = await client
    .from('encounters')
    .insert({ campaign_id: campaignId, title: 'Combate Principal', status: 'En Curso' })
    .select('id').single();
  if (createError || !created?.id) fail('No se pudo inicializar el encuentro de iniciativa.', createError);
  return { campaignId, encounterId: String(created!.id) };
}

/** Todas las filas de una colección, o `null` si su tabla no existe todavía. */
async function readAll(client: SupabaseClient, key: SyncKey, ctx: CampaignContext): Promise<Row[] | null> {
  const rows: Row[] = [];
  for (;;) {
    const { data, error, count } = await client
      .from(TABLES[key]).select('*', { count: 'exact' }).eq(scopeColumn(key), scopeId(key, ctx))
      .order('id').range(rows.length, rows.length + PAGE_SIZE - 1);
    if (error) {
      if (isMissingTable(error.code)) return null;
      throw new CloudError(error.message, error.code);
    }
    rows.push(...((data ?? []) as Row[]));
    // El tope del servidor puede ser menor que PAGE_SIZE: manda el recuento.
    if (rows.length >= (count ?? 0)) return rows;
    if (!data?.length) throw new CloudError('Lectura incompleta de la nube.');
  }
}

const isCiphertext = (value: unknown) => typeof value === 'string' && value.startsWith('enc:');

const rowId = (row: Row) => String(row.client_id || row.id);

/**
 * Lee la campaña completa. Una fila que no se puede descifrar o interpretar se
 * declara en `unreadable`: devolverla vacía haría que se guardara encima.
 */
export async function readCampaign(
  client: SupabaseClient,
  ctx: CampaignContext,
  decrypt?: (value: string) => string,
): Promise<CloudSnapshot> {
  const tables = await Promise.all(SYNC_KEYS.map(key => readAll(client, key, ctx)));
  const snapshot: CloudSnapshot = {
    ...ctx,
    data: {} as CloudSnapshot['data'],
    unreadable: {},
  };

  SYNC_KEYS.forEach((key, index) => {
    const raw = tables[index];
    if (!raw) {
      snapshot.data[key] = null;
      return;
    }
    const secret = SECRET_FIELD[key];
    const readable = raw.flatMap(row => {
      const value = secret ? row[secret] : undefined;
      if (!secret || !isCiphertext(value)) return [row];
      if (!decrypt) return [];
      try {
        return [{ ...row, [secret]: decrypt(value as string) }];
      } catch (error) {
        console.error(`[sync] Fila ilegible en ${TABLES[key]}: ${error instanceof Error ? error.message : 'error de descifrado'}`);
        return [];
      }
    });
    const rows = (key === 'homebrew'
      ? readable.map(rowToHomebrewEntry).filter(Boolean)
      : mapRowsToCampaign({ [key]: readable })[key]) as unknown as SyncRow[];
    snapshot.data[key] = rows;

    const mapped = new Set(rows.map(row => row.id));
    const lost = raw.map(rowId).filter(id => !mapped.has(id));
    if (lost.length) snapshot.unreadable[key] = lost;
  });
  return snapshot;
}

/** Guarda solo los cambios recibidos. Lanza si algo falla: nada se da por hecho. */
export async function writeCampaign(
  client: SupabaseClient,
  ctx: CampaignContext,
  changes: SyncChanges,
  userId: string,
  encrypt?: (value: string) => string,
): Promise<void> {
  const payload = Object.fromEntries(
    SYNC_KEYS.map(key => [key, changes.upserts[key] ?? []]),
  ) as unknown as CampaignSyncPayload;
  const rows: Record<SyncKey, Row[]> = {
    ...mapCampaignToRows(ctx.campaignId, ctx.encounterId, payload, userId),
    homebrew: sanitizeHomebrewEntries(changes.upserts.homebrew).map(entry =>
      homebrewEntryToRow(entry, ctx.campaignId)),
  };

  const operations: PromiseLike<{ error: { message: string; code?: string } | null }>[] = [];
  for (const key of SYNC_KEYS) {
    const secret = SECRET_FIELD[key];
    const values = rows[key].map(row =>
      encrypt && secret && row[secret] ? { ...row, [secret]: encrypt(String(row[secret])) } : row);
    if (values.length) {
      operations.push(
        client.from(TABLES[key]).upsert(values, { onConflict: `${scopeColumn(key)},client_id` }));
    }
    const deleted = changes.deleted[key] ?? [];
    for (let i = 0; i < deleted.length; i += DELETE_CHUNK) {
      operations.push(
        client.from(TABLES[key]).delete().eq(scopeColumn(key), scopeId(key, ctx))
          .in('client_id', deleted.slice(i, i + DELETE_CHUNK)));
    }
  }
  const failed = (await Promise.all(operations)).find(result => result.error)?.error;
  if (failed) throw new CloudError(failed.message, failed.code);
}
