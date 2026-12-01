import fs from 'node:fs';
const app = JSON.parse(fs.readFileSync('data/compendium/monsters.app.json', 'utf8'));
const en = JSON.parse(fs.readFileSync('data/compendium/monsters.json', 'utf8')).monsters;
const slug = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
const map = new Map(en.map(x => [slug(x.name), x]));
const pats = [/en este way/i, /total cobertura/i, /tragado objetivo/i, /otro efectos/i, /cada del turno/i, /despierta arriba/i, /hechicero conjuros/i, /con asterisco conjuro/i, /Criaturas dentro del cubo puede/i, /recibir una acción tirar/i, /recibe una acción sacudir/i];
const out = [];
for (const x of app) for (const k of ['traits', 'actions']) (x[k] || []).forEach((e, i) => {
  if (!pats.some(re => re.test(e.desc || ''))) return;
  const eng = map.get(x.id)?.[k]?.[i]?.desc || '(no en)';
  out.push({ key: `${x.id}|${k}|${i}|desc`, name: e.name, es: e.desc, en: eng });
});
console.log('bloques:', out.length);
for (const o of out) console.log('\n### ' + o.key + ' | ' + o.name + '\nES: ' + o.es.replace(/\n/g, ' ') + '\nEN: ' + o.en.replace(/\n/g, ' '));
fs.writeFileSync('.scratch/trans/remaining-bad.json', JSON.stringify(out, null, 1));
