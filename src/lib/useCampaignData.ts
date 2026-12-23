'use client';

/**
 * Estado de datos de la campaña + sincronización bidireccional con Supabase / compendio SRD.
 *
 * Reglas que centraliza este hook:
 *  1. **Todo dato de campaña se persiste en localStorage** para trabajar sin red.
 *  2. **Cada colección guarda su base**: la última versión vista de la nube. Con
 *     ella `syncMerge.ts` fusiona a tres bandas y distingue lo nuevo, lo editado
 *     y lo borrado en cada dispositivo. Nunca se reemplaza una lista local.
 *  3. **Cada sincronización lee, fusiona y envía solo los cambios locales**:
 *     - Con variables de entorno (`.env.local`), vía `/api/campaign`, usando las
 *       cookies `httpOnly` del servidor y cifrando notas/secretos.
 *     - Con credenciales pegadas en Ajustes, directamente con `getSupabase()`.
 *  4. Se sincroniza al arrancar, tras cada edición, al volver la conexión y al
 *     volver a la pestaña. Si falla, se reintenta: los cambios siguen siendo
 *     diferencias con la base, aunque se recargue la página.
 */
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type Dispatch,
  type SetStateAction,
} from 'react';
import { getSupabase, isCloudConfigured, isSupabaseConfigured } from '@/lib/supabase/client';
import {
  usePersistentState,
  readStorage,
  removeStorage,
  writeStorage,
  STORAGE_ERROR_EVENT,
} from '@/lib/usePersistentState';
import {
  loadBestiary,
  loadCachedBestiary,
  loadCachedGrimoire,
  loadGrimoire,
  mergeById,
} from '@/lib/compendium';
import { isCustomMonster, isCustomSpell } from '@/lib/campaignSync';
import { readCampaign, resolveCampaignContext, writeCampaign } from '@/lib/campaignCloud';
import {
  SYNC_KEYS,
  applyChanges,
  baseFor,
  baseFromCloud,
  batchChanges,
  diffCampaign,
  hasChanges,
  mergeCollection,
  type CloudSnapshot,
  type CollectionBase,
  type SyncBase,
  type SyncChanges,
  type SyncData,
  type SyncKey,
} from '@/lib/syncMerge';
import { sanitizeHomebrewEntries } from '@/lib/homebrew';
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

const PENDING_SYNC_KEY = 'pending-sync';
const ACTIVE_CAMPAIGN_KEY = 'active-campaign-id';
const baseStorageKey = (key: SyncKey) => `sync-base:${key}`;

const SYNC_DEBOUNCE_MS = 1200;
const SYNC_RETRY_MS = 30_000;

type SyncState = { base: SyncBase; seq: number };

/** La sesión no permite sincronizar: no es un error que deba reintentarse. */
class SignedOutError extends Error {}

function readStoredBase(): SyncBase {
  const base: SyncBase = {};
  for (const key of SYNC_KEYS) {
    // Una base sin sus datos (almacenamiento borrado a medias) no es de fiar:
    // todo parecería eliminado en este dispositivo.
    if (readStorage<unknown>(STORAGE_KEYS[key], null) === null) continue;
    const stored = readStorage<CollectionBase | null>(baseStorageKey(key), null);
    if (stored && Array.isArray(stored.rows) && Array.isArray(stored.unreadable)) base[key] = stored;
  }
  return base;
}

