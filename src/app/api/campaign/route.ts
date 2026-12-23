/**
 * /api/campaign — lectura y sincronización bidireccional de la campaña activa
 * usando cookies httpOnly del servidor (@supabase/ssr).
 *
 *  - GET devuelve la campaña completa; PUT recibe solo los cambios
 *    (`upserts` / `deleted`), nunca listas enteras: así un dispositivo con
 *    datos antiguos no puede pisar lo que no ha tocado.
 *  - Descifra y cifra `dm_notes.content` y `npcs.secret_notes` en el servidor
 *    con AES-256-GCM (`FIELD_ENCRYPTION_KEY`), nunca exponiendo texto cifrado ni
 *    claves al navegador.
 */
import { NextResponse, type NextRequest } from 'next/server';
import type { SupabaseClient } from '@supabase/supabase-js';
import { createSupabaseServerClient, serverSupabaseConfigured } from '@/lib/supabase/server';
import { CloudError, readCampaign, resolveCampaignContext, writeCampaign } from '@/lib/campaignCloud';
import { decryptField, encryptField } from '@/lib/security/crypto';
import { isPlainObject, isUuid } from '@/lib/security/validate';
import { SYNC_KEYS, type SyncChanges, type SyncRow } from '@/lib/syncMerge';

export const runtime = 'nodejs';

const MAX_COLLECTION_SIZE = 1000;

function json(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
}

function failure(error: unknown) {
  console.error('[api/campaign]', error instanceof Error ? error.message : 'error desconocido');
  return json(
    { error: error instanceof CloudError ? error.message : 'No se pudo sincronizar la campaña.' },
    500,
  );
}

async function authenticate() {
  if (!serverSupabaseConfigured()) {
    return { response: json({ error: 'Base de datos no configurada.' }, 503) };
  }
  const supabase = createSupabaseServerClient() as unknown as SupabaseClient;
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { response: json({ error: 'No autenticado.' }, 401) };
  return { supabase, user };
}

const isId = (id: unknown): id is string =>
  typeof id === 'string' && id.trim().length > 0 && id.length <= 200;

/** Valida el cuerpo. Rechaza en vez de recortar: recortar perdería datos en silencio. */
function parseChanges(body: Record<string, unknown>): SyncChanges | null {
  const { upserts, deleted } = body;
  if (!isPlainObject(upserts) || !isPlainObject(deleted)) return null;
  const changes: SyncChanges = { upserts: {}, deleted: {} };
  for (const key of SYNC_KEYS) {
    const rows = upserts[key] ?? [];
    const ids = deleted[key] ?? [];
    if (!Array.isArray(rows) || rows.length > MAX_COLLECTION_SIZE) return null;
    if (!Array.isArray(ids) || ids.length > MAX_COLLECTION_SIZE) return null;
    if (!rows.every(row => isPlainObject(row) && isId(row.id)) || !ids.every(isId)) return null;
    changes.upserts[key] = rows as SyncRow[];
    changes.deleted[key] = ids;
  }
  return changes;
}

export async function GET(req: NextRequest) {
  const auth = await authenticate();
  if (auth.response) return auth.response;
  const requested = req.nextUrl.searchParams.get('campaignId');
  try {
    const ctx = await resolveCampaignContext(
      auth.supabase, auth.user.id, requested && isUuid(requested) ? requested : null);
    const snapshot = await readCampaign(auth.supabase, ctx, decryptField);
    return json({ user: { id: auth.user.id, email: auth.user.email ?? null }, ...snapshot });
  } catch (error) {
    return failure(error);
  }
}

export async function PUT(req: NextRequest) {
  const auth = await authenticate();
  if (auth.response) return auth.response;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return json({ error: 'Cuerpo JSON inválido.' }, 400);
  }
  const changes = isPlainObject(body) ? parseChanges(body) : null;
  if (!isPlainObject(body) || !changes) {
    return json({ error: 'Formato de sincronización no válido. Recarga la página.' }, 400);
  }
  const { campaignId, encounterId } = body;
  if (!isUuid(campaignId) || !isUuid(encounterId)) {
    return json({ error: 'Falta la campaña de destino. Recarga la página.' }, 400);
  }

  try {
    const ctx = await resolveCampaignContext(auth.supabase, auth.user.id, campaignId);
    // Los cambios se calcularon contra esa campaña: no valen para otra.
    if (ctx.campaignId !== campaignId || ctx.encounterId !== encounterId) {
      return json({ error: 'La campaña cambió en la nube. Se volverá a leer.' }, 409);
    }
    await writeCampaign(auth.supabase, ctx, changes, auth.user.id, encryptField);
    return json({ ok: true, syncedAt: new Date().toISOString() });
  } catch (error) {
    return failure(error);
  }
}
