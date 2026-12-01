import fs from 'node:fs';
const m = JSON.parse(fs.readFileSync('data/compendium/monsters.app.json', 'utf8'));
const texts = [];
for (const x of m) for (const k of ['traits', 'actions']) (x[k] || []).forEach(e => { if (e.desc) texts.push(e.desc); });
const phrases = [
  'que es dentro de', 'o está asustado', 'o está asustada', 'el tirada', 'un tirada', 'del tirada', 'al tirada',
  'la tirada de salvación es exitoso', 'una de la criatura tirada de salvación', 'terminando el efecto en sí mismo',
  'durante lo', 'arriba a', 'mágicamente polimorfa', 'mágicamente turnos', 'está paralizado', 'está paralizada',
  'está ciego', 'está ciega', 'está sordo', 'está sorda', 'está envenenado', 'está envenenada', 'está apresado',
  'está apresada', 'lo explota', 'a estallido', 'el espada', 'hace a ataque', 'con a ataque', 'a ataque cuerpo a cuerpo',
  'a ataque a distancia', 'a criatura', 'a objeto', 'a efecto', 'a conjuro', 'de hace', 'es en', 'no es volando',
  'ordinario', 'ordinaria', 'el rug', 'el alfombra', "'s ",
];
for (const p of phrases) {
  let n = 0;
  for (const t of texts) if (t.includes(p)) n++;
  if (n) console.log(n, '|', p);
}