async function requestCampaign(url: string, init?: RequestInit) {
  const res = await fetch(url, { credentials: 'same-origin', cache: 'no-store', ...init });
  if (res.status === 401) throw new SignedOutError();
  const payload = await res.json().catch(() => null);
  if (!res.ok || !payload) {
    throw new Error(payload?.error || 'Error al sincronizar con la nube');
  }
  return payload;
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

  // Sincronización. `sync.base` vive en el estado para cambiar en el mismo
  // render que los datos: una base más nueva que los datos locales haría pasar
  // por borradas las filas que aún no se han aplicado.
  const [sync, setSync] = useState<SyncState>(() => ({ base: readStoredBase(), seq: 0 }));
  const data = useMemo<SyncData>(
    () => ({
      monsters: rawCustomMonsters,
      spells: rawCustomSpells,
      npcs,
      items,
      combatants,
      notes,
      party,
      homebrew,
    }),
    [rawCustomMonsters, rawCustomSpells, npcs, items, combatants, notes, party, homebrew]
  );
  const committedRef = useRef({ data, sync });
  const commitWaitersRef = useRef<{ seq: number; resolve: () => void }[]>([]);
  const persistedRef = useRef<{ data: SyncData; base: SyncBase } | null>(null);
  const campaignIdRef = useRef<string | null>(readStorage<string | null>(ACTIVE_CAMPAIGN_KEY, null));
  // Solo decide conflictos cuando no hay base (primera vez tras actualizar).
  const pendingRef = useRef<boolean>(readStorage<boolean>(PENDING_SYNC_KEY, false));
  const syncingRef = useRef(false);
  const syncAgainRef = useRef(false);
  const retryTimerRef = useRef<ReturnType<typeof setTimeout>>();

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

  // Tras cada render: publica el estado confirmado y guarda la base con sus datos.
  useEffect(() => {
    committedRef.current = { data, sync };
    const previous = persistedRef.current;
    persistedRef.current = { data, base: sync.base };
    if (previous) {
      for (const key of SYNC_KEYS) {
        if (previous.data[key] === data[key] && previous.base[key] === sync.base[key]) continue;
        const known = sync.base[key];
        // Datos y base se escriben siempre en pareja: otra pestaña pudo guardar
        // los suyos, y una base más nueva que los datos los daría por borrados
        // al recargar. Si no caben, se quita la base: la próxima carga solo añade.
        const saved =
          known &&
          writeStorage(STORAGE_KEYS[key], data[key]) &&
          writeStorage(baseStorageKey(key), known);
        if (!saved) removeStorage(baseStorageKey(key));
      }
    }
    commitWaitersRef.current = commitWaitersRef.current.filter(waiter => {
      if (sync.seq < waiter.seq) return true;
      waiter.resolve();
      return false;
    });
  }, [data, sync]);

  /** Cambia la base y espera a que ese render esté confirmado. */
  const commitBase = useCallback((update: (base: SyncBase) => SyncBase) => {
    const seq = committedRef.current.sync.seq + 1;
    return new Promise<void>(resolve => {
      commitWaitersRef.current.push({ seq, resolve });
      setSync(prev => ({ base: update(prev.base), seq }));
    });
  }, []);

  const setPending = useCallback((pending: boolean) => {
    if (pendingRef.current === pending) return;
    pendingRef.current = pending;
    writeStorage(PENDING_SYNC_KEY, pending);
  }, []);

  const directSession = useCallback(async () => {
    const client = getSupabase();
    const { data: auth } = await client.auth.getUser();
    if (!auth.user) throw new SignedOutError();
    return { client, user: auth.user };
  }, []);

  const pullCloud = useCallback(async (): Promise<CloudSnapshot> => {
    const requested = campaignIdRef.current;
    let snapshot: CloudSnapshot;
    if (isSupabaseConfigured()) {
      const query = requested ? `?campaignId=${encodeURIComponent(requested)}` : '';
      const payload = await requestCampaign(`/api/campaign${query}`);
      setUserEmail(payload.user?.email ?? null);
      snapshot = payload as CloudSnapshot;
    } else {
      const { client, user } = await directSession();
      setUserEmail(user.email ?? null);
      snapshot = await readCampaign(client, await resolveCampaignContext(client, user.id, requested));
    }
    if (campaignIdRef.current !== snapshot.campaignId) {
      campaignIdRef.current = snapshot.campaignId;
      writeStorage(ACTIVE_CAMPAIGN_KEY, snapshot.campaignId);
    }
    return snapshot;
  }, [directSession]);

  const pushCloud = useCallback(
    async (cloud: CloudSnapshot, changes: SyncChanges) => {
      if (isSupabaseConfigured()) {
        await requestCampaign('/api/campaign', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            campaignId: cloud.campaignId,
            encounterId: cloud.encounterId,
            ...changes,
          }),
        });
        return;
      }
      const { client, user } = await directSession();
      await writeCampaign(client, cloud, changes, user.id);
    },
    [directSession]
  );

  /** Fusiona la nube con los datos locales más recientes. */
  const applyCloud = useCallback(
    (cloud: CloudSnapshot) => {
      const { base } = committedRef.current.sync;
      const preferLocal = pendingRef.current;
      const setters: Record<SyncKey, unknown> = {
        monsters: setRawCustomMonsters,
        spells: setRawCustomSpells,
        npcs: setNpcs,
        items: setItems,
        combatants: setCombatants,
        notes: setNotes,
        party: setParty,
        homebrew: setHomebrew,
      };
      for (const key of SYNC_KEYS) {
        const rows = cloud.data[key];
        if (!rows) continue;
        // Con función, para no perder ediciones hechas durante la descarga.
        (setters[key] as Dispatch<SetStateAction<{ id: string }[]>>)(prev =>
          mergeCollection(key, baseFor(base, key, cloud), prev, rows, {
            unreadable: cloud.unreadable[key],
            preferLocal,
          })
        );
      }
      return commitBase(prev => baseFromCloud(prev, cloud));
    },
    [
      commitBase, setCombatants, setHomebrew, setItems, setNotes, setNpcs, setParty,
      setRawCustomMonsters, setRawCustomSpells,
    ]
  );

  /** Lee la nube, fusiona y envía lo que falte. Nunca hay dos a la vez. */
  const syncNow = useCallback(async () => {
    if (!isCloudConfigured()) return;
    if (syncingRef.current) {
      syncAgainRef.current = true;
      return;
    }
    clearTimeout(retryTimerRef.current);
    if (!navigator.onLine) return; // El evento `online` lo retoma.

    syncingRef.current = true;
    setSyncStatus('saving');
    setSyncError(null);
    try {
      let unreadable = 0;
      do {
        syncAgainRef.current = false;
        const cloud = await pullCloud();
        await applyCloud(cloud);
        unreadable = Object.values(cloud.unreadable).reduce((sum, ids) => sum + ids.length, 0);

        const current = committedRef.current;
        for (const batch of batchChanges(diffCampaign(current.sync.base, current.data))) {
          await pushCloud(cloud, batch);
          await commitBase(prev => applyChanges(prev, batch));
        }
      } while (syncAgainRef.current);

      if (unreadable > 0) {
        setSyncStatus('error');
        setSyncError(
          `${unreadable} elemento(s) de la nube no se pueden leer y no se han modificado. Revisa FIELD_ENCRYPTION_KEY en el servidor.`
        );
      } else {
        setSyncStatus('saved');
      }
    } catch (err) {
      if (err instanceof SignedOutError) {
        setUserEmail(null);
        setSyncStatus('idle');
      } else {
        setSyncStatus('error');
        setSyncError(err instanceof Error ? err.message : 'Error de sincronización');
        retryTimerRef.current = setTimeout(() => void syncNowRef.current(), SYNC_RETRY_MS);
      }
    } finally {
      syncingRef.current = false;
    }
  }, [applyCloud, commitBase, pullCloud, pushCloud]);
  const syncNowRef = useRef(syncNow);
  syncNowRef.current = syncNow;

  // Sesión + carga inicial (compendio primero; después, si hay nube, la BD).
  useEffect(() => {
    const configured = isCloudConfigured();
    setSupabaseActive(configured);
    if (!configured) setSyncStatus('idle');
    setInitialLoading(true);

    let cancelled = false;
    let sub: { subscription: { unsubscribe: () => void } } | undefined;

    if (configured && !isSupabaseConfigured()) {
      const client = getSupabase();
      client.auth.getUser().then(({ data: auth }) => {
        if (!cancelled) setUserEmail(auth.user?.email ?? null);
      });
      sub = client.auth.onAuthStateChange((_event, session) => {
        if (!cancelled) setUserEmail(session?.user?.email ?? null);
      }).data;
    } else if (!configured) {
      setUserEmail(null);
    }

    void loadCompendium()
      .then(() => (cancelled || !configured ? undefined : syncNowRef.current()))
      .finally(() => {
        if (!cancelled) setInitialLoading(false);
      });

    return () => {
      cancelled = true;
      clearTimeout(retryTimerRef.current);
      sub?.subscription.unsubscribe();
    };
  }, [loadCompendium, configVersion]);

  // Enviar los cambios con debounce. Compara con la base en vez de contar
  // ediciones, así que ningún cambio hecho durante un guardado se olvida.
  const firstDataRef = useRef<SyncData | null>(null);
  useEffect(() => {
    if (!supabaseActive || initialLoading) return;
    firstDataRef.current ??= data;
    const known = Object.keys(sync.base).length > 0;
    const dirty = known
      ? hasChanges(diffCampaign(sync.base, data))
      : pendingRef.current || firstDataRef.current !== data;
    setPending(dirty);
    if (!dirty) return;
    const timer = setTimeout(() => void syncNowRef.current(), SYNC_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [supabaseActive, initialLoading, data, sync.base, setPending]);

  // Al volver la conexión o a la pestaña: recoge lo que cambió en otro sitio.
  useEffect(() => {
    if (!supabaseActive || initialLoading) return;
    const resume = () => {
      if (document.visibilityState === 'visible') void syncNowRef.current();
    };
    window.addEventListener('online', resume);
    document.addEventListener('visibilitychange', resume);
    return () => {
      window.removeEventListener('online', resume);
      document.removeEventListener('visibilitychange', resume);
    };
  }, [supabaseActive, initialLoading]);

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
