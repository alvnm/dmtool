'use client';

import React, { useState } from 'react';
import {
  BookOpen, FlaskConical, Search, Skull, Sparkles, Swords, Users,
} from 'lucide-react';
import type { HomebrewEntry, Monster, NPC, PartyMember, Spell } from '@/types';
import { Modal } from '@/components/Modal';
import { formatMod } from '@/lib/combat';
import { homebrewToMonster, homebrewToSpell } from '@/lib/homebrew';

type ImportTab = 'monsters' | 'npcs' | 'party' | 'spells' | 'homebrew';

interface InitiativeImportModalProps {
  open: boolean;
  onClose: () => void;
  monsters: Monster[];
  npcs: NPC[];
  party: PartyMember[];
  spells: Spell[];
  homebrew: HomebrewEntry[];
  /** Nombres (en minúsculas) de los PJ que ya están en el combate. */
  partyInCombat: string[];
  activeCombatantName: string | null;
  onAddMonsters: (monster: Monster, count: number) => void;
  onAddNpc: (npc: NPC) => void;
  onAddPartyMember: (member: PartyMember) => void;
  onAddWholeParty: () => void;
  onCastSpell: (spell: Spell) => void;
}

const TABS: Array<{ id: ImportTab; label: string }> = [
  { id: 'monsters', label: 'Bestiario' },
  { id: 'npcs', label: 'PNJ' },
  { id: 'party', label: 'Grupo' },
  { id: 'spells', label: 'Conjuros' },
  { id: 'homebrew', label: 'Homebrew' },
];

const isCustomMonster = (m: Monster) =>
  Boolean(m.isCustom || m.id.startsWith('mon-') || m.id.startsWith('custom-'));

const clampCount = (value: number) =>
  Number.isFinite(value) ? Math.min(20, Math.max(1, Math.floor(value))) : 1;

