import fs from 'node:fs';
const mons = JSON.parse(fs.readFileSync('data/compendium/monsters.app.json', 'utf8'));
const pats = [
  /\bes en\b/i, /\bobjetivo's\b/i, /\bal el\b/i, /\bdel el\b/i, /\bdebe supera\b/i,
  /\bpermite lo\b/i, /\bsolo mitad\b/i, /\bno función\b/i, /\bradiante daño\b/i,
  /\bsagrado agua\b/i, /\bcocodrilo forma\b/i, /\bobjeto forma\b/i, /\bAdhesive\b/i,
  /\bEl bat\b/i, /\bdentro de \d+ (?:ft\.|pies) de debe\b/i, /\bdebe luego\b/i,
  /\bun ordinario\b/i, /\bturno no-muerto\b/i, /\bcorriendo agua\b/i, /\bno es en\b/i,
  /\bEl los\b/i, /\bEn :\b/i, /\b1\/día cada:\b/i, /\bPuede innatamente lanza\b/i,
  /\brequiriendo no material\b/i, /\bestá sordo\b/i, /\bo quedar ciego\b/i,
  /\bcaster's\b/i, /\bnosotros\b/i, /\bsu debe\b/i, /\bque golpear\b/i,
  /\bapunta a una criatura puede ver\b/i, /\bhasta es en\b/i, /\bno puede recibe\b/i,
  /\bEl cabra\b/i, /\bEl mula\b/i, /\bLa enjambre\b/i, /\bLa fantasma\b/i,
];
const rows = [];
for (const m of mons) {
  for (const kind of ['traits', 'actions']) (m[kind] || []).forEach((e, i) => {
    const t = e.desc || '';
    const hits = pats.filter(re => re.test(t)).length;
    if (hits) rows.push({ id: m.id, kind, i, entry: e.name, hits, t, key: `${m.id}|${kind}|${i}|desc` });
  });
}
rows.sort((a, b) => b.hits - a.hits);
console.log('bloques claramente rotos:', rows.length);
for (const r of rows) console.log('\n###', r.key, '|', r.entry, '| hits', r.hits, '\n' + r.t.replace(/\n/g, ' ').slice(0, 500));
fs.writeFileSync('.scratch/trans/severe.json', JSON.stringify(rows, null, 1));
