// Uso: node .scratch/trans/verify.mjs <etiqueta>
// Guarda .scratch/trans/state-<etiqueta>.json con el estado (es/en) de cada
// entrada y imprime los recuentos.
import fs from 'node:fs';

const { hasEnglishLeft } = await import('../../scripts/es-formulas.mjs');
const label = process.argv[2] || 'now';
const mons = JSON.parse(fs.readFileSync('data/compendium/monsters.app.json', 'utf8'));
const sp = JSON.parse(fs.readFileSync('data/compendium/spells.app.json', 'utf8'));

const state = {};
let mEs = 0, mEn = 0, sEs = 0, sEn = 0;
for (const m of mons) {
  for (const bag of ['actions', 'traits']) {
    (m[bag] || []).forEach((e, i) => {
      const k = `M|${m.id}|${bag}|${i}|${e.name}`;
      const en = hasEnglishLeft(e.desc);
      state[k] = en ? 'en' : 'es';
      en ? mEn++ : mEs++;
    });
  }
}
for (const s of sp) {
  const k = `S|${s.id}`;
  const en = hasEnglishLeft(s.description);
  state[k] = en ? 'en' : 'es';
  en ? sEn++ : sEs++;
}
fs.writeFileSync(`.scratch/trans/state-${label}.json`, JSON.stringify(state, null, 0));
console.log(`${label}: bestiario es=${mEs} en=${mEn} | grimorio es=${sEs} en=${sEn} | total en=${mEn + sEn}`);
