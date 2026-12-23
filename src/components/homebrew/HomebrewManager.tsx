'use client';

import React, { useMemo, useRef, useState } from 'react';
import {
  FlaskConical, Plus, Search, Download, Upload, Trash2, Pencil, X,
  Swords, Backpack, BookOpen, Check,
} from 'lucide-react';
import type { HomebrewEntry, HomebrewKind, InventoryItem, Monster, Spell } from '@/types';
import { Modal } from '@/components/Modal';
import {
  HOMEBREW_KINDS,
  HOMEBREW_TEMPLATES,
  type HomebrewField,
  defaultFields,
  homebrewTarget,
  homebrewToItem,
  homebrewToMonster,
  homebrewToSpell,
  downloadHomebrewPack,
  parseHomebrewPack,
} from '@/lib/homebrew';
import { useToast } from '@/components/Toast';
import { EmptyState } from '@/components/EmptyState';

interface HomebrewManagerProps {
  entries: HomebrewEntry[];
  onUpdateEntries: (entries: HomebrewEntry[]) => void;
  onImportMonster: (monster: Monster) => void;
  onImportItem: (item: InventoryItem) => void;
  onImportSpell: (spell: Spell) => void;
  /** Envía un monstruo casero directamente a Iniciativa. */
  onSendMonsterToCombat?: (monster: Monster) => void;
}

interface Draft {
  id: string | null;
  kind: HomebrewKind;
  name: string;
  summary: string;
  tags: string;
  fields: Record<string, string | number>;
}

const emptyDraft = (kind: HomebrewKind): Draft => ({
  id: null,
  kind,
  name: '',
  summary: '',
  tags: '',
  fields: defaultFields(kind),
});

const newId = () => `hb-${Date.now()}${Math.floor(Math.random() * 1000)}`;

const TARGET_LABEL: Record<'monsters' | 'items' | 'spells', string> = {
  monsters: 'Enviar al bestiario',
  items: 'Enviar al inventario',
  spells: 'Enviar al grimorio',
};

const TARGET_ICON = {
  monsters: Swords,
  items: Backpack,
  spells: BookOpen,
} as const;

