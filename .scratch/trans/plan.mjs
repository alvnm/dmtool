// Cuántas descripciones se desbloquearían al traducir cada palabra.
import fs from 'node:fs';
const { esFormulaDebug } = await import('../../scripts/es-formulas.mjs');
const mons = JSON.parse(fs.readFileSync('data/compendium/monsters.app.json', 'utf8'));
const sp = JSON.parse(fs.readFileSync('data/compendium/spells.app.json', 'utf8'));

const entries = [];
for (const m of mons) for (const bag of ['actions', 'traits']) for (const e of m[bag] || []) {
  const d = esFormulaDebug(e.desc);
  if (d.leftovers.length) entries.push({ src: `${m.name} / ${e.name}`, w: d.leftovers });
}
for (const s of sp) {
  const d = esFormulaDebug(s.description);
  if (d.leftovers.length) entries.push({ src: `HECHIZO ${s.name}`, w: d.leftovers });
}

// para cada palabra: en cuántas descripciones aparece, y cuántas quedan en 1 o 2 restos
const stat = new Map();
for (const e of entries) {
  const uniq = [...new Set(e.w)];
  for (const w of uniq) {
    const s = stat.get(w) || { n: 0, near: 0, only: 0 };
    s.n++;
    if (uniq.length <= 2) s.near++;
    if (uniq.length === 1) s.only++;
    stat.set(w, s);
  }
}
const rows = [...stat.entries()].sort((a, b) => (b[1].near - a[1].near) || (b[1].n - a[1].n));
console.log('palabra: total | en listas de <=2 restos | única barrera');
for (const [w, s] of rows.slice(0, 140)) console.log(`${w}: ${s.n} | ${s.near} | ${s.only}`);

const byLen = new Map();
for (const e of entries) { const k = Math.min(e.w.length, 6); byLen.set(k, (byLen.get(k) || 0) + 1); }
console.log('\nentradas por nº de restos:', [...byLen.entries()].sort((a,b)=>a[0]-b[0]).map(([k,v])=>`${k}:${v}`).join(' '));
console.log('total entradas con restos:', entries.length);

// lista de las que quedan en 1 sola palabra (la victoria más fácil)
const single = entries.filter((e) => new Set(e.w).size === 1);
console.log('\n--- bloqueadas por UNA sola palabra ---');
for (const e of single) console.log(`[${e.src}] -> ${[...new Set(e.w)][0]}`);
