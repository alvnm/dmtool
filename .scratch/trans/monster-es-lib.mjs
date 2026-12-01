import fs from 'node:fs';

export const PATH = 'scripts/_trans/monster-descs.es.json';

export const textKey = (id, kind, i, field) => `${id}|${kind}|${i}|${field}`;

export function monstruo(id) {
  const all = JSON.parse(fs.readFileSync('data/compendium/monsters.app.json', 'utf8'));
  const m = all.find((x) => x.id === id);
  if (!m) throw new Error(`monstruo no encontrado: ${id}`);
  return m;
}

/**
 * pares: [{ id, kind: 'traits'|'actions', i, field: 'name'|'desc', es }]
 * El inglés se guarda junto a la traducción para que el build pueda avisar si
 * el texto de origen ya no coincide con el que se tradujo.
 */
export function addMonsterEs(pares) {
  const file = fs.existsSync(PATH) ? JSON.parse(fs.readFileSync(PATH, 'utf8')) : {};
  let n = 0;
  for (const p of pares) {
    const m = monstruo(p.id);
    const entry = (m[p.kind] || [])[p.i];
    if (!entry) throw new Error(`sin entrada ${p.id} ${p.kind}[${p.i}]`);
    const en = entry[p.field];
    if (!en) throw new Error(`sin texto ${p.id} ${p.kind}[${p.i}].${p.field}`);
    if (!p.es || !p.es.trim()) throw new Error(`traducción vacía ${p.id} ${p.kind}[${p.i}].${p.field}`);
    file[textKey(p.id, p.kind, p.i, p.field)] = { en, es: p.es.trim() };
    n++;
  }
  const sorted = Object.fromEntries(Object.keys(file).sort().map((k) => [k, file[k]]));
  fs.writeFileSync(PATH, JSON.stringify(sorted, null, 2) + '\n');
  console.log(`añadidas ${n} | total en overlay: ${Object.keys(sorted).length}`);
  return n;
}