export const InitiativeImportModal: React.FC<InitiativeImportModalProps> = ({
  open,
  onClose,
  monsters,
  npcs,
  party,
  spells,
  homebrew,
  partyInCombat,
  activeCombatantName,
  onAddMonsters,
  onAddNpc,
  onAddPartyMember,
  onAddWholeParty,
  onCastSpell,
}) => {
  const [tab, setTab] = useState<ImportTab>('monsters');
  const [search, setSearch] = useState('');
  const [counts, setCounts] = useState<Record<string, number>>({});

  const copiesFor = (id: string) => clampCount(counts[id] ?? 1);

  const close = () => {
    setSearch('');
    onClose();
  };

  const term = search.trim().toLowerCase();
  const isInCombat = (member: PartyMember) =>
    partyInCombat.includes(member.name.toLowerCase());

  const filteredMonsters = monsters
    .filter(m => !term || m.name.toLowerCase().includes(term) || m.type.toLowerCase().includes(term) || m.cr.toLowerCase().includes(term))
    .sort((a, b) => {
      const aC = isCustomMonster(a);
      const bC = isCustomMonster(b);
      if (aC && !bC) return -1;
      if (!aC && bC) return 1;
      return a.name.localeCompare(b.name);
    });
  const filteredNpcs = npcs.filter(n => !term || n.name.toLowerCase().includes(term) || n.race.toLowerCase().includes(term) || n.disposition.toLowerCase().includes(term));
  const filteredParty = party.filter(m => !term || m.name.toLowerCase().includes(term) || m.className.toLowerCase().includes(term));
  const filteredSpells = spells.filter(s => !term || s.name.toLowerCase().includes(term) || s.school.toLowerCase().includes(term));
  const filteredHomebrew = homebrew.filter(e =>
    (e.kind === 'monster' || e.kind === 'spell') &&
    (!term || e.name.toLowerCase().includes(term) || e.summary.toLowerCase().includes(term))
  );

  const rowClass = 'bg-dungeon-950 border border-dungeon-800 hover:border-amber-500/50 rounded-lg p-3 flex items-center justify-between gap-2 transition';
  const addButtonClass = 'btn bg-amber-500/10 hover:bg-amber-500 text-amber-400 hover:text-slate-950 border border-amber-500/30 px-3 py-1.5 shrink-0';
  const countInput = (id: string, name: string) => (
    <input
      type="number"
      min={1}
      max={20}
      value={copiesFor(id)}
      onChange={e => {
        const next = clampCount(Number(e.target.value));
        setCounts(prev => ({ ...prev, [id]: next }));
      }}
      className="input w-14 px-1.5 py-1.5 text-center text-xs"
      aria-label={`Copias de ${name}`}
      title="Número de copias"
    />
  );

  return (
    <Modal
      open={open}
      onClose={close}
      ariaLabel="Añadir a Iniciativa"
      panelClassName="card p-6 max-w-2xl w-full shadow-2xl space-y-4 flex flex-col"
    >
      <div className="flex items-center justify-between border-b border-dungeon-800 pb-3">
        <h3 className="text-lg font-bold text-slate-100 flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-amber-400" />
          Añadir a Iniciativa
        </h3>
        <button
          type="button"
          onClick={close}
          className="btn text-slate-500 hover:text-slate-300 text-sm min-w-[40px] min-h-[40px]"
          aria-label="Cerrar importación"
        >
          ✕
        </button>
      </div>

      {/* Pestañas por origen de contenido */}
      <div className="flex items-center gap-1 overflow-x-auto pb-1 scrollbar-none" role="tablist" aria-label="Origen de los combatientes">
        {TABS.map(t => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap border transition ${
              tab === t.id
                ? 'bg-amber-500 text-slate-950 border-amber-500'
                : 'bg-dungeon-950 text-slate-400 border-dungeon-800 hover:text-slate-200'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="relative">
        <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="Buscar por nombre, tipo, raza, escuela o CR..."
          className="input pl-9 pr-8 py-2 text-xs placeholder-slate-500 outline-none transition"
          autoFocus
        />
        {search && (
          <button
            type="button"
            onClick={() => setSearch('')}
            className="btn absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300"
            aria-label="Borrar búsqueda"
          >
            ✕
          </button>
        )}
      </div>

      <p className="text-micro text-slate-500">
        {tab === 'spells' || tab === 'homebrew'
          ? activeCombatantName
            ? `Los conjuros se anuncian en el turno activo: ${activeCombatantName}.`
            : 'No hay turno activo: añade combatientes antes de lanzar conjuros.'
          : 'Elige cuántas copias quieres de cada criatura y pulsa Añadir.'}
      </p>

      <div className="overflow-y-auto space-y-2 pr-1 flex-1 max-h-[50vh]" role="tabpanel">
        {tab === 'monsters' && (
          filteredMonsters.length === 0 ? (
            <p className="text-xs text-slate-500 py-6 italic text-center">No se encontraron monstruos con esa búsqueda.</p>
          ) : (
            filteredMonsters.map(m => (
              <div key={m.id} className={rowClass}>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <Skull className="w-3.5 h-3.5 text-red-400 shrink-0" />
                    <span className="font-bold text-slate-200 text-sm truncate block">{m.name}</span>
                    {isCustomMonster(m) && (
                      <span className="text-micro bg-amber-500/20 text-amber-400 border border-amber-500/40 px-1.5 py-0.5 rounded font-semibold">
                        Creado
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-slate-400 flex items-center gap-3 mt-0.5 flex-wrap">
                    <span>CR: {m.cr}</span>
                    <span>AC: {m.ac}</span>
                    <span>HP: {m.hp_max}</span>
                    <span className="text-amber-400">DEST {m.stats.dex} ({formatMod(m.stats.dex)})</span>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {countInput(m.id, m.name)}
                  <button
                    type="button"
                    onClick={() => onAddMonsters(m, copiesFor(m.id))}
                    className={addButtonClass}
                  >
                    {copiesFor(m.id) > 1 ? `+ Añadir ×${copiesFor(m.id)}` : '+ Añadir'}
                  </button>
                </div>
              </div>
            ))
          )
        )}

        {tab === 'npcs' && (
          filteredNpcs.length === 0 ? (
            <p className="text-xs text-slate-500 py-6 italic text-center">No se encontraron PNJ con esa búsqueda.</p>
          ) : (
            filteredNpcs.map(n => (
              <div key={n.id} className={rowClass}>
                <div className="min-w-0">
                  <span className="font-bold text-slate-200 text-sm truncate block">{n.name}</span>
                  <div className="text-xs text-slate-400 mt-0.5">{n.race} • {n.disposition}</div>
                </div>
                <button type="button" onClick={() => onAddNpc(n)} className={addButtonClass}>
                  + Añadir
                </button>
              </div>
            ))
          )
        )}

        {tab === 'party' && (
          <>
            {party.length > 0 && (
              <button
                type="button"
                onClick={onAddWholeParty}
                className="btn w-full flex items-center justify-center gap-2 bg-blue-500/10 hover:bg-blue-500/20 text-blue-300 border border-blue-500/30 py-2 text-sm"
              >
                <Users className="w-4 h-4" />
                Añadir todo el grupo ({party.filter(m => !isInCombat(m)).length} pendientes)
              </button>
            )}
            {filteredParty.length === 0 ? (
              <p className="text-xs text-slate-500 py-6 italic text-center">
                {party.length === 0 ? 'Todavía no hay personajes en el grupo.' : 'Ningún PJ coincide con la búsqueda.'}
              </p>
            ) : (
              filteredParty.map(m => {
                const live = isInCombat(m);
                return (
                  <div key={m.id} className={rowClass}>
                    <div className="min-w-0">
                      <span className="font-bold text-slate-200 text-sm truncate block">{m.name}</span>
                      <div className="text-xs text-slate-400 mt-0.5">
                        {m.className} • Nivel {m.level} • CA {m.ac} • {m.maxHp} PV • Iniciativa {m.initiative}
                      </div>
                    </div>
                    {live ? (
                      <span className="text-micro font-semibold text-emerald-400 shrink-0">En combate</span>
                    ) : (
                      <button type="button" onClick={() => onAddPartyMember(m)} className={addButtonClass}>
                        + Añadir
                      </button>
                    )}
                  </div>
                );
              })
            )}
          </>
        )}

        {tab === 'spells' && (
          filteredSpells.length === 0 ? (
            <p className="text-xs text-slate-500 py-6 italic text-center">No se encontraron conjuros con esa búsqueda.</p>
          ) : (
            filteredSpells.map(s => (
              <div key={s.id} className={rowClass}>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <BookOpen className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                    <span className="font-bold text-slate-200 text-sm truncate block">{s.name}</span>
                  </div>
                  <div className="text-xs text-slate-400 mt-0.5">
                    {s.level === 0 ? 'Truco' : `Nivel ${s.level}`} • {s.school} • {s.casting_time}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onCastSpell(s)}
                  className={addButtonClass}
                  title="Anunciar este conjuro en el turno activo"
                >
                  <Swords className="w-3.5 h-3.5" /> Lanzar
                </button>
              </div>
            ))
          )
        )}

        {tab === 'homebrew' && (
          filteredHomebrew.length === 0 ? (
            <p className="text-xs text-slate-500 py-6 italic text-center">
              No hay monstruos ni conjuros de Homebrew con esa búsqueda.
            </p>
          ) : (
            filteredHomebrew.map(entry => {
              const isMonster = entry.kind === 'monster';
              return (
                <div key={entry.id} className={rowClass}>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <FlaskConical className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                      <span className="font-bold text-slate-200 text-sm truncate block">{entry.name}</span>
                      <span className="text-micro bg-dungeon-800 text-slate-400 px-1.5 py-0.5 rounded">
                        {isMonster ? 'Monstruo' : 'Conjuro'}
                      </span>
                    </div>
                    {entry.summary && <p className="text-xs text-slate-400 mt-0.5 line-clamp-1">{entry.summary}</p>}
                  </div>
                  {isMonster ? (
                    <div className="flex items-center gap-1.5 shrink-0">
                      {countInput(entry.id, entry.name)}
                      <button
                        type="button"
                        onClick={() => onAddMonsters(homebrewToMonster(entry), copiesFor(entry.id))}
                        className={addButtonClass}
                      >
                        {copiesFor(entry.id) > 1 ? `+ Añadir ×${copiesFor(entry.id)}` : '+ Añadir'}
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onCastSpell(homebrewToSpell(entry))}
                      className={addButtonClass}
                      title="Anunciar este conjuro en el turno activo"
                    >
                      <Swords className="w-3.5 h-3.5" /> Lanzar
                    </button>
                  )}
                </div>
              );
            })
          )
        )}
      </div>

      <div className="flex justify-end pt-3 border-t border-dungeon-800">
        <button
          type="button"
          onClick={close}
          className="btn bg-dungeon-800 text-slate-300 px-4 py-2 text-sm hover:bg-dungeon-700"
        >
          Cerrar
        </button>
      </div>
    </Modal>
  );
};
