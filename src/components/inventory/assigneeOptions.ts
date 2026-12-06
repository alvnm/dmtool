export const buildAssigneeOptions = (
  assigneeSuggestions: string[],
  existingAssignees: string[],
  selectedAssignee: string,
): string[] => {
  const options = new Set(['Bolsa General']);

  assigneeSuggestions.forEach(assignee => {
    if (assignee.trim()) options.add(assignee);
  });
  existingAssignees.forEach(assignee => {
    if (assignee.trim()) options.add(assignee);
  });
  if (selectedAssignee.trim()) options.add(selectedAssignee);

  return [...options];
};
