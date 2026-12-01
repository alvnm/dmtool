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
const words = (t) => (t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').match(/[a-zñ]+/g) || [];
function classify(text) {
  const w = words(text); let e = 0, s = 0;
  for (const x of w) { if (en.has(x)) e++; else if (es.has(x)) s++; }
  if (e + s === 0) return 'neutral';
  return e / (e + s) >= 0.5 ? 'en' : 'es';
}

const monsters = JSON.parse(fs.readFileSync('data/compendium/monsters.app.json', 'utf8'));
const out = [];
for (const m of monsters) {
  let total = 0, bad = 0, chars = 0;
  for (const kind of ['traits', 'actions']) {
    (m[kind] || []).forEach((a, i) => {
      for (const field of ['name', 'desc']) {
        const text = a[field];
        if (!text || !text.trim()) continue;
        total++;
        if (classify(text) === 'en') {
          bad++; chars += text.length;
          out.push({ id: m.id, kind, i, field, name: a.name, text });
        }
      }
    });
  }
  if (bad) out.findLast?.length;
  m._stats = { total, bad, chars };
}

out.sort((a, b) => b.text.length - a.text.length);
fs.writeFileSync('.scratch/trans/en-blocks.json', JSON.stringify(out, null, 2) + '\n');
console.log('bloques EN:', out.length, '| caracteres:', out.reduce((s, b) => s + b.text.length, 0));
console.log('mayores:');
for (const b of out.slice(0, 12)) console.log(b.text.length, b.id, b.kind, b.field, '::', b.text.slice(0, 90).replace(/\n/g, ' '));
