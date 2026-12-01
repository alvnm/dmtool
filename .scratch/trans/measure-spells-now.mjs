import fs from 'node:fs';

const EN = ['the', 'of', 'and', 'to', 'is', 'in', 'that', 'with', 'for', 'on', 'by', 'this', 'it', 'or', 'as', 'at',
  'must', 'can', 'may', 'when', 'while', 'each', 'its', 'their', 'creature', 'damage', 'attack', 'saving', 'reach',
  'target', 'hit', 'until', 'during', 'ends', 'from', 'one', 'any', 'all', 'your', 'you', 'are', 'succeed', 'fails',
  'action', 'within', 'through', 'unless', 'instead', 'equal', 'turn', 'round', 'feet', 'half', 'not', 'have', 'has',
  'spell', 'choose', 'make', 'effect', 'level', 'you', 'touch', 'range', 'minutes', 'hours', 'become', 'takes'];
const ES = ['de', 'la', 'el', 'que', 'un', 'una', 'con', 'para', 'del', 'al', 'se', 'su', 'sus', 'es', 'en', 'por',
  'los', 'las', 'y', 'o', 'si', 'no', 'más', 'cada', 'este', 'esta', 'hasta', 'cuando', 'mientras', 'dentro',
  'contra', 'sobre', 'debe', 'puede', 'queda', 'criatura', 'daño', 'ataque', 'salvación', 'alcance', 'objetivo',
  'impacto', 'éxito', 'falla', 'acción', 'turno', 'asalto', 'pies', 'mitad', 'tiene', 'son', 'vez', 'también',
  'además', 'tras', 'cualquier', 'todas', 'todos', 'ese', 'esa', 'le', 'les', 'conjuro', 'elegir', 'efecto',
  'nivel', 'tocar', 'minutos', 'horas', 'convierten', 'realiza'];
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

const spells = JSON.parse(fs.readFileSync('data/compendium/spells.app.json', 'utf8'));
const OVERLAY = 'scripts/_trans/spell-descs.es.json';
const dir = 'scripts/_trans';
const files = fs.readdirSync(dir).filter((f) => /^spell-descs\.es.*\.json$/.test(f));
const tr = {};
for (const f of files) Object.assign(tr, JSON.parse(fs.readFileSync(`${dir}/${f}`, 'utf8')));

const fields = ['name', 'casting_time', 'range', 'components', 'duration', 'description'];
let blocks = 0, enBlocks = 0, totalChars = 0, enChars = 0;
let clean = 0, partial = 0, untouched = 0, enDescs = 0;
const worst = [];

for (const sp of spells) {
  let e = 0, n = 0;
  const s2 = { ...sp };
  if (tr[sp.id]) s2.description = tr[sp.id];
  for (const f of fields) {
    const v = s2[f];
    if (!v || typeof v !== 'string' || !v.trim()) continue;
    blocks++; n++;
    totalChars += v.length;
    if (classify(v) === 'en') { enBlocks++; e++; enChars += v.length; }
  }
  if (classify(s2.description || '') === 'en') enDescs++;
  if (e === 0) clean++; else if (e === n) untouched++; else partial++;
  if (e > 0) worst.push([sp.id, e, n]);
}
const pct = (a, b) => (100 * a / b).toFixed(1).replace('.', ',');
console.log('Conjuros:', spells.length);
console.log('Conjuros con descripción aún en inglés:', enDescs, `(${pct(enDescs, spells.length)} %)`);
console.log('Entradas sin ningún bloque en inglés:', clean, `(${pct(clean, spells.length)} %)`);
console.log('Totalmente en inglés:', untouched, '| parcialmente:', partial);
console.log('Bloques:', blocks, '| en inglés:', enBlocks, `(${pct(enBlocks, blocks)} %)`);
console.log('Caracteres:', totalChars, '| en inglés:', enChars, `(${pct(enChars, totalChars)} %)`);
console.log('Texto en español:', pct(totalChars - enChars, totalChars), '%');
console.log('Con descripción en inglés:', worst.slice(0, 15).map((w) => w[0]).join(', '));
