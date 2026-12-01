import fs from 'node:fs';
const mons = JSON.parse(fs.readFileSync('data/compendium/monsters.app.json', 'utf8'));
const patterns = [
  ['a-estallido', /\ba estallido\b/i],
  ['lo-explota', /\blo explota\b/i],
  ['a-orden', /\ba (orden|advertencia)\b/i],
  ['a-tirada', /\ba (tirada|prueba|salvación)\b/i],
  ['a-ataque', /\ba (ataque|ataques)\b/i],
  ['a-criatura', /\ba (criatura|criaturas)\b/i],
  ['a-objeto', /\ba (objeto|objetos)\b/i],
  ['a-area', /\ba (área|areas|zonas?)\b/i],
  ['a-efecto', /\ba (efecto|efectos)\b/i],
  ['a-conjuro', /\ba (conjuro|conjuros)\b/i],
  ['a-personaje', /\ba (personaje|enemigo)\b/i],
  ['de-hace', /\bde hace\b/i],
  ['es-dentro', /\bes dentro\b/i],
  ['está-asustado', /\bestá asustado\b/i],
  ['está-derribado', /\bestá derribado\b/i],
  ['está-envenenado', /\bestá envenenado\b/i],
  ['está-apresado', /\bestá apresado\b/i],
  ['está-paralizado', /\bestá paralizado\b/i],
  ['está-ciego', /\bestá ciego\b/i],
  ['está-sordo', /\bestá sordo\b/i],
  ['mágicamente-turnos', /mágicamente turnos/i],
  ['mágicamente-polimorfa', /mágicamente polimorfa/i],
  ['arriba-a', /\barriba a\b/i],
  ['puede-beneficio', /puede beneficio/i],
  ['a-d4', /\ba d4\b/i],
  ['no-es-volando', /no es volando/i],
  ['ordinario', /\bun ordinari[oa]\b/i],
  ['el-espada', /\bel espada\b/i],
  ['el-alfombra', /\bel alfombra\b/i],
  ['el-rug', /\bel rug\b/i],
  ['el-mefita', /\bel mefita\b/i],
  ['la-golem', /\bla gólem\b/i],
  ['posesivo-s', /'s\b/],
  ['turnos-invisible', /turnos invisible/i],
  ['del-él', /del (balor|deva|gólem|dragón|diablo)'s/i],
  ['a-special', /\ba special\b/i],
  ['a-mitad', /\ba mitad\b/i],
  ['de-el', /\bde el\b/i],
  ['que-es', /\bque es (dentro|en|de)\b/i],
  ['es-en', /\bes en\b/i],
  ['lo-destruye', /\blo destruye\b/i],
  ['los-ataques', /\blos ataques con arma son\b/i],
  ['vuelve-a', /\bvuelve a su verdadera forma\b/i],
  ['a-verdadera', /\ba verdadera forma\b/i],
];
const rows = [];
for (const m of mons) {
  for (const kind of ['traits', 'actions']) (m[kind] || []).forEach((e, i) => {
    const t = e.desc || '';
    const hits = patterns.filter(([, re]) => re.test(t)).map(([k]) => k);
    if (hits.length) rows.push({ id: m.id, name: m.name, kind, i, entry: e.name, hits, t });
  });
}
rows.sort((a, b) => b.hits.length - a.hits.length);
const counts = {};
for (const r of rows) for (const h of r.hits) counts[h] = (counts[h] || 0) + 1;
console.log('bloques sospechosos:', rows.length);
console.log('patrones:', counts);
for (const r of rows.slice(0, 80)) console.log('\n###', r.id, r.kind + '[' + r.i + ']', r.entry, '=>', r.hits.join(', '), '\n' + r.t.replace(/\n/g, ' ').slice(0, 420));
fs.writeFileSync('.scratch/trans/style-candidates.json', JSON.stringify(rows, null, 1));
