import fs from 'node:fs';

const src = fs.readFileSync('scripts/es-formulas.mjs', 'utf8');
const { esFormula } = await import('../../scripts/es-formulas.mjs');

// vocabulario español: todos los string-literal del módulo
const allowed = new Set();
for (const m of src.matchAll(/'([^']*)'/g)) {
  for (const w of m[1].toLowerCase().split(/[^a-záéíóúñü]+/)) if (w.length > 1) allowed.add(w);
}
for (const m of src.matchAll(/"([^"]*)"/g)) {
  for (const w of m[1].toLowerCase().split(/[^a-záéíóúñü]+/)) if (w.length > 1) allowed.add(w);
}
const stem = (w) => {
  const cands = [w, w.replace(/s$/, ''), w.replace(/es$/, ''), w.replace(/e$/, ''), w.replace(/es$/, '')];
  return cands.some((c) => allowed.has(c));
};

const IGNORE = new Set(('aboleth azer barlgura chuul dao dretch galeb glabrezu grell kenku marilith mezzoloth nalfeshnee otyugh quasit roper xorn yeti worg vrock grick griffon grimlock hezrou lamia magmin merrow oni orco sahuagin troglodyte tarrasque treant wyvern hobgoblin kobold kuo drider bugbear bullywug ettin ghast ghoul sprite stalker salamander roc remorhaz pteranodon plesiosaurus hippogriff harpy gnoll flameskull efreeti djinni dracolich doppelganger cockatrice bulette banshee cloaker couatl druid githyanki githzerai gnome goblin hag homunculus hurricane imp jackal lich lizardfolk mephit mimic minotaur mummy naga nymph ooze orc otyugh owl peryton piercer planetar priest pseudodragon rakshasa satyr shambling skeleton solar specter stirge thug troll umber vampire wraith zombie dwarf elf halfling human tiefling aarakocra yuan con para del las una un y o si que en a por con sin su sus los al es son ha hace del dentro sobre entre hacia desde hasta mientras cuando donde qué cómo tal cual todo todos toda todas otro otros otra otras mucho más menos cada cual ningún ninguna ningunos sino pero pues sino')
  .split(/\s+/));

const mons = JSON.parse(fs.readFileSync('data/compendium/monsters.app.json', 'utf8'));
const spells = JSON.parse(fs.readFileSync('data/compendium/spells.app.json', 'utf8'));

const bad = new Map();
const samples = [];
let ok = 0, tot = 0;

const scan = (text) => {
  const out = esFormula(text);
  if (out === text) return;
  tot++;
  const stray = [...out.matchAll(/\b([a-záéíóúñ]{3,})\b/g)]
    .map((m) => m[1])
    .filter((w) => !stem(w) && !IGNORE.has(w));
  if (stray.length) {
    for (const w of stray) bad.set(w, (bad.get(w) || 0) + 1);
    if (samples.length < 12) samples.push([out.slice(0, 260), stray.slice(0, 6)]);
  } else ok++;
};

for (const m of mons) {
  for (const e of m.actions || []) scan(e.desc);
  for (const e of m.traits || []) scan(e.desc);
}
for (const s of spells) scan(s.description);

console.log(`traducidos: ${tot} | limpios: ${ok} (${((100 * ok) / tot).toFixed(1)}%)`);
console.log('palabras problemáticas:',
  [...bad.entries()].sort((a, b) => b[1] - a[1]).slice(0, 40).map(([w, c]) => `${w}(${c})`).join(' '));
console.log('--- muestras con restos ---');
for (const [t, w] of samples) console.log(`??[${w.join(',')}] ${t}`);
