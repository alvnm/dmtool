import fs from 'node:fs';
const { esFormula, esFormulaDebug } = await import('../../scripts/es-formulas.mjs');
const mons = JSON.parse(fs.readFileSync('data/compendium/monsters.app.json', 'utf8'));

const tests = [
  'The crocodile can hold its breath for 1 minute.',
  'Each creature in that area must make a DC 13 Dexterity saving throw, taking 24 (7d6) fire damage on a failed save, or half as much damage on a successful one.',
  'The dragon exhales fire in a 15-foot cone. Each creature in that area must make a DC 13 Dexterity saving throw, taking 24 (7d6) fire damage on a failed save, or half as much damage on a successful one.',
  'The troglodyte has advantage on Dexterity (Stealth) checks made while underground.',
  'Melee Weapon Attack: +4 to hit, reach 5 ft., one target. Hit: 4 (1d4 + 2) slashing damage.',
];
for (const t of tests) {
  const d = esFormulaDebug(t);
  console.log('EN :', t);
  console.log('ES :', d.out);
  console.log('RESTOS:', d.leftovers.join(','), '| pasó?', esFormula(t) !== t, '\n');
}

// cuántas acciones pasan y por qué palabra se rechazan
const reason = new Map();
let pass = 0, total = 0;
for (const m of mons) for (const e of m.actions || []) {
  total++;
  const d = esFormulaDebug(e.desc);
  if (esFormula(e.desc) !== e.desc) pass++;
  else for (const w of d.leftovers) reason.set(w, (reason.get(w) || 0) + 1);
}
console.log(`acciones que pasan: ${pass}/${total}`);
console.log('motivos de rechazo:', [...reason.entries()].sort((a, b) => b[1] - a[1]).slice(0, 30).map(([w, c]) => `${w}(${c})`).join(' '));
