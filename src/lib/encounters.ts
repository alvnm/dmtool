/**
 * Plantillas de encuentro: guardan los combatientes actuales (nombre, PV, CA,
 * tipo y modificador de DEST) para volver a montar el mismo encuentro en otra
 * sesión con un clic. El estado vivo (PV actuales, condiciones, conjuro
 * anunciado) no se guarda: al cargar se empieza con todos a PV máximos.
 */
import type { Combatant } from '@/types';
import { newLocalId } from '@/lib/combat';
import { rollD20 } from '@/lib/dice';

export interface EncounterTemplateCombatant {
  name: string;
  hp_max: number;
  ac: number;
  is_player: boolean;
  dex_mod?: number;
  initiative?: number;
}

export interface EncounterTemplate {
  id: string;
  name: string;
  combatants: EncounterTemplateCombatant[];
  created_at: number;
}

export const MAX_ENCOUNTER_TEMPLATES = 20;
export const MAX_ENCOUNTER_NAME = 60;

/** Toma una foto de los combatientes actuales para reutilizarla después. */
export function createEncounterTemplate(
  name: string,
  combatants: Combatant[],
  now: number = Date.now(),
): EncounterTemplate {
  const cleanName = name.trim().slice(0, MAX_ENCOUNTER_NAME);
  return {
    id: `enc-${now}-${Math.random().toString(36).slice(2, 6)}`,
    name: cleanName || `Encuentro ${new Date(now).toLocaleDateString('es-ES')}`,
    created_at: now,
    combatants: combatants.map(c => ({
      name: c.name,
      hp_max: c.hp_max,
      ac: c.ac,
      is_player: c.is_player,
      ...(c.dex_mod !== undefined && !c.is_player ? { dex_mod: c.dex_mod } : {}),
      ...(c.is_player ? { initiative: c.initiative } : {}),
    })),
  };
}

/**
 * Convierte una plantilla en combatientes nuevos. Los PJ conservan la
 * iniciativa registrada; los enemigos tiran de nuevo 1d20 + mod. DEST.
 */
export function instantiateEncounterTemplate(template: EncounterTemplate): Combatant[] {
  return template.combatants.map(item => {
    const dex = item.dex_mod ?? 0;
    return {
      id: newLocalId('comb'),
      name: item.name,
      initiative: item.is_player && item.initiative !== undefined ? item.initiative : rollD20(dex),
      hp_current: item.hp_max,
      hp_max: item.hp_max,
      ac: item.ac,
      is_player: item.is_player,
      conditions: [],
      condition_rounds: {},
      ...(item.is_player ? {} : { dex_mod: dex }),
    };
  });
}

/** Inserta una plantilla al principio y respeta el límite de guardadas. */
export function addEncounterTemplate(
  templates: EncounterTemplate[],
  template: EncounterTemplate,
): EncounterTemplate[] {
  return [template, ...templates.filter(t => t.id !== template.id)].slice(0, MAX_ENCOUNTER_TEMPLATES);
}
