'use client';

/**
 * Estado de datos de la campaña + sincronización bidireccional con Supabase / compendio SRD.
 *
 * Reglas que centraliza este hook:
 *  1. **Nunca se reemplaza una lista local completa al cargar**: la nube y el
 *     compendio SRD se *fusionan* encima de lo local (`mergeById` / `unionById`).
 *  2. **Todo dato de campaña se persiste en localStorage** para trabajar sin red.
 *  3. **Sincronización bidireccional real**:
 *     - Con variables de entorno (`.env.local`), lee y escribe vía `/api/campaign`
 *       usando las cookies `httpOnly` del servidor y cifrando notas/secretos.
 *     - Con credenciales pegadas en Ajustes, lee y escribe mediante `getSupabase()`
 *       filtrando por `campaign_id` / `encounter_id` y mapeando con `campaignSync.ts`.
 *     - Si está sin conexión o falla la red, marca cola pendiente y reintenta al
 *       volver la conexión (`online`).
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getSupabase, isCloudConfigured, isSupabaseConfigured } from '@/lib/supabase/client';
import {
  usePersistentState,
  readStorage,
  writeStorage,
  STORAGE_ERROR_EVENT,
} from '@/lib/usePersistentState';
import {
  loadBestiary,
  loadCachedBestiary,
  loadCachedGrimoire,
  loadGrimoire,
  mergeById,
  unionById,
} from '@/lib/compendium';
import {
  isCustomMonster,
  isCustomSpell,
  mapCampaignToRows,
  mapRowsToCampaign,
} from '@/lib/campaignSync';
import { homebrewEntryToRow, rowToHomebrewEntry, sanitizeHomebrewEntries } from '@/lib/homebrew';
import {
  AuditLogEntry,
  Combatant,
  DMNote,
  HomebrewEntry,
  InventoryItem,
  Monster,
  NPC,
  PartyMember,
  Spell,
} from '@/types';
import {
  buildCampaign,
  downloadCampaign,
  STORAGE_KEYS,
  type CampaignData,
  type CampaignExport,
} from '@/lib/campaign';

export type SyncStatus = 'idle' | 'saving' | 'saved' | 'error';

type SyncCollectionKey =
  | 'monsters'
  | 'spells'
  | 'npcs'
  | 'items'
  | 'combatants'
  | 'notes'
  | 'party'
  | 'homebrew';

type SyncIdSnapshot = Record<SyncCollectionKey, Set<string>>;

const PENDING_SYNC_KEY = 'pending-sync';
const ACTIVE_CAMPAIGN_KEY = 'active-campaign-id';

function emptySnapshot(): SyncIdSnapshot {
  return {
    monsters: new Set(),
    spells: new Set(),
    npcs: new Set(),
    items: new Set(),
    combatants: new Set(),
    notes: new Set(),
    party: new Set(),
    homebrew: new Set(),
  };
}

function buildSnapshot(data: {
  monsters: Monster[];
  spells: Spell[];
  npcs: NPC[];
  items: InventoryItem[];
  combatants: Combatant[];
  notes: DMNote[];
  party: PartyMember[];
  homebrew: HomebrewEntry[];
}): SyncIdSnapshot {
  return {
    monsters: new Set(data.monsters.filter(isCustomMonster).map(m => m.id)),
    spells: new Set(data.spells.filter(isCustomSpell).map(s => s.id)),
    npcs: new Set(data.npcs.map(n => n.id)),
    items: new Set(data.items.map(i => i.id)),
    combatants: new Set(data.combatants.map(c => c.id)),
    notes: new Set(data.notes.map(n => n.id)),
    party: new Set(data.party.map(p => p.id)),
    homebrew: new Set(data.homebrew.map(h => h.id)),
  };
}

function computeDeletedIds(
  prev: SyncIdSnapshot,
  next: SyncIdSnapshot,
): Partial<Record<SyncCollectionKey, string[]>> {
  const deleted: Partial<Record<SyncCollectionKey, string[]>> = {};
  (Object.keys(prev) as SyncCollectionKey[]).forEach(key => {
    const removed: string[] = [];
    prev[key].forEach(id => {
      if (!next[key].has(id)) removed.push(id);
    });
    if (removed.length) deleted[key] = removed;
  });
  return deleted;
}

export interface CampaignDataApi {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  combatants: Combatant[];
  setCombatants: React.Dispatch<React.SetStateAction<Combatant[]>>;
  items: InventoryItem[];
  setItems: React.Dispatch<React.SetStateAction<InventoryItem[]>>;
  monsters: Monster[];
  setMonsters: React.Dispatch<React.SetStateAction<Monster[]>>;
  npcs: NPC[];
  setNpcs: React.Dispatch<React.SetStateAction<NPC[]>>;
  spells: Spell[];
  setSpells: React.Dispatch<React.SetStateAction<Spell[]>>;
  notes: DMNote[];
  setNotes: React.Dispatch<React.SetStateAction<DMNote[]>>;
  party: PartyMember[];
  setParty: React.Dispatch<React.SetStateAction<PartyMember[]>>;
  homebrew: HomebrewEntry[];
  setHomebrew: React.Dispatch<React.SetStateAction<HomebrewEntry[]>>;
  auditLog: AuditLogEntry[];
  setAuditLog: React.Dispatch<React.SetStateAction<AuditLogEntry[]>>;
  logEvent: (entry: Omit<AuditLogEntry, 'id' | 'timestamp'>) => void;
  supabaseActive: boolean;
  userEmail: string | null;
  /** Descarga inicial (compendio SRD + nube) todavía en curso. */
  initialLoading: boolean;
  syncStatus: SyncStatus;
  syncError: string | null;
  storageAlert: string | null;
  dismissStorageAlert: () => void;
  /** Snapshot de la campaña para el modal de Ajustes (sin descargar). */
  getCampaign: () => CampaignExport;
  /** Descarga la campaña como JSON (botón / Ctrl+S). */
  exportCampaign: () => void;
  /** Aplica una campaña importada desde JSON. */
  importCampaign: (data: CampaignData) => void;
  /** La conexión cambió en Ajustes: recarga datos y estado de sesión. */
  reloadConnection: () => void;
}

