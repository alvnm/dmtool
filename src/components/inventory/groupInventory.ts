import type { InventoryItem } from '@/types';

export const groupInventoryByAssignee = (
  items: InventoryItem[],
  assigneeOrder: string[],
): [string, InventoryItem[]][] => {
  const groups = new Map<string, InventoryItem[]>();

  items.forEach(item => {
    const group = groups.get(item.assigned_to) ?? [];
    group.push(item);
    groups.set(item.assigned_to, group);
  });

  const orderedGroups: [string, InventoryItem[]][] = [];
  const addedAssignees = new Set<string>();

  assigneeOrder.forEach(assignee => {
    const group = groups.get(assignee);
    if (group) {
      orderedGroups.push([assignee, group]);
      addedAssignees.add(assignee);
    }
  });

  groups.forEach((group, assignee) => {
    if (!addedAssignees.has(assignee)) orderedGroups.push([assignee, group]);
  });

  return orderedGroups;
};
