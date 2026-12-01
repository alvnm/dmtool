// Cobertura de traducción del bestiario (monstruos) y el grimorio (hechizos).
// Usa el mismo detector que el build (hasEnglishLeft) sobre la compilación
// más reciente en .scratch/trans/out.
import fs from 'node:fs';
import { hasEnglishLeft } from '../../scripts/es-formulas.mjs';

const read = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));
const monsters = read('.scratch/trans/out/monsters.app.json');
const spells = read('.scratch/trans/out/spells.app.json');

const pct = (a, b) => (b === 0 ? '0,0' : (100 * a / b).toFixed(1).replace('.', ','));
const isEs = (t) => !t || !t.trim() || !hasEnglishLeft(t);

function measureBlocks(blocks, label) {
  let total = 0, es = 0, charsTotal = 0, charsEs = 0;
  const pending = [];
  for (const { src, field, text } of blocks) {
    if (!text || !text.trim()) continue;
    total++; charsTotal += text.length;
    if (isEs(text)) { es++; charsEs += text.length; }
    else pending.push({ src, field, text });
  }
  console.log(`\n${label}`);
  console.log(`  bloques: ${total} | traducidos: ${es} (${pct(es, total)} %) | pendientes: ${total - es}`);
  console.log(`  caracteres: ${charsTotal} | español: ${charsEs} (${pct(charsEs, charsTotal)} %)`);
  return { total, es, charsTotal, charsEs, pending };
}

// ---------------------------------------------------------------- bestiario
const monsterBlocks = [];
for (const m of monsters) {
  monsterBlocks.push({ src: m.name, field: 'name', text: m.name });
  for (const kind of ['traits', 'actions']) {
    (m[kind] || []).forEach((e, i) => {
      monsterBlocks.push({ src: `${m.name} / ${e.name}`, field: `${kind}[${i}].name`, text: e.name });
      monsterBlocks.push({ src: `${m.name} / ${e.name}`, field: `${kind}[${i}].desc`, text: e.desc });
    });
  }
}
const mres = measureBlocks(monsterBlocks, `BESTIARIO — ${monsters.length} monstruos`);

// entrada completa = todas sus cajas traducidas
let mFull = 0, mPartial = 0, mNone = 0;
for (const m of monsters) {
  const texts = [m.name];
  for (const kind of ['traits', 'actions']) for (const e of m[kind] || []) texts.push(e.name, e.desc);
  const t = texts.filter((x) => x && x.trim());
  const ok = t.filter(isEs).length;
  if (ok === t.length) mFull++; else if (ok === 0) mNone++; else mPartial++;
}
console.log(`  entradas: completas ${mFull} (${pct(mFull, monsters.length)} %) | parciales ${mPartial} | sin traducir ${mNone}`);

// ------------------------------------------------------------------ grimorio
const spellBlocks = [];
for (const s of spells) {
  spellBlocks.push({ src: s.id, field: 'name', text: s.name });
  spellBlocks.push({ src: s.id, field: 'description', text: s.description });
}
const sres = measureBlocks(spellBlocks, `GRIMORIO — ${spells.length} hechizos`);

let sFull = 0, sPartialDesc = 0;
for (const s of spells) {
  if (isEs(s.name) && isEs(s.description)) sFull++;
  else if (isEs(s.name) && !isEs(s.description)) sPartialDesc++;
}
console.log(`  entradas (nombre+descripción): completas ${sFull} (${pct(sFull, spells.length)} %) | nombre sí / descripción no ${sPartialDesc} | otras ${spells.length - sFull - sPartialDesc}`);

// ------------------------------------------------------------------ resumen
const totalBlocks = mres.total + sres.total;
const esBlocks = mres.es + sres.es;
const totalChars = mres.charsTotal + sres.charsTotal;
const esChars = mres.charsEs + sres.charsEs;
const monsterEntries = monsters.length + spells.length;
const doneEntries = mFull + sFull;
console.log('\n=== TOTAL (bestiario + grimorio) ===');
console.log(`  bloques: ${esBlocks}/${totalBlocks} (${pct(esBlocks, totalBlocks)} %)`);
console.log(`  caracteres: ${esChars}/${totalChars} (${pct(esChars, totalChars)} %)`);
console.log(`  entradas completas: ${doneEntries}/${monsterEntries} (${pct(doneEntries, monsterEntries)} %)`);

fs.writeFileSync('.scratch/trans/out/pending.json', JSON.stringify({
  monsters: mres.pending, spells: sres.pending,
}, null, 1));
console.log(`\nPendientes volcados en .scratch/trans/out/pending.json (${mres.pending.length + sres.pending.length})`);
