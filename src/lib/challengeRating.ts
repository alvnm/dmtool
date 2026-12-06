export const CHALLENGE_RATING_FILTERS = ['Todos', '0', '1/8', '1/4', '1/2', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10+'];

export const matchesChallengeRating = (cr: string, selected: string): boolean => {
  if (selected === 'Todos') return true;
  if (selected === '10+') return Number(cr) >= 10;
  return cr === selected;
};
