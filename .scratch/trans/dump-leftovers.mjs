// Dump de restos de un nivel: [V]=vocabulario, [E]=EN_LEFTOVER sobre el original.
// Uso: node .scratch/trans/dump-leftovers.mjs <nivel>
import fs from 'node:fs';
const { hasEnglishLeft, esFormulaDebug } = await import('../../scripts/es-formulas.mjs');
const mod = fs.readFileSync('scripts/es-formulas.mjs', 'utf8');
const lineEN = mod.split('\n').find((l) => l.includes('const EN_LEFTOVER'));
const EN = new RegExp(lineEN.slice(lineEN.indexOf('/') + 1, lineEN.lastIndexOf('/')), 'i');
const lvl = Number(process.argv[2] || 2);
const list = JSON.parse(fs.readFileSync('data/compendium/spells.app.json', 'utf8'));
let n = 0;
for (const s of list) {
  if (s.level !== lvl || !hasEnglishLeft(s.description)) continue;
  n++;
  const parts = [];
  for (const w of esFormulaDebug(s.description).leftovers) {
    const m = s.description.match(new RegExp('.{0,40}\\S*' + w + '\\S*', 'i'));
    parts.push('[V:' + w + (m ? ' ~ ' + m[0].trim() : '') + ']');
  }
  for (const m of s.description.matchAll(new RegExp(EN.source, 'gi'))) {
    parts.push('[E:' + m[0] + ' ~ ' + s.description.slice(Math.max(0, m.index - 25), m.index + 20).trim() + ']');
  }
  console.log(s.id + '\n    ' + parts.join('  '));
}
console.log('\nmarcados nivel ' + lvl + ': ' + n);
