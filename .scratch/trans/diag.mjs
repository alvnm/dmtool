import fs from 'node:fs';
const { esFormula, esFormulaDebug, hasEnglishLeft } = await import('../../scripts/es-formulas.mjs');
const mons = JSON.parse(fs.readFileSync('data/compendium/monsters.app.json', 'utf8'));
const sp = JSON.parse(fs.readFileSync('data/compendium/spells.app.json', 'utf8'));

let es = 0, en = 0, short = 0, long = 0;
const reason = new Map();
const near = []; // rechazadas con 1-2 palabras de resto
for (const m of mons) for (const bag of ['actions', 'traits']) for (const e of m[bag] || []) {
  if (!hasEnglishLeft(e.desc)) { es++; continue; }
  en++;
  if (e.desc.length <= 200) short++; else long++;
  const d = esFormulaDebug(e.desc);
  for (const w of d.leftovers) reason.set(w, (reason.get(w) || 0) + 1);
  if (d.leftovers.length <= 2 && near.length < 40) near.push([m.name, e.name, d.leftovers.join(','), d.out.slice(0, 180)]);
}
console.log(`MONSTRUOS: en español ${es} | en inglés ${en} (cortas ${short}, largas ${long})`);
console.log('bloqueos top:', [...reason.entries()].sort((a, b) => b[1] - a[1]).slice(0, 60).map(([w, c]) => `${w}(${c})`).join(' '));
console.log('\n--- cerca del paso (<=2 restos) ---');
for (const [n, a, w, t] of near) console.log(`[${n} / ${a}] resto=${w}\n   ${t}`);

let spellEn = 0, chars = 0;
for (const s of sp) if (hasEnglishLeft(s.description)) { spellEn++; chars += s.description.length; }
console.log(`\nHECHIZOS: en inglés ${spellEn}/${sp.length}, chars ${chars}`);
