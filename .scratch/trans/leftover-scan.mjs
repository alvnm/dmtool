import fs from 'node:fs';
const mons = JSON.parse(fs.readFileSync('data/compendium/monsters.app.json', 'utf8'));
const words = ['the', 'of', 'and', 'with', 'while', 'when', 'until', 'each', 'must', 'make', 'throw', 'saving', 'damage', 'target', 'creature', 'attack', 'hit', 'reach', 'within', 'feet', 'spell', 'weapon', 'turn', 'way', 'total cobertura', 'tragado objetivo', 'otro efectos', 'de el', 'al el', 'del el', 'un objeto forma', 'en este'];
for (const w of words) {
  const re = new RegExp('\\b' + w.replace(/ /g, '\\s+') + '\\b', 'i');
  const out = [];
  for (const x of mons) for (const k of ['traits', 'actions']) (x[k] || []).forEach(e => {
    const t = (e.desc || '').replace(/\n/g, ' ');
    const mm = re.exec(t);
    if (mm && out.length < 5) out.push(x.id + ' :: ' + t.slice(Math.max(0, mm.index - 60), mm.index + 90));
  });
  if (out.length) console.log('\n### ' + w + '\n' + out.join('\n'));
}
