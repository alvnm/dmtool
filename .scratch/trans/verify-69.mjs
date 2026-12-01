import fs from 'node:fs';
import path from 'node:path';

const { spells } = JSON.parse(fs.readFileSync('data/compendium/spells.json', 'utf8'));
const app = JSON.parse(fs.readFileSync('data/compendium/spells.app.json', 'utf8'));
const slug = (n) => n.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
const byId = {}; for (const s of spells) byId[slug(s.name)] = s;
const mapa = {};
for (const f of fs.readdirSync('scripts/_trans').filter(f => /^spell-descs\.es.*\.json$/.test(f))) Object.assign(mapa, JSON.parse(fs.readFileSync(path.join('scripts/_trans', f), 'utf8')));

const nums = (t) => (t.match(/\d+(?:[.,]\d+)?(?:d\d+)?/g) || []).sort().join(',');
let problemas = 0;
for (const x of app.filter(v => v.level >= 6)) {
  const src = byId[x.id].description;
  const es = mapa[x.id];
  if (!es) { console.log('FALTA', x.id); problemas++; continue; }
  if (nums(src) !== nums(es)) { problemas++; console.log('CIFRAS', x.id, '\n  EN:', nums(src), '\n  ES:', nums(es)); }
}
const EN = /\b(the|and|with|each|target|creature|damage|attack|saving|throw|within|until|when|while|its|their|this|that|you|your|feet|must|can|make|against|from|into|spell|weapon|melee|ranged|successful|fails|takes|becomes|gains|rest|hour|turn|level|higher|lower|than|more|less)\b/gi;
for (const x of app.filter(v => v.level >= 6)) {
  const hits = [...mapa[x.id].matchAll(EN)].map(m => m[0]);
  if (hits.length) { problemas++; console.log('INGLÉS', x.id, hits.join(',')); }
}
console.log(problemas === 0 ? 'OK sin discrepancias' : `discrepancias: ${problemas}`);
