// Uso: node .scratch/trans/extract.mjs <nivel>  -> escribe .scratch/trans/l<n>-src.json
import fs from 'node:fs';

const level = Number(process.argv[2] || 3);
const outPath = `.scratch/trans/l${level}-src.json`;

const slug = (t) =>
  String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

const list = JSON.parse(fs.readFileSync('data/compendium/spells.app.json', 'utf8'));
const picks = list.filter((s) => s.level === level).sort((a, b) => a.id.localeCompare(b.id));
const idx = JSON.parse(fs.readFileSync('.sources/spells1/spells.json', 'utf8'));

const rawById = new Map();
for (const x of idx) {
  const k = slug(x.name);
  const d = x.description || x.desc || '';
  if (!rawById.has(k) || !rawById.get(k)) rawById.set(k, d);
}

const out = {};
let miss = 0;
for (const s of picks) {
  const raw = rawById.get(s.id) || '';
  if (!raw) { console.error('SIN FUENTE: ' + s.id + ' <' + s.name + '>'); miss++; }
  out[s.id] = raw;
}
fs.writeFileSync(outPath, JSON.stringify(out, null, 2));
console.log(`nivel ${level}: ${picks.length} hechizos, sin fuente: ${miss} -> ${outPath}`);
