'use client';

import React from 'react';
import { Bookmark, Plus, Trash2 } from 'lucide-react';
import { Modal } from '@/components/Modal';
import type { EncounterTemplate } from '@/lib/encounters';

interface EncounterTemplatesModalProps {
  open: boolean;
  onClose: () => void;
  templates: EncounterTemplate[];
  currentCount: number;
  templateName: string;
  onTemplateNameChange: (name: string) => void;
  onSave: () => void;
  onLoad: (template: EncounterTemplate) => void;
  onDelete: (template: EncounterTemplate) => void;
}

export const EncounterTemplatesModal: React.FC<EncounterTemplatesModalProps> = ({
  open,
  onClose,
  templates,
  currentCount,
  templateName,
  onTemplateNameChange,
  onSave,
  onLoad,
  onDelete,
}) => {
  return (
    <Modal
      open={open}
      onClose={onClose}
      ariaLabel="Plantillas de encuentro"
      panelClassName="card p-6 max-w-lg w-full shadow-2xl space-y-4 flex flex-col"
    >
      <div className="flex items-center justify-between border-b border-dungeon-800 pb-3">
        <h3 className="text-lg font-bold text-slate-100 flex items-center gap-2">
          <Bookmark className="w-5 h-5 text-amber-400" />
          Plantillas de encuentro
        </h3>
        <button
          type="button"
          onClick={onClose}
          className="btn text-slate-500 hover:text-slate-300 text-sm min-w-[40px] min-h-[40px]"
          aria-label="Cerrar plantillas"
        >
          ✕
        </button>
      </div>

      {/* Guardar combate actual */}
      <div className="bg-dungeon-950 border border-dungeon-800 rounded-lg p-3 space-y-2">
        <p className="text-xs text-slate-400">
          Guarda los {currentCount} combatientes actuales (sin condiciones ni PV actuales) para
          volver a montar este encuentro cuando quieras.
        </p>
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={templateName}
            onChange={e => onTemplateNameChange(e.target.value)}
            maxLength={60}
            placeholder="Ej: Emboscada de goblins"
            className="input flex-1 text-sm"
            aria-label="Nombre de la plantilla"
          />
          <button
            type="button"
            onClick={onSave}
            disabled={currentCount === 0}
            className="btn btn-primary flex items-center gap-1.5 text-sm disabled:opacity-50"
          >
            <Plus className="w-4 h-4" /> Guardar
          </button>
        </div>
      </div>

      {/* Lista de plantillas */}
      <div className="overflow-y-auto space-y-2 pr-1 max-h-[45vh]">
        {templates.length === 0 ? (
          <p className="text-xs text-slate-500 py-6 italic text-center">
            Aún no hay plantillas guardadas. Añade combatientes y guarda el encuentro.
          </p>
        ) : (
          templates.map(t => (
            <div
              key={t.id}
              className="bg-dungeon-950 border border-dungeon-800 rounded-lg p-3 flex items-center justify-between gap-2"
            >
              <div className="min-w-0">
                <span className="font-bold text-slate-200 text-sm truncate block">{t.name}</span>
                <div className="text-xs text-slate-400 mt-0.5 truncate">
                  {t.combatants.length} combatientes • {t.combatants.map(c => c.name).join(', ')}
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => onLoad(t)}
                  className="btn bg-amber-500/10 hover:bg-amber-500 text-amber-400 hover:text-slate-950 border border-amber-500/30 px-3 py-1.5 text-xs"
                >
                  Cargar
                </button>
                <button
                  type="button"
                  onClick={() => onDelete(t)}
                  className="btn text-slate-400 hover:text-red-400 p-2"
                  aria-label={`Borrar plantilla ${t.name}`}
                  title="Borrar plantilla"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      <div className="flex justify-end pt-3 border-t border-dungeon-800">
        <button
          type="button"
          onClick={onClose}
          className="btn bg-dungeon-800 text-slate-300 px-4 py-2 text-sm hover:bg-dungeon-700"
        >
          Cerrar
        </button>
      </div>
    </Modal>
  );
};
