import fs from 'node:fs';

const PATH = 'scripts/_trans/monster-descs.es.json';
if (!fs.existsSync(PATH)) { console.log('sin overlay todavía'); process.exit(0); }
const overlay = JSON.parse(fs.readFileSync(PATH, 'utf8'));
const monsters = new Map(JSON.parse(fs.readFileSync('data/compendium/monsters.app.json', 'utf8')).map((m) => [m.id, m]));
const norm = (s) => String(s ?? '').trim().replace(/\s+/g, ' ');

let ok = 0, huerfanas = [], desalineadas = [], sinEn = [];
for (const [k, v] of Object.entries(overlay)) {
  const [id, kind, i, field] = k.split('|');
  const entry = (monsters.get(id)?.[kind] || [])[Number(i)];
  if (!entry) { huerfanas.push(k); continue; }
  if (!v.en) { sinEn.push(k); continue; }
  if (entry[field] !== v.en && norm(entry[field]) !== norm(v.en)) desalineadas.push(k);
  if (!v.es || !v.es.trim()) desalineadas.push(k + ' (es vacío)');
  ok++;
}
console.log('entradas:', Object.keys(overlay).length, '| ok:', ok,
  '| huérfanas:', huerfanas.length, '| desalineadas:', desalineadas.length, '| sin inglés:', sinEn.length,
  '| monstruos:', new Set(Object.keys(overlay).map((k) => k.split('|')[0])).size);
for (const x of [...huerfanas, ...desalineadas, ...sinEn].slice(0, 5)) console.log('  !', x);
