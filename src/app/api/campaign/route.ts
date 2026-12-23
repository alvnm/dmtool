/**
 * /api/campaign — lectura y sincronización bidireccional de la campaña activa
 * usando cookies httpOnly del servidor (@supabase/ssr).
 *
 *  - Separa la campaña activa por `campaign_id` / `encounter_id` sin mezclar
 *    filas de campañas distintas.
 *  - Descifra y cifra `dm_notes.content` y `npcs.secret_notes` en el servidor
 *    con AES-256-GCM (`FIELD_ENCRYPTION_KEY`), nunca exponiendo texto cifrado ni
 *    claves al navegador.
 *  - Sincroniza `party_members` y `homebrew_entries` además del resto de tablas.
 */
import { NextResponse, type NextRequest } from 'next/server';
import { createSupabaseServerClient, serverSupabaseConfigured } from '@/lib/supabase/server';
import { mapCampaignToRows, mapRowsToCampaign } from '@/lib/campaignSync';
import { homebrewEntryToRow, rowToHomebrewEntry, sanitizeHomebrewEntries } from '@/lib/homebrew';
import { decryptField, encryptField } from '@/lib/security/crypto';
import { isPlainObject, isUuid } from '@/lib/security/validate';
import type {
  Combatant,
  DMNote,
  HomebrewEntry,
  InventoryItem,
  Monster,
  NPC,
  PartyMember,
  Spell,
} from '@/types';

export const runtime = 'nodejs';

const MAX_COLLECTION_SIZE = 1000;

type SyncCollectionKey =
  | 'monsters'
  | 'spells'
  | 'npcs'
  | 'items'
  | 'combatants'
  | 'notes'
  | 'party'
  | 'homebrew';

function decryptSafe(value: unknown): string {
  if (typeof value !== 'string' || !value) return '';
  try {
    return decryptField(value);
  } catch {
    return '';
  }
}

async function resolveContext(
  supabase: ReturnType<typeof createSupabaseServerClient>,
  userId: string,
  requestedCampaignId?: string | null,
): Promise<{ campaignId: string; encounterId: string } | { error: string; status: number }> {
  let campaignId: string | null = null;

  if (requestedCampaignId && isUuid(requestedCampaignId)) {
    const { data } = await supabase
      .from('campaigns')
      .select('id')
      .eq('id', requestedCampaignId)
      .eq('dm_user_id', userId)
      .maybeSingle();
    if (data?.id) campaignId = String(data.id);
  }

  if (!campaignId) {
    const { data: existing, error: selectErr } = await supabase
      .from('campaigns')
      .select('id')
      .eq('dm_user_id', userId)
      .order('created_at', { ascending: true })
      .limit(1)
      .maybeSingle();

    if (selectErr) {
      return { error: 'No se pudo consultar la campaña en la base de datos.', status: 500 };
    }

    if (existing?.id) {
      campaignId = String(existing.id);
    } else {
      const { data: created, error: insertErr } = await supabase
        .from('campaigns')
        .insert({ name: 'Campaña Principal', system: 'D&D 5e', dm_user_id: userId } as never)
        .select('id')
        .single();
      if (insertErr || !created?.id) {
        return { error: 'No se pudo inicializar la campaña.', status: 500 };
      }
      campaignId = String(created.id);
    }
  }

  const { data: existingEnc, error: encErr } = await supabase
    .from('encounters')
    .select('id')
    .eq('campaign_id', campaignId)
    .order('created_at', { ascending: true })
    .limit(1)
    .maybeSingle();

  if (encErr) {
    return { error: 'No se pudo consultar el encuentro activo.', status: 500 };
  }

  let encounterId = existingEnc?.id ? String(existingEnc.id) : null;
  if (!encounterId) {
    const { data: createdEnc, error: createEncErr } = await supabase
      .from('encounters')
      .insert({
        campaign_id: campaignId,
        title: 'Combate Principal',
        status: 'En Curso',
      } as never)
      .select('id')
      .single();
    if (createEncErr || !createdEnc?.id) {
      return { error: 'No se pudo inicializar el encuentro de iniciativa.', status: 500 };
    }
    encounterId = String(createdEnc.id);
  }

  return { campaignId, encounterId };
}

function asBoundedArray<T>(value: unknown): T[] {
  return Array.isArray(value) ? (value.slice(0, MAX_COLLECTION_SIZE) as T[]) : [];
}

