import fs from 'node:fs';
const s = JSON.parse(fs.readFileSync('data/compendium/spells.app.json','utf8'));
const j = JSON.parse(fs.readFileSync('scripts/_trans/spell-descs.es-06-nivel-5.json','utf8'));
const nuevos = ['dream','maelstrom','mass-cure-wounds','mislead','modify-memory','passwall','planar-binding','raise-dead','reincarnate','scrying','seeming','swift-quiver','telekinesis','telepathic-bond','teleportation-circle','transmute-rock','tree-stride','wall-of-force','wall-of-stone'];

const nums = (t) => (t.match(/\d+(?:[.,]\d+)?(?:d\d+)?/g) || []).sort().join(',');
let problems = 0;
for (const id of nuevos) {
  const src = s.find(x => x.id === id).description;
  const es = j[id];
  if (nums(src) !== nums(es)) {
    problems++;
    console.log(`CIFRAS ${id}\n  EN: ${nums(src)}\n  ES: ${nums(es)}`);
  }
  // tablas
  const enRows = (src.match(/\|/g)||[]).length;
  const esRows = (es.match(/\|/g)||[]).length;
  if (enRows !== esRows) console.log(`TABLA ${id}: pipes EN=${enRows} ES=${esRows}`);
}
// fugas de inglés
const EN = /\b(the|and|with|each|target|creature|damage|attack|saving|throw|within|until|when|while|its|their|this|that|you|your|feet|must|can|make|against|from|into|spell|weapon|melee|ranged|successful|fails|takes|becomes|gains|rest|hour|turn|level|higher|lower|than|more|less|of|to|or|at|in|on|by|is|are|has|have)\b/gi;
for (const id of nuevos) {
  const hits = [...j[id].matchAll(EN)].map(m => m[1]);
  if (hits.length) { problems++; console.log(`INGLÉS ${id}: ${hits.join(', ')}`); }
}
// longitud relativa
for (const id of nuevos) {
  const ratio = j[id].length / s.find(x => x.id === id).description.length;
  if (ratio < 0.85 || ratio > 1.25) console.log(`LONGITUD ${id}: ratio ${ratio.toFixed(2)}`);
}
console.log(problems === 0 ? 'OK: sin discrepancias' : `discrepancias: ${problems}`);
