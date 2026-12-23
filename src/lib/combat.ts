/**
 * Utilidades de combate compartidas por el panel del DM y el rastreador de
 * iniciativa.
 *
 * Esta lógica vivía duplicada (con pequeñas diferencias) en MainApp e
 * InitiativeTracker: centralizarla garantiza que "llevar un monstruo al
 * combate" haga exactamente lo mismo venga del bestiario o del modal de
 * importación.
 */
import { Combatant, Monster, NPC, PartyMember } from '@/types';
import { rollD20 } from '@/lib/dice';

/** Modificador de habilidad de D&D 5e a partir de la puntuación. */
export const abilityMod = (score: number): number => Math.floor((score - 10) / 2);

/** Modificador con signo para mostrarlo: "+3", "-1". */
export const formatMod = (score: number): string => {
  const mod = abilityMod(score);
  return mod >= 0 ? `+${mod}` : `${mod}`;
};

/**
 * Id local único de la sesión. No es un UUID: las filas que llegan de la
 * nube conservan el UUID que generó Supabase.
 */
export const newLocalId = (prefix: string): string =>
  `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

/** Orden de la ronda: mayor iniciativa primero. */
export const sortCombatants = (list: Combatant[]): Combatant[] =>
  [...list].sort((a, b) => b.initiative - a.initiative);

/** Ficha del bestiario -> combatiente con iniciativa tirada (1d20 + mod. DEST). */
export function monsterToCombatant(monster: Monster): Combatant {
  const dex = abilityMod(monster.stats.dex);
  return {
    id: newLocalId('comb'),
    name: monster.name,
    initiative: rollD20(dex),
    hp_current: monster.hp_max,
    hp_max: monster.hp_max,
    ac: monster.ac,
    is_player: false,
    conditions: [],
    condition_rounds: {},
    dex_mod: dex,
  };
}

/**
 * Varias copias del mismo monstruo en un encounter. Cada copia tira
 * iniciativa por separado y, si hay más de una, se numera ("Goblin 1", ...).
 */
export function monsterCopiesToCombatants(monster: Monster, count: number): Combatant[] {
  const total = Math.min(20, Math.max(1, Math.floor(Number(count)) || 1));
  if (total === 1) return [monsterToCombatant(monster)];
  return Array.from({ length: total }, (_, index) => {
    const copy = monsterToCombatant(monster);
    return { ...copy, name: `${monster.name} ${index + 1}` };
  });
}

/** PJ del grupo -> combatiente con la iniciativa que registró el jugador. */
export function partyMemberToCombatant(member: PartyMember): Combatant {
  return {
    id: newLocalId('combatant'),
    name: member.name,
    initiative: Number.isFinite(member.initiative) ? member.initiative : 10,
    hp_current: member.maxHp,
    hp_max: member.maxHp,
    ac: member.ac,
    is_player: true,
    conditions: [],
    condition_rounds: {},
  };
}

/** NPC -> combatiente (PV y CA por defecto razonables; el DM los ajusta). */
export function npcToCombatant(npc: NPC): Combatant {
  const statblock = npc.statblock;
  const dex = statblock ? abilityMod(statblock.stats.dex) : 0;
  const hpMax = statblock?.hp_max ?? 12;
  return {
    id: newLocalId('comb'),
    name: npc.name,
    initiative: rollD20(dex),
    hp_current: hpMax,
    hp_max: hpMax,
    ac: statblock?.ac ?? 12,
    is_player: false,
    conditions: [],
    condition_rounds: {},
    dex_mod: dex,
  };
}