export function useCampaignData(): CampaignDataApi {
  const [activeTab, setActiveTab] = usePersistentState<string>(STORAGE_KEYS.activeTab, 'dashboard');

  // Conexión con la nube
  const [initialLoading, setInitialLoading] = useState(true);
  const [supabaseActive, setSupabaseActive] = useState(false);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('idle');
  const [syncError, setSyncError] = useState<string | null>(null);
  const [configVersion, setConfigVersion] = useState(0);
  const [storageAlert, setStorageAlert] = useState<string | null>(null);

  // Datos de la campaña (en localStorage solo viven los propios del DM;
  // el compendio SRD vive en memoria + IndexedDB para no saturar los 5 MB).
  const [combatants, setCombatants] = usePersistentState<Combatant[]>(STORAGE_KEYS.combatants, []);
  const [items, setItems] = usePersistentState<InventoryItem[]>(STORAGE_KEYS.items, []);
  const [rawCustomMonsters, setRawCustomMonsters] = usePersistentState<Monster[]>(STORAGE_KEYS.monsters, []);
  const [srdMonsters, setSrdMonsters] = useState<Monster[]>([]);
  const [npcs, setNpcs] = usePersistentState<NPC[]>(STORAGE_KEYS.npcs, []);
  const [rawCustomSpells, setRawCustomSpells] = usePersistentState<Spell[]>(STORAGE_KEYS.spells, []);
  const [srdSpells, setSrdSpells] = useState<Spell[]>([]);
  const [notes, setNotes] = usePersistentState<DMNote[]>(STORAGE_KEYS.notes, []);
  const [party, setParty] = usePersistentState<PartyMember[]>(STORAGE_KEYS.party, []);
  const [homebrew, setHomebrew] = usePersistentState<HomebrewEntry[]>(STORAGE_KEYS.homebrew, []);
  const [auditLog, setAuditLog] = usePersistentState<AuditLogEntry[]>(STORAGE_KEYS.auditLog, []);

  // Limpia cualquier compendio SRD legado que quedara guardado en localStorage.
  useEffect(() => {
    if (rawCustomMonsters.some(m => !isCustomMonster(m))) {
      setRawCustomMonsters(prev => prev.filter(isCustomMonster));
    }
  }, [rawCustomMonsters, setRawCustomMonsters]);

  useEffect(() => {
    if (rawCustomSpells.some(s => !isCustomSpell(s))) {
      setRawCustomSpells(prev => prev.filter(isCustomSpell));
    }
  }, [rawCustomSpells, setRawCustomSpells]);

  const customMonsters = useMemo(
    () => rawCustomMonsters.filter(isCustomMonster),
    [rawCustomMonsters]
  );
  const customSpells = useMemo(
    () => rawCustomSpells.filter(isCustomSpell),
    [rawCustomSpells]
  );

  const monsters = useMemo(
    () => mergeById(customMonsters, srdMonsters),
    [customMonsters, srdMonsters]
  );
  const spells = useMemo(
    () => mergeById(customSpells, srdSpells),
    [customSpells, srdSpells]
  );

  const monstersRef = useRef<Monster[]>(monsters);
  monstersRef.current = monsters;
  const spellsRef = useRef<Spell[]>(spells);
  spellsRef.current = spells;

  const setMonsters: React.Dispatch<React.SetStateAction<Monster[]>> = useCallback(
    updater => {
      const next = typeof updater === 'function' ? updater(monstersRef.current) : updater;
      const nextCustom = next.filter(isCustomMonster);
      const nextSrd = next.filter(m => !isCustomMonster(m));
      setRawCustomMonsters(nextCustom);
      if (nextSrd.length > 0 || srdMonsters.length > 0) {
        setSrdMonsters(nextSrd);
      }
    },
    [setRawCustomMonsters, srdMonsters.length]
  );

  const setSpells: React.Dispatch<React.SetStateAction<Spell[]>> = useCallback(
    updater => {
      const next = typeof updater === 'function' ? updater(spellsRef.current) : updater;
      const nextCustom = next.filter(isCustomSpell);
      const nextSrd = next.filter(s => !isCustomSpell(s));
      setRawCustomSpells(nextCustom);
      if (nextSrd.length > 0 || srdSpells.length > 0) {
        setSrdSpells(nextSrd);
      }
    },
    [setRawCustomSpells, srdSpells.length]
  );

  // Control de sincronización bidireccional y cola offline
  const cloudReadyRef = useRef(false);
  const skipNextPushRef = useRef(false);
  const campaignIdRef = useRef<string | null>(readStorage<string | null>(ACTIVE_CAMPAIGN_KEY, null));
  const encounterIdRef = useRef<string | null>(null);
  const syncedIdsRef = useRef<SyncIdSnapshot>(emptySnapshot());
  const pendingSyncRef = useRef<boolean>(readStorage<boolean>(PENDING_SYNC_KEY, false));
  const pushInFlightRef = useRef(false);

  const logEvent = useCallback(
    (entry: Omit<AuditLogEntry, 'id' | 'timestamp'>) => {
      const newEntry: AuditLogEntry = {
        ...entry,
        id: String(Date.now() + Math.random()),
        timestamp: new Date().toISOString(),
      };
      setAuditLog(prev => [newEntry, ...prev.slice(0, 99)]);
    },
    [setAuditLog]
  );

  // Escuchar errores de cuota de localStorage.
  useEffect(() => {
    const handleStorageError = (e: Event) => {
      const custom = e as CustomEvent<{ message: string }>;
      setStorageAlert(custom.detail?.message || 'Espacio local agotado. Descarga un respaldo JSON.');
    };
    window.addEventListener(STORAGE_ERROR_EVENT, handleStorageError);
    return () => window.removeEventListener(STORAGE_ERROR_EVENT, handleStorageError);
  }, []);

  /** Bestiario + grimorio SRD (IndexedDB primero, luego /api/compendium) en memoria. */
  const loadCompendium = useCallback(async () => {
    try {
      const [cachedBestiary, cachedGrimoire] = await Promise.all([
        loadCachedBestiary(),
        loadCachedGrimoire(),
      ]);
      if (cachedBestiary?.length) setSrdMonsters(cachedBestiary);
      if (cachedGrimoire?.length) setSrdSpells(cachedGrimoire);
    } catch {
      // Sin caché previa en IndexedDB: continuamos con la red.
    }

    try {
      const [bestiary, grimoire] = await Promise.all([loadBestiary(), loadGrimoire()]);
      if (bestiary.length) setSrdMonsters(bestiary);
      if (grimoire.length) setSrdSpells(grimoire);
    } catch (err) {
      console.warn('Compendio no disponible, se usan datos en caché/ejemplo:', err);
    }
  }, []);

  const applyCloudSnapshot = useCallback(
    (cloud: {
      monsters: Monster[];
      spells: Spell[];
      npcs: NPC[];
      items: InventoryItem[];
      combatants: Combatant[];
      notes: DMNote[];
      party: PartyMember[];
      homebrew: HomebrewEntry[];
    }) => {
      const hasCloudRows =
        cloud.monsters.length > 0 ||
        cloud.spells.length > 0 ||
        cloud.npcs.length > 0 ||
        cloud.items.length > 0 ||
        cloud.combatants.length > 0 ||
        cloud.notes.length > 0 ||
        cloud.party.length > 0 ||
        cloud.homebrew.length > 0;
      skipNextPushRef.current = hasCloudRows;
      if (cloud.monsters.length) setMonsters(prev => mergeById(prev, cloud.monsters));
      if (cloud.spells.length) setSpells(prev => mergeById(prev, cloud.spells));
      if (cloud.npcs.length) setNpcs(prev => mergeById(prev, cloud.npcs));
      if (cloud.items.length) setItems(prev => mergeById(prev, cloud.items));
      if (cloud.combatants.length) setCombatants(prev => unionById(prev, cloud.combatants));
      if (cloud.notes.length) setNotes(prev => unionById(prev, cloud.notes));
      if (cloud.party.length) setParty(prev => mergeById(prev, cloud.party));
      if (cloud.homebrew.length) setHomebrew(prev => mergeById(prev, cloud.homebrew));

      syncedIdsRef.current = buildSnapshot(cloud);
      cloudReadyRef.current = true;
    },
    [setCombatants, setHomebrew, setItems, setMonsters, setNpcs, setNotes, setParty, setSpells]
  );

  /**
   * Resuelve campaña y encuentro activo en modo "credenciales pegadas en Ajustes".
   */
  const resolveRemoteContext = useCallback(async (userId: string) => {
    const client = getSupabase();
    let campaignId = campaignIdRef.current;

    if (campaignId) {
      const { data } = await client
        .from('campaigns')
        .select('id')
        .eq('id', campaignId)
        .eq('dm_user_id', userId)
        .maybeSingle();
      if (!data?.id) campaignId = null;
    }

    if (!campaignId) {
      const { data: existing } = await client
        .from('campaigns')
        .select('id')
        .eq('dm_user_id', userId)
        .order('created_at', { ascending: true })
        .limit(1)
        .maybeSingle();

      if (existing?.id) {
        campaignId = String(existing.id);
      } else {
        const { data: created, error } = await client
          .from('campaigns')
          .insert({ name: 'Campaña Principal', system: 'D&D 5e', dm_user_id: userId })
          .select('id')
          .single();
        if (error || !created?.id) throw new Error(error?.message || 'No se pudo crear campaña');
        campaignId = String(created.id);
      }
    }

    campaignIdRef.current = campaignId;
    writeStorage(ACTIVE_CAMPAIGN_KEY, campaignId);

    let encounterId = encounterIdRef.current;
    if (!encounterId) {
      const { data: existingEnc } = await client
        .from('encounters')
        .select('id')
        .eq('campaign_id', campaignId)
        .order('created_at', { ascending: true })
        .limit(1)
        .maybeSingle();

      if (existingEnc?.id) {
        encounterId = String(existingEnc.id);
      } else {
        const { data: createdEnc, error } = await client
          .from('encounters')
          .insert({ campaign_id: campaignId, title: 'Combate Principal', status: 'En Curso' })
          .select('id')
          .single();
        if (error || !createdEnc?.id) throw new Error(error?.message || 'No se pudo crear encuentro');
        encounterId = String(createdEnc.id);
      }
      encounterIdRef.current = encounterId;
    }

    return { campaignId, encounterId };
  }, []);

  /**
   * Descarga inicial desde Supabase (vía `/api/campaign` si hay `.env`,
   * o vía `getSupabase()` si el DM pegó credenciales en Ajustes).
   */
  const loadDataFromSupabase = useCallback(async () => {
    setSyncStatus('saving');
    setSyncError(null);
    cloudReadyRef.current = false;

    try {
      if (isSupabaseConfigured()) {
        const requested = campaignIdRef.current
          ? `?campaignId=${encodeURIComponent(campaignIdRef.current)}`
          : '';
        const res = await fetch(`/api/campaign${requested}`, {
          method: 'GET',
          credentials: 'same-origin',
        });

        if (res.status === 401) {
          setUserEmail(null);
          setSyncStatus('idle');
          return;
        }

        const payload = await res.json();
        if (!res.ok) {
          setSyncStatus('error');
          setSyncError(payload?.error || 'Error al cargar la campaña');
          return;
        }

        if (payload.user?.email !== undefined) {
          setUserEmail(payload.user.email);
        }
        if (payload.campaignId) {
          campaignIdRef.current = payload.campaignId;
          writeStorage(ACTIVE_CAMPAIGN_KEY, payload.campaignId);
        }
        if (payload.encounterId) {
          encounterIdRef.current = payload.encounterId;
        }

        applyCloudSnapshot(payload.data);
        setSyncStatus('saved');
        return;
      }

      // Modo credenciales pegadas en Ajustes
      const client = getSupabase();
      const { data: authData } = await client.auth.getUser();
      if (!authData.user) {
        setUserEmail(null);
        setSyncStatus('idle');
        return;
      }
      setUserEmail(authData.user.email ?? null);

      const { campaignId, encounterId } = await resolveRemoteContext(authData.user.id);

      const [monRes, spellRes, npcRes, itemRes, combRes, noteRes, partyRes, homeRes] =
        await Promise.all([
          client.from('monsters').select('*').eq('campaign_id', campaignId),
          client.from('spells').select('*').eq('campaign_id', campaignId),
          client.from('npcs').select('*').eq('campaign_id', campaignId),
          client.from('items').select('*').eq('campaign_id', campaignId),
          client.from('initiative_combatants').select('*').eq('encounter_id', encounterId),
          client.from('dm_notes').select('*').eq('campaign_id', campaignId),
          client.from('party_members').select('*').eq('campaign_id', campaignId),
          client.from('homebrew_entries').select('*').eq('campaign_id', campaignId),
        ]);

      const failed = [monRes, spellRes, npcRes, itemRes, combRes, noteRes].find(r => r.error);
      if (failed) {
        if (failed.error?.code === '42501') {
          setSyncStatus('idle');
        } else {
          setSyncStatus('error');
          setSyncError(failed.error!.message);
        }
        return;
      }

      const mapped = mapRowsToCampaign({
        monsters: (monRes.data ?? []) as Record<string, unknown>[],
        spells: (spellRes.data ?? []) as Record<string, unknown>[],
        npcs: (npcRes.data ?? []) as Record<string, unknown>[],
        items: (itemRes.data ?? []) as Record<string, unknown>[],
        combatants: (combRes.data ?? []) as Record<string, unknown>[],
        notes: (noteRes.data ?? []) as Record<string, unknown>[],
        party: (partyRes.data ?? []) as Record<string, unknown>[],
      });

      const homebrewRows: HomebrewEntry[] =
        !homeRes.error && homeRes.data?.length
          ? homeRes.data.map(rowToHomebrewEntry).filter((e): e is HomebrewEntry => e !== null)
          : [];

      applyCloudSnapshot({ ...mapped, homebrew: homebrewRows });
      setSyncStatus('saved');
    } catch (err) {
      setSyncStatus('error');
      setSyncError(err instanceof Error ? err.message : 'Error de red');
    }
  }, [applyCloudSnapshot, resolveRemoteContext]);

  /**
   * Envía los cambios locales actuales a Supabase (upsert + borrado de eliminados).
   */
  const pushToCloud = useCallback(async () => {
    if (!cloudReadyRef.current || pushInFlightRef.current) return;
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      pendingSyncRef.current = true;
      writeStorage(PENDING_SYNC_KEY, true);
      return;
    }

    pushInFlightRef.current = true;
    setSyncStatus('saving');
    setSyncError(null);

    const currentData = {
      monsters,
      spells,
      npcs,
      items,
      combatants,
      notes,
      party,
      homebrew,
    };
    const nextSnapshot = buildSnapshot(currentData);
    const deleted = computeDeletedIds(syncedIdsRef.current, nextSnapshot);

    try {
      if (isSupabaseConfigured()) {
        const res = await fetch('/api/campaign', {
          method: 'PUT',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            campaignId: campaignIdRef.current,
            ...currentData,
            deleted,
          }),
        });

        if (res.status === 401) {
          setSyncStatus('idle');
          return;
        }
        const payload = await res.json();
        if (!res.ok) {
          throw new Error(payload?.error || 'Error al sincronizar con la nube');
        }
        if (payload.campaignId) {
          campaignIdRef.current = payload.campaignId;
          writeStorage(ACTIVE_CAMPAIGN_KEY, payload.campaignId);
        }
        if (payload.encounterId) encounterIdRef.current = payload.encounterId;
      } else {
        const client = getSupabase();
        const { data: authData } = await client.auth.getUser();
        if (!authData.user) {
          setSyncStatus('idle');
          return;
        }
        const { campaignId, encounterId } = await resolveRemoteContext(authData.user.id);
        const rows = mapCampaignToRows(campaignId, encounterId, currentData, authData.user.id);
        const homebrewRows = sanitizeHomebrewEntries(homebrew).map(entry =>
          homebrewEntryToRow(entry, campaignId)
        );

        const upserts = [
          rows.monsters.length
            ? client.from('monsters').upsert(rows.monsters, { onConflict: 'campaign_id,client_id' })
            : null,
          rows.spells.length
            ? client.from('spells').upsert(rows.spells, { onConflict: 'campaign_id,client_id' })
            : null,
          rows.npcs.length
            ? client.from('npcs').upsert(rows.npcs, { onConflict: 'campaign_id,client_id' })
            : null,
          rows.items.length
            ? client.from('items').upsert(rows.items, { onConflict: 'campaign_id,client_id' })
            : null,
          rows.combatants.length
            ? client
                .from('initiative_combatants')
                .upsert(rows.combatants, { onConflict: 'encounter_id,client_id' })
            : null,
          rows.notes.length
            ? client.from('dm_notes').upsert(rows.notes, { onConflict: 'campaign_id,client_id' })
            : null,
          rows.party.length
            ? client.from('party_members').upsert(rows.party, { onConflict: 'campaign_id,client_id' })
            : null,
        ].filter(Boolean);

        const results = await Promise.all(upserts);
        const failed = results.find(r => r && r.error);
        if (failed?.error) throw new Error(failed.error.message);

        if (homebrewRows.length) {
          await client
            .from('homebrew_entries')
            .upsert(homebrewRows, { onConflict: 'campaign_id,client_id' });
        }

        const deletes = [
          deleted.monsters?.length
            ? client.from('monsters').delete().eq('campaign_id', campaignId).in('client_id', deleted.monsters)
            : null,
          deleted.spells?.length
            ? client.from('spells').delete().eq('campaign_id', campaignId).in('client_id', deleted.spells)
            : null,
          deleted.npcs?.length
            ? client.from('npcs').delete().eq('campaign_id', campaignId).in('client_id', deleted.npcs)
            : null,
          deleted.items?.length
            ? client.from('items').delete().eq('campaign_id', campaignId).in('client_id', deleted.items)
            : null,
          deleted.combatants?.length
            ? client
                .from('initiative_combatants')
                .delete()
                .eq('encounter_id', encounterId)
                .in('client_id', deleted.combatants)
            : null,
          deleted.notes?.length
            ? client.from('dm_notes').delete().eq('campaign_id', campaignId).in('client_id', deleted.notes)
            : null,
          deleted.party?.length
            ? client.from('party_members').delete().eq('campaign_id', campaignId).in('client_id', deleted.party)
            : null,
          deleted.homebrew?.length
            ? client
                .from('homebrew_entries')
                .delete()
                .eq('campaign_id', campaignId)
                .in('client_id', deleted.homebrew)
            : null,
        ].filter(Boolean);

        if (deletes.length) await Promise.all(deletes);
      }

      syncedIdsRef.current = nextSnapshot;
      pendingSyncRef.current = false;
      writeStorage(PENDING_SYNC_KEY, false);
      setSyncStatus('saved');
    } catch (err) {
      pendingSyncRef.current = true;
      writeStorage(PENDING_SYNC_KEY, true);
      setSyncStatus('error');
      setSyncError(err instanceof Error ? err.message : 'Error de sincronización');
    } finally {
      pushInFlightRef.current = false;
    }
  }, [combatants, homebrew, items, monsters, notes, npcs, party, resolveRemoteContext, spells]);

  // Sesión + carga inicial (compendio primero; después, si hay nube, la BD).
  useEffect(() => {
    const configured = isCloudConfigured();
    setSupabaseActive(configured);
    if (!configured) {
      cloudReadyRef.current = false;
      setSyncStatus('idle');
    }
    setInitialLoading(true);

    let cancelled = false;
    let sub: { subscription: { unsubscribe: () => void } } | undefined;

    if (configured && !isSupabaseConfigured()) {
      const client = getSupabase();
      client.auth.getUser().then(({ data }) => {
        if (!cancelled) setUserEmail(data.user?.email ?? null);
      });
      sub = client.auth.onAuthStateChange((_event, session) => {
        if (!cancelled) setUserEmail(session?.user?.email ?? null);
      }).data;
    } else if (!configured && !cancelled) {
      setUserEmail(null);
    }

    loadCompendium()
      .catch(err => {
        console.warn('Compendium load failed, fallback to sample data:', err);
      })
      .then(() => {
        if (cancelled) return;
        if (!configured) {
          setInitialLoading(false);
          return;
        }
        return loadDataFromSupabase()
          .then(() => {
            if (!cancelled && pendingSyncRef.current && cloudReadyRef.current) {
              return pushToCloud();
            }
          })
          .catch(err => {
            console.warn('Supabase fetch failed, fallback to local state:', err);
          })
          .finally(() => {
            if (!cancelled) setInitialLoading(false);
          });
      });

    return () => {
      cancelled = true;
      sub?.subscription.unsubscribe();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadCompendium, loadDataFromSupabase, configVersion]);

  // Empujar cambios a la nube con debounce tras la carga inicial.
  useEffect(() => {
    if (!supabaseActive || !cloudReadyRef.current) return;
    if (skipNextPushRef.current) {
      skipNextPushRef.current = false;
      return;
    }
    const timer = setTimeout(() => {
      void pushToCloud();
    }, 1200);
    return () => clearTimeout(timer);
  }, [supabaseActive, combatants, items, monsters, npcs, spells, notes, party, homebrew, pushToCloud]);

  // Reintentar la cola pendiente en cuanto vuelva la conexión.
  useEffect(() => {
    const onOnline = () => {
      if (supabaseActive && cloudReadyRef.current && pendingSyncRef.current) {
        void pushToCloud();
      }
    };
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, [supabaseActive, pushToCloud]);

  // ---- Respaldo / restauración de la campaña ----------------------------
  const getCampaign = useCallback(
    () =>
      buildCampaign({
        combatants,
        items,
        monsters: customMonsters,
        npcs,
        spells: customSpells,
        notes,
        party,
        homebrew,
        auditLog,
        activeTab,
        turnIndex: readStorage<number>(STORAGE_KEYS.turnIndex, 0),
        round: readStorage<number>(STORAGE_KEYS.round, 1),
      }),
    [combatants, items, customMonsters, npcs, customSpells, notes, party, homebrew, auditLog, activeTab]
  );

  const exportCampaign = useCallback(() => {
    downloadCampaign(getCampaign());
  }, [getCampaign]);

  const importCampaign = useCallback(
    (data: CampaignData) => {
      setCombatants(data.combatants);
      setItems(data.items);
      setNpcs(data.npcs);
      setNotes(data.notes);
      if (Array.isArray(data.party)) setParty(data.party as PartyMember[]);
      setHomebrew(sanitizeHomebrewEntries(data.homebrew));
      if (Array.isArray(data.auditLog)) setAuditLog(data.auditLog);
      if (data.monsters?.length) setMonsters(data.monsters);
      if (data.spells?.length) setSpells(data.spells);
      if (data.activeTab) setActiveTab(data.activeTab);
      writeStorage(STORAGE_KEYS.turnIndex, data.turnIndex ?? 0);
      writeStorage(STORAGE_KEYS.round, data.round ?? 1);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [setCombatants, setHomebrew, setItems, setMonsters, setNpcs, setNotes, setParty, setSpells, setActiveTab]
  );

  return {
    activeTab,
    setActiveTab,
    combatants,
    setCombatants,
    items,
    setItems,
    monsters,
    setMonsters,
    npcs,
    setNpcs,
    spells,
    setSpells,
    notes,
    setNotes,
    party,
    setParty,
    homebrew,
    setHomebrew,
    auditLog,
    setAuditLog,
    logEvent,
    supabaseActive,
    userEmail,
    initialLoading,
    syncStatus,
    syncError,
    storageAlert,
    dismissStorageAlert: () => setStorageAlert(null),
    getCampaign,
    exportCampaign,
    importCampaign,
    reloadConnection: () => setConfigVersion(v => v + 1),
  };
}
