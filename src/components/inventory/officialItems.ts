import type { OfficialItem } from '@/types';

const normalize = (value: string) =>
  value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();

/** Orden en el que se ofrecen los tipos del catálogo. */
export const OFFICIAL_ITEM_TYPES: OfficialItem['type'][] = [
  'Arma',
  'Armadura',
  'Poción',
  'Pergamino',
  'Anillo',
  'Tesoro',
  'General',
];

/**
 * Filtra el catálogo oficial por texto y tipo. La búsqueda ignora acentos y
 * mayúsculas y cubre el nombre y la categoría del SRD (p. ej. "equipo").
 */
export function filterOfficialItems(
  items: OfficialItem[],
  query: string,
  type: string = 'Todos',
): OfficialItem[] {
  const q = normalize(query);
  return items.filter(item => {
    if (type !== 'Todos' && item.type !== type) return false;
    if (!q) return true;
    return normalize(item.name).includes(q) || normalize(item.category).includes(q);
  });
}
