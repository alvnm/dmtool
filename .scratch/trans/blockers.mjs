// Histograma de palabras que bloquean la compuerta de esFormula
import fs from 'node:fs';
const { esFormulaDebug, hasEnglishLeft } = await import('../../scripts/es-formulas.mjs');
const mons = JSON.parse(fs.readFileSync('data/compendium/monsters.app.json', 'utf8'));
const sp = JSON.parse(fs.readFileSync('data/compendium/spells.app.json', 'utf8'));
const reason = new Map();
const add = (d) => { for (const w of d.leftovers) reason.set(w, (reason.get(w) || 0) + 1); };
for (const m of mons) for (const bag of ['actions', 'traits']) for (const e of m[bag] || [])
  if (hasEnglishLeft(e.desc)) add(esFormulaDebug(e.desc));
for (const s of sp) if (hasEnglishLeft(s.description)) add(esFormulaDebug(s.description));
const top = [...reason.entries()].sort((a, b) => b[1] - a[1]);
console.log('total palabras distintas:', top.length);
console.log(top.slice(0, 200).map(([w, c]) => `${w}(${c})`).join(' '));
