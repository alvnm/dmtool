// Lista de descripciones de monstruo pendientes de traducir, con su clave
// posicional (`<id>|<kind>|<i>|desc`) tal como la consume el build.
import fs from 'node:fs';
import { hasEnglishLeft } from '../../scripts/es-formulas.mjs';

const monsters = JSON.parse(fs.readFileSync('.scratch/trans/out/monsters.app.json', 'utf8'));
const isEs = (t) => !t || !t.trim() || !hasEnglishLeft(t);

const rows = [];
const byText = new Map();
for (const m of monsters) {
  for (const kind of ['traits', 'actions']) {
    (m[kind] || []).forEach((e, i) => {
      if (isEs(e.desc)) return;
      const key = `${m.id}|${kind}|${i}|desc`;
      rows.push({ key, id: m.id, kind, i, name: e.name, en: e.desc });
      const list = byText.get(e.desc) || [];
      list.push(key);
      byText.set(e.desc, list);
    });
  }
}

rows.sort((a, b) => a.en.length - b.en.length);
fs.writeFileSync('.scratch/trans/pending-descs.json', JSON.stringify(rows, null, 1));

const uniq = [...byText.entries()].sort((a, b) => a[0].length - b[0].length);
fs.writeFileSync('.scratch/trans/pending-unique.json', JSON.stringify(
  uniq.map(([en, keys]) => ({ en, keys, n: keys.length })), null, 1));

console.log('claves pendientes:', rows.length, '| textos únicos:', uniq.length);
const totalChars = rows.reduce((a, r) => a + r.en.length, 0);
const uniqChars = uniq.reduce((a, [en]) => a + en.length, 0);
console.log('caracteres (todas las claves):', totalChars, '| caracteres (únicos):', uniqChars);
const dup = uniq.filter(([, k]) => k.length > 1).length;
console.log('textos repetidos en varias claves:', dup);
console.log('\nprimeros 25 por longitud:');
for (const r of rows.slice(0, 25)) console.log(`${r.en.length}\t${r.key}\t${r.name}`);