export const HomebrewManager: React.FC<HomebrewManagerProps> = ({
  entries,
  onUpdateEntries,
  onImportMonster,
  onImportItem,
  onImportSpell,
  onSendMonsterToCombat,
}) => {
  const toast = useToast();
  const [kind, setKind] = useState<HomebrewKind>('monster');
  const [search, setSearch] = useState('');
  const [draft, setDraft] = useState<Draft | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const counts = useMemo(() => {
    const out: Record<string, number> = {};
    for (const entry of entries) out[entry.kind] = (out[entry.kind] ?? 0) + 1;
    return out;
  }, [entries]);

  const visible = useMemo(() => {
    const term = search.trim().toLowerCase();
    return entries
      .filter(entry => entry.kind === kind)
      .filter(entry =>
        !term ||
        entry.name.toLowerCase().includes(term) ||
        entry.summary.toLowerCase().includes(term) ||
        entry.tags.some(tag => tag.toLowerCase().includes(term))
      )
      .sort((a, b) => b.updated_at.localeCompare(a.updated_at));
  }, [entries, kind, search]);

  const openNew = () => setDraft(emptyDraft(kind));

  const openEdit = (entry: HomebrewEntry) =>
    setDraft({
      id: entry.id,
      kind: entry.kind,
      name: entry.name,
      summary: entry.summary,
      tags: entry.tags.join(', '),
      fields: { ...defaultFields(entry.kind), ...entry.fields },
    });

  const closeModal = () => setDraft(null);

  /** Cambiar el tipo reinicia los campos con la plantilla nueva. */
  const changeDraftKind = (nextKind: HomebrewKind) => {
    if (!draft) return;
    setDraft({ ...draft, kind: nextKind, fields: defaultFields(nextKind) });
  };

  const setField = (key: string, value: string | number) => {
    if (!draft) return;
    setDraft({ ...draft, fields: { ...draft.fields, [key]: value } });
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft) return;
    const name = draft.name.trim();
    if (!name) {
      toast.error('La entrada necesita un nombre.');
      return;
    }
    const now = new Date().toISOString();
    const tags = draft.tags.split(',').map(tag => tag.trim()).filter(Boolean).slice(0, 12);

    if (draft.id) {
      const saved: HomebrewEntry = {
        id: draft.id,
        kind: draft.kind,
        name,
        summary: draft.summary.trim(),
        fields: draft.fields,
        tags,
        imported: entries.find(entry => entry.id === draft.id)?.imported,
        created_at: entries.find(entry => entry.id === draft.id)?.created_at ?? now,
        updated_at: now,
      };
      onUpdateEntries(entries.map(entry => (entry.id === draft.id ? saved : entry)));
      toast.success(`«${name}» actualizado.`);
    } else {
      const created: HomebrewEntry = {
        id: newId(),
        kind: draft.kind,
        name,
        summary: draft.summary.trim(),
        fields: draft.fields,
        tags,
        created_at: now,
        updated_at: now,
      };
      onUpdateEntries([created, ...entries]);
      toast.success(`«${name}» añadido a Homebrew.`);
    }
    setKind(draft.kind);
    setDraft(null);
  };

  const handleDelete = (entry: HomebrewEntry) => {
    if (!window.confirm(`¿Borrar «${entry.name}» del contenido casero?`)) return;
    onUpdateEntries(entries.filter(item => item.id !== entry.id));
    toast.info(`«${entry.name}» borrado.`);
  };

  /** Envía la entrada a su módulo (bestiario, inventario o grimorio). */
  const handleSend = (entry: HomebrewEntry) => {
    const target = homebrewTarget(entry.kind);
    if (!target) return;
    if (target === 'monsters') onImportMonster(homebrewToMonster(entry));
    if (target === 'items') onImportItem(homebrewToItem(entry));
    if (target === 'spells') onImportSpell(homebrewToSpell(entry));
    onUpdateEntries(entries.map(item =>
      item.id === entry.id ? { ...item, imported: true } : item
    ));
    toast.success(`${TARGET_LABEL[target].replace('Enviar a', 'Enviado a')}: «${entry.name}».`);
  };

  const handleExport = () => {
    if (!entries.length) {
      toast.error('No hay contenido casero que exportar.');
      return;
    }
    downloadHomebrewPack(entries);
    toast.success('Pack de Homebrew descargado.');
  };

  const handleImportFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      const imported = parseHomebrewPack(await file.text());
      // Las entradas del pack se añaden sin duplicar ids ni nombres+tipo.
      const keys = new Set(entries.map(entry => `${entry.kind}:${entry.name.toLowerCase()}`));
      const ids = new Set(entries.map(entry => entry.id));
      const fresh = imported.filter(entry =>
        !ids.has(entry.id) && !keys.has(`${entry.kind}:${entry.name.toLowerCase()}`)
      );
      onUpdateEntries([...fresh, ...entries]);
      toast.success(
        fresh.length
          ? `${fresh.length} entrada(s) importadas al Homebrew.`
          : 'El pack ya estaba importado.'
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'No se pudo leer el pack.');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const template = HOMEBREW_TEMPLATES[draft?.kind ?? kind];
  const target = homebrewTarget(kind);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-serif font-bold text-slate-100 flex items-center gap-2">
            <FlaskConical className="w-6 h-6 text-amber-400" />
            Homebrew
          </h2>
          <p className="text-sm text-slate-400">
            Tu contenido personalizado. Cada entrada se puede enviar al bestiario, al inventario o al grimorio.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => fileInputRef.current?.click()} className="btn btn-secondary text-sm">
            <Upload className="w-4 h-4" /> Importar pack
          </button>
          <button type="button" onClick={handleExport} className="btn btn-secondary text-sm">
            <Download className="w-4 h-4" /> Exportar todo
          </button>
          <button type="button" onClick={openNew} className="btn btn-primary text-sm">
            <Plus className="w-4 h-4" /> Nueva entrada
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            aria-label="Importar pack de Homebrew"
            onChange={e => handleImportFile(e.target.files?.[0])}
          />
        </div>
      </div>

      {/* Tipos de contenido */}
      <div className="flex gap-1.5 overflow-x-auto scrollbar-none pb-1" role="tablist" aria-label="Tipos de contenido casero">
        {HOMEBREW_KINDS.map(item => {
          const active = item === kind;
          return (
            <button
              key={item}
              role="tab"
              aria-selected={active}
              onClick={() => setKind(item)}
              className={`px-3 py-1.5 rounded-lg text-sm font-semibold whitespace-nowrap transition ${
                active
                  ? 'bg-amber-500 text-slate-950'
                  : 'bg-dungeon-900 text-slate-400 border border-dungeon-800 hover:text-slate-100'
              }`}
            >
              {HOMEBREW_TEMPLATES[item].label}
              <span className={`ml-1.5 text-xs ${active ? 'text-slate-800' : 'text-slate-500'}`}>
                {counts[item] ?? 0}
              </span>
            </button>
          );
        })}
      </div>

      <div className="relative">
        <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          type="search"
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder={`Buscar en ${template.label.toLowerCase()}...`}
          className="input pl-9 w-full"
          aria-label="Buscar contenido casero"
        />
      </div>

      {visible.length === 0 ? (
        <EmptyState
          icon={FlaskConical}
          title={`Aún no hay ${template.label.toLowerCase()}`}
          description={
            search
              ? 'Ninguna entrada coincide con la búsqueda.'
              : `${template.description} Crea la primera con «Nueva entrada» o importa un pack.`
          }
          actionLabel={search ? undefined : 'Nueva entrada'}
          onAction={search ? undefined : openNew}
        />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {visible.map(entry => {
            const entryTarget = homebrewTarget(entry.kind);
            return (
              <article
                key={entry.id}
                className="bg-dungeon-900 border border-dungeon-800 rounded-xl p-4 flex flex-col gap-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-semibold text-slate-100 leading-tight">{entry.name}</h3>
                  {entry.imported && (
                    <span className="flex items-center gap-1 text-micro font-bold uppercase tracking-wide text-emerald-400 shrink-0">
                      <Check className="w-3 h-3" /> Enviado
                    </span>
                  )}
                </div>
                {entry.summary && <p className="text-sm text-slate-400 line-clamp-3">{entry.summary}</p>}
                {entry.tags.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {entry.tags.map(tag => (
                      <span key={tag} className="text-micro px-1.5 py-0.5 rounded bg-dungeon-800 text-slate-400">
                        {tag}
                      </span>
                    ))}
                  </div>
                )}
                <div className="mt-auto flex flex-wrap items-center gap-1.5 pt-2">
                  {entryTarget && (
                    <button
                      type="button"
                      onClick={() => handleSend(entry)}
                      className="btn btn-primary text-xs px-2.5 py-1.5"
                      title={TARGET_LABEL[entryTarget]}
                    >
                      {React.createElement(TARGET_ICON[entryTarget], { className: 'w-3.5 h-3.5' })}
                      {TARGET_LABEL[entryTarget]}
                    </button>
                  )}
                  {entry.kind === 'monster' && onSendMonsterToCombat && (
                    <button
                      type="button"
                      onClick={() => onSendMonsterToCombat(homebrewToMonster(entry))}
                      className="btn bg-amber-500/10 hover:bg-amber-500 text-amber-400 hover:text-slate-950 border border-amber-500/30 text-xs px-2.5 py-1.5"
                      title="Añadir directamente a Iniciativa"
                    >
                      <Swords className="w-3.5 h-3.5" />
                      A Iniciativa
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => openEdit(entry)}
                    className="btn btn-secondary text-xs px-2.5 py-1.5"
                    aria-label={`Editar ${entry.name}`}
                    title="Editar"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(entry)}
                    className="btn text-xs px-2.5 py-1.5 text-red-400 hover:text-red-300"
                    aria-label={`Borrar ${entry.name}`}
                    title="Borrar"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Formulario generado desde la plantilla */}
      <Modal
        open={Boolean(draft)}
        onClose={closeModal}
        ariaLabel={draft?.id ? 'Editar entrada de Homebrew' : 'Nueva entrada de Homebrew'}
        overlayClassName="z-[70]"
        panelClassName="bg-dungeon-900 border border-dungeon-700 rounded-xl max-w-2xl"
      >
        {draft && (
          <>
            <div className="flex items-center justify-between px-4 py-3 border-b border-dungeon-800">
              <h3 className="font-serif font-bold text-amber-400">
                {draft.id ? 'Editar' : 'Nueva'} entrada de Homebrew
              </h3>
              <button
                type="button"
                onClick={closeModal}
                className="btn p-2 text-slate-400 min-w-[40px] min-h-[40px]"
                aria-label="Cerrar"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-4 space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block text-sm">
                  <span className="text-slate-400">Nombre</span>
                  <input
                    required
                    maxLength={200}
                    value={draft.name}
                    onChange={e => setDraft({ ...draft, name: e.target.value })}
                    className="input mt-1 w-full"
                    placeholder="Golem de ceniza"
                  />
                </label>
                <label className="block text-sm">
                  <span className="text-slate-400">Tipo de contenido</span>
                  <select
                    value={draft.kind}
                    onChange={e => changeDraftKind(e.target.value as HomebrewKind)}
                    className="input mt-1 w-full"
                  >
                    {HOMEBREW_KINDS.map(item => (
                      <option key={item} value={item}>{HOMEBREW_TEMPLATES[item].singular}</option>
                    ))}
                  </select>
                </label>
              </div>

              <label className="block text-sm">
                <span className="text-slate-400">Resumen</span>
                <input
                  maxLength={300}
                  value={draft.summary}
                  onChange={e => setDraft({ ...draft, summary: e.target.value })}
                  className="input mt-1 w-full"
                  placeholder="Una línea que explique qué es."
                />
              </label>

              <TemplateFields
                fields={HOMEBREW_TEMPLATES[draft.kind].fields}
                values={draft.fields}
                onChange={setField}
              />

              <label className="block text-sm">
                <span className="text-slate-400">Etiquetas</span>
                <input
                  value={draft.tags}
                  onChange={e => setDraft({ ...draft, tags: e.target.value })}
                  className="input mt-1 w-full"
                  placeholder="separadas, por, comas"
                />
              </label>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button type="button" onClick={closeModal} className="btn btn-secondary text-sm">Cancelar</button>
                <button type="submit" className="btn btn-primary text-sm">Guardar</button>
              </div>
            </form>
          </>
        )}
      </Modal>
    </div>
  );
};

/** Dibuja los campos de la plantilla con el control que pide cada tipo. */
const TemplateFields: React.FC<{
  fields: HomebrewField[];
  values: Record<string, string | number>;
  onChange: (key: string, value: string | number) => void;
}> = ({ fields, values, onChange }) => (
  <div className="grid gap-3 sm:grid-cols-2">
    {fields.map(field => {
      const value = values[field.key] ?? field.defaultValue;
      const wide = field.type === 'textarea';
      return (
        <label key={field.key} className={`block text-sm ${wide ? 'sm:col-span-2' : ''}`}>
          <span className="text-slate-400">{field.label}</span>
          {field.type === 'textarea' ? (
            <textarea
              rows={4}
              value={String(value)}
              onChange={e => onChange(field.key, e.target.value)}
              className="input mt-1 w-full"
              placeholder={field.placeholder}
            />
          ) : field.type === 'select' ? (
            <select
              value={String(value)}
              onChange={e => onChange(field.key, e.target.value)}
              className="input mt-1 w-full"
            >
              {(field.options ?? []).map(option => (
                <option key={option} value={option}>{option}</option>
              ))}
            </select>
          ) : (
            <input
              type={field.type === 'number' ? 'number' : 'text'}
              value={String(value)}
              min={field.min}
              max={field.max}
              onChange={e =>
                onChange(field.key, field.type === 'number' ? Number(e.target.value) : e.target.value)
              }
              className="input mt-1 w-full"
              placeholder={field.placeholder}
            />
          )}
          {field.hint && <span className="text-micro text-slate-500">{field.hint}</span>}
        </label>
      );
    })}
  </div>
);