function asDeletedIds(raw: unknown): Partial<Record<SyncCollectionKey, string[]>> {
  if (!isPlainObject(raw)) return {};
  const keys: SyncCollectionKey[] = [
    'monsters',
    'spells',
    'npcs',
    'items',
    'combatants',
    'notes',
    'party',
    'homebrew',
  ];
  const out: Partial<Record<SyncCollectionKey, string[]>> = {};
  for (const key of keys) {
    const list = raw[key];
    if (Array.isArray(list)) {
      const clean = list
        .filter((id): id is string => typeof id === 'string' && id.trim().length > 0 && id.length <= 200)
        .slice(0, MAX_COLLECTION_SIZE);
      if (clean.length) out[key] = clean;
    }
  }
  return out;
}

export async function GET(req: NextRequest) {
  if (!serverSupabaseConfigured()) {
    return NextResponse.json({ error: 'Base de datos no configurada.' }, { status: 503 });
  }

  const supabase = createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: 'No autenticado.' }, { status: 401 });
  }

  const requestedCampaignId = req.nextUrl.searchParams.get('campaignId');
  const ctx = await resolveContext(supabase, user.id, requestedCampaignId);
  if ('error' in ctx) {
    return NextResponse.json({ error: ctx.error }, { status: ctx.status });
  }

  const { campaignId, encounterId } = ctx;

  const [monRes, spellRes, npcRes, itemRes, combRes, noteRes, partyRes, homeRes] = await Promise.all([
    supabase.from('monsters').select('*').eq('campaign_id', campaignId),
    supabase.from('spells').select('*').eq('campaign_id', campaignId),
    supabase.from('npcs').select('*').eq('campaign_id', campaignId),
    supabase.from('items').select('*').eq('campaign_id', campaignId),
    supabase.from('initiative_combatants').select('*').eq('encounter_id', encounterId),
    supabase.from('dm_notes').select('*').eq('campaign_id', campaignId),
    supabase.from('party_members').select('*').eq('campaign_id', campaignId),
    supabase.from('homebrew_entries').select('*').eq('campaign_id', campaignId),
  ]);

  const criticalFailed = [monRes, spellRes, npcRes, itemRes, combRes, noteRes].find(r => r.error);
  if (criticalFailed?.error) {
    return NextResponse.json({ error: criticalFailed.error.message }, { status: 500 });
  }

  const decryptedNpcs = ((npcRes.data ?? []) as Record<string, unknown>[]).map(row => ({
    ...row,
    secret_notes: decryptSafe(row.secret_notes),
  }));
  const decryptedNotes = ((noteRes.data ?? []) as Record<string, unknown>[]).map(row => ({
    ...row,
    content: decryptSafe(row.content),
  }));

  const mapped = mapRowsToCampaign({
    monsters: (monRes.data ?? []) as Record<string, unknown>[],
    spells: (spellRes.data ?? []) as Record<string, unknown>[],
    npcs: decryptedNpcs,
    items: (itemRes.data ?? []) as Record<string, unknown>[],
    combatants: (combRes.data ?? []) as Record<string, unknown>[],
    notes: decryptedNotes,
    party: (partyRes.data ?? []) as Record<string, unknown>[],
  });

  const homebrew: HomebrewEntry[] =
    !homeRes.error && homeRes.data?.length
      ? homeRes.data.map(rowToHomebrewEntry).filter((entry): entry is HomebrewEntry => entry !== null)
      : [];

  const res = NextResponse.json({
    user: { id: user.id, email: user.email ?? null },
    campaignId,
    encounterId,
    data: { ...mapped, homebrew },
  });
  res.headers.set('Cache-Control', 'no-store');
  return res;
}

