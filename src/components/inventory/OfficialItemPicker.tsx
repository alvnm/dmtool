'use client';

import React, { useMemo, useState } from 'react';
import { AlertCircle, Loader2, RefreshCw, Search, Sparkles } from 'lucide-react';
import type { OfficialItem } from '@/types';
import { filterOfficialItems, OFFICIAL_ITEM_TYPES } from './officialItems';

const MAX_RESULTS = 100;

interface OfficialItemPickerProps {
  items: OfficialItem[];
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  onSelect: (item: OfficialItem) => void;
  selectedId?: string | null;
}

/**
 * Selector del catálogo oficial del SRD. Al elegir un objeto se rellenan los
 * campos del formulario de alta: sigue siendo el DM quien decide portador,
 * cantidad y guarda el objeto en el inventario.
 */
export const OfficialItemPicker: React.FC<OfficialItemPickerProps> = ({
  items,
  loading,
  error,
  onRetry,
  onSelect,
  selectedId,
}) => {
  const [query, setQuery] = useState('');
  const [type, setType] = useState('Todos');

  const typeOptions = useMemo(() => {
    const present = new Set(items.map(item => item.type));
    return ['Todos', ...OFFICIAL_ITEM_TYPES.filter(t => present.has(t))];
  }, [items]);

  const results = useMemo(
    () => filterOfficialItems(items, query, type),
    [items, query, type],
  );
  const visible = results.slice(0, MAX_RESULTS);

  return (
    <section
      aria-label="Catálogo oficial de objetos"
      className="rounded-lg border border-dungeon-800 bg-dungeon-950/60 p-3 space-y-2"
    >
      <div className="flex items-center justify-between gap-2">
        <h4 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-400">
          <Sparkles className="w-3.5 h-3.5" /> Catálogo oficial (SRD)
        </h4>
        {!loading && !error && (
          <span className="text-micro text-slate-500">{results.length} objetos</span>
        )}
      </div>

      {loading && (
        <p className="flex items-center gap-2 py-3 text-xs text-slate-400">
          <Loader2 className="w-3.5 h-3.5 animate-spin" /> Cargando objetos oficiales…
        </p>
      )}

      {error && (
        <div className="flex items-center justify-between gap-2 py-1 text-xs text-red-300">
          <span className="flex items-center gap-1.5">
            <AlertCircle className="w-3.5 h-3.5" /> No se pudo cargar el catálogo.
          </span>
          <button
            type="button"
            onClick={onRetry}
            className="flex items-center gap-1 rounded border border-dungeon-700 px-2 py-1 text-slate-300 hover:text-amber-300"
          >
            <RefreshCw className="w-3 h-3" /> Reintentar
          </button>
        </div>
      )}

      {!loading && !error && (
        <>
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-500" />
              <input
                type="search"
                value={query}
                onChange={e => setQuery(e.target.value)}
                placeholder="Buscar objeto oficial…"
                aria-label="Buscar en el catálogo oficial"
                className="w-full rounded-lg border border-dungeon-800 bg-dungeon-950 py-1.5 pl-8 pr-2 text-sm text-slate-200 placeholder-slate-500 focus:border-amber-500 focus:outline-none"
              />
            </div>
            <select
              value={type}
              onChange={e => setType(e.target.value)}
              aria-label="Filtrar catálogo por tipo"
              className="rounded-lg border border-dungeon-800 bg-dungeon-950 px-2 py-1.5 text-sm text-slate-300 focus:border-amber-500 focus:outline-none"
            >
              {typeOptions.map(t => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
          </div>

          {results.length === 0 ? (
            <p className="py-3 text-center text-xs text-slate-500">
              Ningún objeto oficial coincide con la búsqueda.
            </p>
          ) : (
            <div className="max-h-44 overflow-y-auto rounded-lg border border-dungeon-800 divide-y divide-dungeon-800">
              {visible.map(item => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelect(item)}
                  aria-pressed={selectedId === item.id}
                  className={`flex w-full items-center justify-between gap-2 px-2.5 py-2 text-left transition ${
                    selectedId === item.id
                      ? 'bg-amber-500/10 text-amber-200'
                      : 'text-slate-200 hover:bg-dungeon-800/70'
                  }`}
                >
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium">{item.name}</span>
                    <span className="block truncate text-micro text-slate-500">
                      {item.category} · {item.rarity}
                    </span>
                  </span>
                  <span className="shrink-0 text-right text-micro text-slate-400">
                    <span className="block text-yellow-400">
                      {item.value_gp > 0 ? `${item.value_gp} PO` : 'Sin precio'}
                    </span>
                    {item.weight > 0 && <span className="block">{item.weight} lb</span>}
                  </span>
                </button>
              ))}
              {results.length > visible.length && (
                <p className="px-2.5 py-2 text-center text-micro text-slate-500">
                  Mostrando {visible.length} de {results.length}. Refina la búsqueda para ver más.
                </p>
              )}
            </div>
          )}
        </>
      )}
    </section>
  );
};
