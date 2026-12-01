// Muestra el contexto de palabras ambiguas para elegir la traducción correcta.
import fs from 'node:fs';
const mons = JSON.parse(fs.readFileSync('data/compendium/monsters.app.json', 'utf8'));
const sp = JSON.parse(fs.readFileSync('data/compendium/spells.app.json', 'utf8'));
const words = process.argv.slice(2);
const texts = [];
for (const m of mons) for (const b of ['actions', 'traits']) for (const e of m[b] || []) texts.push(e.desc);
for (const s of sp) texts.push(s.description);
for (const w of words) {
  const re = new RegExp(`\\b${w}\\b`, 'i');
  let n = 0;
  console.log(`\n### ${w}`);
  for (const t of texts) {
    const m = t.match(re);
    if (!m || n >= 4) continue;
    n++;
    const i = t.toLowerCase().indexOf(w.toLowerCase());
    console.log('  …' + t.slice(Math.max(0, i - 90), i + 90).replace(/\s+/g, ' ') + '…');
  }
  if (!n) console.log('  (sin apariciones)');
}