export async function PUT(req: NextRequest) {
  if (!serverSupabaseConfigured()) {
    return NextResponse.json({ error: 'Base de datos no configurada.' }, { status: 503 });
  }

  const supabase = createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: 'No autenticado.' }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Cuerpo JSON inválido.' }, { status: 400 });
  }
  if (!isPlainObject(body)) {
    return NextResponse.json({ error: 'Cuerpo inválido.' }, { status: 400 });
  }

  const requestedCampaignId = typeof body.campaignId === 'string' ? body.campaignId : null;
  const ctx = await resolveContext(supabase, user.id, requestedCampaignId);
  if ('error' in ctx) {
    return NextResponse.json({ error: ctx.error }, { status: ctx.status });
  }
  const { campaignId, encounterId } = ctx;

  const rows = mapCampaignToRows(
    campaignId,
    encounterId,
    {
      monsters: asBoundedArray<Monster>(body.monsters),
      spells: asBoundedArray<Spell>(body.spells),
      npcs: asBoundedArray<NPC>(body.npcs),
      items: asBoundedArray<InventoryItem>(body.items),
      combatants: asBoundedArray<Combatant>(body.combatants),
      notes: asBoundedArray<DMNote>(body.notes),
      party: asBoundedArray<PartyMember>(body.party),
    },
    user.id,
  );

  // Cifrar secretos en el servidor antes de persistir en Supabase.
  rows.notes = rows.notes.map(row => ({
    ...row,
    content: encryptField(String(row.content ?? '')),
  }));
  rows.npcs = rows.npcs.map(row => ({
    ...row,
    secret_notes: row.secret_notes ? encryptField(String(row.secret_notes)) : '',
  }));

  const homebrewRows = sanitizeHomebrewEntries(asBoundedArray(body.homebrew)).map(entry =>
    homebrewEntryToRow(entry, campaignId),
  );

  const deleted = asDeletedIds(body.deleted);

  const upserts = [
    rows.monsters.length
      ? supabase.from('monsters').upsert(rows.monsters as never, { onConflict: 'campaign_id,client_id' })
      : null,
    rows.spells.length
      ? supabase.from('spells').upsert(rows.spells as never, { onConflict: 'campaign_id,client_id' })
      : null,
    rows.npcs.length
      ? supabase.from('npcs').upsert(rows.npcs as never, { onConflict: 'campaign_id,client_id' })
      : null,
    rows.items.length
      ? supabase.from('items').upsert(rows.items as never, { onConflict: 'campaign_id,client_id' })
      : null,
    rows.combatants.length
      ? supabase
          .from('initiative_combatants')
          .upsert(rows.combatants as never, { onConflict: 'encounter_id,client_id' })
      : null,
    rows.notes.length
      ? supabase.from('dm_notes').upsert(rows.notes as never, { onConflict: 'campaign_id,client_id' })
      : null,
    rows.party.length
      ? supabase.from('party_members').upsert(rows.party as never, { onConflict: 'campaign_id,client_id' })
      : null,
  ].filter(Boolean);

  const upsertResults = await Promise.all(upserts);
  const failedUpsert = upsertResults.find(r => r && r.error);
  if (failedUpsert?.error) {
    return NextResponse.json({ error: failedUpsert.error.message }, { status: 500 });
  }

  // Tablas opcionales (homebrew_entries de migración 0003): no rompen si faltan.
  if (homebrewRows.length) {
    await supabase
      .from('homebrew_entries')
      .upsert(homebrewRows as never, { onConflict: 'campaign_id,client_id' });
  }

  // Borrados explícitos de elementos eliminados en el cliente.
  const deletes = [
    deleted.monsters?.length
      ? supabase.from('monsters').delete().eq('campaign_id', campaignId).in('client_id', deleted.monsters)
      : null,
    deleted.spells?.length
      ? supabase.from('spells').delete().eq('campaign_id', campaignId).in('client_id', deleted.spells)
      : null,
    deleted.npcs?.length
      ? supabase.from('npcs').delete().eq('campaign_id', campaignId).in('client_id', deleted.npcs)
      : null,
    deleted.items?.length
      ? supabase.from('items').delete().eq('campaign_id', campaignId).in('client_id', deleted.items)
      : null,
    deleted.combatants?.length
      ? supabase
          .from('initiative_combatants')
          .delete()
          .eq('encounter_id', encounterId)
          .in('client_id', deleted.combatants)
      : null,
    deleted.notes?.length
      ? supabase.from('dm_notes').delete().eq('campaign_id', campaignId).in('client_id', deleted.notes)
      : null,
    deleted.party?.length
      ? supabase.from('party_members').delete().eq('campaign_id', campaignId).in('client_id', deleted.party)
      : null,
    deleted.homebrew?.length
      ? supabase.from('homebrew_entries').delete().eq('campaign_id', campaignId).in('client_id', deleted.homebrew)
      : null,
  ].filter(Boolean);

  if (deletes.length) {
    await Promise.all(deletes);
  }

  const res = NextResponse.json({
    ok: true,
    campaignId,
    encounterId,
    syncedAt: new Date().toISOString(),
  });
  res.headers.set('Cache-Control', 'no-store');
  return res;
}
