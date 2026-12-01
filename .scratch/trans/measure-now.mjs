import fs from 'node:fs';

const EN = ['the', 'of', 'and', 'to', 'is', 'in', 'that', 'with', 'for', 'on', 'by', 'this', 'it', 'or', 'as', 'at',
  'must', 'can', 'may', 'when', 'while', 'each', 'its', 'their', 'creature', 'damage', 'attack', 'saving', 'reach',
  'target', 'hit', 'until', 'during', 'ends', 'from', 'one', 'any', 'all', 'your', 'you', 'are', 'succeed', 'fails',
  'action', 'within', 'through', 'unless', 'instead', 'equal', 'turn', 'round', 'feet', 'half', 'not', 'have', 'has'];
const ES = ['de', 'la', 'el', 'que', 'un', 'una', 'con', 'para', 'del', 'al', 'se', 'su', 'sus', 'es', 'en', 'por',
  'los', 'las', 'y', 'o', 'si', 'no', 'más', 'cada', 'este', 'esta', 'hasta', 'cuando', 'mientras', 'dentro',
  'contra', 'sobre', 'debe', 'puede', 'queda', 'criatura', 'daño', 'ataque', 'salvación', 'alcance', 'objetivo',
  'impacto', 'éxito', 'falla', 'acción', 'turno', 'asalto', 'pies', 'mitad', 'tiene', 'son', 'una', 'vez', 'también',
  'además', 'hasta', 'tras', 'cualquier', 'todas', 'todos', 'ese', 'esa', 'sus', 'le', 'les'];
const en = new Set(EN), es = new Set(ES);

const words = (t) => (t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .match(/[a-zñ]+/g) || [];

function classify(text) {
  const w = words(text);
  let e = 0, s = 0;
  for (const x of w) { if (en.has(x)) e++; else if (es.has(x)) s++; }
  if (e + s === 0) return 'neutral';
  return e / (e + s) >= 0.5 ? 'en' : 'es';
}

const monsters = JSON.parse(fs.readFileSync('data/compendium/monsters.app.json', 'utf8'));
// Aplica el overlay de traducciones manuales para medir el estado real del
// material traducido (data/compendium solo cambia al recompilar).
const OVERLAY = 'scripts/_trans/monster-descs.es.json';
if (fs.existsSync(OVERLAY)) {
  const tr = JSON.parse(fs.readFileSync(OVERLAY, 'utf8'));
  for (const m of monsters) {
    for (const kind of ['traits', 'actions']) {
      (m[kind] || []).forEach((a, i) => {
        for (const field of ['name', 'desc']) {
          const e = tr[`${m.id}|${kind}|${i}|${field}`];
          if (e?.es) a[field] = e.es;
        }
      });
    }
  }
}

let blocks = 0, enBlocks = 0, totalChars = 0, enChars = 0, cleanEntries = 0, partial = 0, untouched = 0;
let enNames = 0, totalNames = 0;
const worst = [];

for (const m of monsters) {
  const texts = [];
  for (const t of m.traits || []) texts.push([t.name, t.desc]);
  for (const a of m.actions || []) texts.push([a.name, a.desc]);
  if (m.name) { totalNames++; }

  let entryEn = 0, entryBlocks = 0;
  for (const [nm, desc] of texts) {
    for (const s of [nm, desc]) {
      if (!s || !s.trim()) continue;
      blocks++; entryBlocks++;
      const c = classify(s);
      totalChars += s.length;
      if (c === 'en') { enBlocks++; entryEn++; enChars += s.length; }
    }
  }
  if (entryEn === 0) cleanEntries++;
  else if (entryEn === entryBlocks) untouched++;
  else partial++;
  if (entryEn > 0) worst.push([m.name, entryEn, entryBlocks]);
}

worst.sort((a, b) => b[1] / b[2] - a[1] / a[2]);

const pct = (a, b) => (100 * a / b).toFixed(1).replace('.', ',');
console.log('Monstruos:', monsters.length);
console.log('Entradas sin ningún bloque en inglés:', cleanEntries, `(${pct(cleanEntries, monsters.length)} %)`);
console.log('Entradas totalmente en inglés:', untouched, '| parcialmente:', partial);
console.log('Bloques (nombres + descripciones):', blocks, '| en inglés:', enBlocks, `(${pct(enBlocks, blocks)} %)`);
console.log('Caracteres:', totalChars, '| en inglés:', enChars, `(${pct(enChars, totalChars)} %)`);
console.log('Texto en español:', pct(totalChars - enChars, totalChars), '%');
console.log('Peores:', worst.slice(0, 5).map(w => `${w[0]} ${w[1]}/${w[2]}`).join(' | '));
