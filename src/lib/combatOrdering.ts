import type { Combatant } from '@/types';

export interface SortedCombatants {
  combatants: Combatant[];
  turnIndex: number;
}

export const sortCombatantsPreservingTurn = (
  combatants: Combatant[],
  activeId: string | undefined,
): SortedCombatants => {
  const sorted = [...combatants].sort((a, b) => b.initiative - a.initiative);
  const activeIndex = activeId ? sorted.findIndex(combatant => combatant.id === activeId) : -1;
  return {
    combatants: sorted,
    turnIndex: activeIndex >= 0 ? activeIndex : 0,
  };
};
